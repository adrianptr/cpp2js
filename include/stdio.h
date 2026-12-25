// <cstdio> for cpp2js: output to the console (Node.js stdout/stderr, or console.log in the
// browser, line by line) and formatting with printf conversions. Input is not available yet.
#pragma once
#include <cstddef>
#include <cstdarg>
#define EOF (-1)
#define BUFSIZ 8192

namespace std {
struct FILE { int fd; };

namespace __io {
// Writes a JavaScript string to a stream: 1 is the standard output, 2 the error output.
inline void write(int fd, void *s) {
  static void *pending[3] = {0, 0, 0};
  __js__("var o = %0 === 2 ? 'stderr' : 'stdout';"
         "if (typeof process !== 'undefined' && process[o] && process[o].write) { process[o].write(%2); }"
         "else { var t = (typeof %1[%0] === 'string' ? %1[%0] : '') + %2, i = t.lastIndexOf('\\n');"
         " if (i >= 0) { (%0 === 2 ? console.error : console.log).call(console, t.slice(0, i)); t = t.slice(i + 1); }"
         " %1[%0] = t; }" : : (fd), (pending), (s));
}

// The text of a printf conversion: `args` is the array of the arguments, `from` the first one.
inline void *format(const char *fmt, void *args, int from) {
  void *r;
  __js__(
    "var args = %2, k = %3, f = %1;"
    "var num = function (a) { return typeof a === 'object' && a !== null && 'hi' in a ? (a.hi | 0) * 4294967296 + (a.lo >>> 0) : +a; };"
    "var unum = function (a) { return typeof a === 'object' && a !== null && 'hi' in a ? (a.hi >>> 0) * 4294967296 + (a.lo >>> 0) : +a; };"
    "%0 = f.replace(/%([-+ 0#]*)(\\*|\\d+)?(?:\\.(\\*|\\d+))?(hh|h|ll|l|z|j|t|L)?([diouxXeEfFgGcsp%])/g, function (m, flags, w, p, len, c) {"
    "  var a, s, sign = '', n, pad, neg;"
    "  if (c === '%') { return '%'; }"
    "  if (w === '*') { w = args[k++]; if (w < 0) { flags += '-'; w = -w; } } else if (w !== undefined) { w = +w; }"
    "  if (p === '*') { p = args[k++]; if (p < 0) { p = undefined; } } else if (p !== undefined) { p = +p; }"
    "  a = args[k++];"
    "  if (c === 'd' || c === 'i') {"
    "    n = Math.trunc(num(a)); neg = n < 0 || (len === undefined && false); s = String(Math.abs(n)); if (p !== undefined) { while (s.length < p) { s = '0' + s; } }"
    "    sign = neg ? '-' : (flags.indexOf('+') >= 0 ? '+' : (flags.indexOf(' ') >= 0 ? ' ' : ''));"
    "  } else if (c === 'u' || c === 'x' || c === 'X' || c === 'o') {"
    "    n = unum(a); if (len === undefined || len === 'h' || len === 'hh' || len === 'l' || len === 'z') { n = n % 4294967296; if (n < 0) { n += 4294967296; } }"
    "    s = n.toString(c === 'u' ? 10 : (c === 'o' ? 8 : 16)); if (c === 'X') { s = s.toUpperCase(); }"
    "    if (p !== undefined) { while (s.length < p) { s = '0' + s; } }"
    "    if (flags.indexOf('#') >= 0 && n !== 0) { sign = c === 'x' ? '0x' : (c === 'X' ? '0X' : (c === 'o' ? '0' : '')); }"
    "  } else if (c === 'c') { s = String.fromCharCode(+a); }"
    "  else if (c === 's') { s = a === null || a === undefined ? '(null)' : $jsStr(a); if (s === null) { s = '(null)'; } if (p !== undefined) { s = s.slice(0, p); } }"
    "  else if (c === 'p') { s = '0x' + (a && a.i !== undefined ? a.i : 0).toString(16); }"
    "  else {"
    "    n = +a; neg = n < 0 || (n === 0 && 1 / n < 0); n = Math.abs(n);"
    "    if (n !== n) { s = 'nan'; neg = false; } else if (n === Infinity) { s = 'inf'; }"
    "    else if (c === 'f' || c === 'F') { s = n.toFixed(p === undefined ? 6 : p); }"
    "    else if (c === 'e' || c === 'E') { s = n.toExponential(p === undefined ? 6 : p).replace(/e([+-])(\\d)$/, 'e$10$2'); }"
    "    else { var P = p === undefined ? 6 : (p === 0 ? 1 : p); var x = n === 0 ? 0 : Math.floor(Math.log(n) / Math.LN10);"
    "      s = n.toExponential(P - 1); x = +s.split('e')[1];"
    "      if (x < -4 || x >= P) { s = s.replace(/\\.?0+e/, 'e').replace(/e([+-])(\\d)$/, 'e$10$2'); }"
    "      else { s = n.toFixed(Math.max(0, P - 1 - x)); if (s.indexOf('.') >= 0 && flags.indexOf('#') < 0) { s = s.replace(/\\.?0+$/, ''); } } }"
    "    if (c === 'E' || c === 'G') { s = s.toUpperCase(); }"
    "    sign = neg ? '-' : (flags.indexOf('+') >= 0 ? '+' : (flags.indexOf(' ') >= 0 ? ' ' : ''));"
    "  }"
    "  s = sign + s;"
    "  if (w !== undefined && s.length < w) {"
    "    pad = w - s.length;"
    "    if (flags.indexOf('-') >= 0) { s += new Array(pad + 1).join(' '); }"
    "    else if (flags.indexOf('0') >= 0 && c !== 's' && c !== 'c' && !(p !== undefined && 'diuxXo'.indexOf(c) >= 0)) { s = sign + new Array(pad + 1).join('0') + s.slice(sign.length); }"
    "    else { s = new Array(pad + 1).join(' ') + s; }"
    "  }"
    "  return s;"
    "});" : "=" (r) : (fmt), (args), (from));
  return r;
}
inline int length(void *s) { return __js__<int>("%0.length" : (s)); }
inline int charAt(void *s, int i) { return __js__<int>("%0.charCodeAt(%1) | 0" : (s), (i)); }
}

inline FILE *__stdout() { static FILE f = {1}; return &f; }
inline FILE *__stderr() { static FILE f = {2}; return &f; }
inline FILE *__stdin() { static FILE f = {0}; return &f; }

inline int printf(const char *fmt, ...) {
  va_list ap; va_start(ap, fmt);
  void *s = __io::format(fmt, ap.__args, 0);
  __io::write(1, s);
  return __io::length(s);
}
inline int fprintf(FILE *f, const char *fmt, ...) {
  va_list ap; va_start(ap, fmt);
  void *s = __io::format(fmt, ap.__args, 0);
  __io::write(f->fd, s);
  return __io::length(s);
}
inline int snprintf(char *buf, size_t n, const char *fmt, ...) {
  va_list ap; va_start(ap, fmt);
  void *s = __io::format(fmt, ap.__args, 0);
  int len = __io::length(s);
  if (n > 0) {
    size_t i = 0;
    for (; i < (size_t)len && i + 1 < n; ++i) { buf[i] = (char)__io::charAt(s, i); }
    buf[i] = 0;
  }
  return len;
}
inline int sprintf(char *buf, const char *fmt, ...) {
  va_list ap; va_start(ap, fmt);
  void *s = __io::format(fmt, ap.__args, 0);
  int len = __io::length(s);
  for (int i = 0; i < len; ++i) { buf[i] = (char)__io::charAt(s, i); }
  buf[len] = 0;
  return len;
}
inline int puts(const char *s) {
  __io::write(1, __js__<void *>("%0 + '\\n'" : (s)));
  return 1;
}
inline int fputs(const char *s, FILE *f) { __io::write(f->fd, __js__<void *>("%0" : (s))); return 1; }
inline int putchar(int c) { __io::write(1, __js__<void *>("String.fromCharCode(%0)" : (c))); return c; }
inline int fputc(int c, FILE *f) { __io::write(f->fd, __js__<void *>("String.fromCharCode(%0)" : (c))); return c; }
inline int putc(int c, FILE *f) { return fputc(c, f); }
inline int fflush(FILE *) { return 0; }
}
#define stdout (std::__stdout())
#define stderr (std::__stderr())
#define stdin (std::__stdin())
using std::FILE; using std::printf; using std::fprintf; using std::snprintf; using std::sprintf;
using std::puts; using std::fputs; using std::putchar; using std::fputc; using std::putc; using std::fflush;
