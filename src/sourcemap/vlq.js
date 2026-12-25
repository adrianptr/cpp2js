'use strict';

/**
 * Base64 VLQ encoding of Source Map Revision 3 (the `mappings` field).
 */

var BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Encodes one signed integer as a base64 VLQ group.
 *
 * @param {number} value
 * @returns {string}
 */
function encode(value) {
  var vlq = value < 0 ? ((-value) << 1) | 1 : value << 1;
  var out = '';
  var digit;
  do {
    digit = vlq & 31;
    vlq >>>= 5;
    if (vlq > 0) {
      digit |= 32;
    }
    out += BASE64.charAt(digit);
  } while (vlq > 0);
  return out;
}

/**
 * Decodes a sequence of VLQ groups (used by the tests).
 *
 * @param {string} text
 * @returns {Array.<number>}
 */
function decode(text) {
  var out = [];
  var shift = 0;
  var value = 0;
  var i;
  var digit;
  for (i = 0; i < text.length; i++) {
    digit = BASE64.indexOf(text.charAt(i));
    if (digit < 0) {
      throw new Error('Invalid base64 VLQ character: ' + text.charAt(i));
    }
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
    } else {
      out.push(value & 1 ? -(value >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  return out;
}

/**
 * Base64 of the UTF-8 encoding of `text` (inline source maps).
 *
 * @param {string} text
 * @returns {string}
 */
function base64OfText(text) {
  var bytes = [];
  var out = '';
  var i;
  var c;
  var n;
  for (i = 0; i < text.length; i++) {
    c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
      n = text.charCodeAt(i + 1);
      if (n >= 0xdc00 && n <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (n - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) {
      bytes.push(c);
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    } else if (c < 0x10000) {
      bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    } else {
      bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63),
        0x80 | (c & 63));
    }
  }
  for (i = 0; i < bytes.length; i += 3) {
    n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out += BASE64.charAt(n >> 18) + BASE64.charAt((n >> 12) & 63) +
      (i + 1 < bytes.length ? BASE64.charAt((n >> 6) & 63) : '=') +
      (i + 2 < bytes.length ? BASE64.charAt(n & 63) : '=');
  }
  return out;
}

module.exports = {
  encode: encode,
  decode: decode,
  base64OfText: base64OfText
};
