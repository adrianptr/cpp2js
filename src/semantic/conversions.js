'use strict';

/**
 * Implicit conversions (C++11 clause 4, 8.5.3, 13.3.3.1), D-047.
 *
 * `computeConversion` finds the implicit conversion sequence from an
 * expression to a type without changing anything; `applyConversion` then
 * wraps the expression in implicit `CastExpr` nodes, one per step.
 *
 * A conversion sequence is:
 *   {
 *     kind: 'standard' | 'ellipsis',
 *     rank: 0 (exact match), 1 (promotion), 2 (conversion),
 *     steps: [{castKind, type, valueCategory}],
 *     isBoolean: true for a conversion to bool (ranked below others),
 *     target: final type,
 *     reference: null or {lvalueRef, rvalueBinding, temporary, referee}
 *   }
 * or null when no implicit conversion exists; `failure` explains why.
 */

var T = require('./types');

var RANK_EXACT = 0;
var RANK_PROMOTION = 1;
var RANK_CONVERSION = 2;

/** Whether an expression is a null pointer constant (C++11 4.10/1). */
function isNullPointerConstant(sema, expr) {
  if (T.isNullPointer(expr.type)) {
    return true;
  }
  if (!T.isIntegral(expr.type) || expr.valueCategory !== 'prvalue') {
    return false;
  }
  var value = sema.evaluateConstant(expr);
  return value !== null && value === 0;
}

/**
 * Lvalue-to-rvalue, array-to-pointer and function-to-pointer
 * transformations (C++11 4.1-4.3).
 *
 * @returns {{type: Object, steps: Array.<Object>}}
 */
function lvalueTransformation(sema, expr) {
  var type = expr.type;
  if (T.isArray(type)) {
    type = sema.types.pointer(type.element);
    return { type: type, steps: [{ castKind: 'ArrayToPointerDecay', type: type,
      valueCategory: 'prvalue' }] };
  }
  if (T.isFunction(type)) {
    type = sema.types.pointer(type);
    return { type: type, steps: [{ castKind: 'FunctionToPointerDecay', type: type,
      valueCategory: 'prvalue' }] };
  }
  if (expr.valueCategory !== 'prvalue' && !T.isRecord(type)) {
    // Class objects are copied by a constructor instead (D-051).
    type = type.unqualified;
    return { type: type, steps: [{ castKind: 'LValueToRValue', type: type,
      valueCategory: 'prvalue' }] };
  }
  return { type: type, steps: [] };
}

/** Whether cv-qualifiers of `a` include those of `b`. */
function cvIncludes(a, b) {
  return (a.isConst || !b.isConst) && (a.isVolatile || !b.isVolatile);
}

/**
 * Qualification conversion between pointer types (C++11 4.4): every level
 * may only gain cv-qualifiers, and once a level gains some, every level
 * above it (except the outermost pointer) must be const.
 *
 * @returns {boolean}
 */
function isQualificationConvertible(from, to) {
  var a = from;
  var b = to;
  var constAbove = true;
  for (;;) {
    if (!T.isPointer(a) || !T.isPointer(b)) {
      return false;
    }
    a = a.pointee;
    b = b.pointee;
    if (!cvIncludes(b, a)) {
      return false;
    }
    if ((a.isConst !== b.isConst || a.isVolatile !== b.isVolatile) && !constAbove) {
      return false;
    }
    constAbove = constAbove && b.isConst;
    if (T.isPointer(a.unqualified) && T.isPointer(b.unqualified)) {
      a = a.unqualified;
      b = b.unqualified;
      continue;
    }
    return a.unqualified === b.unqualified;
  }
}

/** Integral or floating-point promotion (C++11 4.5, 4.6). */
function isPromotion(sema, from, to) {
  if (T.isFloating(from)) {
    return from.name === 'float' && to.name === 'double';
  }
  if (T.isIntegral(from) || (T.isEnum(from) && !T.isScopedEnum(from))) {
    return from !== to && T.promote(sema.types, from) === to;
  }
  return false;
}

/**
 * Standard conversion from a prvalue of type `from` to `to` (both
 * cv-unqualified, except pointer targets).
 *
 * @returns {?{rank: number, castKind: ?string, isBoolean: boolean}}
 *   `castKind` null means identity.
 */
