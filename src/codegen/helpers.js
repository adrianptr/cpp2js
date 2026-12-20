'use strict';

/**
 * Runtime helpers of the generated code (D-074). Only the helpers a
 * program uses are emitted, at the top of the bundle; each is ES5 and
 * uses the native ES2015 function when the engine has it.
 */

var HELPERS = {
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

module.exports = {
  HELPERS: HELPERS,
  helperLines: helperLines
};
