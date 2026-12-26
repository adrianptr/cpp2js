'use strict';

/**
 * Lowering of expressions (extends Lowering.prototype), D-074.
 *
 * Numeric semantics follow D-016: integers of at most 32 bits are
 * JavaScript numbers kept in the range of their type (`| 0` for signed
 * 32-bit values, `>>> 0` for unsigned ones, sign extension or masks for
 * `char` and `short`), multiplication uses `Math.imul`, division truncates
 * toward zero; `bool` is a JavaScript boolean; `float` results are
 * rounded with `Math.fround`.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var I = require('../util/int64');
var fround = require('../util/fround').fround;
var Lowering = require('./lower').Lowering;
var recordOfType = require('./lower').recordOfType;
var cls = require('./lower-class');
var ptr = require('./lower-ptr');
var isHandle = require('./lower').isHandle;
var jsClassOf = require('./lower').jsClassOf;

function unqual(type) {
  return type && (type.unqualified || type);
}

/** The expression under parentheses. */
function unparen(e) {
  while (e && e.kind === 'ParenExpr') {
    e = e.expr;
  }
  return e;
}

/**
 * Integer representation of a type: `{bits, signed}`, `{bool: true}`, or
 * null for non-integers. Enumerations use their underlying type.
 */
function intInfo(type) {
  var t = type && (type.unqualified || type);
  if (!t) {
    return null;
  }
  if (T.isEnum(t)) {
    t = t.decl.underlyingType || null;
    if (!t) {
      return { bits: 32, signed: true };
    }
    t = t.unqualified || t;
  }
  if (T.isBool(t)) {
    return { bool: true, bits: 1, signed: false };
  }
  if (!T.isIntegral(t)) {
    return null;
  }
  return { bits: T.sizeOf(t) * 8, signed: !T.isUnsigned(t) };
}

/** Whether every value of `from` is a value of `to`. */
function fitsIn(from, to) {
  if (from.bool) {
    return true;
  }
  if (from.signed === to.signed) {
    return from.bits <= to.bits;
  }
  return !from.signed && to.signed && from.bits < to.bits;
}

function isFloat(type) {
  var t = type && (type.unqualified || type);
  return !!t && t.kind === T.TypeKind.BUILTIN && t.name === 'float';
}

/** `e | 0`, `e >>> 0`, `e << 24 >> 24`, `e & 255`... */
Lowering.prototype.wrapInt = function (e, info) {
  if (info.bits === 32) {
    return J.binary(info.signed ? '|' : '>>>', e, J.literal(0));
  }
  if (info.signed) {
    return J.binary('>>', J.binary('<<', e, J.literal(32 - info.bits)),
      J.literal(32 - info.bits));
  }
  return J.binary('&', e, J.literal(Math.pow(2, info.bits) - 1));
};

/**
 * `value`, already of the declared type of a bit-field, reduced to the field's width: the
 * stored value keeps only its low bits, sign-extended for a signed field.
 */
Lowering.prototype.truncateBits = function (value, field) {
  var info = intInfo(field.type);
  var type = field.type.unqualified || field.type;
  var width = field.width;
  var signed;
  if (info.bool) {
    return value;
  }
  if (width >= info.bits) {
    // Only `++` and `--` leave the range of the type here.
    return info.bits > 32 ? value : this.wrapInt(value, info);
  }
  signed = info.signed;
  if (T.isEnum(type)) {
    // An enumeration without negative enumerators is read back as unsigned, as GCC does.
    signed = (type.decl.enumerators || []).some(function (en) {
      return I.toNumber(en.value, true) < 0;
    });
  }
  if (info.bits > 32) {
    if (this.isBig()) {
      return J.call(J.member(J.id('BigInt'), signed ? 'asIntN' : 'asUintN'),
        [J.literal(width), value]);
    }
    return this.wideCall(signed ? 'shrS' : 'shrU', [this.wideCall('shl',
      [value, J.literal(64 - width)], info.signed), J.literal(64 - width)], info.signed);
  }
  return this.wrapInt(value, { bits: width, signed: signed });
};

Lowering.prototype.imul = function (a, b) {
  return J.call(this.target === 'es6' ? J.member(J.id('Math'), 'imul') :
    J.id(this.helper('$imul')), [a, b]);
};

Lowering.prototype.fround = function (e) {
  return J.call(this.target === 'es6' ? J.member(J.id('Math'), 'fround') :
    J.id(this.helper('$fround')), [e]);
};

/** `!e`, simplified for comparisons. */
Lowering.prototype.not = function (e) {
  var inverse = { '===': '!==', '!==': '===', '==': '!=', '!=': '==' };
  if (e.type === 'BinaryExpression' && inverse[e.operator]) {
    return J.binary(inverse[e.operator], e.left, e.right);
  }
  if (e.type === 'UnaryExpression' && e.operator === '!') {
    return e.argument;
  }
  return J.unary('!', e);
};

/** Checks that a type can be handled by this step of code generation. */
Lowering.prototype._checkType = function (type, range) {
  var t = type && (type.unqualified || type);
  if (!t || T.isVoid(t)) {
    return true;
  }
  return true;
};

