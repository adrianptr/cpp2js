'use strict';

/**
 * Lowering of pointers, references to scalars and arrays (extends
 * Lowering.prototype), D-077.
 *
 * Representation (D-018):
 *   - an array is a JavaScript array (nested for several dimensions);
 *   - a pointer to a scalar is a cell `new $Ptr(array, index)`; the index is
 *     a property name when the target is a field (`new $Ptr(obj, 'x')`);
 *   - a reference to a scalar is a cell too, dereferenced on every use;
 *   - a variable whose address is taken, or that a reference is bound to, is
 *     boxed: `var x = [0]` and `x[0]` (found by a first pass of code
 *     generation, see emit.js);
 *   - a `char` pointer may also be a JavaScript string (string literals);
 *   - a pointer to a class object is the object itself, unless the program
 *     does arithmetic on such pointers or decays arrays of objects: then
 *     the pointer may be a cell and every dereference goes through `$obj`.
 *
 * Every lvalue of scalar type is lowered through a "place": what to read
 * and write, and how to take its address.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var names = require('./names');
var Lowering = require('./lower').Lowering;
var recordOfType = require('./lower').recordOfType;

function unparen(e) {
  while (e && e.kind === 'ParenExpr') {
    e = e.expr;
  }
  return e;
}

function unqual(type) {
  return type && (type.unqualified || type);
}

/** Scalars: numbers, enumerations, pointers (the types that can be boxed). */
function isScalarType(type) {
  var t = unqual(type);
  return !!t && !T.isReference(t) && T.isScalar(t);
}

/** `char`, `signed char`, `unsigned char`: pointers to them may be strings. */
function isCharLike(type) {
  var t = unqual(type);
  return !!t && T.isIntegral(t) && !T.isBool(t) && T.sizeOf(t) === 1;
}

/** The referent of a reference type (or the type itself). */
function referent(type) {
  return T.isReference(type) ? unqual(type.referee) : unqual(type);
}

/** Whether a JavaScript expression can be evaluated twice. */
function isSimple(js) {
  switch (js.type) {
    case 'Identifier':
    case 'ThisExpression':
    case 'Literal':
      return true;
    case 'MemberExpression':
      return isSimple(js.object) && (!js.computed || isSimple(js.property));
    default:
      return false;
  }
}

function isNullLiteral(js) {
  return js.type === 'Literal' && js.value === null;
}

/** Innermost element type of an array type. */
function elementOf(type) {
  var t = unqual(type);
  while (T.isArray(t)) {
    t = unqual(t.element);
  }
  return t;
}

// ---------------------------------------------------------------------------
// Helpers.

Lowering.prototype.ptrNew = function (array, index) {
  return J.newExpr(J.id(this.helper('$Ptr')), [array, index]);
};

Lowering.prototype.padd = function (p, n) {
  return J.call(J.id(this.helper('$padd')), [p, n]);
};

Lowering.prototype.helperCall = function (name, args) {
  return J.call(J.id(this.helper(name)), args);
};

/** A temporary of the current function (or of the program, outside functions). */
Lowering.prototype.newTemp = function () {
  var name;
  if (this.fn) {
    return this.fn.temp();
  }
  name = '$g' + (this.globalTemps.length + 1);
  this.globalTemps.push(name);
  return name;
};

/** `js` itself when it can be evaluated twice, else a temporary assigned in `pre`. */
Lowering.prototype._simple = function (js, pre) {
  var t;
  if (isSimple(js)) {
    return js;
  }
  t = this.newTemp();
  pre.push(J.assign(J.id(t), js));
  return J.id(t);
};

/** Whether the first pass found that pointers to class objects may be cells. */
Lowering.prototype.classCells = function () {
  return !!this.shared.classCells;
};

/** Records that pointers to class objects may be cells (first pass). */
Lowering.prototype.noteClassCells = function (type) {
  if (type && recordOfType(type)) {
    this.shared.classCells = true;
  }
};

/** Marks a variable as boxed (first pass). */
Lowering.prototype.box = function (decl) {
  var root = decl.kind === 'VarDecl' ? names.canonical(decl) : decl;
  if (isScalarType(root.type)) {
    root.cgBoxed = true;
  }
};

