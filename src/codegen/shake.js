'use strict';

/**
 * Usage analysis and dead-code elimination of the standard library (D-102).
 *
 * The statements that lowering produced for the headers shipped with cpp2js
 * carry `std: true`. A statement of that kind that only defines something
 * (a function, a class, a method, a namespace object, a constant) is dropped
 * when nothing the program keeps refers to it. Everything else is a root:
 * the user's own code, statements with side effects, the entry point and the
 * exports.
 *
 * References are found by name: the dotted paths (`std.sqrt$double`), the
 * property names that may be called through an object (virtual and member
 * functions) and the words of inline JavaScript. The analysis errs on the
 * side of keeping code.
 */

/** The text of a dotted path for an identifier or a member chain, else null. */
function pathOf(node) {
  var left;
  if (node.type === 'Identifier') {
    return node.name;
  }
  if (node.type === 'MemberExpression') {
    left = pathOf(node.object);
    if (left === null) {
      return null;
    }
    if (!node.computed) {
      return left + '.' + node.property.name;
    }
    if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
      return left + '.' + node.property.value;
    }
  }
  return null;
}

/** Words of a piece of JavaScript text. */
function wordsOf(text) {
  return String(text).match(/[A-Za-z_$][\w$]*/g) || [];
}

/**
 * What a statement refers to.
 *
 * @param {Object} node A statement or expression.
 * @param {Object} refs `paths` (array), `props` (array), `wild` (array).
 */
function collect(node, refs) {
  var path;
  var key;
  var value;
  var i;
  if (!node || typeof node !== 'object') {
    return;
  }
  if (node.kind && !node.type) {
    // A node of the C++ syntax tree kept by lowering: not JavaScript.
    return;
  }
  if (node instanceof Array) {
    for (i = 0; i < node.length; i++) {
      collect(node[i], refs);
    }
    return;
  }
  switch (node.type) {
    case 'Identifier':
      refs.paths.push(node.name);
      return;
    case 'Literal':
      if (typeof node.value === 'string') {
        refs.props.push(node.value);
        refs.paths.push(node.value);
      }
      return;
    case 'Raw':
      wordsOf(node.code).forEach(function (w) { refs.props.push(w); refs.paths.push(w); });
      return;
    case 'RawStatement':
      wordsOf(node.lines.join('\n')).forEach(function (w) { refs.props.push(w); refs.paths.push(w); });
      return;
    case 'Comment':
      return;
    case 'MemberExpression':
      path = pathOf(node);
      if (path !== null) {
        refs.paths.push(path);
        path.split('.').forEach(function (w) { refs.props.push(w); });
        return;
      }
      if (node.computed) {
        // `a.b[expr]`: any member of `a.b` may be meant.
        if (pathOf(node.object) !== null) {
          refs.wild.push(pathOf(node.object));
        }
      } else {
        refs.props.push(node.property.name);
      }
      collect(node.object, refs);
      if (node.computed) {
        collect(node.property, refs);
      }
      return;
    case 'MethodDefinition':
      refs.props.push(String(node.key));
      break;
    default:
      break;
  }
  for (key in node) {
    if (node.hasOwnProperty(key) && key !== 'type' && key !== 'loc' &&
        key !== 'range' && key !== 'cgParent') {
      value = node[key];
      if (value && typeof value === 'object') {

        collect(value, refs);
      }
    }
  }
}

/** Whether evaluating the expression has no effect: it only builds a value. */
function isPure(node) {
  var i;
  if (!node) {
    return true;
  }
  switch (node.type) {
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
    case 'ClassExpression':
    case 'Literal':
    case 'BigIntLiteral':
    case 'Identifier':
      return true;
    case 'MemberExpression':
      return pathOf(node) !== null;
    case 'UnaryExpression':
      return node.operator !== 'delete' && isPure(node.argument);
    case 'ObjectExpression':
      return node.properties.every(function (p) { return isPure(p.value); });
    case 'ArrayExpression':
      for (i = 0; i < node.elements.length; i++) {
        if (!isPure(node.elements[i])) {
          return false;
        }
      }
      return true;
    default:
      return false;
  }
}

/**
 * Classifies a statement.
 *
 * @returns {{kind: string, key: ?string, owner: ?string, name: ?string,
 *   body: Array}} `kind` is `root` (always kept), `def` (a named
 *   definition), `member` (belongs to `owner`, needed when the owner is kept
 *   and `name` is used) or `attach` (kept with `owner`).
 */