function standardStep(sema, from, to, isNull) {
  var unscopedEnum = T.isEnum(from) && !T.isScopedEnum(from);
  if (from === to) {
    return { rank: RANK_EXACT, castKind: null, isBoolean: false };
  }
  if (isPromotion(sema, from, to)) {
    return { rank: RANK_PROMOTION, castKind: T.isFloating(from) ? 'FloatingCast' :
      'IntegralCast', isBoolean: false };
  }
  if (T.isBool(to)) {
    if (T.isArithmetic(from) || unscopedEnum) {
      return { rank: RANK_CONVERSION, castKind: T.isFloating(from) ? 'FloatingToBoolean' :
        'IntegralToBoolean', isBoolean: true };
    }
    if (T.isPointer(from) || T.isMemberPointer(from)) {
      return { rank: RANK_CONVERSION, castKind: 'PointerToBoolean', isBoolean: true };
    }
    return null;
  }
  if (T.isIntegral(to) && (T.isIntegral(from) || unscopedEnum)) {
    return { rank: RANK_CONVERSION, castKind: 'IntegralCast', isBoolean: false };
  }
  if (T.isFloating(to) && T.isFloating(from)) {
    return { rank: RANK_CONVERSION, castKind: 'FloatingCast', isBoolean: false };
  }
  if (T.isFloating(to) && (T.isIntegral(from) || unscopedEnum)) {
    return { rank: RANK_CONVERSION, castKind: 'IntegralToFloating', isBoolean: false };
  }
  if (T.isIntegral(to) && T.isFloating(from)) {
    return { rank: RANK_CONVERSION, castKind: 'FloatingToIntegral', isBoolean: false };
  }
  if (T.isPointer(to)) {
    if (isNull) {
      return { rank: RANK_CONVERSION, castKind: 'NullToPointer', isBoolean: false };
    }
    if (T.isPointer(from)) {
      if (isQualificationConvertible(from, to)) {
        return { rank: RANK_EXACT, castKind: 'NoOp', isBoolean: false };
      }
      if (T.isVoid(to.pointee) && T.isObject(from.pointee) && cvIncludes(to.pointee,
          from.pointee)) {
        return { rank: RANK_CONVERSION, castKind: 'BitCast', isBoolean: false, toVoid: true };
      }
      if (T.isRecord(from.pointee) && T.isRecord(to.pointee) &&
          cvIncludes(to.pointee, from.pointee) && sema.isDerivedFrom(from.pointee.decl,
            to.pointee.decl)) {
        return { rank: RANK_CONVERSION, castKind: 'DerivedToBase', isBoolean: false,
          baseDistance: sema.basePath(from.pointee.decl, to.pointee.decl).length };
      }
    }
    return null;
  }
  if (T.isMemberPointer(to)) {
    if (isNull) {
      return { rank: RANK_CONVERSION, castKind: 'NullToPointer', isBoolean: false };
    }
    // `T B::*` to `T D::*`, D derived from B (C++11 4.11/2).
    if (T.isMemberPointer(from) && from.pointee === to.pointee &&
        to.cls.decl !== from.cls.decl && sema.isDerivedFrom(to.cls.decl, from.cls.decl)) {
      return { rank: RANK_CONVERSION, castKind: 'MemberPointerBaseToDerived', isBoolean: false };
    }
    return null;
  }
  if (T.isNullPointer(to) && T.isNullPointer(from)) {
    return { rank: RANK_EXACT, castKind: null, isBoolean: false };
  }
  return null;
}

/**
 * Conversion sequence to a non-reference type.
 */
function nonReferenceConversion(sema, expr, toType) {
  var target = T.isPointer(toType) ? toType.unqualified : toType.unqualified;
  var transformed;
  var step;
  var steps;
  if (T.isVoid(expr.type)) {
    return null;
  }
  // An overload set converts to a function pointer by picking the match.
  if ((expr.kind === 'DeclRefExpr' || expr.kind === 'UnaryExpr') && expr.candidates &&
      expr.candidates.length > 1) {
    return overloadedFunctionConversion(sema, expr, target);
  }
  if (T.isRecord(target) || T.isRecord(expr.type)) {
    return classConversion(sema, expr, target);
  }
  transformed = lvalueTransformation(sema, expr);
  step = standardStep(sema, transformed.type, target, isNullPointerConstant(sema, expr));
  if (!step) {
    return null;
  }
  steps = transformed.steps.slice();
  if (step.castKind) {
    steps.push({ castKind: step.castKind, type: target, valueCategory: 'prvalue' });
  }
  return { kind: 'standard', rank: step.rank, steps: steps, isBoolean: step.isBoolean,
    target: target, reference: null, baseDistance: step.baseDistance || 0,
    toVoid: !!step.toVoid };
}