Lowering.prototype.isBoxed = function (decl) {
  var root = decl.kind === 'VarDecl' ? names.canonical(decl) : decl;
  return !!root.cgBoxed;
};

// ---------------------------------------------------------------------------
// Places.

/**
 * A pointer to an object of class type as the object: the pointer itself, or
 * `$obj(p)` when pointers to class objects may be cells.
 */
Lowering.prototype.objectOf = function (node, isPointer) {
  var js = this.expr(node);
  if (isPointer && this.classCells() && !this._isRawPointer(node)) {
    return this.helperCall('$obj', [js]);
  }
  return js;
};

/** Whether an expression of pointer type certainly is an object reference. */
Lowering.prototype._isRawPointer = function (node) {
  var core = unparen(node);
  while (core && core.kind === 'CastExpr') {
    core = unparen(core.operand);
  }
  if (!core) {
    return false;
  }
  if (core.kind === 'ThisExpr') {
    return true;
  }
  if (core.kind === 'UnaryExpr' && core.operator === '&') {
    return unparen(core.operand).kind !== 'SubscriptExpr';
  }
  return core.kind === 'NewExpr' && !core.arraySize;
};

/**
 * The place of an lvalue: `{pre, kind, ...}` with kind `var` (`js`), `elem`
 * (`base`, `key`, `computed`), `cell` (`ptr`), `dyn` and `dynIndex` (char
 * pointers: `ptr`, `index`) or `val` (`js`, not assignable).
 */
Lowering.prototype.place = function (e) {
  var core = unparen(e);
  var pl = { pre: [] };
  switch (core.kind) {
    case 'DeclRefExpr':
      return this._placeDecl(core, pl);
    case 'MemberExpr':
      return this._placeMember(core, pl);
    case 'SubscriptExpr':
      return this._placeSubscript(core, pl);
    case 'UnaryExpr':
      if (core.operator === '*' && !core.function) {
        return this._placeDeref(core, pl);
      }
      break;
    case 'CastExpr':
      if (core.conversion === 'NoOp' || core.conversion === 'DerivedToBase') {
        return this.place(core.operand);
      }
      break;
    case 'ConditionalExpr':
      pl.kind = 'cell';
      pl.ptr = J.conditional(this.expr(core.condition), this.address(core.then),
        this.address(core.otherwise));
      return pl;
    case 'CallExpr':
      if (this.returnsScalarReference(core)) {
        pl.kind = 'cell';
        pl.ptr = this._call(core);
        return pl;
      }
      break;
    default:
  }
  pl.kind = 'val';
  pl.js = this.expr(e);
  return pl;
};

/** Whether a call returns a reference to a scalar (a cell). */
Lowering.prototype.returnsScalarReference = function (call) {
  var fn = call['function'];
  var callee = unparen(call.callee);
  var type;
  if (callee.kind === 'CastExpr' && callee.conversion === 'FunctionToPointerDecay') {
    callee = unparen(callee.operand);
  }
  type = fn && fn.type || callee.type;
  type = type && T.isPointer(type) ? type.pointee : type;
  return !!type && !!type.returnType && T.isReference(type.returnType) &&
    isScalarType(referent(type.returnType));
};

Lowering.prototype._placeDecl = function (e, pl) {
  var d = e.decl;
  var js;
  if (d.kind !== 'VarDecl' && d.kind !== 'ParamDecl') {
    pl.kind = 'val';
    pl.js = this.expr(e);
    return pl;
  }
  js = this.variableRef(d);
  pl.decl = d;
  if (T.isReference(d.type) && isScalarType(referent(d.type))) {
    pl.kind = 'cell';
    pl.ptr = js;
  } else if (this.isBoxed(d)) {
    pl.kind = 'elem';
    pl.base = js;
    pl.key = J.literal(0);
    pl.computed = true;
  } else {
    pl.kind = 'var';
    pl.js = js;
  }
  return pl;
};

