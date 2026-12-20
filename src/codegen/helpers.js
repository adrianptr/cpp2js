'use strict';

/**
 * Runtime helpers of the generated code (D-074). Only the helpers a
 * program uses are emitted, at the top of the bundle; each is ES5 and
 * uses the native ES2015 function when the engine has it.
 */

/** Helpers that another helper needs. */
var DEPENDENCIES = {
  $padd: ['$Ptr'], $peq: ['$Ptr'], $obj: ['$Ptr'], $at: ['$Ptr'], $ld: ['$at'], $st: ['$sti'],
  $sti: [], $delArr: [], $dtorArray: []
};

var HELPERS = {
  // Pointer to an element of an array (or to a property of an object): D-018.
  $Ptr: [
    'function $Ptr(a, i) {',
    '  this.a = a;',
    '  this.i = i;',
    '}'
  ],
  // `p + n`; a string pointer (string literal) is the rest of the string.
  $padd: [
    'function $padd(p, n) {',
    '  if (n === 0) {',
    '    return p;',
    '  }',
    '  if (typeof p === \'string\') {',
    '    return p.slice(n);',
    '  }',
    '  return new $Ptr(p.a, p.i + n);',
    '}'
  ],
  // `a - b`.
  $pdiff: [
    'function $pdiff(a, b) {',
    '  return typeof a === \'string\' ? b.length - a.length : a.i - b.i;',
    '}'
  ],
  // `a == b` between pointers that may be cells.
  $peq: [
    'function $peq(a, b) {',
    '  if (a === b) {',
    '    return true;',
    '  }',
    '  if (a instanceof $Ptr) {',
    '    return b instanceof $Ptr ? a.a === b.a && a.i === b.i : a.a[a.i] === b;',
    '  }',
    '  return b instanceof $Ptr && b.a[b.i] === a;',
    '}'
  ],
  // The object a pointer to a class designates (a cell or the object itself).
  $obj: [
    'function $obj(p) {',
    '  return p instanceof $Ptr ? p.a[p.i] : p;',
    '}'
  ],
  // `p[i]` for a `char` pointer: a string literal or a cell.
  $at: [
    'function $at(p, i) {',
    '  if (typeof p === \'string\') {',
    '    return i >= 0 && i < p.length ? p.charCodeAt(i) : 0;',
    '  }',
    '  return p.a[p.i + i];',
    '}'
  ],
  $ld: [
    'function $ld(p) {',
    '  return $at(p, 0);',
    '}'
  ],
  // `p[i] = v` and `*p = v` for a `char` pointer.
  $sti: [
    'function $sti(p, i, v) {',
    '  if (typeof p === \'string\') {',
    '    throw new TypeError(\'cannot write to a string literal\');',
    '  }',
    '  return p.a[p.i + i] = v;',
    '}'
  ],
  $st: [
    'function $st(p, v) {',
    '  return $sti(p, 0, v);',
    '}'
  ],
  // An array of `n` values made by `make(index)`.
  $array: [
    'function $array(n, make) {',
    '  var result = [];',
    '  var i;',
    '  for (i = 0; i < n; i++) {',
    '    result.push(make(i));',
    '  }',
    '  return result;',
    '}'
  ],
  // An array of `n` copies of a scalar.
  $zeros: [
    'function $zeros(n, value) {',
    '  var result = [];',
    '  var i;',
    '  for (i = 0; i < n; i++) {',
    '    result.push(value);',
    '  }',
    '  return result;',
    '}'
  ],
  // The values of a partial initializer list, completed with `value` up to `n`.
  $pad: [
    'function $pad(values, n, value) {',
    '  while (values.length < n) {',
    '    values.push(value);',
    '  }',
    '  return values;',
    '}'
  ],
  // The `char` array of a string literal (with its terminator).
  $chars: [
    'function $chars(text, n) {',
    '  var result = [];',
    '  var i;',
    '  for (i = 0; i < n; i++) {',
    '    result.push(i < text.length ? text.charCodeAt(i) : 0);',
    '  }',
    '  return result;',
    '}'
  ],
  // Destroys the objects of an array (of arrays), last element first.
  $dtorArray: [
    'function $dtorArray(a) {',
    '  var i;',
    '  for (i = a.length - 1; i >= 0; i--) {',
    '    if (Array.isArray(a[i])) {',
    '      $dtorArray(a[i]);',
    '    } else {',
    '      a[i].$dtor();',
    '    }',
    '  }',
    '}'
  ],
  // `delete[] p` for objects with destructors, last element first.
  $delArr: [
    'function $delArr(p) {',
    '  var i;',
    '  if (p !== null) {',
    '    for (i = p.a.length - 1; i >= p.i; i--) {',
    '      p.a[i].$dtor();',
    '    }',
    '  }',
    '}'
  ],
  // Defines a non-enumerable, writable property (private members, D-012).
  $def: [
    'function $def(object, name, value) {',
    '  Object.defineProperty(object, name, { value: value, writable: true, configurable: true });',
    '}'
  ],
  // Derived class: the prototype chain of single inheritance.
  $extends: [
    'function $extends(derived, base) {',
    '  derived.prototype = Object.create(base.prototype);',
    '  Object.defineProperty(derived.prototype, \'constructor\',',
    '    { value: derived, writable: true, configurable: true });',
    '}'
  ],
  // `delete p`: runs the destructor of a non-null object.
  $del: [
    'function $del(object) {',
    '  if (object !== null) {',
    '    object.$dtor();',
    '  }',
    '}'
  ],
  // 32-bit integer multiplication (ES2015 Math.imul).
  $imul: [
    'var $imul = Math.imul || function (a, b) {',
    '  var al = a & 0xffff;',
    '  var bl = b & 0xffff;',
    '  return al * bl + (((a >>> 16) * bl + al * (b >>> 16)) << 16) | 0;',
    '};'
  ],
  // Rounding to single precision (ES2015 Math.fround), as util/fround.js.
  $fround: [
    'var $fround = Math.fround || function (x) {',
    '  var sign, a, e, scale, m, r, d;',
    '  if (x === 0 || x !== x || x === Infinity || x === -Infinity) {',
    '    return x;',
    '  }',
    '  sign = x < 0 ? -1 : 1;',
    '  a = sign * x;',
    '  if (a >= 3.4028235677973366e38) {',
    '    return sign * Infinity;',
    '  }',
    '  e = Math.floor(Math.log(a) / Math.LN2);',
    '  if (Math.pow(2, e) > a) {',
    '    e--;',
    '  }',
    '  if (Math.pow(2, e + 1) <= a) {',
    '    e++;',
    '  }',
    '  if (e < -126) {',
    '    e = -126;',
    '  }',
    '  scale = Math.pow(2, 23 - e);',
    '  m = a * scale;',
    '  r = Math.floor(m);',
    '  d = m - r;',
    '  if (d > 0.5 || (d === 0.5 && r % 2 === 1)) {',
    '    r++;',
    '  }',
    '  return sign * (r / scale);',
    '};'
  ]
};

/** Source lines of a helper. */
function helperLines(name) {
  return HELPERS[name];
}

/** Helpers that `name` needs. */
function dependencies(name) {
  return DEPENDENCIES[name] || [];
}

module.exports = {
  HELPERS: HELPERS,
  helperLines: helperLines,
  dependencies: dependencies
};
