'use strict';

/**
 * Exceptions: `throw` and the exception declaration of handlers (C++11 15),
 * extends Sema.prototype (D-112).
 *
 * A thrown object travels with the names of its static type and of all its
 * base classes; a handler tests the name of its declared type. The handler's
 * variable is copy-initialized from a `CatchValueExpr`, which lowering reads
 * from the caught exception.
 */

var T = require('./types');
var Sema = require('./sema').Sema;

/** The type names a handler of any of them accepts: the class and its bases. */
function exceptionKeys(type, out) {
  var keys = out || [];
  var key = T.typeToString(type.unqualified || type);
  var decl;
  if (keys.indexOf(key) === -1) {
    keys.push(key);
  }
  if (T.isRecord(type)) {
    decl = type.decl;
    (decl.bases || []).forEach(function (b) {
      exceptionKeys(b.type, keys);
    });
  }
  return keys;
}

/** `throw expr` or `throw` (rethrow the exception being handled). */
Sema.prototype.actOnThrow = function (expr, range) {
  var operand;
  var type;
  this.usesExceptions = true;
  if (!expr) {
    return this._expr('ThrowExpr', range, { operand: null, keys: null }, this.types.builtin('void'),
      'prvalue');
  }
  type = expr.type;
  if (T.isRecord(type) && expr.valueCategory === 'lvalue') {
    // The exception object is a copy.
    operand = this.construct(type.unqualified, [expr], 'direct', range);
  } else if (T.isRecord(type)) {
    operand = expr;
  } else {
    operand = this.rvalue(expr);
  }
  if (!operand) {
    return null;
  }
  return this._expr('ThrowExpr', range, { operand: operand, keys: exceptionKeys(operand.type) },
    this.types.builtin('void'), 'prvalue');
};

/**
 * The declaration of a handler: sets `handler.type`, `handler.key` and, if the
 * exception is named, `handler.variable` initialized from the caught object.
 */
Sema.prototype.actOnHandlerParameter = function (handler, spec, declarator, tryNode) {
  var type = this.typeFromDeclarator(this.typeFromSpecifiers(spec), declarator);
  var referee;
  var category;
  var value;
  if (!type) {
    return;
  }
  referee = T.removeReference(type);
  handler.type = type;
  handler.key = T.typeToString(referee.unqualified || referee);
  if (!declarator.name) {
    return;
  }
  handler.variable = this.actOnDeclarator(spec, declarator);
  if (!handler.variable || handler.variable.kind !== 'VarDecl') {
    return;
  }
  category = type.kind === T.TypeKind.LVALUE_REF && !referee.isConst ? 'lvalue' :
    T.isRecord(referee) ? 'xvalue' : 'prvalue';
  value = this._expr('CatchValueExpr', handler.range, { handler: handler },
    referee.unqualified || referee, category);
  this.actOnVariableInit(handler.variable, value, 'copy');
};

module.exports = {
  exceptionKeys: exceptionKeys
};