Lowering.prototype._placeMember = function (e, pl) {
  var m = e.member;
  var obj;
  if (m.kind === 'VarDecl') {
    return this._placeStatic(m, pl);
  }
  if (m.kind !== 'FieldDecl') {
    pl.kind = 'val';
    pl.js = this._memberExpr(e);
    return pl;
  }
  obj = this.objectOf(e.object, e.isArrow);
  if (T.isReference(m.type) && isScalarType(referent(m.type))) {
    pl.kind = 'cell';
    pl.ptr = J.member(obj, this.names.dataMemberName(m));
    return pl;
  }
  pl.kind = 'elem';
  pl.base = obj;
  pl.key = J.literal(this.names.dataMemberName(m));
  pl.computed = false;
  return pl;
};

Lowering.prototype._placeStatic = function (m, pl) {
  var ref = this.staticMemberRef(m);
  pl.decl = m;
  if (this.isBoxed(m)) {
    pl.kind = 'elem';
    pl.base = ref;
    pl.key = J.literal(0);
    pl.computed = true;
  } else {
    pl.kind = 'var';
    pl.js = ref;
  }
  return pl;
};

Lowering.prototype._placeSubscript = function (e, pl) {
  var base = unparen(e.base);
  var pointee;
  var p;
  var index = this.expr(e.index);
  if (base.kind === 'CastExpr' && base.conversion === 'ArrayToPointerDecay' &&
      unparen(base.operand).kind !== 'StringLiteral') {
    pl.kind = 'elem';
    pl.base = this.expr(base.operand);
    pl.key = index;
    pl.computed = true;
    return pl;
  }
  pointee = unqual(unqual(e.base.type).pointee);
  p = this.expr(e.base);
  if (isCharLike(pointee)) {
    pl.kind = 'dynIndex';
    pl.ptr = p;
    pl.index = index;
    return pl;
  }
  if (recordOfType(pointee)) {
    this.noteClassCells(pointee);
    pl.kind = 'val';
    pl.js = this.helperCall('$obj', [this.padd(p, index)]);
    return pl;
  }
  p = this._simple(p, pl.pre);
  pl.kind = 'elem';
  pl.base = J.member(p, 'a');
  pl.key = J.binary('+', J.member(p, 'i'), index);
  pl.computed = true;
  return pl;
};

Lowering.prototype._placeDeref = function (e, pl) {
  var pointee = unqual(unqual(e.operand.type).pointee);
  if (T.isFunction(pointee)) {
    pl.kind = 'val';
    pl.js = this.expr(e.operand);
    return pl;
  }
  if (recordOfType(pointee)) {
    pl.kind = 'val';
    pl.js = this.objectOf(e.operand, true);
    return pl;
  }
  pl.ptr = this.expr(e.operand);
  pl.kind = isCharLike(pointee) ? 'dyn' : 'cell';
  return pl;
};

/** Makes a place safe to read and write (parts evaluated once). */
Lowering.prototype.dup = function (pl) {
  if (pl.dupped) {
    return pl;
  }
  pl.dupped = true;
  if (pl.kind === 'elem') {
    pl.base = this._simple(pl.base, pl.pre);
    if (pl.computed) {
      pl.key = this._simple(pl.key, pl.pre);
    }
  } else if (pl.kind === 'cell' || pl.kind === 'dyn') {
    pl.ptr = this._simple(pl.ptr, pl.pre);
  } else if (pl.kind === 'dynIndex') {
    pl.ptr = this._simple(pl.ptr, pl.pre);
    pl.index = this._simple(pl.index, pl.pre);
  }
  return pl;
};

/** The JavaScript expression that reads a place. */
Lowering.prototype.getPlace = function (pl) {
  switch (pl.kind) {
    case 'var':
    case 'val':
      return pl.js;
    case 'elem':
      return J.member(pl.base, pl.computed ? pl.key : pl.key.value, pl.computed);
    case 'cell':
      return this._cellAccess(pl);
    case 'dyn':
      return this.helperCall('$ld', [pl.ptr]);
    default:
      return this.helperCall('$at', [pl.ptr, pl.index]);
  }
};