/**
 * Conversions involving class types. A prvalue of the target class is an
 * identity; a glvalue of it is copied (or moved) by a constructor, still
 * an exact match (13.3.3.1/6). User-defined conversions come with step 5e.
 */
function classConversion(sema, expr, target) {
  if (T.isRecord(target) && T.isRecord(expr.type) && expr.type.decl !== target.decl &&
      sema.isDerivedFrom(expr.type.decl, target.decl)) {
    // Slicing: the base part is copied (a derived-to-base Conversion).
    return { kind: 'standard', rank: RANK_CONVERSION, steps: [{
      castKind: 'ConstructorConversion', type: target, valueCategory: 'prvalue' }],
      isBoolean: false, target: target, reference: null,
      baseDistance: sema.basePath(expr.type.decl, target.decl).length };
  }
  if (T.isRecord(target) && T.isRecord(expr.type) &&
      expr.type.unqualified === target.unqualified) {
    if (expr.valueCategory === 'prvalue') {
      return { kind: 'standard', rank: RANK_EXACT, steps: [], isBoolean: false, target: target,
        reference: null };
    }
    return { kind: 'standard', rank: RANK_EXACT, steps: [{ castKind: 'ConstructorConversion',
      type: target, valueCategory: 'prvalue' }], isBoolean: false, target: target,
      reference: null };
  }
  return sema.userConversion(expr, target, false);
}

/**
 * Address of an overloaded function, resolved by the target type (C++11
 * 13.4): the candidate whose type matches the pointee.
 */
function overloadedFunctionConversion(sema, expr, target) {
  var i;
  var wanted = T.isPointer(target) ? target.pointee : target;
  for (i = 0; i < expr.candidates.length; i++) {
    if (expr.candidates[i].type === wanted && expr.kind === 'UnaryExpr') {
      // `&f`: the address operator already produces the pointer.
      return { kind: 'standard', rank: RANK_EXACT, steps: [
        { castKind: 'SelectOverload', type: target, valueCategory: 'prvalue',
          decl: expr.candidates[i] }
      ], isBoolean: false, target: target, reference: null };
    }
    if (expr.candidates[i].type === wanted) {
      return { kind: 'standard', rank: RANK_EXACT, steps: [
        { castKind: 'SelectOverload', type: wanted, valueCategory: 'lvalue',
          decl: expr.candidates[i] },
        { castKind: 'FunctionToPointerDecay', type: sema.types.pointer(wanted),
          valueCategory: 'prvalue' }
      ], isBoolean: false, target: target, reference: null };
    }
  }
  return null;
}

/** `'const'`, `'volatile'` or `'const volatile'`: what a binding drops. */
function droppedQualifiers(to, from) {
  var dropped = [];
  if (from.isConst && !to.isConst) {
    dropped.push('const');
  }
  if (from.isVolatile && !to.isVolatile) {
    dropped.push('volatile');
  }
  return '\'' + dropped.join(' ') + '\'';
}

/**
 * An lvalue reference bound to the result of a conversion function that
 * returns a reference (C++11 8.5.3/5), as with `std::reference_wrapper`.
 */
function referenceFromConversionFunction(sema, expr, refType) {
  var source = expr.type;
  var found = [];
  if (!T.isRecord(source) || !source.decl.complete || sema._inUserConversion) {
    return null;
  }
  sema._conversionFunctions(source.decl).forEach(function (fn) {
    var result = fn.conversionType;
    var second;
    if (fn.isExplicit || result.kind !== T.TypeKind.LVALUE_REF ||
        sema._objectConversion(fn, source) === null) {
      return;
    }
    sema._inUserConversion = true;
    try {
      second = referenceConversion(sema, { type: result.referee, valueCategory: 'lvalue',
        kind: 'CallExpr', range: expr.range }, refType, {});
    } finally {
      sema._inUserConversion = false;
    }
    if (second && second.kind !== 'user' && !second.reference.temporary) {
      found.push({ via: fn, second: second, rank: second.rank, kind: 'function' });
    }
  });
  found.sort(function (a, b) { return a.rank - b.rank; });
  if (!found.length || (found.length > 1 && found[0].rank === found[1].rank)) {
    return null;
  }
  return { kind: 'user', rank: 3, steps: [{ castKind: 'UserDefinedConversion',
    type: refType.referee, valueCategory: 'lvalue', user: found[0], toType: refType }],
    isBoolean: false, target: refType, userFunction: found[0].via, second: found[0].second,
    reference: { lvalueRef: true, rvalueBinding: false, temporary: false,
      referee: refType.referee } };
}

