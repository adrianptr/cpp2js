'use strict';

/**
 * Renames the local identifiers of the JavaScript IR to short names
 * (`--minify`, D-099).
 *
 * The renamer builds the scopes of the functions (parameters, `var`, `let`,
 * `const`, function and class declarations, the name of a function or class
 * expression), resolves every identifier reference, and gives each binding
 * the shortest name that is neither reserved, nor a global that the code
 * refers to, nor the name of another binding that is visible from where
 * the binding is used. Names of properties, object keys, methods and labels
 * are never touched, and identifiers that are not bound in the program (the
 * globals, the runtime helpers) keep their names.
 *
 * Inline JavaScript (D-026) and the runtime helpers are text: every
 * identifier-like word they contain counts as a reference, and a binding
 * that such a word names is kept as it is.
 */

var RESERVED = ('break case catch class const continue debugger default delete do else enum ' +
  'export extends false finally for function if implements import in instanceof interface let ' +
  'new null package private protected public return static super switch this throw true try ' +
  'typeof var void while with yield await async of get set undefined NaN Infinity arguments ' +
  'eval').split(' ');

var FIRST = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$';
var REST = FIRST + '0123456789';

var reserved = {};
RESERVED.forEach(function (w) { reserved[w] = true; });

/** The n-th short name: a, b, ..., $, aa, ab, ... */
function nameAt(n) {
  var out = FIRST.charAt(n % FIRST.length);
  n = Math.floor(n / FIRST.length);
  while (n > 0) {
    n--;
    out += REST.charAt(n % REST.length);
    n = Math.floor(n / REST.length);
  }
  return out;
}

/** The identifier-like words of a piece of JavaScript text. */
function wordsOf(text) {
  return text.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || [];
}

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * @constructor
 * @param {?Scope} parent
 */
function Scope(parent) {
  this.parent = parent;
  this.children = [];
  this.bindings = {};      // name -> binding of this scope
  this.order = [];         // bindings in declaration order
  this.usedFree = {};      // names of unbound references in the subtree
  this.usedBindings = [];  // bindings referenced in the subtree
  if (parent) {
    parent.children.push(this);
  }
}

Scope.prototype.declare = function (identifier) {
  var b = this.bindings[identifier.name];
  if (!has(this.bindings, identifier.name)) {
    b = { name: identifier.name, scope: this, nodes: [], uses: 0, frozen: false };
    this.bindings[identifier.name] = b;
    this.order.push(b);
  }
  b.nodes.push(identifier);
  return b;
};

Scope.prototype.lookup = function (name) {
  var scope = this;
  while (scope) {
    if (has(scope.bindings, name)) {
      return scope.bindings[name];
    }
    scope = scope.parent;
  }
  return null;
};

/** Records a reference to `name` made from this scope; returns the binding or null. */
Scope.prototype.reference = function (name, node) {
  var binding = this.lookup(name);
  var scope = this;
  while (scope) {
    if (binding) {
      if (scope.usedBindings.indexOf(binding) < 0) {
        scope.usedBindings.push(binding);
      }
    } else {
      scope.usedFree[name] = true;
    }
    if (binding && scope === binding.scope) {
      break;
    }
    scope = scope.parent;
  }
  if (binding) {
    binding.uses++;
    if (node) {
      binding.nodes.push(node);
    }
  }
  return binding;
};

// ---------------------------------------------------------------------------
// Pass 1: declarations (hoisted to the function).

function declarePattern(scope, node) {
  scope.declare(node);
}

/** Declares the `var`/`let`/`const`/function/class names of a statement list, not entering functions. */
function hoist(scope, stmt) {
  var i;
  if (!stmt) {
    return;
  }
  switch (stmt.type) {
    case 'VariableDeclaration':
      stmt.declarations.forEach(function (d) { declarePattern(scope, d.id); });
      return;
    case 'FunctionDeclaration':
    case 'ClassDeclaration':
      scope.declare(stmt.id);
      return;
    case 'BlockStatement':
      stmt.body.forEach(function (s) { hoist(scope, s); });
      return;
    case 'IfStatement':
      hoist(scope, stmt.consequent);
      hoist(scope, stmt.alternate);
      return;
    case 'TryStatement':
      hoist(scope, stmt.block);
      if (stmt.param) {
        scope.declare(stmt.param);
        hoist(scope, stmt.handler);
      }
      hoist(scope, stmt.finalizer);
      return;
    case 'WhileStatement':
    case 'DoWhileStatement':
    case 'LabeledStatement':
      hoist(scope, stmt.body);
      return;
    case 'ForStatement':
      hoist(scope, stmt.init);
      hoist(scope, stmt.body);
      return;
    case 'SwitchStatement':
      for (i = 0; i < stmt.cases.length; i++) {
        stmt.cases[i].consequent.forEach(function (s) { hoist(scope, s); });
      }
      return;
    default:
  }
}

// ---------------------------------------------------------------------------
// Pass 2: scopes of the functions and references.