/** `p.a[p.i]`; a pointer that is not simple is assigned to a temporary inline. */
Lowering.prototype._cellAccess = function (pl) {
  var ptr = pl.ptr;
  var first = ptr;
  var t;
  if (!isSimple(ptr)) {
    t = this.newTemp();
    first = J.assign(J.id(t), ptr);
    ptr = J.id(t);
  }
  return J.member(J.member(first, 'a'), J.member(ptr, 'i'), true);
};

/** The JavaScript expression that stores `value` in a place and yields it. */
Lowering.prototype.setPlace = function (pl, value) {
  switch (pl.kind) {
    case 'var':
    case 'elem':
    case 'cell':
      return J.assign(this.getPlace(pl), value);
    case 'dyn':
      return this.helperCall('$st', [pl.ptr, value]);
    case 'dynIndex':
      return this.helperCall('$sti', [pl.ptr, pl.index, value]);
    default:
      this.unsupported('assignment to this kind of expression', null);
      return J.literal(null);
  }
};

/** Wraps `js` with the evaluations a place needs first. */
Lowering.prototype.afterPlace = function (pl, js) {
  return pl.pre.length ? J.sequence(pl.pre.concat([js])) : js;
};

/** The value of an lvalue. */
Lowering.prototype.getValue = function (e) {
  var pl = this.place(e);
  return this.afterPlace(pl, this.getPlace(pl));
};

/** The address of a place: a cell. */
Lowering.prototype.addressOfPlace = function (pl) {
  switch (pl.kind) {
    case 'var':
      if (pl.decl) {
        this.box(pl.decl);
      }
      return this.ptrNew(J.array([pl.js]), J.literal(0));
    case 'elem':
      return this.ptrNew(pl.base, pl.computed ? pl.key : pl.key);
    case 'cell':
    case 'dyn':
      return pl.ptr;
    case 'dynIndex':
      return this.padd(pl.ptr, pl.index);
    default:
      return this.ptrNew(J.array([pl.js]), J.literal(0));
  }
};

/** `&e` for a scalar (or array) lvalue. */
Lowering.prototype.address = function (e) {
  var pl = this.place(e);
  return this.afterPlace(pl, this.addressOfPlace(pl));
};

/**
 * What a reference to a scalar is bound to: the address of an lvalue, or a
 * new cell holding a temporary.
 */
Lowering.prototype.bindReference = function (e) {
  var core = unparen(e);
  if (core.kind === 'DefaultArgExpr') {
    return this.bindReference(core.param.defaultArg);
  }
  if (core.kind === 'CastExpr' && core.conversion === 'MaterializeTemporary') {
    return this.ptrNew(J.array([this.expr(core.operand)]), J.literal(0));
  }
  if (core.valueCategory !== 'lvalue') {
    return this.ptrNew(J.array([this.expr(core)]), J.literal(0));
  }
  return this.address(core);
};

/** An argument for a parameter of type `paramType`. */
Lowering.prototype.argument = function (arg, paramType) {
  if (paramType && T.isReference(paramType) && isScalarType(referent(paramType))) {
    return this.bindReference(arg);
  }
  return this.expr(arg);
};

// ---------------------------------------------------------------------------
// Pointer arithmetic and comparisons.

/** `p + n`, `n + p`, `p - n`, `p - q`. */
Lowering.prototype.pointerArithmetic = function (e) {
  var left = e.left;
  var right = e.right;
  var count;
  var pointer;
  this.noteClassCells(unqual(T.isPointer(unqual(left.type)) ? left.type : right.type).pointee);
  if (T.isPointer(unqual(left.type)) && T.isPointer(unqual(right.type))) {
    return this.helperCall('$pdiff', [this.expr(left), this.expr(right)]);
  }
  pointer = T.isPointer(unqual(left.type)) ? left : right;
  count = this.expr(pointer === left ? right : left);
  if (e.operator === '-') {
    count = count.type === 'Literal' && typeof count.value === 'number' ?
      J.literal(-count.value) : J.unary('-', count);
  }
  return this.padd(this.expr(pointer), count);
};