/**
 * Reference binding (C++11 8.5.3).
 *
 * @returns {?Object} The conversion sequence, or null; on failure
 *   `failure.message` (set on the `failure` argument) explains why.
 */
function referenceConversion(sema, expr, refType, failure) {
  var isLvalueRef = refType.kind === T.TypeKind.LVALUE_REF;
  var referee = refType.referee;
  var source = expr.type;
  var derived = T.isRecord(source) && T.isRecord(referee) &&
    source.decl !== referee.decl && sema.isDerivedFrom(source.decl, referee.decl);
  // The cv-qualifiers of an array are those of its elements (C++11 3.9.3/5).
  var sourceCv = source;
  var refereeCv = referee;
  var related;
  var compatible;
  var inner;
  var steps = [];
  while (T.isArray(sourceCv) && T.isArray(refereeCv) && sourceCv.size === refereeCv.size) {
    sourceCv = sourceCv.element;
    refereeCv = refereeCv.element;
  }
  related = sourceCv.unqualified === refereeCv.unqualified || derived;
  compatible = related && cvIncludes(refereeCv, sourceCv);
  if (isLvalueRef && expr.valueCategory === 'lvalue' && compatible) {
    if (source !== referee) {
      steps.push({ castKind: derived ? 'DerivedToBase' : 'NoOp', type: referee,
        valueCategory: 'lvalue' });
    }
    // Binding to a base class is a Conversion (13.3.3.1.4/1).
    return { kind: 'standard', rank: derived ? RANK_CONVERSION : RANK_EXACT, steps: steps,
      isBoolean: false, baseDistance: derived ? sema.basePath(source.decl,
        referee.decl).length : 0,
      target: refType, reference: { lvalueRef: true, rvalueBinding: false, temporary: false,
        referee: referee } };
  }
  if (related && !cvIncludes(refereeCv, sourceCv)) {
    failure.message = 'binding reference of type ' + sema.quote(referee) + ' to value of type ' +
      sema.quote(source) + ' drops ' + droppedQualifiers(refereeCv, sourceCv) + ' qualifier' +
      (sourceCv.isConst && sourceCv.isVolatile && !refereeCv.isConst && !refereeCv.isVolatile ? 's' : '');
    return null;
  }
  if (isLvalueRef && !related) {
    inner = referenceFromConversionFunction(sema, expr, refType);
    if (inner) {
      return inner;
    }
  }
  if (isLvalueRef && !(refereeCv.isConst && !refereeCv.isVolatile)) {
    failure.message = 'non-const lvalue reference to type ' + sema.quote(referee) +
      (expr.valueCategory === 'lvalue' ? ' cannot bind to a value of unrelated type ' +
        sema.quote(source) : ' cannot bind to a temporary of type ' + sema.quote(source));
    return null;
  }
  if (!isLvalueRef && expr.valueCategory === 'lvalue' && related) {
    failure.message = 'rvalue reference to type ' + sema.quote(referee) +
      ' cannot bind to lvalue of type ' + sema.quote(source);
    return null;
  }
  if ((expr.valueCategory === 'xvalue' || (T.isRecord(source) &&
      expr.valueCategory === 'prvalue')) && compatible) {
    if (source !== referee) {
      steps.push({ castKind: derived ? 'DerivedToBase' : 'NoOp', type: referee,
        valueCategory: 'xvalue' });
    }
    return { kind: 'standard', rank: derived ? RANK_CONVERSION : RANK_EXACT, steps: steps,
      isBoolean: false, baseDistance: derived ? sema.basePath(source.decl,
        referee.decl).length : 0,
      target: refType, reference: { lvalueRef: isLvalueRef, rvalueBinding: true,
        temporary: false, referee: referee } };
  }
  // Bind to a temporary initialized by copy-initialization.
  inner = nonReferenceConversion(sema, expr, referee.unqualified);
  if (inner && inner.kind === 'user') {
    inner.steps[0].toType = refType;
    inner.target = refType;
    inner.reference = { lvalueRef: isLvalueRef, rvalueBinding: true, temporary: true,
      referee: referee };
    return inner;
  }
  if (!inner) {
    return null;
  }
  steps = inner.steps.slice();
  steps.push({ castKind: 'MaterializeTemporary', type: referee,
    valueCategory: isLvalueRef ? 'lvalue' : 'xvalue' });
  return { kind: 'standard', rank: inner.rank, steps: steps, isBoolean: inner.isBoolean,
    target: refType, reference: { lvalueRef: isLvalueRef, rvalueBinding: true,
      temporary: true, referee: referee } };
}

