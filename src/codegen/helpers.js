'use strict';

/**
 * Runtime helpers of the generated code (D-074). Only the helpers a
 * program uses are emitted, at the top of the bundle; each is ES5 and
 * uses the native ES2015 function when the engine has it.
 */

/** Helpers that another helper needs. */
var DEPENDENCIES = {
  $argmain: ['$Ptr'], $dynobj: [], $dyncast: ['$Ptr', '$dynobj'], $badcast: [], $tolong: ['$i64'], $ufield: [], $ucopy: [], $tobig: [], $delArr: [], $del: [], $destroyRange: [], $dtorArray: [], $atexit: [], $Exc: [], $throw: ['$Exc'], $catches: ['$Exc'], $run: ['$Exc'], $mobj: [], $mcall: ['$mobj'], $mcast: [], $meq: [], $sub: [], $thunk: [], $pcast: ['$Ptr'], $cstr: ['$Ptr'], $fptr: ['$Ptr'], $jsStr: [], $jsFn: [], $jsNew: [], $jsExtends: [], $ref: ['$Ptr'], $needs: [],
  $exportValue: [], $exportVar: [], $library: []
};

/** The source of the 64-bit integer library, without comments (D-083). */
function int64Source() {
  var text = require('../util/int64').factory.toString()
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  return ('var $i64 = (' + text + ')();').split('\n').filter(function (line) {
    return /\S/.test(line);
  });
}

/** Which events end a library on Node.js; Electron's main process tells it through `app` too. */
var NODE_HOOKS = [
  '  process.on(\'exit\', destroy);',
  '  if (process.versions && process.versions.electron && process.type === \'browser\') {',
  '    require(\'electron\').app.on(\'quit\', destroy);',
  '  }'
];

/** And in a page: `pagehide` unless the page is kept to be shown again, `beforeunload` before IE 11. */
var PAGE_HOOKS = [
  '  if (\'onpagehide\' in window) {',
  '    window.addEventListener(\'pagehide\', function (e) {',
  '      if (!e.persisted) {',
  '        destroy();',
  '      }',
  '    });',
  '  } else if (window.addEventListener) {',
  '    window.addEventListener(\'beforeunload\', destroy);',
  '  }'
];

/** The events `$library` listens to, per platform. */
var LIBRARY_HOOKS = {
  node: NODE_HOOKS,
  browser: ['  if (typeof window !== \'undefined\') {'].concat(PAGE_HOOKS.map(indent), '  }'),
  mixed: ['  if (typeof process !== \'undefined\' && process.on) {'].concat(NODE_HOOKS.map(indent),
    '  }', '  if (typeof window !== \'undefined\') {', PAGE_HOOKS.map(indent), '  }')
};

function indent(line) {
  return '  ' + line;
}

/** How `$run` reports an uncaught exception on the error output, per platform. */
var ERROR_REPORT = {
  node: ['    process.stderr.write(m);'],
  browser: ['    console.error(m);'],
  mixed: [
    '    if (typeof process !== \'undefined\' && process.stderr) {',
    '      process.stderr.write(m);',
    '    } else if (typeof console !== \'undefined\') {',
    '      console.error(m);',
    '    }'
  ]
};