/** Comparison of two pointers. */
Lowering.prototype.pointerComparison = function (e, strict) {
  var left = this.expr(e.left);
  var right = this.expr(e.right);
  var type = T.isPointer(unqual(e.left.type)) ? e.left.type : e.right.type;
  var pointee = T.isPointer(unqual(type)) ? unqual(unqual(type).pointee) : null;
  var raw;
  var op = e.operator;
  if (isNullLiteral(left) || isNullLiteral(right)) {
    return J.binary(strict[op], left, right);
  }
  raw = pointee && (T.isFunction(pointee) || (recordOfType(pointee) && !this.classCells()));
  if (op === '==' || op === '!=') {
    if (raw) {
      return J.binary(strict[op], left, right);
    }
    return op === '==' ? this.helperCall('$peq', [left, right]) :
      J.unary('!', this.helperCall('$peq', [left, right]));
  }
  return J.binary(op, raw ? left : this.helperCall('$pdiff', [left, right]),
    raw ? right : J.literal(0));
};

// ---------------------------------------------------------------------------
// Arrays.

/** The default value of an element: zero, or the template construction. */
Lowering.prototype._defaultElement = function (elemType, template, range) {
  var t = unqual(elemType);
  var rec = recordOfType(t);
  if (T.isArray(t)) {
    return this.arrayValue(t, null, template, range);
  }
  if (rec) {
    return template ? this.expr(template) : this._defaultConstruct(rec, range);
  }
  return this.zeroValue(t, range);
};

/** A function returning a new value each time (for `$array`). */
Lowering.prototype._factory = function (js) {
  return J.functionExpr(null, [], J.block([J.returnStmt(js)]));
};

/**
 * The JavaScript array for an array object of `type`, initialized with an
 * initializer list or string literal `init` (or `template`, the construction of
 * every element, or by default).
 */
Lowering.prototype.arrayValue = function (type, init, template, range) {
  var t = unqual(type);
  var n = t.size;
  var elem = unqual(t.element);
  var inits;
  var values = [];
  var i;
  var self = this;
  var text;
  if (n === null || n === undefined) {
    this.unsupported('arrays of unknown size', range || null);
    return J.array([]);
  }
  init = init && unparen(init);
  if (init && init.kind === 'ConstructExpr') {
    template = init;
    init = null;
  }
  if (init && init.kind === 'StringLiteral') {
    text = this.expr(init);
    return this.helperCall('$chars', [text, J.literal(n)]);
  }
  if (init && init.kind === 'CastExpr' && unparen(init.operand).kind === 'StringLiteral') {
    return this.arrayValue(type, unparen(init.operand), template, range);
  }
  inits = init && init.kind === 'InitListExpr' ? init.inits : [];
  if (!inits.length) {
    if (T.isScalar(elem)) {
      return n <= 8 ? J.array(this._repeat(n, function () { return self.zeroValue(elem, range); })) :
        this.helperCall('$zeros', [J.literal(n), this.zeroValue(elem, range)]);
    }
    return this.helperCall('$array', [J.literal(n), J.functionExpr(null, [],
      J.block([J.returnStmt(this._defaultElement(elem, template, range))]))]);
  }
  for (i = 0; i < Math.min(n, inits.length); i++) {
    values.push(this._elementValue(elem, inits[i], template, range));
  }
  if (inits.length > n) {
    this.unsupported('too many initializers', range || null);
  }
  if (T.isScalar(elem) && n > 32) {
    return this.helperCall('$pad', [J.array(values), J.literal(n), this.zeroValue(elem, range)]);
  }
  for (i = values.length; i < n; i++) {
    values.push(this._defaultElement(elem, template, range));
  }
  return J.array(values);
};

Lowering.prototype._repeat = function (n, make) {
  var out = [];
  var i;
  for (i = 0; i < n; i++) {
    out.push(make());
  }
  return out;
};

/** One element given in an initializer list. */
Lowering.prototype._elementValue = function (elemType, node, template, range) {
  var t = unqual(elemType);
  var core = unparen(node);
  if (T.isArray(t)) {
    return this.arrayValue(t, core, template, range);
  }
  return this.expr(node);
};

