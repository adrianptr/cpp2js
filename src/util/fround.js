'use strict';

/**
 * Rounds a number to the nearest IEEE 754 single-precision value, ties to
 * even, like ES2015 `Math.fround` (not available on the Node.js versions
 * the CLI supports, D-020). The runtime helper `$fround` of the generated
 * code uses the same algorithm (codegen/helpers.js).
 *
 * @param {number} x
 * @returns {number}
 */
function fround(x) {
  var sign;
  var a;
  var e;
  var scale;
  var m;
  var r;
  var d;
  if (x === 0 || x !== x || x === Infinity || x === -Infinity) {
    return x;
  }
  sign = x < 0 ? -1 : 1;
  a = sign * x;
  // Values from the largest float plus half an ulp round to infinity.
  if (a >= 3.4028235677973366e38) {
    return sign * Infinity;
  }
  e = Math.floor(Math.log(a) / Math.LN2);
  if (Math.pow(2, e) > a) {
    e--;
  }
  if (Math.pow(2, e + 1) <= a) {
    e++;
  }
  if (e < -126) {
    // Subnormal: the exponent stays at its minimum.
    e = -126;
  }
  scale = Math.pow(2, 23 - e);
  m = a * scale;
  r = Math.floor(m);
  d = m - r;
  if (d > 0.5 || (d === 0.5 && r % 2 === 1)) {
    r++;
  }
  return sign * (r / scale);
}

module.exports = {
  fround: fround
};
