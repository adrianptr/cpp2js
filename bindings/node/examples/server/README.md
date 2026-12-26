# HTTP server and client

A server that answers one request of its own client.

## Files

- [server.cpp](server.cpp)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js server.cpp --platform node -o server.js
```

Then run it with Node.js 24 or later:

```sh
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
  var js = {};
  var node = {};
  js.value = function value() {
    $def(this, '$1d3lig', $nil);
  };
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
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr() {
    $def(this, '$128r6c', $nil);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.base = function base() {};
  js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr() {
    $def(this, '$1x9tys', 0);
    $def(this, '$1lmsn4', null);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr() {
    $def(this, '$1joh34', $nil);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.base = function base() {};
  js.function$$fn_void_of_node_http_IncomingMessage_ptr = function function$$fn_void_of_node_http_IncomingMessage_ptr() {
    $def(this, '$11q7wk', 0);
    $def(this, '$1ffrcc', null);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.holder$$lambda_at_server_cpp_8_45 = function holder$$lambda_at_server_cpp_8_45() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.holder$$lambda_at_server_cpp_8_45, std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.base);
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_19_28 = function holder$$lambda_at_server_cpp_19_28() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_19_28, std.function$$fn_void_of_js_value.base);
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_20_27 = function holder$$lambda_at_server_cpp_20_27() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_20_27, std.function$$fn_void_of_void.base);
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_16_20 = function holder$$lambda_at_server_cpp_16_20() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_16_20, std.function$$fn_void_of_node_http_IncomingMessage_ptr.base);
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_13_21 = function holder$$lambda_at_server_cpp_13_21() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_13_21, std.function$$fn_void_of_void.base);
  js.__conv$$node_http_IncomingMessage_ptr = function __conv$$node_http_IncomingMessage_ptr() {};
  js.__conv$$node_http_ServerResponse_ptr = function __conv$$node_http_ServerResponse_ptr() {};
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
  js.value.prototype.get = function (name) {
    var r = new js.value().$init$void();
    r.$1d3lig = (function ($0, $1) {
      return $0[$1];
    }).call(this, this.$1d3lig, $jsStr(name));
    return new js.value().$move(r);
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
  std.basic_string$$char.__fromjs = function (v) {
    var r = new std.basic_string$$char().$init$void();
    try {
      r.$19d7k0 = (function ($0, $1) {
        $0 = $1 === null || $1 === undefined ? '' : String($1);
        return $0;
      }).call(this, void 0, v);
      return new std.basic_string$$char().$init$const_std_basic_string_char_ref(r);
    } finally {
      r.$dtor();
    }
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
  js.function$$fn_void_of_void.prototype.__tojs = function () {
    return js.value.__raw(this.$1r6zlg);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.prototype.$dtor = function () {
    $del(this.$128r6c);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.prototype.operator_call = function (a, a$1) {
    return this.$128r6c.get().call$(a, a$1);
  };
  $def(js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr, '$15j7mg', function (k, args) {
    return js.__run$$void$node_http_IncomingMessage_ptr$node_http_ServerResponse_ptr$std_function_void_node_http_IncomingMessage_node_http_ServerResponse_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.prototype.__tojs = function () {
    return js.value.__raw(this.$1lmsn4);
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
  js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.prototype.$init$lambda_at_server_cpp_8_45 = function (fn) {
    this.$1lmsn4 = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr().$init$lambda_at_server_cpp_8_45(fn));
    this.$1lmsn4.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.$15j7mg)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_js_value.prototype.$init$lambda_at_server_cpp_19_28 = function (fn) {
    this.$1sboek = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_js_value().$init$lambda_at_server_cpp_19_28(fn));
    this.$1sboek.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_js_value.$17fso8)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_20_27 = function (fn) {
    this.$1r6zlg = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_void().$init$lambda_at_server_cpp_20_27(fn));
    this.$1r6zlg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_void.$1pd43s)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.$init$lambda_at_server_cpp_16_20 = function (fn) {
    this.$1ffrcc = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr().$init$lambda_at_server_cpp_16_20(fn));
    this.$1ffrcc.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_node_http_IncomingMessage_ptr.$13ebaw)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_13_21 = function (fn) {
    this.$1r6zlg = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_void().$init$lambda_at_server_cpp_13_21(fn));
    this.$1r6zlg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_void.$1pd43s)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.holder$$lambda_at_server_cpp_8_45.prototype.$init = function (x) {
    std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.holder$$lambda_at_server_cpp_8_45.prototype.call$ = function (a, a$1) {
    return this.f(a, a$1);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.prototype.$init$lambda_at_server_cpp_8_45 = function (f) {
    this.$128r6c = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.holder$$lambda_at_server_cpp_8_45().$init(f));
    return this;
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_19_28.prototype.$init = function (x) {
    std.function$$fn_void_of_js_value.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_19_28.prototype.call$ = function (a) {
    return this.f(new js.value().$move(a));
  };
  std.function$$fn_void_of_js_value.prototype.$init$lambda_at_server_cpp_19_28 = function (f) {
    this.$13w0io = new $Ptr(new std.function$$fn_void_of_js_value.holder$$lambda_at_server_cpp_19_28().$init(f));
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_20_27.prototype.$init = function (x) {
    std.function$$fn_void_of_void.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_20_27.prototype.call$ = function () {
    return this.f();
  };
  std.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_20_27 = function (f) {
    this.$1k66x4 = new $Ptr(new std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_20_27().$init(f));
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_16_20.prototype.$init = function (x) {
    std.function$$fn_void_of_node_http_IncomingMessage_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_16_20.prototype.call$ = function (a) {
    return this.f(a);
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.prototype.$init$lambda_at_server_cpp_16_20 = function (f) {
    this.$1joh34 = new $Ptr(new std.function$$fn_void_of_node_http_IncomingMessage_ptr.holder$$lambda_at_server_cpp_16_20().$init(f));
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_13_21.prototype.$init = function (x) {
    std.function$$fn_void_of_void.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_13_21.prototype.call$ = function () {
    return this.f();
  };
  std.function$$fn_void_of_void.prototype.$init$lambda_at_server_cpp_13_21 = function (f) {
    this.$1k66x4 = new $Ptr(new std.function$$fn_void_of_void.holder$$lambda_at_server_cpp_13_21().$init(f));
    return this;
  };
  js.__conv$$node_http_IncomingMessage_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.__conv$$node_http_ServerResponse_ptr.from = function (v) {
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
  js.value.prototype.$moveAssign = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_js_value.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_void.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_node_http_IncomingMessage_ptr.base.prototype.$init = function () {
    return this;
  };
  function $js_AddressInfo_port() {
    return this.port;
  }
  function $js_IncomingMessage_url() {
    return std.basic_string$$char.__fromjs(this.url);
  }
  function $js_IncomingMessage_statusCode() {
    return js.value.__fromjs(this.statusCode).to_int();
  }
  function main() {
    var server = $ref($mod_http.createServer(new js.function$$fn_void_of_node_http_IncomingMessage_ptr_node_http_ServerResponse_ptr().$init$lambda_at_server_cpp_8_45(function (request, response) {
      var $t1, $t2, $t3;
      response.a.setHeader(($t1 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('Content-Type', 0))).__tojs(), new js.value().$init$const_char_ptr(new $Ptr('text/plain', 0)).__tojs()), $t1.$dtor();
      response.a.end(new js.value().$init$const_std_basic_string_char_ref($t3 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('you asked for ', 0), $t2 = $js_IncomingMessage_url.call(request.a))).__tojs()), $t3.$dtor(), $t2.$dtor();
    }).__tojs()));
    $ref(server.a.listen(0, new js.function$$fn_void_of_void().$init$lambda_at_server_cpp_13_21((function (server) {
      return function () {
        var $t1, $t2, $t3;
        var port = $js_AddressInfo_port.call($ref(server.a.address()).a);
        var url = ($t3 = std.operator_add$$char$const_std_basic_string_char_ref$const_char_ptr($t2 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('http://127.0.0.1:', 0), $t1 = std.to_string$int(port)), new $Ptr('/hello', 0)), $t2.$dtor(), $t1.$dtor(), $t3);
        try {
          $ref($mod_http.get(url.__tojs(), new js.function$$fn_void_of_node_http_IncomingMessage_ptr().$init$lambda_at_server_cpp_16_20((function (server) {
            return function (response) {
              var $t4;
              std.printf(new $Ptr('status %d\n', 0), $js_IncomingMessage_statusCode.call(response.a));
              response.a.setEncoding(($t4 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('utf8', 0))).__tojs()), $t4.$dtor();
              $ref(response.a.on(new js.value().$init$const_char_ptr(new $Ptr('data', 0)).__tojs(), new js.function$$fn_void_of_js_value().$init$lambda_at_server_cpp_19_28(function (chunk) {
                var $t5;
                std.printf(new $Ptr('%s\n', 0), ($t5 = chunk.to_string()).c_str()), $t5.$dtor();
              }).__tojs()));
              $ref(response.a.on(new js.value().$init$const_char_ptr(new $Ptr('end', 0)).__tojs(), new js.function$$fn_void_of_void().$init$lambda_at_server_cpp_20_27((function (server) {
                return function () {
                  $ref(server.a.close());
                };
              })(server)).__tojs()));
            };
          })(server)).__tojs()));
        } finally {
          url.$dtor();
        }
      };
    })(server)).__tojs()));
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
  std.operator_add$$char$const_std_basic_string_char_ref$const_char_ptr = function (a, b) {
    var r = new std.basic_string$$char().$init$const_std_basic_string_char_ref(a);
    try {
      r.operator_add_assign$const_char_ptr(b);
      return new std.basic_string$$char().$init$const_std_basic_string_char_ref(r);
    } finally {
      r.$dtor();
    }
  };
  js.__run$$void$node_http_IncomingMessage_ptr$node_http_ServerResponse_ptr$std_function_void_node_http_IncomingMessage_node_http_ServerResponse_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$node_http_IncomingMessage_ptr(a, 0), js.__arg$$node_http_ServerResponse_ptr(a, 1));
  };
  js.__run$$void$js_value$std_function_void_js_value_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$js_value(a, 0));
  };
  js.__run$$void$std_function_void_ref$void_ptr = function (f, a) {
    return f.operator_call();
  };
  js.__run$$void$node_http_IncomingMessage_ptr$std_function_void_node_http_IncomingMessage_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$node_http_IncomingMessage_ptr(a, 0));
  };
  js.__arg$$node_http_IncomingMessage_ptr = function (args, i) {
    return js.__conv$$node_http_IncomingMessage_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$node_http_ServerResponse_ptr = function (args, i) {
    return js.__conv$$node_http_ServerResponse_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$js_value = function (args, i) {
    return js.__conv$$js_value.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  function $startup($main) {
    $needs('node', 24);
    $mod_http = require('http');
    return $main;
  }
  var $status = $startup(main)();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
status 200
you asked for /hello
```

## What changes in translation

- Lambdas become JavaScript functions; their parameters are pointers to the classes of the module.
- The process ends when the server is closed, as in JavaScript.
