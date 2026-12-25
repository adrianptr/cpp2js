'use strict';

/**
 * Prints the JavaScript IR (js-ast.js) as readable source: two-space
 * indentation, semicolons, single-quoted strings, parentheses only where
 * precedence requires them (D-074). Phase 8 extends it with minification
 * and source maps.
 */

/** Binding power of each expression kind (higher binds tighter). */
var BINARY_PRECEDENCE = {
  '||': 4, '&&': 5, '|': 6, '^': 7, '&': 8,
  '==': 9, '!=': 9, '===': 9, '!==': 9,
  '<': 10, '>': 10, '<=': 10, '>=': 10, 'instanceof': 10, 'in': 10,
  '<<': 11, '>>': 11, '>>>': 11,
  '+': 12, '-': 12,
  '*': 13, '/': 13, '%': 13
};

var PREC = {
  SEQUENCE: 1,
  ASSIGN: 2,
  CONDITIONAL: 3,
  UNARY: 15,
  POSTFIX: 16,
  CALL: 17,
  NEW: 18,
  MEMBER: 19,
  PRIMARY: 20
};

function precedenceOf(expr) {
  switch (expr.type) {
    case 'SequenceExpression':
      return PREC.SEQUENCE;
    case 'YieldExpression':
    case 'AssignmentExpression':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
    case 'ClassExpression':
      return PREC.ASSIGN;
    case 'ConditionalExpression':
      return PREC.CONDITIONAL;
    case 'BinaryExpression':
    case 'LogicalExpression':
      return BINARY_PRECEDENCE[expr.operator];
    case 'UnaryExpression':
      return PREC.UNARY;
    case 'UpdateExpression':
      return expr.prefix ? PREC.UNARY : PREC.POSTFIX;
    case 'CallExpression':
      return PREC.CALL;
    case 'NewExpression':
      return PREC.NEW;
    case 'MemberExpression':
      return PREC.MEMBER;
    case 'Literal':
      return typeof expr.value === 'number' && (expr.value < 0 ||
        (expr.value === 0 && 1 / expr.value < 0)) ? PREC.UNARY : PREC.PRIMARY;
    case 'Raw':
      return expr.precedence;
    default:
      return PREC.PRIMARY;
  }
}

/** Quotes a string with single quotes and JavaScript escapes. */
function quoteString(text) {
  var out = '\'';
  var i;
  var c;
  var code;
  for (i = 0; i < text.length; i++) {
    c = text.charAt(i);
    code = text.charCodeAt(i);
    if (c === '\'' || c === '\\') {
      out += '\\' + c;
    } else if (c === '\n') {
      out += '\\n';
    } else if (c === '\r') {
      out += '\\r';
    } else if (c === '\t') {
      out += '\\t';
    } else if (code < 0x20 || code === 0x7f || code === 0x2028 || code === 0x2029 ||
        (code >= 0xd800 && code <= 0xdfff)) {
      out += code < 0x100 ? '\\x' + hex(code, 2) : '\\u' + hex(code, 4);
    } else {
      out += c;
    }
  }
  return out + '\'';
}

function hex(n, width) {
  var s = n.toString(16);
  while (s.length < width) {
    s = '0' + s;
  }
  return s;
}

function formatNumber(value) {
  if (value !== value) {
    return 'NaN';
  }
  if (value === Infinity) {
    return 'Infinity';
  }
  if (value === -Infinity) {
    return '-Infinity';
  }
  if (value === 0 && 1 / value < 0) {
    return '-0';
  }
  return String(value);
}

var WORD_CHAR = /[A-Za-z0-9_$]/;

/**
 * Removes the comments and the spaces that are not needed from JavaScript
 * text written with explicit semicolons and without regular expression
 * literals (the runtime helpers); string literals are copied as they are.
 *
 * @param {string} text
 * @returns {string}
 */
