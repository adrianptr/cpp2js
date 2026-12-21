'use strict';

/**
 * Lowering of 64-bit integers (`long long`, extends Lowering.prototype),
 * D-083. A value is an immutable `$i64.Int64` (two 32-bit halves, the bit
 * pattern); signedness is chosen by the operation, from the C++ type.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var Lowering = require('./lower').Lowering;

function intInfo(type) {
  return require('./lower-expr').intInfo(type);
}

/** Whether `type` is a 64-bit integer type. */
Lowering.prototype.isWide = function (type) {
  var info = intInfo(type);
  return !!info && !info.bool && info.bits === 64;
};

/** `$i64.name(args)`. */
Lowering.prototype.wideCall = function (name, args) {
  return J.call(J.member(J.id(this.helper('$i64')), name), args);
};

/** `$i64.name`. */
Lowering.prototype.wideConst = function (name) {
  return J.member(J.id(this.helper('$i64')), name);
};

/** A 64-bit constant from the halves of an `Int64` of the front end. */
Lowering.prototype.wideLiteral = function (value) {
  return J.newExpr(this.wideConst('Int64'), [J.literal(value.hi), J.literal(value.lo)]);
};

/** The 64-bit value of a 32-bit (or narrower) integer expression of type `from`. */
Lowering.prototype.widen = function (js, from) {
  var info = intInfo(from);
  if (info.bool) {
    js = J.unary('+', js);
  }
  return J.newExpr(this.wideConst('Int64'), [info.signed && !info.bool ?
    J.binary('>>', js, J.literal(31)) : J.literal(0), js]);
};

/** Conversion between integer types where at least one is 64-bit. */
Lowering.prototype.convertWide = function (value, from, to) {
  var f = intInfo(from);
  var t = intInfo(to);
  var wideFrom = !f.bool && f.bits === 64;
  var wideTo = !t.bool && t.bits === 64;
  if (t.bool) {
    return J.unary('!', this.wideCall('isZero', [value]));
  }
  if (wideFrom && wideTo) {
    return value;
  }
  if (wideTo) {
    return this.widen(value, from);
  }
  // 64 -> narrower: the low half, then the range of the type.
  return this.wrapInt(J.member(value, 'lo'), t);
};

/** The JavaScript number of a 64-bit value (exact up to 2^53). */
Lowering.prototype.wideToNumber = function (js, from) {
  return this.wideCall('toNumber', [js, J.literal(!T.isUnsigned(from.unqualified || from))]);
};

/** A 64-bit value from a floating-point number (truncated toward zero). */
Lowering.prototype.wideFromNumber = function (js) {
  return this.helperCall('$tolong', [js]);
};

/** A count or index of a 64-bit type as a JavaScript number. */
Lowering.prototype.asNumber = function (js, type) {
  return this.isWide(type) ? J.member(js, 'lo') : js;
};

/** An arithmetic, shift or bitwise operation on 64-bit operands. */
Lowering.prototype.wideArithmetic = function (op, a, b, info, rightType) {
  var signed = info.signed;
  switch (op) {
    case '+':
      return this.wideCall('add', [a, b]);
    case '-':
      return this.wideCall('sub', [a, b]);
    case '*':
      return this.wideCall('mul', [a, b]);
    case '/':
      return this.wideCall(signed ? 'divS' : 'divU', [a, b]);
    case '%':
      return this.wideCall(signed ? 'modS' : 'modU', [a, b]);
    case '&':
      return this.wideCall('and', [a, b]);
    case '|':
      return this.wideCall('or', [a, b]);
    case '^':
      return this.wideCall('xor', [a, b]);
    case '<<':
      return this.wideCall('shl', [a, this.asNumber(b, rightType)]);
    case '>>':
      return this.wideCall(signed ? 'shrS' : 'shrU', [a, this.asNumber(b, rightType)]);
    default:
      this.unsupported('the operator \'' + op + '\' on 64-bit integers', null);
      return a;
  }
};

/** A comparison of two 64-bit values of type `type`. */
Lowering.prototype.wideCompare = function (op, a, b, type) {
  var lt = intInfo(type).signed ? 'ltS' : 'ltU';
  switch (op) {
    case '==':
      return this.wideCall('eq', [a, b]);
    case '!=':
      return J.unary('!', this.wideCall('eq', [a, b]));
    case '<':
      return this.wideCall(lt, [a, b]);
    case '>':
      return this.wideCall(lt, [b, a]);
    case '<=':
      return J.unary('!', this.wideCall(lt, [b, a]));
    default:
      return J.unary('!', this.wideCall(lt, [a, b]));
  }
};