function classify(stmt) {
  var decls;
  var expr;
  var path;
  var at;
  var callee;
  var first;
  if (!stmt.std) {
    return { kind: 'root', body: [stmt] };
  }
  switch (stmt.type) {
    case 'FunctionDeclaration':
      return { kind: 'def', key: stmt.id.name, body: [stmt.body] };
    case 'ClassDeclaration':
      return { kind: 'def', key: stmt.id.name, body: [stmt.superClass, stmt.members], classNode: stmt };
    case 'VariableDeclaration':
      decls = stmt.declarations;
      if (decls.length === 1 && decls[0].init && isPure(decls[0].init)) {
        return { kind: 'def', key: decls[0].id.name, body: [decls[0].init] };
      }
      return { kind: 'root', body: [stmt] };
    case 'ExpressionStatement':
      expr = stmt.expression;
      if (expr.type === 'AssignmentExpression' && expr.operator === '=' && isPure(expr.right)) {
        path = pathOf(expr.left);
        if (path !== null) {
          at = path.indexOf('.prototype.');
          if (at > 0) {
            return { kind: 'member', key: path, owner: path.slice(0, at),
              name: path.slice(path.lastIndexOf('.') + 1), body: [expr.right] };
          }
          return { kind: 'def', key: path, body: [expr.right], classNode: expr.right.type ===
            'ClassExpression' ? expr.right : null };
        }
      }
      if (expr.type === 'CallExpression' && expr.callee.type === 'Identifier' &&
          /^\$/.test(expr.callee.name) && expr.arguments.length) {
        callee = expr.callee.name;
        first = pathOf(expr.arguments[0]);
        if (first !== null && callee === '$extends') {
          return { kind: 'attach', owner: first, body: [expr] };
        }
        if (first !== null && callee === '$ufield') {
          return { kind: 'attach', owner: first.replace(/\.prototype$/, ''), body: [expr] };
        }
        if (first !== null && callee === '$def' && expr.arguments[1] &&
            expr.arguments[1].type === 'Literal') {
          at = first.indexOf('.prototype');
          return { kind: 'member', key: null, owner: at > 0 ? first.slice(0, at) : first,
            name: String(expr.arguments[1].value), body: [expr] };
        }
      }
      return { kind: 'root', body: [stmt] };
    default:
      return { kind: 'root', body: [stmt] };
  }
}

/** The words that can name the members of a class node. */
function memberName(member) {
  return String(member.key);
}

/**
 * Removes the unused standard library statements.
 *
 * @param {Array.<Object>} body Program statements.
 * @param {Array.<Object>} roots Statements that are always kept, after `body`.
 * @param {function(Object): Array.<string>} [settled] Called with the needed
 *   names when the analysis stops; returns words used by code outside the
 *   program (runtime helpers). The analysis goes on if they are new.
 * @returns {{body: Array.<Object>, paths: Object, props: Object, commit:
 *   function()}} The kept statements and the names the kept code refers to;
 *   `commit` removes the unused members of the ES6 classes.
 */
function shake(body, roots, settled, provided) {
  var infos = body.map(function (stmt) { return classify(stmt); });
  var kept = [];
  var needed = {};
  var used = {};
  var wild = [];
  var changed = true;
  var i;

  function addRefs(parts) {
    var refs = { paths: [], props: [], wild: [] };
    collect(parts, refs);
    refs.paths.forEach(function (p) {
      var segs = p.split('.');
      var acc = '';
      var s;
      for (s = 0; s < segs.length; s++) {
        acc = s ? acc + '.' + segs[s] : segs[s];
        if (!needed[acc]) {
          needed[acc] = true;
          changed = true;
        }
      }
    });
    refs.props.forEach(function (p) {
      if (!used[p]) {
        used[p] = true;
        changed = true;
      }
    });
    refs.wild.forEach(function (w) {
      wild.push(w);
      changed = true;
    });
  }

  function isNeeded(key) {
    var w;
    if (needed[key]) {
      return true;
    }
    for (w = 0; w < wild.length; w++) {
      if (key === wild[w] || key.indexOf(wild[w] + '.') === 0) {
        return true;
      }
    }
    return false;
  }

  function wants(info) {
    switch (info.kind) {
      case 'root':
        return true;
      case 'def':
        return isNeeded(info.key);
      case 'attach':
        return isNeeded(info.owner);
      default:
        return (info.key !== null && needed[info.key]) || ((isNeeded(info.owner) ||
          !!(provided && provided[info.owner])) && !!used[info.name]);
    }
  }

  function more() {
    var fresh = false;
    (settled ? settled(needed) : []).forEach(function (w) {
      if (!used[w]) {
        used[w] = true;
        fresh = true;
      }
    });
    return fresh;
  }

  addRefs(roots);
  while (changed || more()) {
    changed = false;
    for (i = 0; i < infos.length; i++) {
      if (!kept[i] && wants(infos[i])) {
        kept[i] = true;
        addRefs(infos[i].body);
        changed = true;
      }
    }
    // The members of an ES6 class body follow the same rule.
    for (i = 0; i < infos.length; i++) {
      if (kept[i] && infos[i].classNode) {
        infos[i].classNode.members.forEach(function (m) {
          if (!m.reached && (m.key === 'constructor' || used[memberName(m)])) {
            m.reached = true;
            addRefs([m.body]);
            changed = true;
          }
        });
      }
    }
  }
  return {
    body: body.filter(function (stmt, index) { return !!kept[index]; }),
    paths: needed,
    props: used,
    commit: function () {
      infos.forEach(function (info, index) {
        if (kept[index] && info.classNode) {
          info.classNode.members = info.classNode.members.filter(function (m) { return m.reached; });
        }
      });
    }
  };
}

module.exports = {
  shake: shake,
  collectWords: function (nodes) {
    var refs = { paths: [], props: [], wild: [] };
    collect(nodes, refs);
    return refs;
  },
  wordsOf: wordsOf,
  classify: classify
};