/** An expression whose value is not used (statement, for increment). */
Lowering.prototype.exprForEffect = function (e) {
  var core = unparen(e);
  if (core && core.kind === 'UnaryExpr' && (core.operator === '++' ||
      core.operator === '--') && core.isPostfix && !core.function) {
    // `x++;` needs no copy of the old value.
    return this._incDec(core, true);
  }
  if (core && core.kind === 'CastExpr' && core.conversion === 'ToVoid') {
    return this.exprForEffect(core.operand);
  }
  if (core && core.kind === 'BinaryExpr' && core.operator === ',') {
    return J.sequence([this.exprForEffect(core.left), this.exprForEffect(core.right)]);
  }
  return this.temporaryObject(e, this.expr(e));
};

/**
 * Lowers a full-expression (C++11 1.9/10). The class temporaries created inside it are
 * destroyed, in reverse order, when its evaluation ends: `(t = expr, t1.$dtor(), t)`.
 *
 * @param {function(): Object} produce Lowers the expression.
 * @param {boolean} hasValue Whether the value is used.
 */
Lowering.prototype.fullExpression = function (produce, hasValue) {
  var saved = this.pending;
  var savedConditional = this.conditional;
  var list = [];
  var js;
  var self = this;
  var steps;
  var holder;
  if (!this.fn) {
    return produce();
  }
  this.pending = list;
  this.conditional = 0;
  try {
    js = produce();
  } finally {
    this.pending = saved;
    this.conditional = savedConditional;
  }
  if (!list.length) {
    return js;
  }
  steps = list.slice().reverse().map(function (t) {
    var call = t.array ? self.helperCall('$dtorArray', [J.id(t.name)]) :
      J.call(J.member(J.id(t.name), self.methodName(t.rec.destructor)), []);
    return t.guarded ? J.binary('&&', J.id(t.name), J.sequence([call,
      J.assign(J.id(t.name), J.literal(null))])) : call;
  });
  if (!hasValue) {
    return J.sequence([js].concat(steps));
  }
  holder = this.fn.temp();
  return J.sequence([J.assign(J.id(holder), js)].concat(steps, [J.id(holder)]));
};

/** A condition: a full-expression whose value is used. */
Lowering.prototype.condition = function (e) {
  var self = this;
  return this.fullExpression(function () { return self.expr(e); }, true);
};

/**
 * An expression yielding a class temporary that must outlive its use (the object of
 * a member call, a bound reference): it is kept in a variable of the function and destroyed
 * at the end of the full-expression.
 */
Lowering.prototype.temporaryObject = function (e, js) {
  var core = unparen(e);
  var rec;
  var name;
  // Binding a reference to a class prvalue goes through a no-op cast.
  while (core && core.kind === 'CastExpr' && core.conversion === 'NoOp' &&
      core.valueCategory !== 'lvalue') {
    core = unparen(core.operand);
  }
  if (!this.pending || !this.fn || !core || core.valueCategory !== 'prvalue' ||
      (core.kind !== 'CallExpr' && core.kind !== 'ConstructExpr')) {
    return js;
  }
  rec = recordOfType(core.type);
  if (!rec || !cls.needsDestructor(rec)) {
    return js;
  }
  name = this.fn.temp();
  this.useMember(rec.destructor);
  this.pending.push({ name: name, rec: rec, guarded: this.conditional > 0 });
  return J.assign(J.id(name), js);
};

/**
 * Lowers an expression. Lvalues give an assignable JavaScript expression
 * (identifier or member); prvalues give their value.
 */
Lowering.prototype.expr = function (e) {
  var conditional = !!e && (e.kind === 'ConditionalExpr' || (e.kind === 'BinaryExpr' &&
    (e.operator === '&&' || e.operator === '||')));
  if (!conditional) {
    return this._expr(e);
  }
  // Temporaries created in a branch that may not run are destroyed only if they exist.
  this.conditional++;
  try {
    return this._expr(e);
  } finally {
    this.conditional--;
  }
};

Lowering.prototype._expr = function (e) {
  if (!e) {
    return J.literal(null);
  }
  switch (e.kind) {
    case 'ParenExpr':
      return this.expr(e.expr);
    case 'ThrowExpr':
      // `throw;` passes the caught exception on; `throw v;` wraps the value with its type names.
      if (!e.operand) {
        return J.call(J.id(this.helper('$throw')), [J.id(this._handlerNames[this._handlerNames.length - 1] ||
          '$e')]);
      }
      return J.call(J.id(this.helper('$throw')), [this.expr(e.operand),
        J.array(e.keys.map(function (k) { return J.literal(k); }))]);
    case 'CatchValueExpr':
      return J.member(J.id(e.handler.jsName), 'v');
    case 'IntegerLiteral':
      if (this.isWide(e.type)) {
        return this.wideLiteral(e.value, e.type);
      }
      return J.literal(I.toNumber(e.value, !T.isUnsigned(e.type)));
    case 'CharLiteral':
      return J.literal(typeof e.value === 'number' ? e.value : I.toNumber(e.value,
        !T.isUnsigned(e.type)));
    case 'FloatLiteral':
      return J.literal(isFloat(e.type) ? fround(e.value) : e.value);
    case 'BoolLiteral':
      return J.literal(!!e.value);
    case 'NullptrLiteral':
      return J.literal(null);
    case 'StringLiteral':
      return J.literal(decodeString(e));
    case 'DeclRefExpr':
      return this._declRef(e);
    case 'CastExpr':
      return this._cast(e);
    case 'BinaryExpr':
      return this._binaryExpr(e);
    case 'UnaryExpr':
      return this._unaryExpr(e);
    case 'ConditionalExpr':
      if (e.valueCategory === 'lvalue' && ptr.isScalarType(e.type)) {
        return this.getValue(e);
      }
      return J.conditional(this.expr(e.condition), this.expr(e.then), this.expr(e.otherwise));
    case 'CallExpr':
      return this.returnsScalarReference(e) ? this.getValue(e) : this._call(e);
    case 'SizeofExpr':
      return J.literal(typeof e.value === 'number' ? e.value : I.toNumber(e.value, false));
    case 'DefaultArgExpr':
      return this.expr(e.param.defaultArg);
    case 'ThisExpr':
      return isHandle(e.type) ? J.thisExpr() : this.ptrObject(J.thisExpr());
    case 'MemberExpr':
      return this._memberExpr(e);
    case 'MemberPointerExpr':
      return this._memberPointerConstant(e);
    case 'MemberPtrAccessExpr':
      return this._memberPtrAccess(e);
    case 'ConstructExpr':
      return this._constructExpr(e);
    case 'NewExpr':
      return this._newExpr(e);
    case 'DeleteExpr':
      return this._deleteExpr(e);
    case 'InitListExpr':
      return this.initListValue(e);
    case 'LambdaExpr':
      return this.lambdaExpr(e);
    case 'JsExpr':
      return this.jsExpression(e);
    case 'SubscriptExpr':
      return this.getValue(e);
    default:
      this.unsupported(describeKind(e.kind), e.range);
      return J.literal(null);
  }
};

