'use strict';

/**
 * Lowering of lambda expressions (extends Lowering.prototype), D-081.
 *
 * A closure is a JavaScript function, so `f(args)` is a plain call and
 * captures by reference are the lexical variables themselves. Captures by
 * copy are made by an immediately called function whose parameters have the
 * names of the copied variables (each closure owns its copies); a lambda that
 * captures `this` is bound to it.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var Lowering = require('./lower').Lowering;
var recordOfType = require('./lower').recordOfType;
var ptr = require('./lower-ptr');

/** The `operator()` of a closure class. */
function callOperator(closure) {
  var found = null;
  closure.members.forEach(function (m) {
    if (m.kind === 'FunctionDecl' && m.overloadedOperator === '()') {
      found = m;
    }
  });
  return found;
}

/** Whether `fn` is the call operator of a closure class. */
Lowering.prototype.isLambdaCall = function (fn) {
  return !!fn && !!fn.isMethod && !!fn.parent && !!fn.parent.isLambda &&
    fn.overloadedOperator === '()';
};

/** A copy of `js`, a value of `type` (a captured variable). */
Lowering.prototype.copyValue = function (type, js) {
  var t = T.removeReference(type);
  var u = t.unqualified || t;
  var rec = recordOfType(u);
  var special;
  if (T.isArray(u)) {
    return this.copyArray(u, js);
  }
  if (rec && !rec.isLambda) {
    special = require('./lower-class').findSpecial(rec, 'copy');
    this.useMember(special);
    return J.call(J.member(this.newObject(rec), this.methodName(special)), [js]);
  }
  return js;
};

/**
 * The JavaScript value a by-copy capture starts with, in the form the body
 * uses the variable: a box, a cell or the value itself.
 */
Lowering.prototype._captureCopy = function (variable) {
  var ref = this.variableRef(variable);
  var scalarRef = T.isReference(variable.type) && ptr.isScalarType(ptr.referent(variable.type));
  var value;
  if (scalarRef) {
    return this.ptrNew(J.array([this.ptrCall(ref, 'get')]), J.literal(0));
  }
  value = this.isBoxed(variable) ? J.member(ref, J.literal(0), true) : ref;
  value = this.copyValue(variable.type, value);
  return this.isBoxed(variable) ? J.array([value]) : value;
};

Lowering.prototype.lambdaExpr = function (e) {
  var self = this;
  var op = callOperator(e.closure);
  var fn = this._functionBody(op);
  var es6 = this.target === 'es6';
  // ES6: arrow functions see the `this` of the enclosing method, so nothing is bound.
  var inner = es6 ? J.arrow(fn.params, fn.body) : J.functionExpr(null, fn.params, fn.body);
  var copies = e.captures.filter(function (c) { return !c.byReference; });
  var names = copies.map(function (c) { return self.variableRef(c.variable).name; });
  var values = function () {
    return copies.map(function (c) { return self._captureCopy(c.variable); });
  };
  var iife;
  if (e.capturesThis && !es6) {
    inner = J.call(J.member(inner, 'bind'), [J.thisExpr()]);
  }
  if (!copies.length) {
    return inner;
  }
  if (es6) {
    return J.call(J.arrow(names, J.block([J.returnStmt(inner)])), values());
  }
  iife = J.functionExpr(null, names, J.block([J.returnStmt(inner)]));
  if (e.capturesThis) {
    return J.call(J.member(iife, 'call'), [J.thisExpr()].concat(values()));
  }
  return J.call(iife, values());
};

/** `f(args)` where `f` is a closure: `object` is the closure expression. */
Lowering.prototype.closureCall = function (fn, object, argNodes) {
  var self = this;
  return J.call(object, argNodes.map(function (a, i) {
    return self.argument(a, fn.type.params[i]);
  }));
};

module.exports = { callOperator: callOperator };
