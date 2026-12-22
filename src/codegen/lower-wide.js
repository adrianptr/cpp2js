'use strict';

/**
 * Lowering of 64-bit integers (`long long`, extends Lowering.prototype),
 * D-083. A value is an immutable `$i64.Int64` (two 32-bit halves, the bit
 * pattern); signedness is chosen by the operation, from the C++ type.
 *
 * On the ES6 target a value is a BigInt instead, always held in the range of
 * its C++ type (`BigInt.asIntN(64, ...)` or `asUintN`), so the native
 * operators give the C++ results.
 */

var J = require('./js-ast');
var I = require('../util/int64');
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

/** Whether 64-bit values are BigInts (the ES6 target). */
Lowering.prototype.isBig = function () {
  return this.target === 'es6';
};

/** `BigInt.asIntN(64, js)` or `asUintN` (BigInt mode): `js` in the range of the type. */
Lowering.prototype.wrapBig = function (js, signed) {
  return J.call(J.member(J.id('BigInt'), signed ? 'asIntN' : 'asUintN'), [J.literal(64), js]);
};

/** A BigInt shift count from `js`, a count of type `type`. */
Lowering.prototype.bigCount = function (js, type) {
  if (this.isWide(type)) {
    return js;
  }
  if (js.type === 'Literal' && typeof js.value === 'number' && js.value >= 0) {
    return J.bigint(String(js.value));
  }
  return J.call(J.id('BigInt'), [js]);
};

/**
 * `$i64.name(args)`; in BigInt mode the same operation by native operators.
 * `signed` tells the range results wrap to (operations that depend on it).
 */
Lowering.prototype.wideCall = function (name, args, signed) {
  var a = args[0];
  var b = args[1];
  var self = this;
  var wrap = function (js) { return self.wrapBig(js, signed); };
  if (!this.isBig()) {
    return J.call(J.member(J.id(this.helper('$i64')), name), args);
  }
  switch (name) {
    case 'add':
      return wrap(J.binary('+', a, b));
    case 'sub':
      return wrap(J.binary('-', a, b));
    case 'mul':
      return wrap(J.binary('*', a, b));
    case 'divS':
      return wrap(J.binary('/', a, b));
    case 'divU':
      return J.binary('/', a, b);
    case 'modS':
    case 'modU':
      return J.binary('%', a, b);
    case 'and':
      return J.binary('&', a, b);
    case 'or':
      return J.binary('|', a, b);
    case 'xor':
      return J.binary('^', a, b);
    case 'shl':
      return wrap(J.binary('<<', a, b));
    case 'shrS':
    case 'shrU':
      return J.binary('>>', a, b);
    case 'neg':
      return wrap(J.unary('-', a));
    case 'not':
      return signed ? J.unary('~', a) : wrap(J.unary('~', a));
    case 'isZero':
      return J.binary('===', a, J.bigint('0'));
    case 'eq':
      return J.binary('===', a, b);
    case 'ltS':
    case 'ltU':
      return J.binary('<', a, b);
    default:
      throw new Error('Unknown 64-bit operation ' + name);
  }
};

/** `$i64.name` (`ZERO`, `ONE`, `Int64`). */
Lowering.prototype.wideConst = function (name) {
  if (this.isBig()) {
    return J.bigint(name === 'ONE' ? '1' : '0');
  }
  return J.member(J.id(this.helper('$i64')), name);
};

/** A 64-bit constant from the halves of an `Int64` of the front end. */
Lowering.prototype.wideLiteral = function (value, type) {
  var signed;
  var digits;
  if (this.isBig()) {
    signed = !T.isUnsigned(type);
    digits = I.toString(value, signed);
    return digits.charAt(0) === '-' ? J.unary('-', J.bigint(digits.slice(1))) : J.bigint(digits);
  }
  return J.newExpr(J.member(J.id(this.helper('$i64')), 'Int64'),
    [J.literal(value.hi), J.literal(value.lo)]);
};

/** The 64-bit value, of integer type `to`, of a narrower integer expression of type `from`. */
Lowering.prototype.widen = function (js, from, to) {
  var info = intInfo(from);
  var target = intInfo(to);
  var value;
  if (this.isBig()) {
    if (js.type === 'Literal' && typeof js.value === 'number' && js.value >= 0 &&
        js.value % 1 === 0) {
      return J.bigint(String(js.value));
    }
    value = J.call(J.id('BigInt'), [js]);
    // A negative value converted to an unsigned type wraps around.
    return info.signed && !info.bool && !target.signed ? this.wrapBig(value, false) : value;
  }
  if (info.bool) {
    js = J.unary('+', js);
  }
  return J.newExpr(J.member(J.id(this.helper('$i64')), 'Int64'), [info.signed && !info.bool ?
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
    // Same bits; BigInt values change range with the signedness.
    return this.isBig() && f.signed !== t.signed ? this.wrapBig(value, t.signed) : value;
  }
  if (wideTo) {
    return this.widen(value, from, to);
  }
  // 64 -> narrower: the low half, then the range of the type.
  return this.wrapInt(this.isBig() ? J.call(J.id('Number'), [this.wrapBigBits(value, 32)]) :
    J.member(value, 'lo'), t);
};

/** `BigInt.asIntN(bits, js)`. */
Lowering.prototype.wrapBigBits = function (js, bits) {
  return J.call(J.member(J.id('BigInt'), 'asIntN'), [J.literal(bits), js]);
};

/** The JavaScript number of a 64-bit value (exact up to 2^53). */
Lowering.prototype.wideToNumber = function (js, from) {
  if (this.isBig()) {
    return J.call(J.id('Number'), [js]);
  }
  return this.wideCall('toNumber', [js, J.literal(!T.isUnsigned(from.unqualified || from))]);
};

/** A 64-bit value of type `type` from a floating-point number (truncated toward zero). */
Lowering.prototype.wideFromNumber = function (js, type) {
  if (this.isBig()) {
    return this.wrapBig(this.helperCall('$tobig', [js]), !T.isUnsigned(type));
  }
  return this.helperCall('$tolong', [js]);
};

/** A count or index of a 64-bit type as a JavaScript number. */
Lowering.prototype.asNumber = function (js, type) {
  if (!this.isWide(type)) {
    return js;
  }
  return this.isBig() ? J.call(J.id('Number'), [js]) : J.member(js, 'lo');
};

/** An arithmetic, shift or bitwise operation on 64-bit operands. */
Lowering.prototype.wideArithmetic = function (op, a, b, info, rightType) {
  var signed = info.signed;
  var count = function (self) {
    return self.isBig() ? self.bigCount(b, rightType) : self.asNumber(b, rightType);
  };
  switch (op) {
    case '+':
      return this.wideCall('add', [a, b], signed);
    case '-':
      return this.wideCall('sub', [a, b], signed);
    case '*':
      return this.wideCall('mul', [a, b], signed);
    case '/':
      return this.wideCall(signed ? 'divS' : 'divU', [a, b], signed);
    case '%':
      return this.wideCall(signed ? 'modS' : 'modU', [a, b], signed);
    case '&':
      return this.wideCall('and', [a, b], signed);
    case '|':
      return this.wideCall('or', [a, b], signed);
    case '^':
      return this.wideCall('xor', [a, b], signed);
    case '<<':
      return this.wideCall('shl', [a, count(this)], signed);
    case '>>':
      return this.wideCall(signed ? 'shrS' : 'shrU', [a, count(this)], signed);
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