var KIND_NAMES = {

};

function describeKind(kind) {
  return KIND_NAMES[kind] || 'expressions of kind ' + kind;
}

/** UTF-8 units of a narrow string literal -> JavaScript string (D-044). */
function decodeString(lit) {
  var units = lit.units || [];
  var out = '';
  var i = 0;
  var u;
  var code;
  var extra;
  if (lit.encoding && lit.encoding !== 'narrow' && lit.encoding !== 'utf8') {
    // Wide literals already hold code points or code units.
    return units.map(function (c) { return String.fromCharCode(c); }).join('');
  }
  while (i < units.length) {
    u = units[i++];
    if (u < 0x80) {
      out += String.fromCharCode(u);
      continue;
    }
    extra = u >= 0xf0 ? 3 : u >= 0xe0 ? 2 : u >= 0xc0 ? 1 : 0;
    code = extra === 3 ? u & 7 : extra === 2 ? u & 15 : extra === 1 ? u & 31 : u;
    while (extra-- > 0 && i < units.length) {
      code = code * 64 + (units[i++] & 63);
    }
    if (code > 0xffff) {
      code -= 0x10000;
      out += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 1023));
    } else {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

Lowering.prototype._declRef = function (e) {
  var d = e.decl;
  switch (d.kind) {
    case 'VarDecl':
    case 'ParamDecl':
      this._checkType(T.removeReference(d.type), e.range);
      return ptr.isScalarType(T.removeReference(d.type)) ? this.getValue(e) : this.variableRef(d);
    case 'FunctionDecl':
      if (d.isMethod) {
        return d.isStatic ? this.staticMemberRef(d) :
          J.member(J.thisExpr(), this.methodName(d));
      }
      return this.functionRef(d);
    case 'EnumeratorDecl':
      return J.literal(I.toNumber(d.value, !T.isUnsigned(d.type) &&
        !(intInfo(d.type) && !intInfo(d.type).signed)));
    default:
      this.unsupported('references to ' + d.kind, e.range);
      return J.literal(null);
  }
};

// ---------------------------------------------------------------------------
// Conversions.

Lowering.prototype._cast = function (e) {
  var from = e.operand.type;
  var to = e.type;
  var operand;
  switch (e.conversion) {
    case 'MaterializeTemporary':
      return this.temporaryObject(e.operand, this.expr(e.operand));
    case 'DerivedToBase':
    case 'BaseToDerived':
      return this.classCast(e);
    case 'LValueToRValue':
    case 'NoOp':
      return this.expr(e.operand);
    case 'FunctionToPointerDecay':
      return this.ptrObject(this.expr(e.operand));
    case 'ArrayToPointerDecay':
      return this.ptrNew(this.expr(e.operand), J.literal(0));
    case 'Dynamic':
      return this._dynamicCast(e);
    case 'BitCast':
      if (this._allocationCall(e.operand, to)) {
        return this._typedAllocation(e, unqual(to).pointee);
      }
      if (T.isPointer(unqual(from)) && T.isPointer(unqual(to)) &&
          (T.isVoid(unqual(unqual(from).pointee)) || T.isVoid(unqual(unqual(to).pointee)) ||
          (recordOfType(unqual(from).pointee) && recordOfType(unqual(to).pointee)) ||
          (ptr.isCharLike(unqual(from).pointee) && ptr.isCharLike(unqual(to).pointee)))) {
        return this.expr(e.operand);
      }
      this.unsupported('this reinterpretation of a pointer', e.range);
      return this.expr(e.operand);
    case 'ToVoid':
      return J.unary('void', this.expr(e.operand));
    case 'NullToPointer':
      // The operand is a null pointer constant: no side effects.
      return this.isDataPointer(to) ? this.nil() : J.literal(null);
    case 'IntegralCast':
      return this.convertInt(this.expr(e.operand), from, to);
    case 'IntegralToBoolean':
    case 'FloatingToBoolean':
      operand = this.expr(e.operand);
      if (this.isWide(from)) {
        return J.unary('!', this.wideCall('isZero', [operand]));
      }
      return intInfo(from) && intInfo(from).bool ? operand :
        J.binary('!==', operand, J.literal(0));
    case 'MemberPointerBaseToDerived':
      operand = this.classAdjustment(to.cls.decl, from.cls.decl);
      return operand ? this.helperCall('$mcast', [this.expr(e.operand), J.array(
        operand.down.map(function (n) { return J.literal(n); }))]) : this.expr(e.operand);
    case 'PointerToBoolean':
      if (T.isMemberPointer(unqual(from))) {
        return J.binary('!==', this.expr(e.operand), J.literal(null));
      }
      if (isHandle(from)) {
        return J.unary('!', J.unary('!', this.expr(e.operand)));
      }
      return J.binary('!==', this.isDataPointer(from) ? J.member(this.expr(e.operand), 'a') :
        this.expr(e.operand), J.literal(null));
    case 'IntegralToFloating':
      operand = this.expr(e.operand);
      if (this.isWide(from)) {
        operand = this.wideToNumber(operand, from);
      } else if (intInfo(from).bool) {
        operand = J.unary('+', operand);
      }
      return isFloat(to) ? this.fround(operand) : operand;
    case 'FloatingToIntegral':
      operand = this.expr(e.operand);
      if (this.isWide(to)) {
        return this.wideFromNumber(operand, to);
      }
      if (intInfo(to).bool) {
        return J.binary('!==', operand, J.literal(0));
      }
      // Truncation toward zero, then the range of the type.
      return intInfo(to).bits === 32 ? this.wrapInt(operand, intInfo(to)) :
        this.wrapInt(J.binary('|', operand, J.literal(0)), intInfo(to));
    case 'FloatingCast':
      operand = this.expr(e.operand);
      return isFloat(to) && !isFloat(from) ? this.fround(operand) : operand;
    default:
      this.unsupported('conversions of kind ' + e.conversion, e.range);
      return this.expr(e.operand);
  }
};

/** Converts an integer value of type `from` to type `to`. */
Lowering.prototype.convertInt = function (value, from, to) {
  var f = intInfo(from);
  var t = intInfo(to);
  if (!f || !t) {
    return value;
  }
  if ((!t.bool && t.bits > 32) || (!f.bool && f.bits > 32)) {
    return this.convertWide(value, from, to);
  }
  if (t.bool) {
    return f.bool ? value : J.binary('!==', value, J.literal(0));
  }
  if (f.bool) {
    value = J.unary('+', value);
  }
  return fitsIn(f, t) ? value : this.wrapInt(value, t);
};

// ---------------------------------------------------------------------------
// Operators.

var ARITH = { '+': true, '-': true, '*': true, '/': true, '%': true };
var BITWISE = { '&': true, '|': true, '^': true };
var COMPARE = { '==': '===', '!=': '!==', '<': '<', '>': '>', '<=': '<=', '>=': '>=' };

Lowering.prototype._binaryExpr = function (e) {
  var op = e.operator;
  if (e.function) {
    return this._operatorCall(e.function, [e.left, e.right]);
  }
  if (op === '=') {
    return this._assign(e);
  }
  if (/^(\*|\/|%|\+|-|<<|>>|&|\||\^)=$/.test(op)) {
    return this._compoundAssign(e);
  }
  if (op === ',') {
    return J.sequence([this.exprForEffect(e.left), this.expr(e.right)]);
  }
  if (op === '&&' || op === '||') {
    return J.binary(op, this.expr(e.left), this.expr(e.right));
  }
  if (COMPARE[op] && this.isWide(e.left.type)) {
    return this.wideCompare(op, this.expr(e.left), this.expr(e.right), e.left.type);
  }
  if (COMPARE[op] && T.isMemberPointer(unqual(e.left.type))) {
    return op === '==' ? this.helperCall('$meq', [this.expr(e.left), this.expr(e.right)]) :
      J.unary('!', this.helperCall('$meq', [this.expr(e.left), this.expr(e.right)]));
  }
  if (COMPARE[op]) {
    if (T.isPointer(unqual(e.left.type)) || T.isPointer(unqual(e.right.type))) {
      return this.pointerComparison(e, COMPARE);
    }
    return J.binary(COMPARE[op], this.expr(e.left), this.expr(e.right));
  }
  if (T.isPointer(unqual(e.left.type)) || T.isPointer(unqual(e.right.type))) {
    return this.pointerArithmetic(e);
  }
  return this.arithmetic(op, this.expr(e.left), this.expr(e.right), e.type, e.range,
    e.right.type);
};

/**
 * Arithmetic, shift or bitwise operation on operands already converted to
 * `type` (the computation type).
 */
Lowering.prototype.arithmetic = function (op, a, b, type, range, rightType) {
  var info = intInfo(type);
  var value;
  if (!info) {
    // Floating point: JavaScript arithmetic, rounded for float.
    value = J.binary(op, a, b);
    return isFloat(type) ? this.fround(value) : value;
  }
  if (info.bits > 32) {
    return this.wideArithmetic(op, a, b, info, rightType);
  }
  if (op === '*') {
    value = this.imul(a, b);
    return info.signed ? value : J.binary('>>>', value, J.literal(0));
  }
  if (op === '<<') {
    return info.signed ? J.binary('<<', a, b) : J.binary('>>>', J.binary('<<', a, b),
      J.literal(0));
  }
  if (op === '>>') {
    return J.binary(info.signed ? '>>' : '>>>', a, b);
  }
  if (BITWISE[op]) {
    value = J.binary(op, a, b);
    return info.signed ? value : J.binary('>>>', value, J.literal(0));
  }
  if (op === '%' && !info.signed) {
    return J.binary('%', a, b);
  }
  if (ARITH[op]) {
    return this.wrapInt(J.binary(op, a, b), info);
  }
  this.unsupported('the operator \'' + op + '\'', range);
  return J.literal(0);
};

Lowering.prototype._assign = function (e) {
  var pl;
  if (!this._checkType(e.left.type, e.range)) {
    return J.literal(null);
  }
  pl = this.place(e.left);
  return this.afterPlace(pl, this.setPlace(pl, this.expr(e.right)));
};

/**
 * `x op= y`: computed in the computation type, then converted back to the
 * type of `x` (C++11 5.17/7).
 */
Lowering.prototype._compoundAssign = function (e) {
  var op = e.operator.slice(0, -1);
  var pl;
  var lhsType = e.left.type;
  var compType = e.computationType || e.type;
  var current;
  var value;
  if (!this._checkType(lhsType, e.range)) {
    return J.literal(null);
  }
  pl = this.dup(this.place(e.left));
  current = this.getPlace(pl);
  if (T.isPointer(unqual(lhsType))) {
    value = this.padd(current, op === '-' ? J.unary('-', this.expr(e.right)) :
      this.expr(e.right));
    return this.afterPlace(pl, this.setPlace(pl, value));
  }
  if (intInfo(lhsType) && intInfo(compType)) {
    current = this.convertInt(current, lhsType, compType);
  } else if (intInfo(lhsType) && !intInfo(compType)) {
    current = intInfo(lhsType).bool ? J.unary('+', current) : this.isWide(lhsType) ?
      this.wideToNumber(current, lhsType) : current;
  }
  value = this.arithmetic(op, current, this._compoundOperand(e.right, compType, op), compType,
    e.range, e.right.type);
  if (intInfo(lhsType) && intInfo(compType)) {
    value = this.convertInt(value, compType, lhsType);
  } else if (this.isWide(lhsType)) {
    value = this.wideFromNumber(value, lhsType);
  } else if (intInfo(lhsType)) {
    // Floating computation stored into an integer: truncation.
    value = intInfo(lhsType).bool ? J.binary('!==', value, J.literal(0)) :
      this.wrapInt(intInfo(lhsType).bits === 32 ? value : J.binary('|', value, J.literal(0)),
        intInfo(lhsType));
  } else if (isFloat(lhsType) && !isFloat(compType)) {
    value = this.fround(value);
  }
  return this.afterPlace(pl, this.setPlace(pl, value));
};

/** The right operand of `x op= y`, in the computation type (shift counts as they are). */
Lowering.prototype._compoundOperand = function (right, compType, op) {
  var value = this.expr(right);
  if (op === '<<' || op === '>>') {
    return value;
  }
  if (this.isWide(compType) && intInfo(right.type)) {
    return this.convertInt(value, right.type, compType);
  }
  return !this.isWide(compType) && this.isWide(right.type) ?
    this.wideToNumber(value, right.type) : value;
};

Lowering.prototype._unaryExpr = function (e) {
  var info;
  var operand;
  if (e.function) {
    return this._operatorCall(e.function, [e.operand], e.isPostfix &&
      (e.operator === '++' || e.operator === '--'));
  }
  switch (e.operator) {
    case '++':
    case '--':
      return this._incDec(e, false);
    case '!':
      return this.not(this.expr(e.operand));
    case '+':
      return this.expr(e.operand);
    case '-':
      operand = this.expr(e.operand);
      info = intInfo(e.type);
      if (!info) {
        return J.unary('-', operand);
      }
      if (info.bits === 64) {
        return this.wideCall('neg', [operand], info.signed);
      }
      return this.wrapInt(J.unary('-', operand), info);
    case '~':
      info = intInfo(e.type);
      if (info && info.bits === 64) {
        return this.wideCall('not', [this.expr(e.operand)], info.signed);
      }
      operand = J.unary('~', this.expr(e.operand));
      return info && !info.signed ? J.binary('>>>', operand, J.literal(0)) : operand;
    case '&':
      if (recordOfType(e.operand.type) && !T.isReference(e.operand.type) &&
          unparen(e.operand).kind !== 'SubscriptExpr') {
        // A pointer to a whole class object (an element of an array is a cell).
        return this.ptrObject(this.expr(e.operand));
      }
      if (T.isFunction(unqual(e.operand.type))) {
        return this.ptrObject(this.expr(e.operand));
      }
      return this.address(e.operand);
    case '*':
      return this.getValue(e);
    default:
      this.unsupported('the operator \'' + e.operator + '\'', e.range);
      return J.literal(null);
  }
};

/**
 * `++x`, `x--`... With `discard`, the value is not needed. The old value
 * of an integer is recomputed from the new one (`(x = x + 1 | 0) - 1 | 0`
 * wraps back exactly); other types use a temporary.
 */
Lowering.prototype._incDec = function (e, discard) {
  var type = e.operand.type;
  var info = intInfo(type);
  var delta = e.operator === '++' ? '+' : '-';
  var back = e.operator === '++' ? '-' : '+';
  var pl;
  var target;
  var store;
  var temp;
  var next;
  if (!this._checkType(type, e.range)) {
    return J.literal(null);
  }
  pl = this.dup(this.place(e.operand));
  target = this.getPlace(pl);
  if (T.isPointer(unqual(type))) {
    next = this.padd(target, J.literal(e.operator === '++' ? 1 : -1));
    if (discard || !e.isPostfix) {
      return this.afterPlace(pl, this.setPlace(pl, next));
    }
    temp = this.newTemp();
    return this.afterPlace(pl, J.sequence([J.assign(J.id(temp), target),
      this.setPlace(pl, this.padd(J.id(temp), J.literal(e.operator === '++' ? 1 : -1))),
      J.id(temp)]));
  }
  if (this.isWide(type)) {
    store = this.setPlace(pl, this.wideCall(delta === '+' ? 'add' : 'sub',
      [target, this.wideConst('ONE')], intInfo(type).signed));
    if (discard || !e.isPostfix) {
      return this.afterPlace(pl, store);
    }
    temp = this.newTemp();
    return this.afterPlace(pl, J.sequence([J.assign(J.id(temp), target),
      this.setPlace(pl, this.wideCall(delta === '+' ? 'add' : 'sub',
        [J.id(temp), this.wideConst('ONE')], intInfo(type).signed)), J.id(temp)]));
  }
  if (info && info.bool) {
    // `++b` sets true (deprecated); `--b` is ill-formed.
    store = this.setPlace(pl, J.literal(true));
    return this.afterPlace(pl, discard || !e.isPostfix ? store :
      J.sequence([J.assign(J.id(temp = this.newTemp()), target), store, J.id(temp)]));
  }
  if (info && !pl.bitField) {
    store = this.setPlace(pl, this.wrapInt(J.binary(delta, target, J.literal(1)), info));
    return this.afterPlace(pl, discard || !e.isPostfix ? store :
      this.wrapInt(J.binary(back, store, J.literal(1)), info));
  }
  store = this.setPlace(pl, isFloat(type) ? this.fround(J.binary(delta, target, J.literal(1))) :
    J.binary(delta, target, J.literal(1)));
  if (discard || !e.isPostfix) {
    return this.afterPlace(pl, store);
  }
  temp = this.newTemp();
  return this.afterPlace(pl, J.sequence([J.assign(J.id(temp), target), store, J.id(temp)]));
};

// ---------------------------------------------------------------------------
// Calls.

Lowering.prototype._call = function (e) {
  var callee = unparen(e.callee);
  var self = this;
  var fnType;
  var args;
  if (callee.kind === 'CastExpr' && callee.conversion === 'FunctionToPointerDecay') {
    callee = unparen(callee.operand);
  }
  if (e['function'] && e['function'].isMethod && callee.kind !== 'MemberExpr' &&
      callee.kind !== 'DeclRefExpr') {
    return this._operatorCall(e['function'], [e.callee].concat(e.args));
  }
  if (e['function'] && e['function'].parent && e['function'].parent.isLambda &&
      e['function'].methodKind === 'conversion' && callee.kind === 'MemberExpr') {
    // A closure without captures converted to a function pointer.
    return this.ptrObject(this.expr(callee.object));
  }
  if (this.isLambdaCall(e['function'])) {
    return this.closureCall(e['function'], callee.kind === 'MemberExpr' &&
      callee.member === e['function'] ? this.expr(callee.object) : this.expr(e.callee),
      e.args);
  }
  fnType = T.isPointer(callee.type) ? callee.type.pointee : callee.type;
  if (fnType && fnType.params) {
    this._checkType(fnType.returnType, e.range);
  }
  if (callee.kind === 'MemberExpr' && callee.member.kind === 'FunctionDecl' && callee.member.parent &&
      callee.member.parent.isJs) {
    return this.jsMethodCall(callee, e);
  }
  if (callee.kind === 'DeclRefExpr' && callee.decl.kind === 'FunctionDecl' && callee.decl.isStatic &&
      callee.decl.parent && callee.decl.parent.isJs) {
    return this.jsMethodCall(callee, e);
  }
  // A foreign function converts its arguments itself (each one is evaluated once).
  if (e['function'] && e['function'].linkage === 'JS') {
    return this.jsCall(e['function'], this.expr(callee), e);
  }
  args = e.args.map(function (a, i) {
    return self.argument(a, fnType && fnType.params && fnType.params[i]);
  });
  if (callee.kind === 'MemberPtrAccessExpr') {
    return this._memberPtrCall(callee, args);
  }
  if (callee.kind === 'MemberExpr' && callee.member.kind === 'FunctionDecl' && !callee.member.isStatic &&
      (callee.isQualified || this._isConstructionCall(callee))) {
    // `Base::f()` is not a virtual call: it names the function of that class.
    return J.call(J.member(J.member(J.member(this.recordRef(callee.member.parent), 'prototype'),
      this.methodName(callee.member)), 'call'), [this.memberObject(callee)].concat(args));
  }
  return J.call(T.isPointer(unqual(callee.type)) ?
    this.ptrCall(this.expr(callee), 'get') : this.expr(callee), args);
};

/**
 * A virtual function called on `this` by a constructor or destructor: the object is then of the class
 * being constructed, not of the derived one (C++11 12.7/4). Only direct calls are seen.
 */
Lowering.prototype._isConstructionCall = function (callee) {
  var fn = this.fn && this.fn.decl;
  var base = callee.object;
  var member = callee.member;
  if (!fn || (fn.methodKind !== 'constructor' && fn.methodKind !== 'destructor') || member.isPure ||
      !(member.isVirtual || (member.overrides && member.overrides.length))) {
    return false;
  }
  while (base && (base.kind === 'ParenExpr' || base.kind === 'CastExpr')) {
    base = base.kind === 'ParenExpr' ? base.operand || base.expr : base.operand;
  }
  return !!base && base.kind === 'ThisExpr';
};

/**
 * Call of an overloaded operator: a member function is called on the first
 * operand, a free function gets every operand. A postfix `++`/`--` passes
 * the dummy `int` argument.
 */
Lowering.prototype._operatorCall = function (fn, operands, postfix) {
  var self = this;
  if (this.isLambdaCall(fn)) {
    return this.closureCall(fn, this.expr(operands[0]), operands.slice(1));
  }
  var offset = fn.isMethod && !fn.isStatic ? 1 : 0;
  var adj;
  var args = operands.map(function (o, i) {
    return i >= offset ? self.argument(o, fn.type.params[i - offset]) :
      (i === 0 ? self.temporaryObject(o, self.expr(o)) : self.expr(o));
  });
  if (postfix) {
    args.push(J.literal(0));
  }
  if (fn.isMethod && !fn.isStatic) {
    adj = this.classAdjustment(recordOfType(operands[0].type), fn.parent);
    return J.call(J.member(adj ? this.adjustObject(args[0], adj) : args[0], this.methodName(fn)),
      args.slice(1));
  }
  return J.call(fn.isMethod ? this.staticMemberRef(fn) : this.functionRef(fn), args);
};

// ---------------------------------------------------------------------------
// Classes: members, construction, new and delete.

Lowering.prototype._memberExpr = function (e) {
  var m = e.member;
  switch (m.kind) {
    case 'FieldDecl':
      if (T.isReference(m.type) && ptr.isScalarType(ptr.referent(m.type))) {
        return this.getValue(e);
      }
      return J.member(this.memberObject(e), m.parent.isJs ? m.jsName || m.name :
        this.names.dataMemberName(m));
    case 'VarDecl':
      return ptr.isScalarType(m.type) ? this.getValue(e) : this.staticMemberRef(m);
    case 'FunctionDecl':
      return m.isStatic ? this.staticMemberRef(m) :
        J.member(this.memberObject(e), this.methodName(m));
    case 'EnumeratorDecl':
      return J.literal(I.toNumber(m.value, true));
    default:
      this.unsupported('members of kind ' + m.kind, e.range);
      return J.literal(null);
  }
};

/** `&C::member`: `{k: 'property', s: []}`; `s` is the path to the subobject added by conversions. */
Lowering.prototype._memberPointerConstant = function (e) {
  var m = e.member;
  var name = m.kind === 'FieldDecl' ? this.names.dataMemberName(m) : this.methodName(m);
  return J.object([J.property('k', J.literal(name)), J.property('s', J.array([]))]);
};

/**
 * The object an `.*` or `->*` expression applies the pointer to, converted to the class of the
 * pointer, and the pointer evaluated once: `[object, pointer, pointerHolder]`.
 */
Lowering.prototype._memberPtrParts = function (e) {
  var js = this.objectOf(e.object, e.isArrow);
  var objType = e.isArrow ? unqual(e.object.type).pointee : T.removeReference(e.object.type);
  var adj = this.classAdjustment(recordOfType(objType), unqual(e.pointer.type).cls.decl);
  var ptr = this.expr(e.pointer);
  var temp;
  if (adj) {
    js = this.adjustObject(js, adj);
  }
  if (ptr.type === 'Identifier') {
    return { object: js, pointer: ptr, key: ptr };
  }
  temp = this.fn ? J.id(this.fn.temp()) : J.id(this.newTemp());
  return { object: js, pointer: J.assign(temp, ptr), key: temp };
};

/** `o.*p` for a data member: `$mobj(o, p)[p.k]`. */
Lowering.prototype._memberPtrAccess = function (e) {
  var parts;
  if (T.isFunction(e.type)) {
    this.unsupported('a pointer to a member function that is not called', e.range);
    return J.literal(null);
  }
  parts = this._memberPtrParts(e);
  return J.member(this.helperCall('$mobj', [parts.object, parts.pointer]),
    J.member(parts.key, 'k'), true);
};

/** `(o.*f)(args)`. */
Lowering.prototype._memberPtrCall = function (callee, args) {
  var parts = this._memberPtrParts(callee);
  return this.helperCall('$mcall', [parts.object, parts.pointer, J.array(args)]);
};

/** `new C().$init(args)`. */
Lowering.prototype._constructExpr = function (e) {
  var rec = recordOfType(e.type);
  var foreign = require('./lower').jsClassOf(e.type);
  if (foreign) {
    return this.jsConstruct(foreign, e);
  }
  var self = this;
  if (rec && rec.isLambda && e.args.length === 1) {
    // Copying a closure shares the function (D-081).
    return this.expr(e.args[0]);
  }
  if (!e.constructorDecl || !rec) {
    this.unsupported('aggregate initialization', e.range);
    return J.literal(null);
  }
  return J.call(J.member(this.newObject(rec), this.methodName(e.constructorDecl)),
    e.args.map(function (a, i) {
      return self.argument(a, e.constructorDecl.type.params[i]);
    }));
};

Lowering.prototype._newExpr = function (e) {
  var self = this;
  var array;
  var temp;
  var js = !e.arraySize && jsClassOf(e.allocatedType);
  var value;
  if (js) {
    value = e.args.length ? this.expr(e.args[0]) : null;
    // `new C` creates the object even when the class declares no constructor.
    return !value || (value.type === 'Literal' && value.value === null) ? J.newExpr(this.jsRef(js), []) : value;
  }
  var rec = !e.arraySize && recordOfType(e.allocatedType);
  if (rec && rec.extendsJs) {
    // The constructor returns the object, which is the pointer itself (D-141).
    if (e.args.length) {
      return this.expr(e.args[0]);
    }
    return J.call(J.member(this.newObject(rec), this.methodName(this._defaultConstructor(rec))), []);
  }
  if (!e.arraySize && recordOfType(e.allocatedType) && e.args.length) {
    // A constructor call, or the initializer list of an aggregate.
    return this.ptrObject(this.expr(e.args[0]));
  }
  if (!e.elements || !e.elements.length) {
    return this.newNonClass(e);
  }
  // `new T[n]{a, b}`: the array with its default values, then the listed elements.
  array = this.newNonClass(e);
  temp = J.id(this.newTemp());
  return J.sequence([J.assign(temp, array)].concat(e.elements.map(function (value, i) {
    return self.ptrCall(temp, 'put', [J.literal(i), self.expr(value)]);
  }), [temp]));
};

/**
 * The `malloc`, `calloc` or `realloc` call of <cstdlib> that a cast to the pointer type `to`
 * types, or null. Characters need no typed memory.
 */
Lowering.prototype._allocationCall = function (operand, to) {
  var call = operand;
  var fn;
  var pointee = T.isPointer(unqual(to)) ? unqual(to).pointee : null;
  while (call && (call.kind === 'ParenExpr' || (call.kind === 'CastExpr' && call.conversion === 'NoOp'))) {
    call = call.operand || call.expr;
  }
  fn = call && call.kind === 'CallExpr' && call['function'];
  if (!pointee || T.isVoid(unqual(pointee)) || ptr.isCharLike(pointee) || !fn ||
      !/^(malloc|calloc|realloc)$/.test(fn.name) || !this.isSystemDecl(fn)) {
    return null;
  }
  if (fn.name === 'realloc') {
    // The array grows as it is written, except that objects would not be constructed.
    if (recordOfType(pointee)) {
      this.unsupported('\'realloc\' of an array of class objects', call.range);
    }
    return null;
  }
  return call;
};

/** `(T *)malloc(bytes)` and `(T *)calloc(n, size)`: an array of as many `T` as fit, at least one. */
Lowering.prototype._typedAllocation = function (e, element) {
  var self = this;
  var call = this._allocationCall(e.operand, e.type);
  var args = call.args.map(function (a) { return self.asNumber(self.expr(a), a.type); });
  var bytes = args.length === 2 ? J.binary('*', args[0], args[1]) : args[0];
  var count = J.binary('||', J.binary('|', J.binary('/', bytes, J.literal(T.sizeOf(unqual(element)))),
    J.literal(0)), J.literal(1));
  return this.newArray(unqual(element), count, e.range);
};

/** `dynamic_cast` below or across the hierarchy: `$dyncast(p, C)`, or `$dynobj(o, C)` or the failure. */
Lowering.prototype._dynamicCast = function (e) {
  var isPtr = T.isPointer(unqual(e.type));
  var rec = recordOfType(isPtr ? unqual(e.type).pointee : e.type);
  var target = rec ? this.recordRef(rec) : J.literal(null);
  var js = this.expr(e.operand);
  if (isPtr) {
    return this.helperCall('$dyncast', [js, target]);
  }
  return J.binary('||', this.helperCall('$dynobj', [js, target]),
    e.failure ? this.expr(e.failure) : this.helperCall('$badcast', []));
};

Lowering.prototype._deleteExpr = function (e) {
  var pointee = T.isPointer(unqual(e.operand.type)) ? unqual(e.operand.type).pointee : null;
  var rec = pointee && recordOfType(pointee);
  if (pointee && jsClassOf(pointee)) {
    return this.jsDelete(jsClassOf(pointee), this.expr(e.operand));
  }
  if (!pointee) {
    this.unsupported('\'delete\' of this expression', e.range);
    return J.literal(null);
  }
  if (!rec || !cls.needsDestructor(rec)) {
    return J.unary('void', this.expr(e.operand));
  }
  this.useMember(rec.destructor);
  if (rec.extendsJs) {
    return J.call(J.functionExpr(null, ['$p'], J.block([J.ifStmt(J.id('$p'), J.block([
      J.exprStmt(J.call(J.member(J.id('$p'), this.methodName(rec.destructor)), []))]))])), [this.expr(e.operand)]);
  }
  return this.helperCall(e.isArray ? '$delArr' : '$del', [this.expr(e.operand)]);
};

module.exports = {
  intInfo: intInfo,
  decodeString: decodeString
};