/** Walks the IR, keeping `scope` for the references. */
function walk(node, scope) {
  var i;
  if (!node) {
    return;
  }
  switch (node.type) {
    case 'Identifier':
      scope.reference(node.name, node);
      return;
    case 'Literal':
    case 'ThisExpression':
    case 'BigIntLiteral':
    case 'Super':
    case 'Comment':
    case 'EmptyStatement':
    case 'BreakStatement':
    case 'ContinueStatement':
      return;
    case 'Raw':
      words(scope, node.code);
      return;
    case 'RawStatement':
      words(scope, node.lines.join('\n'));
      return;
    case 'BinaryExpression':
    case 'LogicalExpression':
    case 'AssignmentExpression':
      walk(node.left, scope);
      walk(node.right, scope);
      return;
    case 'UnaryExpression':
    case 'UpdateExpression':
    case 'YieldExpression':
      walk(node.argument, scope);
      return;
    case 'ConditionalExpression':
      walk(node.test, scope);
      walk(node.consequent, scope);
      walk(node.alternate, scope);
      return;
    case 'CallExpression':
    case 'NewExpression':
      walk(node.callee, scope);
      node.arguments.forEach(function (a) { walk(a, scope); });
      return;
    case 'MemberExpression':
      walk(node.object, scope);
      if (node.computed) {
        walk(node.property, scope);
      }
      return;
    case 'SequenceExpression':
      node.expressions.forEach(function (x) { walk(x, scope); });
      return;
    case 'ArrayExpression':
      node.elements.forEach(function (x) { walk(x, scope); });
      return;
    case 'ObjectExpression':
      node.properties.forEach(function (p) { walk(p.value, scope); });
      return;
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      functionScope(node, scope, node.id);
      return;
    case 'FunctionDeclaration':
      functionScope(node, scope, null);
      return;
    case 'ClassExpression':
    case 'ClassDeclaration':
      classScope(node, scope);
      return;
    case 'ExpressionStatement':
      walk(node.expression, scope);
      return;
    case 'VariableDeclaration':
      node.declarations.forEach(function (d) {
        // The declared name is a binding, not a use.
        walk(d.init, scope);
      });
      return;
    case 'ReturnStatement':
    case 'ThrowStatement':
      walk(node.argument, scope);
      return;
    case 'BlockStatement':
      node.body.forEach(function (s) { walk(s, scope); });
      return;
    case 'IfStatement':
      walk(node.test, scope);
      walk(node.consequent, scope);
      walk(node.alternate, scope);
      return;
    case 'TryStatement':
      walk(node.block, scope);
      if (node.param) {
        walk(node.handler, scope);
      }
      walk(node.finalizer, scope);
      return;
    case 'WhileStatement':
    case 'DoWhileStatement':
      walk(node.test, scope);
      walk(node.body, scope);
      return;
    case 'ForStatement':
      walk(node.init, scope);
      walk(node.test, scope);
      walk(node.update, scope);
      walk(node.body, scope);
      return;
    case 'LabeledStatement':
      walk(node.body, scope);
      return;
    case 'SwitchStatement':
      walk(node.discriminant, scope);
      for (i = 0; i < node.cases.length; i++) {
        walk(node.cases[i].test, scope);
        node.cases[i].consequent.forEach(function (s) { walk(s, scope); });
      }
      return;
    default:
      throw new Error('Cannot rename in ' + node.type);
  }
}

/** Text of inline JavaScript or of a helper: its words are references, and fix the bindings they name. */
function words(scope, text) {
  wordsOf(text).forEach(function (w) {
    var b = scope.reference(w, null);
    if (b) {
      b.frozen = true;
    }
  });
}

/**
 * A function: a scope with its parameters, hoisted declarations and, for a
 * named function expression, its own name.
 */
function functionScope(fn, outer, selfName, params, body) {
  var scope = new Scope(outer);
  var statements;
  (params || fn.params).forEach(function (p) { scope.declare(p); });
  if (selfName) {
    scope.declare(selfName);
  }
  body = body || fn.body;
  statements = body.body;
  statements.forEach(function (s) { hoist(scope, s); });
  statements.forEach(function (s) { walk(s, scope); });
  return scope;
}

/** A class: its name (for an expression), `extends` and the methods. */
function classScope(cls, outer) {
  var scope = outer;
  if (cls.type === 'ClassDeclaration') {
    // Declared by the enclosing function through `hoist`.
    walk(cls.superClass, outer);
  } else {
    scope = new Scope(outer);
    scope.declare(cls.id);
    walk(cls.superClass, outer);
  }
  cls.members.forEach(function (m) {
    functionScope(m, scope, null, m.params, m.body);
  });
}

// ---------------------------------------------------------------------------
// Pass 3: names.

function assign(scope) {
  var taken = {};
  var counter = 0;
  var forbidden = {};
  var bindings = scope.order.slice();
  var n;
  scope.usedBindings.forEach(function (b) {
    if (b.scope !== scope) {
      forbidden[b.frozen || !b.newName ? b.name : b.newName] = true;
    }
  });
  Object.keys(scope.usedFree).forEach(function (name) { forbidden[name] = true; });
  bindings.forEach(function (b) {
    if (b.frozen) {
      taken[b.name] = true;
      b.newName = b.name;
    }
  });
  bindings.filter(function (b) { return !b.frozen; }).sort(function (x, y) {
    return y.uses - x.uses;
  }).forEach(function (b) {
    do {
      n = nameAt(counter++);
    } while (reserved[n] || taken[n] || forbidden[n]);
    taken[n] = true;
    b.newName = n;
  });
  bindings.forEach(function (b) {
    b.nodes.forEach(function (node) { node.name = b.newName; });
  });
  scope.children.forEach(assign);
}

/**
 * Renames the local bindings of a Program in place.
 *
 * @param {Object} program A `Program` of the JavaScript IR.
 */
function renameLocals(program) {
  // The program level is the global scope: nothing declared there is renamed.
  var root = new Scope(null);
  program.body.forEach(function (s) { walk(s, root); });
  root.children.forEach(assign);
}

module.exports = {
  renameLocals: renameLocals,
  nameAt: nameAt
};
