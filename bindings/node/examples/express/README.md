# A third-party library: Express

A small web server with [Express](https://expressjs.com), which asks itself two addresses and then stops. Express
is not part of the bindings: the program declares what it uses in [express.hpp](express.hpp), with `extern "JS"`.
Any package of npm can be used this way.

## Files

- [server.cpp](server.cpp) — the program
- [express.hpp](express.hpp) — the declarations of Express
- [package.json](package.json) — the dependency for npm

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js server.cpp --platform node -o server.js
```

Then install the library and run the program with Node.js 24 or later:

```sh
npm install
node server.js
```

## Generated JavaScript

```js
(function () {
  'use strict';
  var cpp2jsStd = (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : global).cpp2jsStd;
  if (!cpp2jsStd) {
    cpp2jsStd = require('./stdlib.js');
  }
  if (cpp2jsStd.p !== 'node/es5') {
    throw new Error('cpp2js: the standard library was built for (platform/target) ' + (cpp2jsStd.p + ', but this program is node/es5'));
  }
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $cstr = cpp2jsStd.h.$cstr, $def = cpp2jsStd.h.$def, $del = cpp2jsStd.h.$del, $extends = cpp2jsStd.h.$extends, $jsFn = cpp2jsStd.h.$jsFn, $jsStr = cpp2jsStd.h.$jsStr, $needs = cpp2jsStd.h.$needs, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var $mod_http;
  var $mod_express;
  var js = {};
  var node = {};
  js.value = function value() {
    $def(this, '$1d3lig', $nil);
  };
  js.object = function object() {
    js.value.call(this);
  };
  $extends(js.object, js.value);
  js.__conv$$js_value = function __conv$$js_value() {};
  std.function$$fn_void_of_js_value = function function$$fn_void_of_js_value() {
    $def(this, '$13w0io', $nil);
  };
  std.function$$fn_void_of_js_value.base = function base() {};
  js.function$$fn_void_of_js_value = function function$$fn_void_of_js_value() {
    $def(this, '$104hcg', 0);
    $def(this, '$1sboek', null);
  };
  std.function$$fn_void_of_void = function function$$fn_void_of_void() {
    $def(this, '$1k66x4', $nil);
  };
  std.function$$fn_void_of_void.base = function base() {};
  js.function$$fn_void_of_void = function function$$fn_void_of_void() {
    $def(this, '$1sp10g', 0);
    $def(this, '$1r6zlg', null);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr() {
    $def(this, '$1joh34', $nil);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.base = function base() {};
  js.function$$fn_void_of_node_http_IncomingMessage_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr() {
    $def(this, '$11q7wk', 0);
    $def(this, '$1ffrcc', null);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr = function function$$fn_void_of_Request_ptr_Response_ptr() {
    $def(this, '$1dmteg', $nil);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.base = function base() {};
  js.function$$fn_void_of_Request_ptr_Response_ptr = function function$$fn_void_of_Request_ptr_Response_ptr() {
    $def(this, '$147p8o', 0);
    $def(this, '$1vwsw4', null);
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_12_26 = function holder$$lambda_at_server_cpp_12_26() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_12_26, std.function$$fn_void_of_js_value.base);
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_10_18 = function holder$$lambda_at_server_cpp_10_18() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_10_18, std.function$$fn_void_of_node_http_IncomingMessage_ptr.base);
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_23_28 = function holder$$lambda_at_server_cpp_23_28() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_23_28, std.function$$fn_void_of_Request_ptr_Response_ptr.base);
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_26_20 = function holder$$lambda_at_server_cpp_26_20() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_26_20, std.function$$fn_void_of_Request_ptr_Response_ptr.base);
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_36_33 = function holder$$lambda_at_server_cpp_36_33() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_36_33, std.function$$fn_void_of_void.base);
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_35_29 = function holder$$lambda_at_server_cpp_35_29() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_35_29, std.function$$fn_void_of_void.base);
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_33_27 = function holder$$lambda_at_server_cpp_33_27() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_33_27, std.function$$fn_void_of_void.base);
  js.__conv$$node_http_IncomingMessage_ptr = function __conv$$node_http_IncomingMessage_ptr() {};
  js.__conv$$Request_ptr = function __conv$$Request_ptr() {};
  js.__conv$$Response_ptr = function __conv$$Response_ptr() {};
  js.value.__raw = function (x) {
    return x.$1d3lig;
  };
  js.value.__from = function (x) {
    var r = new js.value().$init$void();
    r.$1d3lig = x;
    return new js.value().$move(r);
  };
  js.value.prototype.__tojs = function () {
    return this.$1d3lig;
  };
  js.value.__fromjs = function (x) {
    return js.value.__from(x);
  };
  js.value.prototype.$init$void = function () {
    this.$1d3lig = (function () {
      return undefined;
    }).call(this);
    return this;
  };
  js.value.prototype.$init$int = function (n) {
    this.$1d3lig = (function ($0) {
      return $0;
    }).call(this, n);
    return this;
  };
  js.value.prototype.$init$const_char_ptr = function (s) {
    this.$1d3lig = (function ($0) {
      return $0;
    }).call(this, $jsStr(s));
    return this;
  };
  js.value.prototype.$init$const_std_basic_string_char_ref = function (s) {
    this.$1d3lig = (function ($0) {
      return $0;
    }).call(this, $jsStr(s.c_str()));
    return this;
  };
  js.value.object = function () {
    var r = new js.value().$init$void();
    r.$1d3lig = (function () {
      return {};
    }).call(this);
    return new js.value().$move(r);
  };
  js.value.prototype.get = function (name) {
    var r = new js.value().$init$void();
    r.$1d3lig = (function ($0, $1) {
      return $0[$1];
    }).call(this, this.$1d3lig, $jsStr(name));
    return new js.value().$move(r);
  };
  js.value.prototype.set$const_char_ptr$const_js_value_ref = function (name, x) {
    (function ($0, $1, $2) {
      $0[$1] = $2;
    }).call(this, this.$1d3lig, $jsStr(name), x.$1d3lig);
  };
  js.value.prototype.to_int = function () {
    return (function ($0) {
      return $0 | 0;
    }).call(this, this.$1d3lig) | 0;
  };
  js.value.prototype.to_string = function () {
    return new std.basic_string$$char().$init$const_char_ptr($cstr((function ($0) {
      return String($0);
    }).call(this, this.$1d3lig)));
  };
  js.object.prototype.$init$void = function () {
    js.value.prototype.$move.call(this, js.value.object());
    return this;
  };
  js.object.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
  };
  js.object.__fromjs$$object = function (x) {
    return new js.object().$init$const_js_value_ref(js.value.__from(x));
  };
  js.__conv$$js_value.from = function (v) {
    return new js.value().$copy(v);
  };
  std.function$$fn_void_of_js_value.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_js_value.prototype.$dtor = function () {
    $del(this.$13w0io);
  };
  std.function$$fn_void_of_js_value.prototype.operator_call = function (a) {
    return this.$13w0io.get().call$(new js.value().$move(a));
  };
  $def(js.function$$fn_void_of_js_value, '$17fso8', function (k, args) {
    return js.__run$$void$js_value$std_function_void_js_value_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_js_value.prototype.__tojs = function () {
    return js.value.__raw(this.$1sboek);
  };
  std.function$$fn_void_of_void.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_void.prototype.$dtor = function () {
    $del(this.$1k66x4);
  };
  std.function$$fn_void_of_void.prototype.operator_call = function () {
    return this.$1k66x4.get().call$();
  };
  $def(js.function$$fn_void_of_void, '$1pd43s', function (k, args) {
    return js.__run$$void$std_function_void_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_void.prototype.$init$void = function () {
    this.$1r6zlg = new js.value().$init$void();
    return this;
  };
  js.function$$fn_void_of_void.prototype.__tojs = function () {
    return js.value.__raw(this.$1r6zlg);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.$dtor = function () {
    $del(this.$1joh34);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.operator_call = function (a) {
    return this.$1joh34.get().call$(a);
  };
  $def(js.function$$fn_void_of_node_http_IncomingMessage_ptr, '$13ebaw', function (k, args) {
    return js.__run$$void$node_http_IncomingMessage_ptr$std_function_void_node_http_IncomingMessage_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.__tojs = function () {
    return js.value.__raw(this.$1ffrcc);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_Request_ptr_Response_ptr.prototype.$dtor = function () {
    $del(this.$1dmteg);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.prototype.operator_call = function (a, a$1) {
    return this.$1dmteg.get().call$(a, a$1);
  };
  $def(js.function$$fn_void_of_Request_ptr_Response_ptr, '$1g5fuc', function (k, args) {
    return js.__run$$void$Request_ptr$Response_ptr$std_function_void_Request_Response_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_Request_ptr_Response_ptr.prototype.__tojs = function () {
    return js.value.__raw(this.$1vwsw4);
  };
  js.function$$fn_void_of_js_value.prototype.$init$lambda_at_server_cpp_12_26 = function (fn) {
    this.$1sboek = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_js_value().$init$lambda_at_server_cpp_12_26(fn));
    this.$1sboek.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_js_value.$17fso8)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.$init$lambda_at_server_cpp_10_18 = function (fn) {
    this.$1ffrcc = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr().$init$lambda_at_server_cpp_10_18(fn));
    this.$1ffrcc.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_node_http_IncomingMessage_ptr.$13ebaw)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_Request_ptr_Response_ptr.prototype.$init$lambda_at_server_cpp_23_28 = function (fn) {
    this.$1vwsw4 = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_Request_ptr_Response_ptr().$init$lambda_at_server_cpp_23_28(fn));
    this.$1vwsw4.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_Request_ptr_Response_ptr.$1g5fuc)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_Request_ptr_Response_ptr.prototype.$init$lambda_at_server_cpp_26_20 = function (fn) {
    this.$1vwsw4 = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_Request_ptr_Response_ptr().$init$lambda_at_server_cpp_26_20(fn));
    this.$1vwsw4.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_Request_ptr_Response_ptr.$1g5fuc)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_36_33 = function (fn) {
    this.$1r6zlg = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_void().$init$lambda_at_server_cpp_36_33(fn));
    this.$1r6zlg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_void.$1pd43s)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_35_29 = function (fn) {
    this.$1r6zlg = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_void().$init$lambda_at_server_cpp_35_29(fn));
    this.$1r6zlg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_void.$1pd43s)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_33_27 = function (fn) {
    this.$1r6zlg = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_void().$init$lambda_at_server_cpp_33_27(fn));
    this.$1r6zlg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_void.$1pd43s)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_12_26.prototype.$init = function (x) {
    std.function$$fn_void_of_js_value.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_12_26.prototype.call$ = function (a) {
    return this.f(new js.value().$move(a));
  };
  std.function$$fn_void_of_js_value.prototype.$init$lambda_at_server_cpp_12_26 = function (f) {
    this.$13w0io = new $Ptr(new std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_12_26().$init(f));
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_10_18.prototype.$init = function (x) {
    std.function$$fn_void_of_node_http_IncomingMessage_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_10_18.prototype.call$ = function (a) {
    return this.f(a);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.$init$lambda_at_server_cpp_10_18 = function (f) {
    this.$1joh34 = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_10_18().$init(f));
    return this;
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_23_28.prototype.$init = function (x) {
    std.function$$fn_void_of_Request_ptr_Response_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_23_28.prototype.call$ = function (a, a$1) {
    return this.f(a, a$1);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.prototype.$init$lambda_at_server_cpp_23_28 = function (f) {
    this.$1dmteg = new $Ptr(new std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_23_28().$init(f));
    return this;
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_26_20.prototype.$init = function (x) {
    std.function$$fn_void_of_Request_ptr_Response_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_26_20.prototype.call$ = function (a, a$1) {
    return this.f(a, a$1);
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.prototype.$init$lambda_at_server_cpp_26_20 = function (f) {
    this.$1dmteg = new $Ptr(new std.function$$fn_void_of_Request_ptr_Response_ptr.holder$$lambda_at_server_cpp_26_20().$init(f));
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_36_33.prototype.$init = function (x) {
    std.function$$fn_void_of_void.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_36_33.prototype.call$ = function () {
    return this.f();
  };
  std.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_36_33 = function (f) {
    this.$1k66x4 = new $Ptr(new std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_36_33().$init(f));
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_35_29.prototype.$init = function (x) {
    std.function$$fn_void_of_void.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_35_29.prototype.call$ = function () {
    return this.f();
  };
  std.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_35_29 = function (f) {
    this.$1k66x4 = new $Ptr(new std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_35_29().$init(f));
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_33_27.prototype.$init = function (x) {
    std.function$$fn_void_of_void.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_33_27.prototype.call$ = function () {
    return this.f();
  };
  std.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_33_27 = function (f) {
    this.$1k66x4 = new $Ptr(new std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_33_27().$init(f));
    return this;
  };
  js.__conv$$node_http_IncomingMessage_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.__conv$$Request_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.__conv$$Response_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.value.prototype.$move = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  js.value.prototype.$copy = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  js.object.prototype.$copy = function (o) {
    js.value.prototype.$copy.call(this, o);
    return this;
  };
  js.function$$fn_void_of_void.prototype.$copy = function (o) {
    this.$1sp10g = o.$1sp10g;
    this.$1r6zlg = new js.value().$copy(o.$1r6zlg);
    return this;
  };
  js.value.prototype.$moveAssign = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  std.function$$fn_void_of_js_value.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_Request_ptr_Response_ptr.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_void.base.prototype.$init = function () {
    return this;
  };
  function $js_AddressInfo_port() {
    return this.port;
  }
  function $js_IncomingMessage_statusCode() {
    return js.value.__fromjs(this.statusCode).to_int();
  }
  function ask(port, path, next) {
    var $t1, $t2, $t3;
    var url = ($t3 = std.operator_add$$char$const_std_basic_string_char_ref$const_std_basic_string_char_ref($t2 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('http://127.0.0.1:', 0), $t1 = std.to_string$int(port)), path), $t2.$dtor(), $t1.$dtor(), $t3);
    try {
      $ref($mod_http.get(url.__tojs(), new js.function$$fn_void_of_node_http_IncomingMessage_ptr().$init$lambda_at_server_cpp_10_18((function (next) {
        return function (response) {
          var $t4;
          response.a.setEncoding(($t4 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('utf8', 0))).__tojs()), $t4.$dtor();
          $ref(response.a.on(new js.value().$init$const_char_ptr(new $Ptr('data', 0)).__tojs(), new js.function$$fn_void_of_js_value().$init$lambda_at_server_cpp_12_26((function (response) {
            return function (body) {
              var $t5;
              std.printf(new $Ptr('%d %s\n', 0), $js_IncomingMessage_statusCode.call(response.a), ($t5 = body.to_string()).c_str()), $t5.$dtor();
            };
          })(response)).__tojs()));
          $ref(response.a.on(new js.value().$init$const_char_ptr(new $Ptr('end', 0)).__tojs(), next.__tojs()));
        };
      })(new js.function$$fn_void_of_void().$copy(next))).__tojs()));
    } finally {
      url.$dtor();
    }
  }
  function main() {
    var $t1, $t2;
    var app = $ref($mod_express());
    app.a.use(js.value.__fromjs($mod_express.json()).__tojs());
    app.a.get(($t1 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('/hello/:name', 0))).__tojs(), new js.function$$fn_void_of_Request_ptr_Response_ptr().$init$lambda_at_server_cpp_23_28(function (request, response) {
      var $t2, $t3;
      response.a.send(($t3 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('hello ', 0), $t2 = js.object.__fromjs$$object(request.a.params).get(new $Ptr('name', 0)).to_string())).__tojs()), $t3.$dtor(), $t2.$dtor();
    }).__tojs()), $t1.$dtor();
    app.a.get(($t2 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('/sum', 0))).__tojs(), new js.function$$fn_void_of_Request_ptr_Response_ptr().$init$lambda_at_server_cpp_26_20(function (request, response) {
      var result = new js.object().$init$void();
      result.set$const_char_ptr$const_js_value_ref(new $Ptr('sum', 0), new js.value().$init$int((js.object.__fromjs$$object(request.a.query).get(new $Ptr('a', 0)).to_int() + js.object.__fromjs$$object(request.a.query).get(new $Ptr('b', 0)).to_int()) | 0));
      response.a.json(result.__tojs());
    }).__tojs()), $t2.$dtor();
    $s9$server = $ref(app.a.listen(0, new js.function$$fn_void_of_void().$init$lambda_at_server_cpp_33_27(function () {
      var $t3;
      var port = $js_AddressInfo_port.call($ref($s9$server.a.address()).a);
      ask(port, $t3 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('/hello/Ada', 0)), new js.function$$fn_void_of_void().$init$lambda_at_server_cpp_35_29((function (port) {
        return function () {
          var $t4;
          ask(port, $t4 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('/sum?a=2&b=3', 0)), new js.function$$fn_void_of_void().$init$lambda_at_server_cpp_36_33(function () {
            $ref($s9$server.a.close());
          })), $t4.$dtor();
        };
      })(port))), $t3.$dtor();
    }).__tojs()));
  }
  std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref = function (a, b) {
    var r = new std.basic_string$$char().$init$const_char_ptr(a);
    try {
      r.operator_add_assign$const_std_basic_string_char_ref(b);
      return new std.basic_string$$char().$init$const_std_basic_string_char_ref(r);
    } finally {
      r.$dtor();
    }
  };
  js.__run$$void$js_value$std_function_void_js_value_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$js_value(a, 0));
  };
  js.__run$$void$node_http_IncomingMessage_ptr$std_function_void_node_http_IncomingMessage_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$node_http_IncomingMessage_ptr(a, 0));
  };
  js.__run$$void$Request_ptr$Response_ptr$std_function_void_Request_Response_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$Request_ptr(a, 0), js.__arg$$Response_ptr(a, 1));
  };
  js.__run$$void$std_function_void_ref$void_ptr = function (f, a) {
    return f.operator_call();
  };
  js.__arg$$js_value = function (args, i) {
    return js.__conv$$js_value.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$node_http_IncomingMessage_ptr = function (args, i) {
    return js.__conv$$node_http_IncomingMessage_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$Request_ptr = function (args, i) {
    return js.__conv$$Request_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$Response_ptr = function (args, i) {
    return js.__conv$$Response_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  var $s9$server = $nil;
  function $startup($main) {
    $needs('node', 24);
    $mod_http = require('http');
    $mod_express = require('express');
    return $main;
  }
  var $status = $startup(main)();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
200 hello Ada
200 {"sum":5}
```

## How the library is declared

- `[[js::module("express")]]` on a namespace binds its names to the exports of the module.
- On a function (or a variable) it says that the declaration **is** the module: `express()` calls what
  `require("express")` gives.
- The objects of the library are classes used through pointers; only the members the program uses need to be declared.
- A lambda is passed as a JavaScript function, and its parameters are the declared classes.