var HELPERS = {
  // `main(argc, argv)`: the arguments of the process (or one empty name), each a mutable
  // NUL-terminated array of characters, and a null pointer after the last one.
  $argmain: [
    'function $argmain(main, host) {',
    '  return function () {',
    '    var args = host && typeof process !== \'undefined\' && process.argv ? process.argv.slice(1) : [\'\'];',
    '    var argv = args.map(function (arg) {',
    '      var chars = [];',
    '      var i;',
    '      for (i = 0; i < arg.length; i++) {',
    '        chars.push(arg.charCodeAt(i));',
    '      }',
    '      chars.push(0);',
    '      return new $Ptr(chars, 0);',
    '    });',
    '    argv.push($nil);',
    '    return main(args.length, new $Ptr(argv, 0));',
    '  };',
    '}'
  ],
  // 64-bit integers: immutable Int64 values (two 32-bit halves) and their operations.
  $i64: int64Source(),
  // A floating-point number truncated to a BigInt (ES6 target); NaN and infinities give 0.
  $tobig: [
    'function $tobig(d) {',
    '  if (typeof d === \'bigint\') {',
    '    return d;',
    '  }',
    '  return isFinite(d) ? BigInt(d < 0 ? Math.ceil(d) : Math.floor(d)) : 0n;',
    '}'
  ],
  // A floating-point number as a 64-bit integer, truncated toward zero.
  $tolong: [
    'function $tolong(d) {',
    '  if (typeof d === \'object\') {',
    '    return d;',
    '  }',
    '  return $i64.fromNumber(d < 0 ? Math.ceil(d) : Math.floor(d));',
    '}'
  ],
  // The pointer wrapper (D-078): `a` is the container (an array, an object or a
  // string literal) and `i` the key of the target in it; `i` is undefined when
  // the pointer designates the object `a` itself, and `a` is null for the null
  // pointer `$nil`. Pointers are immutable. An operation the target does not
  // support does nothing (and reads give 0). A container with `__cget`/`__cset` methods (the
  // library's string) reads and writes its elements through them.
  $Ptr: [
    'function $Ptr(a, i) {',
    '  this.a = a;',
    '  this.i = i;',
    '}',
    '$Ptr.prototype.get = function () {',
    '  var a = this.a;',
    '  var v;',
    '  if (a === null) {',
    '    return 0;',
    '  }',
    '  if (this.i === undefined) {',
    '    return a;',
    '  }',
    '  if (typeof a === \'string\') {',
    '    return this.i >= 0 && this.i < a.length ? a.charCodeAt(this.i) : 0;',
    '  }',
    '  if (a.__cget) {',
    '    return a.__cget(this.i);',
    '  }',
    '  v = a[this.i];',
    '  return v === undefined ? 0 : v;',
    '};',
    '$Ptr.prototype.set = function (v) {',
    '  if (this.a !== null && this.i !== undefined && typeof this.a !== \'string\') {',
    '    if (this.a.__cset) {',
    '      this.a.__cset(this.i, v);',
    '    } else {',
    '      this.a[this.i] = v;',
    '    }',
    '  }',
    '  return v;',
    '};',
    '$Ptr.prototype.at = function (n) {',
    '  var v;',
    '  if (this.a === null || this.i === undefined) {',
    '    return n === 0 ? this.get() : 0;',
    '  }',
    '  if (typeof this.a === \'string\') {',
    '    return this.i + n >= 0 && this.i + n < this.a.length ? this.a.charCodeAt(this.i + n) : 0;',
    '  }',
    '  if (this.a.__cget) {',
    '    return this.a.__cget(this.i + n);',
    '  }',
    '  v = this.a[this.i + n];',
    '  return v === undefined ? 0 : v;',
    '};',
    '$Ptr.prototype.put = function (n, v) {',
    '  if (this.a !== null && this.i !== undefined && typeof this.a !== \'string\') {',
    '    if (this.a.__cset) {',
    '      this.a.__cset(this.i + n, v);',
    '    } else {',
    '      this.a[this.i + n] = v;',
    '    }',
    '  }',
    '  return v;',
    '};',
    '$Ptr.prototype.add = function (n) {',
    '  if (n === 0 || this.a === null) {',
    '    return this;',
    '  }',
    '  return this.i === undefined ? $nil : new $Ptr(this.a, this.i + n);',
    '};',
    // The order of two pointers: by index inside one container, else by the order the containers were first
    // compared or printed, so that distinct objects are distinct keys of sets and maps.
    '$Ptr.prototype.diff = function (q) {',
    '  if (this.a === q.a) {',
    '    return this.i === undefined || q.i === undefined ? 0 : this.i - q.i;',
    '  }',
    '  if (this.eq(q)) {',
    '    return 0;',
    '  }',
    '  if (typeof this.a === \'string\' && typeof q.a === \'string\') {',
    '    return this.a < q.a ? -1 : 1;',
    '  }',
    '  return $Ptr.order(this.a) - $Ptr.order(q.a);',
    '};',
    '$Ptr.order = function (a) {',
    '  if (a === null || typeof a !== \'object\' && typeof a !== \'function\') {',
    '    return 0;',
    '  }',
    '  if (!Object.prototype.hasOwnProperty.call(a, \'$order\') && Object.isExtensible(a)) {',
    '    Object.defineProperty(a, \'$order\', { value: ($Ptr.count = ($Ptr.count || 0) + 1) });',
    '  }',
    '  return a.$order || 0;',
    '};',
    // The number `%p` prints: zero for the null pointer only.
    '$Ptr.prototype.address = function () {',
    '  return this.a === null ? 0 : (typeof this.a === \'string\' ? 1 : $Ptr.order(this.a)) * 65536 + (this.i || 0);',
    '};',
    '$Ptr.prototype.eq = function (q) {',
    '  if (this === q) {',
    '    return true;',
    '  }',
    '  if (this.a === null || q.a === null) {',
    '    return this.a === q.a;',
    '  }',
    '  if (this.a === q.a && this.i === q.i) {',
    '    return true;',
    '  }',
    '  return (this.i === undefined || q.i === undefined) && this.get() === q.get();',
    '};',
    'var $nil = new $Ptr(null, undefined);'
  ],
  // A binding the program uses needs this major version of its runtime, or a newer one (D-144).
  $needs: [
    'function $needs(runtime, version) {',
    '  var versions = typeof process === \'object\' && process.versions;',
    '  var found = versions && versions[runtime];',
    '  if (!found || parseInt(found, 10) < version) {',
    '    throw new Error(\'cpp2js: this program needs \' + runtime + \' \' + version + \' or later, \' +',
    '      (found ? \'but runs on \' + runtime + \' \' + found : \'but \' + runtime + \' is not available\'));',
    '  }',
    '}'
  ],
  // A pointer to a JavaScript object; null and undefined are the null pointer (D-143).
  $ref: [
    'function $ref(o) {',
    '  return o === null || o === undefined ? $nil : new $Ptr(o);',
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
  // The elements `from` to `to` of a container's buffer that have a destructor.
  $destroyRange: [
    'function $destroyRange(a, from, to) {',
    '  var i;',
    '  for (i = from; i < to; i++) {',
    '    if (a[i] && a[i].$dtor) {',
    '      a[i].$dtor();',
    '    }',
    '  }',
    '}'
  ],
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
  // `extern "C"` functions and variables as properties of the export targets (D-014, D-101).
  $exportValue: [
    'function $exportValue(t, n, v) {',
    '  if (t) {',
    '    t[n] = v;',
    '  }',
    '}'
  ],
  $exportVar: [
    'function $exportVar(t, n, get, set) {',
    '  if (t) {',
    '    Object.defineProperty(t, n, { enumerable: true, configurable: true, get: get, set: set });',
    '  }',
    '}'
  ],
  // The destructor of a library: `$hooks` calls it when the process or the page ends.
  $library: [
    'function $library(finish) {',
    '  var done = false;',
    '  function destroy() {',
    '    if (!done) {',
    '      done = true;',
    '      if (finish) {',
    '        finish();',
    '      }',
    '    }',
    '  }',
    '$HOOKS',
    '  return destroy;',
    '}'
  ],
  // Destructors of objects of static storage duration, run in reverse order after `main` returns.
  // Exceptions: a thrown C++ object travels in an `$Exc` with the names of its types (the class and
  // its bases) so that a handler can test them; foreign JavaScript errors only match `catch (...)`.
  $Exc: [
    'function $Exc(v, k) {',
    '  this.v = v;',
    '  this.k = k;',
    '}'
  ],
  $throw: [
    'function $throw(v, k) {',
    '  throw k === undefined ? v : new $Exc(v, k);',
    '}'
  ],
  $catches: [
    'function $catches(e, k) {',
    '  return e instanceof $Exc && e.k.indexOf(k) >= 0;',
    '}'
  ],
  // Runs `main`; an exception nobody caught ends the program as std::terminate does.
  $run: [
    'function $run(f) {',
    '  try {',
    '    return f();',
    '  } catch (e) {',
    '    if (!(e instanceof $Exc)) {',
    '      throw e;',
    '    }',
    '    var m = \'terminate called after throwing an instance of \\\'\' + e.k[0] + \'\\\'\\n\';',
    '$ERR',
    '    return 134;',
    '  }',
    '}'
  ],
  $atexit: [
    'var $exits = [];',
    'function $atexit(f) {',
    '  $exits.push(f);',
    '}',
    'function $runExit() {',
    '  while ($exits.length) {',
    '    $exits.pop()();',
    '  }',
    '}'
  ],
  // The subobject of a secondary base class: an instance of the base that knows its enclosing object.
  $sub: [
    'function $sub(s, outer) {',
    '  s.$outer = outer;',
    '  return s;',
    '}'
  ],
  // A virtual function of a secondary base forwarded to the function of the enclosing object that overrides it.
  $thunk: [
    'function $thunk(s, name, outer, target) {',
    '  s[name] = function () {',
    '    return outer[target].apply(outer, arguments);',
    '  };',
    '}'
  ],
  // A pointer to a class converted to a base or derived class that is a different JavaScript object.
  $pcast: [
    'function $pcast(p, f) {',
    '  return p.a === null ? p : new $Ptr(f(p.get()));',
    '}'
  ],
  // `dynamic_cast`: the only subobject of class `c` of the complete object that `o` is part of,
  // or null. Without a class, the complete object.
  $dynobj: [
    'function $dynobj(o, c) {',
    '  var found = [];',
    '  var seen = [];',
    '  function visit(x) {',
    '    var k;',
    '    if (seen.indexOf(x) === -1) {',
    '      seen.push(x);',
    '      if (x instanceof c) {',
    '        found.push(x);',
    '      }',
    '      for (k in x) {',
    '        if (k.indexOf(\'$sb$\') === 0 || k.indexOf(\'$vb$\') === 0) {',
    '          visit(x[k]);',
    '        }',
    '      }',
    '    }',
    '  }',
    '  while (o.$outer) {',
    '    o = o.$outer;',
    '  }',
    '  if (c === null) {',
    '    return o;',
    '  }',
    '  visit(o);',
    '  return found.length === 1 ? found[0] : null;',
    '}'
  ],
  $dyncast: [
    'function $dyncast(p, c) {',
    '  var o;',
    '  var r;',
    '  if (p.a === null) {',
    '    return p;',
    '  }',
    '  o = p.get();',
    '  r = $dynobj(o, c);',
    '  return r === o ? p : r === null ? $nil : new $Ptr(r, undefined);',
    '}'
  ],
  $badcast: [
    'function $badcast() {',
    '  throw new Error(\'std::bad_cast\');',
    '}'
  ],
  // Pointers to members are `{k: property, s: [subobject properties]}` (or null).
  $mobj: [
    'function $mobj(o, p) {',
    '  var i;',
    '  for (i = 0; i < p.s.length; i++) {',
    '    o = o[p.s[i]];',
    '  }',
    '  return o;',
    '}'
  ],
  $mcall: [
    'function $mcall(o, p, args) {',
    '  var t = $mobj(o, p);',
    '  return t[p.k].apply(t, args);',
    '}'
  ],
  $mcast: [
    'function $mcast(p, s) {',
    '  return p === null ? null : { k: p.k, s: s.concat(p.s) };',
    '}'
  ],
  $meq: [
    'function $meq(a, b) {',
    '  return a === b || (a !== null && b !== null && a.k === b.k && a.s.join() === b.s.join());',
    '}'
  ],
  // `delete[] p` for objects with destructors, last element first.
  $delArr: [
    'function $delArr(p) {',
    '  var i;',
    '  if (p.a !== null && p.i !== undefined) {',
    '    for (i = p.a.length - 1; i >= p.i; i--) {',
    '      p.a[i].$dtor();',
    '    }',
    '  }',
    '}'
  ],
  // A `char` pointer as a JavaScript string (null for the null pointer).
  $jsStr: [
    'function $jsStr(p) {',
    '  var a = p.a;',
    '  var s = \'\';',
    '  var i;',
    '  if (a === null) {',
    '    return null;',
    '  }',
    '  if (typeof a === \'string\') {',
    '    return a.slice(p.i);',
    '  }',
    '  for (i = p.i; a[i]; i++) {',
    '    s += String.fromCharCode(a[i]);',
    '  }',
    '  return s;',
    '}'
  ],
  // A pointer to a function as the function (null for the null pointer).
  $jsFn: [
    'function $jsFn(p) {',
    '  return p.a === null ? null : p.get();',
    '}'
  ],
  // A string from JavaScript as a read-only `const char *`.
  $cstr: [
    'function $cstr(s) {',
    '  return typeof s === \'string\' ? new $Ptr(s, 0) : $nil;',
    '}'
  ],
  // A function from JavaScript as a pointer to function.
  $fptr: [
    'function $fptr(f) {',
    '  return typeof f === \'function\' ? new $Ptr(f, undefined) : $nil;',
    '}'
  ],
  // A member of a union: an accessor of the prototype over a typed-array view of the
  // shared bytes; `kind` is 'n' (number), 'b' (bool) or 'a' (array: the view itself).
  $ufield: [
    'function $ufield(C, name, view, kind) {',
    '  Object.defineProperty(C.prototype, name, {',
    '    configurable: true,',
    '    get: function () {',
    '      var v = this[view];',
    '      return kind === \'a\' ? v : kind === \'b\' ? v[0] !== 0 : v[0];',
    '    },',
    '    set: function (x) {',
    '      if (kind !== \'a\') {',
    '        this[view][0] = x;',
    '      }',
    '    }',
    '  });',
    '}'
  ],
  // Copies the bytes of a union.
  $ucopy: [
    'function $ucopy(dst, src) {',
    '  new Uint8Array(dst.$b).set(new Uint8Array(src.$b));',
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
  // The object of a class derived from a JavaScript class: built by the base, given the prototype and the
  // fields of the class (D-141).
  $jsNew: [
    'function $jsNew(self, base, args) {',
    '  var type = self.constructor;',
    '  var object;',
    '  if (typeof Reflect === \'object\' && Reflect.construct) {',
    '    object = Reflect.construct(base, args, type);',
    '  } else {',
    '    object = Object.create(type.prototype);',
    '    object = base.apply(object, args) || object;',
    '  }',
    '  type.call(object);',
    '  return object;',
    '}'
  ],
  $jsExtends: [
    'function $jsExtends(derived, base) {',
    '  if (Object.setPrototypeOf) {',
    '    Object.setPrototypeOf(derived.prototype, base.prototype);',
    '    Object.setPrototypeOf(derived, base);',
    '  } else {',
    '    derived.prototype.__proto__ = base.prototype;',
    '  }',
    '}'
  ],
  // `delete p`: runs the destructor of the object a non-null pointer designates.
  $del: [
    'function $del(p) {',
    '  if (p.a !== null) {',
    '    p.get().$dtor();',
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
  var lines = HELPERS[name];
  // Some code depends on the platform (D-013): how to report an uncaught exception, and which events
  // end a library.
  [['$ERR', ERROR_REPORT], ['$HOOKS', LIBRARY_HOOKS]].forEach(function (part) {
    var at = lines.indexOf(part[0]);
    if (at !== -1) {
      lines = lines.slice(0, at).concat(part[1][platform] || part[1].mixed, lines.slice(at + 1));
    }
  });
  return lines;
}

/** The platform of the program being generated (`browser`, `node` or `mixed`). */
var platform = 'browser';

function setPlatform(value) {
  platform = value || 'browser';
}

/** Helpers that `name` needs. */
function dependencies(name) {
  return DEPENDENCIES[name] || [];
}

module.exports = {
  HELPERS: HELPERS,
  helperLines: helperLines,
  setPlatform: setPlatform,
  dependencies: dependencies
};