function compactJs(text) {
  var out = '';
  var i = 0;
  var c;
  var j;
  var space;
  var prev;
  while (i < text.length) {
    c = text.charAt(i);
    if (c === '\'' || c === '"') {
      j = i + 1;
      while (j < text.length && text.charAt(j) !== c) {
        j += text.charAt(j) === '\\' ? 2 : 1;
      }
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && text.charAt(i + 1) === '/') {
      j = text.indexOf('\n', i);
      i = j < 0 ? text.length : j;
    } else if (c === '/' && text.charAt(i + 1) === '*') {
      j = text.indexOf('*/', i + 2);
      i = j < 0 ? text.length : j + 2;
      space = true;
    } else if (/\s/.test(c)) {
      while (i < text.length && /\s/.test(text.charAt(i))) {
        i++;
      }
      space = true;
    } else {
      prev = out.charAt(out.length - 1);
      if (space && prev && ((WORD_CHAR.test(prev) && WORD_CHAR.test(c)) ||
          ((c === '+' || c === '-') && prev === c))) {
        out += ' ';
      }
      space = false;
      out += c;
      i++;
    }
  }
  return out;
}

/**
 * @constructor
 * @param {Object} [options] `indent` (default two spaces).
 */
function Printer(options) {
  this.indentUnit = (options && options.indent) || '  ';
  this.out = [];
  this.level = 0;
  // Locations of the statements that carry one, shared with the inner
  // printers; a marker in the text refers to an entry (see `printWithMap`).
  this.locs = (options && options.locs) || null;
  this.mark = null;
  // Minified output: no indentation, no optional spaces, no line breaks.
  this.min = !!(options && options.minify);
  this.sp = this.min ? '' : ' ';
  this.comma = this.min ? ',' : ', ';
  this.nl = this.min ? '' : '\n';
}

/** A printer for a nested body: same settings, one level deeper. */
Printer.prototype._inner = function () {
  var inner = new Printer({ indent: this.indentUnit, locs: this.locs, minify: this.min });
  inner.level = this.level + 1;
  return inner;
};

Printer.prototype.line = function (text) {
  var pad = '';
  var i;
  for (i = 0; !this.min && i < this.level; i++) {
    pad += this.indentUnit;
  }
  if (this.mark !== null && text !== '') {
    text = this.mark + text;
    this.mark = null;
  }
  this.out.push(text === '' ? '' : pad + text);
};

// ---------------------------------------------------------------------------
// Expressions.

/**
 * Prints an expression, parenthesized when its precedence is below
 * `min`.
 */
Printer.prototype.expr = function (e, min) {
  var text = this._expr(e);
  return precedenceOf(e) < (min || 0) ? '(' + text + ')' : text;
};