/**
 * Finds the implicit conversion sequence from `expr` to `toType`.
 *
 * @param {Sema} sema
 * @param {Object} expr Typed expression.
 * @param {Object} toType
 * @param {Object} [failure] Receives `message` when binding a reference
 *   fails for a specific reason.
 * @returns {?Object}
 */
/** Whether `type` has a constructor (or members, for an aggregate) that the elements can initialize. */
function listInitializes(sema, inits, record) {
  var fields;
  var templates = record.templateOf && record.templateOf.name === 'initializer_list';
  function each(types) {
    return inits.every(function (item, i) { return !!computeConversion(sema, item, types[i]); });
  }
  if (templates) {
    return each(inits.map(function () { return record.templateArgs[0].type; }));
  }
  if (sema.isAggregate(record)) {
    fields = record.members.filter(function (m) { return m.kind === 'FieldDecl'; });
    return inits.length <= fields.length && each(fields.map(function (f) { return f.type; }));
  }
  // The choice among constructors, and the errors, belong to the initialization itself.
  return (record.constructorTemplates || []).length > 0 || (record.constructors || []).some(function (c) {
    var params = c.type.params;
    var list = params.length === 1 && T.removeReference(params[0]).unqualified;
    if (list && T.isRecord(list) && list.decl.templateOf && list.decl.templateOf.name === 'initializer_list') {
      return inits.every(function (item) {
        return !!computeConversion(sema, item, list.decl.templateArgs[0].type);
      });
    }
    return !c.isExplicit && inits.length <= params.length && inits.length >= c.params.filter(function (p) {
      return !p.defaultArg;
    }).length && each(params);
  });
}

/** The conversion of a braced list to a parameter (C++11 13.3.3.1.5). */
function listConversion(sema, list, toType) {
  var target = T.removeReference(toType);
  var one;
  if (T.isReference(toType) && toType.kind === T.TypeKind.LVALUE_REF && !target.isConst) {
    return null;
  }
  target = target.unqualified;
  if (T.isRecord(target)) {
    if (!target.decl.complete || !listInitializes(sema, list.inits, target.decl)) {
      return null;
    }
  } else if (list.inits.length > 1) {
    return null;
  } else if (list.inits.length) {
    one = computeConversion(sema, list.inits[0], target);
    if (!one) {
      return null;
    }
  }
  return { kind: T.isRecord(target) ? 'user' : 'standard', rank: T.isRecord(target) ? 3 : one ? one.rank : 1,
    steps: [{ castKind: 'ListInit', type: target, toType: toType }], isBoolean: false, target: toType,
    reference: null, userFunction: null };
}

function computeConversion(sema, expr, toType, failure) {
  if (expr && !expr.type && expr.kind === 'InitListExpr') {
    return listConversion(sema, expr, toType);
  }
  if (!expr || !expr.type) {
    return null;
  }
  if (T.isReference(toType)) {
    return referenceConversion(sema, expr, toType, failure || {});
  }
  return nonReferenceConversion(sema, expr, toType);
}

/**
 * Wraps an expression in the implicit casts of a conversion sequence.
 *
 * @returns {Object} The converted expression.
 */