/**
 * Aggregate initialization of a class without constructors: the fields in
 * order, from the initializer list.
 */
Lowering.prototype.aggregateValue = function (rec, list) {
  var self = this;
  var fields = require('./lower-class').fieldsOf(rec);
  var t = this.newTemp();
  var seq = [J.assign(J.id(t), this.newObject(rec))];
  fields.forEach(function (f, i) {
    var init = list.inits[i];
    var value;
    var ft = unqual(f.type);
    if (init) {
      value = T.isArray(ft) ? self.arrayValue(ft, init, null, list.range) :
        (T.isReference(f.type) && isScalarType(referent(f.type)) ? self.bindReference(init) :
          self.expr(init));
    } else if (T.isArray(ft)) {
      value = self.arrayValue(ft, null, null, list.range);
    } else {
      value = self._fieldInitialValue(f, null);
    }
    if (value) {
      seq.push(self._setFieldOn(J.id(t), f, value));
    }
  });
  seq.push(J.id(t));
  return J.sequence(seq);
};

/** `object.field = value` for a data member. */
Lowering.prototype._setFieldOn = function (object, field, value) {
  return J.assign(J.member(object, this.names.dataMemberName(field)), value);
};

/** An initializer list used as a value. */
Lowering.prototype.initListValue = function (e) {
  var t = unqual(e.type);
  var rec = recordOfType(t);
  if (T.isArray(t)) {
    return this.arrayValue(t, e, null, e.range);
  }
  if (rec) {
    return this.aggregateValue(rec, e);
  }
  return e.inits.length ? this.expr(e.inits[0]) : this.zeroValue(e.type, e.range);
};

/** `src` copied into a new array (implicit copy of an array member). */
Lowering.prototype.copyArray = function (type, src) {
  var t = unqual(type);
  var elem = unqual(t.element);
  var rec = recordOfType(elem);
  var special;
  var self = this;
  if (T.isArray(elem)) {
    return J.call(J.member(src, 'map'), [J.functionExpr(null, ['e'], J.block([J.returnStmt(
      self.copyArray(elem, J.id('e')))]))]);
  }
  if (rec) {
    special = require('./lower-class').findSpecial(rec, 'copy');
    return J.call(J.member(src, 'map'), [J.functionExpr(null, ['e'], J.block([J.returnStmt(
      J.call(J.member(this.newObject(rec), this.methodName(special)), [J.id('e')]))]))]);
  }
  return J.call(J.member(src, 'slice'), []);
};

// ---------------------------------------------------------------------------
// new and delete of scalars and arrays.

Lowering.prototype.newNonClass = function (e) {
  var at = unqual(e.allocatedType);
  var rec = recordOfType(at);
  var self = this;
  var n;
  var make;
  var array;
  if (e.arraySize) {
    n = this.expr(e.arraySize);
    if (rec) {
      this.shared.classCells = true;
      make = this._factory(e.args.length && e.args[0].kind === 'ConstructExpr' ?
        this.expr(e.args[0]) : this._defaultConstruct(rec, e.range));
      array = this.helperCall('$array', [n, make]);
    } else if (T.isArray(at)) {
      array = this.helperCall('$array', [n, this._factory(this.arrayValue(at, null, null,
        e.range))]);
    } else if (isScalarType(at)) {
      array = this.helperCall('$zeros', [n, this.zeroValue(at, e.range)]);
    } else {
      this.unsupported('\'new\' of this type', e.range);
      return J.literal(null);
    }
    return this.ptrNew(array, J.literal(0));
  }
  if (!isScalarType(at) && !T.isArray(at)) {
    this.unsupported('\'new\' of this type', e.range);
    return J.literal(null);
  }
  return this.ptrNew(J.array([e.args.length ? self.expr(e.args[0]) :
    (T.isArray(at) ? self.arrayValue(at, null, null, e.range) : self.zeroValue(at, e.range))]),
    J.literal(0));
};

module.exports = {
  isScalarType: isScalarType,
  isCharLike: isCharLike,
  referent: referent,
  isSimple: isSimple,
  elementOf: elementOf
};