Printer.prototype._expr = function (e) {
  var p;
  var self = this;
  switch (e.type) {
    case 'Identifier':
      return e.name;
    case 'Literal':
      if (e.value === null) {
        return 'null';
      }
      if (typeof e.value === 'string') {
        return quoteString(e.value);
      }
      if (typeof e.value === 'number') {
        return formatNumber(e.value);
      }
      return String(e.value);
    case 'ThisExpression':
      return 'this';
    case 'YieldExpression':
      return (e.delegate ? 'yield* ' : 'yield ') + this.expr(e.argument, PREC.ASSIGN);
    case 'Raw':
      return e.code;
    case 'BinaryExpression':
    case 'LogicalExpression':
      p = BINARY_PRECEDENCE[e.operator];
      // Left-associative: the right operand needs a strictly higher
      // precedence. Arithmetic under a bitwise or shift operator is
      // parenthesized for clarity: `(a + b) | 0`.
      return this._binaryText(e, p);
    case 'UnaryExpression':
      return e.operator + (/^[a-z]/.test(e.operator) ? ' ' : '') +
        this._unaryOperand(e.operator, e.argument);
    case 'UpdateExpression':
      return e.prefix ? e.operator + this.expr(e.argument, PREC.UNARY) :
        this.expr(e.argument, PREC.POSTFIX) + e.operator;
    case 'AssignmentExpression':
      return this.expr(e.left, PREC.POSTFIX) + this.sp + e.operator + this.sp +
        this.expr(e.right, PREC.ASSIGN);
    case 'ConditionalExpression':
      return this.expr(e.test, PREC.CONDITIONAL + 1) + this.sp + '?' + this.sp +
        this.expr(e.consequent, PREC.ASSIGN) + this.sp + ':' + this.sp +
        this.expr(e.alternate, PREC.ASSIGN);
    case 'CallExpression':
      return this.expr(e.callee, PREC.CALL) + '(' + e.arguments.map(function (a) {
        return self.expr(a, PREC.ASSIGN);
      }).join(this.comma) + ')';
    case 'NewExpression':
      return 'new ' + this.expr(e.callee, PREC.MEMBER) + '(' + e.arguments.map(function (a) {
        return self.expr(a, PREC.ASSIGN);
      }).join(this.comma) + ')';
    case 'MemberExpression':
      if (e.computed) {
        return this.expr(e.object, PREC.CALL) + '[' + this.expr(e.property, 0) + ']';
      }
      // `1.5.toFixed` needs no care; integer literals do (`1..x`).
      return (e.object.type === 'Literal' && typeof e.object.value === 'number' ?
        '(' + this._expr(e.object) + ')' : this.expr(e.object, PREC.CALL)) + '.' +
        e.property.name;
    case 'SequenceExpression':
      return e.expressions.map(function (x) {
        return self.expr(x, PREC.ASSIGN);
      }).join(this.comma);
    case 'ArrayExpression':
      return '[' + e.elements.map(function (x) {
        return self.expr(x, PREC.ASSIGN);
      }).join(this.comma) + ']';
    case 'ObjectExpression':
      if (!e.properties.length) {
        return '{}';
      }
      return '{' + this.sp + e.properties.map(function (prop) {
        return (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(prop.key) ? prop.key :
          quoteString(prop.key)) + ':' + self.sp + self.expr(prop.value, PREC.ASSIGN);
      }).join(this.comma) + this.sp + '}';
    case 'FunctionExpression':
      return this._functionText((e.generator ? 'function* ' : 'function ') + (e.id ? e.id.name : ''),
        e.params, e.body).replace(/^function (?=\()/, this.min ? 'function' : 'function ');
    case 'ArrowFunctionExpression':
      return this._functionText('', e.params, e.body, true);
    case 'ClassExpression':
    case 'ClassDeclaration':
      return this._classText(e);
    case 'BigIntLiteral':
      return e.digits + 'n';
    case 'Super':
      return 'super';
    default:
      throw new Error('Cannot print expression ' + e.type);
  }
};

var BIT_OPERATORS = { '|': true, '&': true, '^': true, '<<': true, '>>': true, '>>>': true };
var ARITH_OPERATORS = { '+': true, '-': true, '*': true, '/': true, '%': true };

/** `left op right`; the spaces are kept where the tokens would merge. */
Printer.prototype._binaryText = function (e, p) {
  var left = this._operand(e.left, p, e.operator);
  var right = this._operand(e.right, p + 1, e.operator);
  var op = e.operator;
  if (!this.min) {
    return left + ' ' + op + ' ' + right;
  }
  if (/^[a-z]/.test(op)) {
    return left + ' ' + op + ' ' + right;
  }
  // `a + +b`, `a - -b` and `a - --b` must not become `++`, `--`.
  if ((op === '+' || op === '-') && right.charAt(0) === op) {
    right = ' ' + right;
  }
  return left + op + right;
};

Printer.prototype._operand = function (operand, min, operator) {
  if (!this.min && BIT_OPERATORS[operator] && operand.type === 'BinaryExpression' &&
      ARITH_OPERATORS[operand.operator]) {
    return '(' + this._expr(operand) + ')';
  }
  return this.expr(operand, min);
};

/** Operand of a unary operator; `- -x` and `+ +x` keep a space. */
Printer.prototype._unaryOperand = function (operator, argument) {
  var text = this.expr(argument, PREC.UNARY);
  if ((operator === '-' || operator === '+') && text.charAt(0) === operator) {
    return ' ' + text;
  }
  return text;
};

/** A function with a body printed on the following lines. */
Printer.prototype._functionText = function (head, params, body, arrow) {
  var inner = this._inner();
  var lines;
  var pad = '';
  var i;
  body.body.forEach(function (s) { inner.stmt(s); });
  for (i = 0; !this.min && i < this.level; i++) {
    pad += this.indentUnit;
  }
  lines = inner.out;
  // `function (a)` for anonymous functions, `function f(a)` otherwise.
  return head + '(' + params.map(function (p) { return p.name; }).join(this.comma) +
    (arrow ? ')' + this.sp + '=>' + this.sp + '{' : ')' + this.sp + '{') +
    (lines.length ? this.nl + lines.join(this.nl) + this.nl + pad : '') + '}';
};

/** An ES6 class: `class C extends B {` members `}`. */
Printer.prototype._classText = function (e) {
  var inner = this._inner();
  var pad = '';
  var i;
  e.members.forEach(function (m) {
    inner.markLoc(m);
    inner.line(inner._functionText((m.isStatic ? 'static ' : '') + (m.generator ? '*' : '') + m.key, m.params, m.body));
  });
  for (i = 0; !this.min && i < this.level; i++) {
    pad += this.indentUnit;
  }
  return 'class ' + e.id.name + (e.superClass ? ' extends ' + this.expr(e.superClass, PREC.POSTFIX) :
    '') + this.sp + '{' + (inner.out.length ? this.nl + inner.out.join(this.nl) + this.nl + pad : '') + '}';
};

// ---------------------------------------------------------------------------
// Statements.

/** An expression statement must not start with `{` or `function`. */
Printer.prototype._exprStatementText = function (e) {
  var text = this.expr(e, 0);
  if (/^(\{|function\b|class\b)/.test(text)) {
    return '(' + text + ')';
  }
  return text;
};

/** Makes the next line start with the marker of the location of `node`, if any. */
Printer.prototype.markLoc = function (node) {
  if (node.loc && this.locs) {
    this.locs.push(node.loc);
    this.mark = '\u0001' + (this.locs.length - 1) + '\u0002';
  }
};

Printer.prototype.stmt = function (s) {
  this.markLoc(s);
  this._stmt(s);
  this.mark = null;
};

Printer.prototype._stmt = function (s) {
  var self = this;
  switch (s.type) {
    case 'Comment':
      if (!this.min) {
        this.line('// ' + s.text);
      }
      return;
    case 'RawStatement':
      if (this.min) {
        this.line(compactJs(s.lines.join('\n')));
        return;
      }
      s.lines.forEach(function (l) { self.line(l); });
      return;
    case 'EmptyStatement':
      this.line(';');
      return;
    case 'ExpressionStatement':
      this.line(this._exprStatementText(s.expression) + ';');
      return;
    case 'VariableDeclaration':
      this.line(this._varText(s) + ';');
      return;
    case 'ClassDeclaration':
      this.line(this._classText(s));
      return;
    case 'FunctionDeclaration':
      this.line(this._functionText((s.generator ? 'function* ' : 'function ') + s.id.name, s.params, s.body));
      return;
    case 'ReturnStatement':
      this.line(s.argument ? 'return ' + this.expr(s.argument, 0) + ';' : 'return;');
      return;
    case 'BreakStatement':
      this.line('break' + (s.label ? ' ' + s.label.name : '') + ';');
      return;
    case 'ContinueStatement':
      this.line('continue' + (s.label ? ' ' + s.label.name : '') + ';');
      return;
    case 'BlockStatement':
      this.line('{');
      this._body(s.body);
      this.line('}');
      return;
    case 'IfStatement':
      this._if(s, 'if');
      return;
    case 'TryStatement':
      this.line('try' + this.sp + '{');
      this._body(s.block.body);
      if (s.handler) {
        this.line('}' + this.sp + 'catch' + this.sp + '(' + s.param.name + ')' + this.sp + '{');
        this._body(s.handler.body);
      }
      if (s.finalizer) {
        this.line('}' + this.sp + 'finally' + this.sp + '{');
        this._body(s.finalizer.body);
      }
      this.line('}');
      return;
    case 'ThrowStatement':
      this.line('throw ' + this.expr(s.argument, 0) + ';');
      return;
    case 'WhileStatement':
      this._withBody('while' + this.sp + '(' + this.expr(s.test, 0) + ')', s.body);
      return;
    case 'DoWhileStatement':
      this.line('do' + this.sp + '{');
      this._body(blockBody(s.body));
      this.line('}' + this.sp + 'while' + this.sp + '(' + this.expr(s.test, 0) + ');');
      return;
    case 'ForStatement':
      this._withBody('for' + this.sp + '(' + (s.init ? (s.init.type === 'VariableDeclaration' ?
        this._varText(s.init) : this.expr(s.init, 0)) : '') + ';' +
        (s.test ? this.sp + this.expr(s.test, 0) : '') + ';' +
        (s.update ? this.sp + this.expr(s.update, 0) : '') + ')', s.body);
      return;
    case 'LabeledStatement':
      if (s.body.type === 'BlockStatement') {
        this.line(s.label.name + ':' + this.sp + '{');
        this._body(s.body.body);
        this.line('}');
      } else {
        this.out.push(null);
        this.stmt(s.body);
        this._prefixLast(s.label.name + ':' + this.sp);
      }
      return;
    case 'SwitchStatement':
      this.line('switch' + this.sp + '(' + this.expr(s.discriminant, 0) + ')' + this.sp + '{');
      this.level++;
      s.cases.forEach(function (c) {
        self.line(c.test ? 'case ' + self.expr(c.test, 0) + ':' : 'default:');
        self._body(c.consequent);
      });
      this.level--;
      this.line('}');
      return;
    default:
      throw new Error('Cannot print statement ' + s.type);
  }
};

/** Puts `prefix` before the first line printed after the null marker. */
Printer.prototype._prefixLast = function (prefix) {
  var i = this.out.lastIndexOf(null);
  var first = this.out[i + 1];
  var trimmed = first.replace(/^\s*/, '');
  this.out[i + 1] = first.slice(0, first.length - trimmed.length) + prefix + trimmed;
  this.out.splice(i, 1);
};

Printer.prototype._varText = function (s) {
  var self = this;
  return s.kind + ' ' + s.declarations.map(function (d) {
    return d.id.name + (d.init ? self.sp + '=' + self.sp + self.expr(d.init, PREC.ASSIGN) : '');
  }).join(this.comma);
};

function blockBody(s) {
  return s.type === 'BlockStatement' ? s.body : [s];
}

Printer.prototype._body = function (stmts) {
  var self = this;
  this.level++;
  stmts.forEach(function (s) { self.stmt(s); });
  this.level--;
};

/** `head {` body `}` — bodies are always braced. */
Printer.prototype._withBody = function (head, body) {
  this.line(head + this.sp + '{');
  this._body(blockBody(body));
  this.line('}');
};

Printer.prototype._if = function (s, head) {
  this.line(head + this.sp + '(' + this.expr(s.test, 0) + ')' + this.sp + '{');
  this._body(blockBody(s.consequent));
  if (!s.alternate) {
    this.line('}');
  } else if (s.alternate.type === 'IfStatement') {
    this.out.push(null);
    this._if(s.alternate, 'if');
    this._prefixLast('}' + this.sp + 'else ');
  } else {
    this.line('}' + this.sp + 'else' + this.sp + '{');
    this._body(blockBody(s.alternate));
    this.line('}');
  }
};

/**
 * Prints a Program.
 *
 * @param {Object} program
 * @param {Object} [options] `minify`.
 * @returns {string} Source text ending with a newline.
 */
function print(program, options) {
  var printer = new Printer(options);
  program.body.forEach(function (s) { printer.stmt(s); });
  return printer.out.join(printer.nl) + '\n';
}

/**
 * Prints a Program and the source map of its statements that carry a `loc`
 * (`{source: SourceFile, start: offset}`).
 *
 * @param {Object} program
 * @param {SourceMapBuilder} builder Receives the mappings.
 * @param {Object} [options] `minify`.
 * @returns {string} Source text ending with a newline.
 */
function printWithMap(program, builder, options) {
  var locs = [];
  var printer = new Printer({ locs: locs, minify: !!(options && options.minify) });
  var text;
  var out = '';
  var line = 0;
  var column = 0;
  var i = 0;
  var c;
  var end;
  var loc;
  var pos;
  program.body.forEach(function (st) { printer.stmt(st); });
  text = printer.out.join(printer.nl) + '\n';
  while (i < text.length) {
    c = text.charAt(i);
    if (c === '\u0001') {
      end = text.indexOf('\u0002', i);
      loc = locs[parseInt(text.slice(i + 1, end), 10)];
      pos = loc.source.getPosition(loc.start);
      builder.add(line, column, builder.sourceIndex(loc.source.path, loc.source.text),
        pos.line - 1, pos.column - 1);
      i = end + 1;
      continue;
    }
    out += c;
    if (c === '\n') {
      line++;
      column = 0;
    } else {
      column++;
    }
    i++;
  }
  return out;
}

/** Prints one expression (tests and inline uses). */
function printExpression(e) {
  return new Printer().expr(e, 0);
}

module.exports = {
  print: print,
  printWithMap: printWithMap,
  printExpression: printExpression,
  quoteString: quoteString,
  compactJs: compactJs
};