function applyConversion(sema, expr, conversion) {
  var i;
  var step;
  var result = expr;
  for (i = 0; i < conversion.steps.length; i++) {
    step = conversion.steps[i];
    if (step.castKind === 'ListInit') {
      result = sema.initialize(step.type, result, 'copy', 'parameter');
      result = result && result.init;
      if (result && T.isReference(step.toType)) {
        result = sema.convertTo(result, step.toType, 'parameter');
      }
      if (!result) {
        return null;
      }
      continue;
    }
    if (step.castKind === 'SelectOverload') {
      result = sema.selectOverload(result, step.decl);
      continue;
    }
    if (step.castKind === 'UserDefinedConversion') {
      result = sema.applyUserConversion(result, step);
      if (!result) {
        return null;
      }
      continue;
    }
    if (step.castKind === 'ConstructorConversion') {
      result = sema.copyObject(result, step.type);
      if (!result) {
        return null;
      }
      continue;
    }
    if (step.castKind === 'DerivedToBase' && !sema.checkBaseConversion(result.type,
        step.type, result.range)) {
      return null;
    }
    result = sema.implicitCast(result, step.castKind, step.type, step.valueCategory);
  }
  return result;
}

/**
 * Compares two conversion sequences for the same argument (C++11
 * 13.3.3.2).
 *
 * @returns {number} -1 if `a` is better, 1 if `b` is better, 0 otherwise.
 */
function compareConversions(a, b) {
  var aKind = a.kind === 'ellipsis' ? 1 : 0;
  var bKind = b.kind === 'ellipsis' ? 1 : 0;
  if (aKind !== bKind) {
    return aKind < bKind ? -1 : 1;
  }
  if (aKind === 1) {
    return 0;
  }
  if (a.rank !== b.rank) {
    return a.rank < b.rank ? -1 : 1;
  }
  if (a.kind === 'user' || b.kind === 'user') {
    // Two user-defined sequences are compared by their second standard
    // conversion only when they use the same function (13.3.3.2/3).
    if (a.kind === 'user' && b.kind === 'user' && a.userFunction === b.userFunction &&
        a.target && b.target && T.isReference(a.target) && T.isReference(b.target) &&
        a.target.kind !== b.target.kind) {
      // The result is a prvalue: it binds to an rvalue reference better than to an lvalue one.
      return a.target.kind === T.TypeKind.RVALUE_REF ? -1 : 1;
    }
    if (a.kind === 'user' && b.kind === 'user' && a.userFunction === b.userFunction && a.second && b.second) {
      // `ref` converting through `operator bool()`: the `bool` overload beats the `int` one.
      return compareConversions(a.second, b.second);
    }
    return 0;
  }
  // A conversion that is not to bool beats one to bool (13.3.3.2/4).
  if (a.isBoolean !== b.isBoolean) {
    return a.isBoolean ? 1 : -1;
  }
  if (a.reference && b.reference) {
    // Binding an rvalue to an rvalue reference beats an lvalue reference.
    if (a.reference.rvalueBinding && b.reference.rvalueBinding &&
        a.reference.lvalueRef !== b.reference.lvalueRef) {
      return a.reference.lvalueRef ? 1 : -1;
    }
    // A reference to a less cv-qualified type is better.
    if (a.reference.referee.unqualified === b.reference.referee.unqualified &&
        a.reference.referee !== b.reference.referee) {
      if (cvIncludes(b.reference.referee, a.reference.referee)) {
        return -1;
      }
      if (cvIncludes(a.reference.referee, b.reference.referee)) {
        return 1;
      }
    }
  }
  // Converting to a closer base is better (13.3.3.2/4), and to any base
  // better than to void *.
  if (a.baseDistance && b.baseDistance && a.baseDistance !== b.baseDistance) {
    return a.baseDistance < b.baseDistance ? -1 : 1;
  }
  if (a.baseDistance && b.toVoid) {
    return -1;
  }
  if (b.baseDistance && a.toVoid) {
    return 1;
  }
  // Between pointer qualification conversions, fewer qualifiers win.
  if (!a.reference && !b.reference && T.isPointer(a.target) && T.isPointer(b.target) &&
      a.target !== b.target) {
    if (isQualificationConvertible(a.target, b.target)) {
      return -1;
    }
    if (isQualificationConvertible(b.target, a.target)) {
      return 1;
    }
  }
  return 0;
}

module.exports = {
  RANK_EXACT: RANK_EXACT,
  RANK_PROMOTION: RANK_PROMOTION,
  RANK_CONVERSION: RANK_CONVERSION,
  isNullPointerConstant: isNullPointerConstant,
  isQualificationConvertible: isQualificationConvertible,
  lvalueTransformation: lvalueTransformation,
  computeConversion: computeConversion,
  applyConversion: applyConversion,
  compareConversions: compareConversions
};
