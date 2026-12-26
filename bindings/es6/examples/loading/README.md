# Loading data

Asks for a text with `fetch` and reads the parts of an address.
The page has an element with id `status`.

## Files

- [loading.cpp](loading.cpp)
- [index.html](index.html)
- [message.txt](message.txt)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js loading.cpp --target es6 -o loading.js
```

`fetch` needs a server: serve this folder, for example with `python3 -m http.server`, and open
`http://localhost:8000/`.

## Generated JavaScript

```js
(function () {
  'use strict';
  var cpp2jsStd = (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : global).cpp2jsStd;
  if (cpp2jsStd.p !== 'browser/es6') {
    throw new Error('cpp2js: the standard library was built for (platform/target) ' + (cpp2jsStd.p + ', but this program is browser/es6'));
  }
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $cstr = cpp2jsStd.h.$cstr, $def = cpp2jsStd.h.$def, $del = cpp2jsStd.h.$del, $jsFn = cpp2jsStd.h.$jsFn, $jsStr = cpp2jsStd.h.$jsStr, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var js = {};
  var es5 = {};
  var es6 = {};
  js.value = class value {
    constructor() {
      $def(this, '$1d3lig', $nil);
    }
    static __raw(x) {
      return x.$1d3lig;
    }
    static __from(x) {
      let r = new js.value().$init$void();
      r.$1d3lig = x;
      return new js.value().$move(r);
    }
    __tojs() {
      return this.$1d3lig;
    }
    static __fromjs(x) {
      return js.value.__from(x);
    }
    $init$void() {
      this.$1d3lig = (function () {
        return undefined;
      }).call(this);
      return this;
    }
    $init$bool(b) {
      this.$1d3lig = (function ($0) {
        return !!$0;
      }).call(this, b);
      return this;
    }
    $init$int(n) {
      this.$1d3lig = (function ($0) {
        return $0;
      }).call(this, n);
      return this;
    }
    $init$uint(n) {
      this.$1d3lig = (function ($0) {
        return $0;
      }).call(this, n);
      return this;
    }
    $init$double(n) {
      this.$1d3lig = (function ($0) {
        return $0;
      }).call(this, n);
      return this;
    }
    $init$const_char_ptr(s) {
      this.$1d3lig = (function ($0) {
        return $0;
      }).call(this, $jsStr(s));
      return this;
    }
    $init$const_std_basic_string_char_ref(s) {
      this.$1d3lig = (function ($0) {
        return $0;
      }).call(this, $jsStr(s.c_str()));
      return this;
    }
    static null$() {
      let r = new js.value().$init$void();
      r.$1d3lig = (function () {
        return null;
      }).call(this);
      return new js.value().$move(r);
    }
    static object() {
      let r = new js.value().$init$void();
      r.$1d3lig = (function () {
        return {};
      }).call(this);
      return new js.value().$move(r);
    }
    static array() {
      let r = new js.value().$init$void();
      r.$1d3lig = (function () {
        return [];
      }).call(this);
      return new js.value().$move(r);
    }
    static global(name) {
      let r = new js.value().$init$void();
      r.$1d3lig = (function ($0) {
        return (function () { var g = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this)); return g[$0]; })();
      }).call(this, $jsStr(name));
      return new js.value().$move(r);
    }
    static require$(name) {
      let r = new js.value().$init$void();
      r.$1d3lig = (function ($0) {
        return require($0);
      }).call(this, $jsStr(name));
      return new js.value().$move(r);
    }
    get(name) {
      let r = new js.value().$init$void();
      r.$1d3lig = (function ($0, $1) {
        return $0[$1];
      }).call(this, this.$1d3lig, $jsStr(name));
      return new js.value().$move(r);
    }
    set$const_char_ptr$const_js_value_ref(name, x) {
      (function ($0, $1, $2) {
        $0[$1] = $2;
      }).call(this, this.$1d3lig, $jsStr(name), x.$1d3lig);
    }
    operator_index(i) {
      let r = new js.value().$init$void();
      r.$1d3lig = (function ($0, $1) {
        return $0[$1];
      }).call(this, this.$1d3lig, i);
      return new js.value().$move(r);
    }
    __item(i) {
      return this.operator_index(i);
    }
    set$int$const_js_value_ref(i, x) {
      (function ($0, $1, $2) {
        $0[$1] = $2;
      }).call(this, this.$1d3lig, i, x.$1d3lig);
    }
    push(x) {
      (function ($0, $1) {
        $0.push($1);
      }).call(this, this.$1d3lig, x.$1d3lig);
    }
    length$() {
      return (function ($0) {
        return $0.length | 0;
      }).call(this, this.$1d3lig) | 0;
    }
    type() {
      return new std.basic_string$$char().$init$const_char_ptr($cstr((function ($0) {
        return typeof $0;
      }).call(this, this.$1d3lig)));
    }
    is_undefined() {
      return !!(function ($0) {
        return $0 === undefined;
      }).call(this, this.$1d3lig);
    }
    is_null() {
      return !!(function ($0) {
        return $0 === null;
      }).call(this, this.$1d3lig);
    }
    is_number() {
      return !!(function ($0) {
        return typeof $0 === 'number';
      }).call(this, this.$1d3lig);
    }
    is_string() {
      return !!(function ($0) {
        return typeof $0 === 'string';
      }).call(this, this.$1d3lig);
    }
    is_function() {
      return !!(function ($0) {
        return typeof $0 === 'function';
      }).call(this, this.$1d3lig);
    }
    is_array() {
      return !!(function ($0) {
        return Array.isArray($0);
      }).call(this, this.$1d3lig);
    }
    has(name) {
      return !!(function ($0, $1) {
        return $1 in Object($0);
      }).call(this, this.$1d3lig, $jsStr(name));
    }
    to_bool() {
      return !!(function ($0) {
        return !!$0;
      }).call(this, this.$1d3lig);
    }
    to_int() {
      return (function ($0) {
        return $0 | 0;
      }).call(this, this.$1d3lig) | 0;
    }
    to_double() {
      return (function ($0) {
        return +$0;
      }).call(this, this.$1d3lig);
    }
    to_string() {
      return new std.basic_string$$char().$init$const_char_ptr($cstr((function ($0) {
        return String($0);
      }).call(this, this.$1d3lig)));
    }
    equals(o) {
      return !!(function ($0, $1) {
        return $0 === $1;
      }).call(this, this.$1d3lig, o.$1d3lig);
    }
    call$$js_object(name, a) {
      let args = js.value.array();
      js.__fill$$js_object$void_ptr$const_js_object_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1, $2) {
        return $0[$1].apply($0, $2);
      }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
    }
    $init$const_js_reference_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    $init$const_es5_CanvasGradient_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    $init$const_es5_CanvasPattern_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    operator_call$$es5_Event_ptr(a) {
      let args = js.value.array();
      js.__fill$$es5_Event_ptr$void_ptr$es5_Event_ptr_const_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1) {
        return $0.apply(null, $1);
      }).call(this, this.$1d3lig, args.$1d3lig));
    }
    call$$const_char_ptr(name, a) {
      let args = js.value.array();
      js.__fill$$const_char_ptr$void_ptr$const_char_ptr_const_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1, $2) {
        return $0[$1].apply($0, $2);
      }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
    }
    operator_call$$none() {
      let args = js.value.array();
      js.__fill$void_ptr(args.$1d3lig);
      return js.value.__from((function ($0, $1) {
        return $0.apply(null, $1);
      }).call(this, this.$1d3lig, args.$1d3lig));
    }
    operator_call$$es5_MessageEvent_ptr(a) {
      let args = js.value.array();
      js.__fill$$es5_MessageEvent_ptr$void_ptr$es5_MessageEvent_ptr_const_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1) {
        return $0.apply(null, $1);
      }).call(this, this.$1d3lig, args.$1d3lig));
    }
    operator_call$$es5_IDBVersionChangeEvent_ptr(a) {
      let args = js.value.array();
      js.__fill$$es5_IDBVersionChangeEvent_ptr$void_ptr$es5_IDBVersionChangeEvent_ptr_const_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1) {
        return $0.apply(null, $1);
      }).call(this, this.$1d3lig, args.$1d3lig));
    }
    call$$js_function_js_value_es6_Response(name, a) {
      let args = js.value.array();
      js.__fill$$js_function_js_value_es6_Response$void_ptr$const_js_function_js_value_es6_Response_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1, $2) {
        return $0[$1].apply($0, $2);
      }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
    }
    call$$js_function_void_js_value(name, a) {
      let args = js.value.array();
      js.__fill$$js_function_void_js_value$void_ptr$const_js_function_void_js_value_ref(args.$1d3lig, a);
      return js.value.__from((function ($0, $1, $2) {
        return $0[$1].apply($0, $2);
      }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
    }
    $init$const_es5_Event_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    $init$const_es5_MessageEvent_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    $init$const_es5_IDBVersionChangeEvent_ptr(object) {
      this.$1d3lig = object.a;
      return this;
    }
    $move(o) {
      this.$1d3lig = o.$1d3lig;
      return this;
    }
    $copy(o) {
      this.$1d3lig = o.$1d3lig;
      return this;
    }
    $moveAssign(o) {
      this.$1d3lig = o.$1d3lig;
      return this;
    }
  };
  js.__conv$$js_value = class __conv$$js_value {
    constructor() {}
    static from(v) {
      return new js.value().$copy(v);
    }
  };
  std.function$$fn_void_of_js_value = class function$$fn_void_of_js_value {
    constructor() {
      $def(this, '$13w0io', $nil);
    }
    $dtor() {
      $del(this.$13w0io);
    }
    operator_call(a) {
      return this.$13w0io.get().call$(new js.value().$move(a));
    }
    $init$lambda_at_loading_cpp_13_13(f) {
      this.$13w0io = new $Ptr(new std.function$$fn_void_of_js_value.holder$$lambda_at_loading_cpp_13_13().$init(f));
      return this;
    }
  };
  std.function$$fn_void_of_js_value.base = class base {
    constructor() {}
    $dtor() {}
    $init() {
      return this;
    }
  };
  js.function$$fn_void_of_js_value = class function$$fn_void_of_js_value {
    constructor() {
      $def(this, '$104hcg', 0);
      $def(this, '$1sboek', null);
    }
    operator_js_value() {
      return new js.value().$copy(this.$1sboek);
    }
    $init$lambda_at_loading_cpp_13_13(fn) {
      this.$1sboek = new js.value().$init$void();
      let keep = new $Ptr(new std.function$$fn_void_of_js_value().$init$lambda_at_loading_cpp_13_13(fn));
      this.$1sboek.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
        return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
      }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_js_value.$17fso8)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
      return this;
    }
  };
  js.promise$$js_value = class promise$$js_value extends js.value {
    constructor() {
      super();
    }
    $init$const_js_value_ref(v) {
      js.value.prototype.$copy.call(this, v);
      return this;
    }
    static __fromjs$$promise$$js_value(x) {
      return new js.promise$$js_value().$init$const_js_value_ref(js.value.__from(x));
    }
    done(f) {
      return new js.promise$$js_value().$init$const_js_value_ref(this.call$$js_function_void_js_value(new $Ptr('then', 0), f));
    }
  };
  std.function$$fn_js_value_of_es6_Response_ptr = class function$$fn_js_value_of_es6_Response_ptr {
    constructor() {
      $def(this, '$1et494', $nil);
    }
    $dtor() {
      $del(this.$1et494);
    }
    operator_call(a) {
      return this.$1et494.get().call$(a);
    }
    $init$lambda_at_loading_cpp_12_13(f) {
      this.$1et494 = new $Ptr(new std.function$$fn_js_value_of_es6_Response_ptr.holder$$lambda_at_loading_cpp_12_13().$init(f));
      return this;
    }
  };
  std.function$$fn_js_value_of_es6_Response_ptr.base = class base {
    constructor() {}
    $dtor() {}
    $init() {
      return this;
    }
  };
  js.function$$fn_js_value_of_es6_Response_ptr = class function$$fn_js_value_of_es6_Response_ptr {
    constructor() {
      $def(this, '$1yqoa0', 0);
      $def(this, '$1ltwxg', null);
    }
    operator_js_value() {
      return new js.value().$copy(this.$1ltwxg);
    }
    $init$lambda_at_loading_cpp_12_13(fn) {
      this.$1ltwxg = new js.value().$init$void();
      let keep = new $Ptr(new std.function$$fn_js_value_of_es6_Response_ptr().$init$lambda_at_loading_cpp_12_13(fn));
      this.$1ltwxg.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
        return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
      }).call(this, $jsFn(new $Ptr(js.function$$fn_js_value_of_es6_Response_ptr.$1czpgk)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
      return this;
    }
  };
  js.promise$$es6_Response_ptr = class promise$$es6_Response_ptr extends js.value {
    constructor() {
      super();
    }
    $init$const_js_value_ref(v) {
      js.value.prototype.$copy.call(this, v);
      return this;
    }
    static __fromjs$$promise$$es6_Response_ptr(x) {
      return new js.promise$$es6_Response_ptr().$init$const_js_value_ref(js.value.__from(x));
    }
    then(f) {
      return new js.promise$$js_value().$init$const_js_value_ref(this.call$$js_function_js_value_es6_Response(new $Ptr('then', 0), f));
    }
  };
  js.promise$$std_basic_string_char = class promise$$std_basic_string_char extends js.value {
    constructor() {
      super();
    }
    $init$const_js_value_ref(v) {
      js.value.prototype.$copy.call(this, v);
      return this;
    }
    static __fromjs$$promise$$std_basic_string_char(x) {
      return new js.promise$$std_basic_string_char().$init$const_js_value_ref(js.value.__from(x));
    }
  };
  std.function$$fn_js_value_of_es6_Response_ptr.holder$$lambda_at_loading_cpp_12_13 = class holder$$lambda_at_loading_cpp_12_13 extends std.function$$fn_js_value_of_es6_Response_ptr.base {
    constructor() {
      super();
      this.f = null;
    }
    $init(x) {
      std.function$$fn_js_value_of_es6_Response_ptr.base.prototype.$init.call(this);
      this.f = x;
      return this;
    }
    call$(a) {
      return new js.value().$move(this.f(a));
    }
    clone() {
      return new $Ptr(new std.function$$fn_js_value_of_es6_Response_ptr.holder$$lambda_at_loading_cpp_12_13().$init(this.f));
    }
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_loading_cpp_13_13 = class holder$$lambda_at_loading_cpp_13_13 extends std.function$$fn_void_of_js_value.base {
    constructor() {
      super();
      this.f = null;
    }
    $init(x) {
      std.function$$fn_void_of_js_value.base.prototype.$init.call(this);
      this.f = x;
      return this;
    }
    call$(a) {
      return this.f(new js.value().$move(a));
    }
    clone() {
      return new $Ptr(new std.function$$fn_void_of_js_value.holder$$lambda_at_loading_cpp_13_13().$init(this.f));
    }
  };
  js.__conv$$es6_Response_ptr = class __conv$$es6_Response_ptr {
    constructor() {}
    static from(v) {
      return $ref(v.__tojs());
    }
  };
  $def(js.function$$fn_void_of_js_value, '$17fso8', function (k, args) {
    return js.__run$$void$js_value$std_function_void_js_value_ref$void_ptr(k, args);
  });
  $def(js.function$$fn_js_value_of_es6_Response_ptr, '$1czpgk', function (k, args) {
    return js.__run$$js_value$es6_Response_ptr$std_function_js_value_es6_Response_ref$void_ptr(k, args);
  });
  js.__fill$void_ptr = function ($unnamed) {};
  function $js_Node_textContent() {
    return std.basic_string$$char.__fromjs(this.textContent);
  }
  function $js_Node_setTextContent(v) {
    var $t1;
    this.textContent = ($t1 = new std.basic_string$$char().$init$const_char_ptr(v)).__tojs(), $t1.$dtor();
  }
  function $js_Element_classList() {
    return $ref(this.classList);
  }
  es5.console$ = function () {
    return $ref(console);
  };
  function $js_URL_pathname() {
    return std.basic_string$$char.__fromjs(this.pathname);
  }
  es6.window$ = function () {
    return $ref(window);
  };
  es6.document$ = function () {
    return $ref(document);
  };
  function $js_URL_searchParams() {
    return $ref(this.searchParams);
  }
  function main() {
    var $t1, $t2;
    let status = $ref(es6.document$().a.getElementById($jsStr(new $Ptr('status', 0))));
    $js_Element_classList.call(status.a).a.add($jsStr(new $Ptr('loading', 0)));
    let url = $ref(new URL($jsStr(new $Ptr('https://example.com/message.txt?lang=en', 0))));
    es5.console$().a.log(($t1 = $js_URL_pathname.call(url.a)).__tojs(), ($t2 = std.basic_string$$char.__fromjs($js_URL_searchParams.call(url.a).a.get($jsStr(new $Ptr('lang', 0))))).__tojs()), $t2.$dtor(), $t1.$dtor();
    js.promise$$es6_Response_ptr.__fromjs$$promise$$es6_Response_ptr(es6.window$().a.fetch($jsStr(new $Ptr('message.txt', 0)))).then(new js.function$$fn_js_value_of_es6_Response_ptr().$init$lambda_at_loading_cpp_12_13((response) => {
      return js.promise$$std_basic_string_char.__fromjs$$promise$$std_basic_string_char(response.a.text());
    })).done(new js.function$$fn_void_of_js_value().$init$lambda_at_loading_cpp_13_13(((status) => {
      return (text) => {
        var $t3, $t4;
        $js_Node_setTextContent.call(status.a, ($t3 = text.to_string()).c_str()), $t3.$dtor();
        $js_Element_classList.call(status.a).a.remove($jsStr(new $Ptr('loading', 0)));
        es5.console$().a.log('shown:', ($t4 = $js_Node_textContent.call(status.a)).__tojs()), $t4.$dtor();
      };
    })(status)));
  }
  js.__fill$$js_object$void_ptr$const_js_object_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$copy(x)));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$es5_Event_ptr$void_ptr$es5_Event_ptr_const_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$init$const_es5_Event_ptr(x.get())));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$es5_MessageEvent_ptr$void_ptr$es5_MessageEvent_ptr_const_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$init$const_es5_MessageEvent_ptr(x.get())));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$es5_IDBVersionChangeEvent_ptr$void_ptr$es5_IDBVersionChangeEvent_ptr_const_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$init$const_es5_IDBVersionChangeEvent_ptr(x.get())));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$const_char_ptr$void_ptr$const_char_ptr_const_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$init$const_char_ptr(x.get())));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$js_function_js_value_es6_Response$void_ptr$const_js_function_js_value_es6_Response_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$move(x.operator_js_value())));
    js.__fill$void_ptr(arr);
  };
  js.__run$$js_value$es6_Response_ptr$std_function_js_value_es6_Response_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$es6_Response_ptr(a, 0));
  };
  js.__fill$$js_function_void_js_value$void_ptr$const_js_function_void_js_value_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$move(x.operator_js_value())));
    js.__fill$void_ptr(arr);
  };
  js.__run$$void$js_value$std_function_void_js_value_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$js_value(a, 0));
  };
  js.__arg$$es6_Response_ptr = function (args, i) {
    return js.__conv$$es6_Response_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$js_value = function (args, i) {
    return js.__conv$$js_value.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  std.basic_string$$char.__fromjs = function (v) {
    let r = new std.basic_string$$char().$init$void();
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
  main();
  $runExit();
})();
```

## Output

```text
/message.txt en
shown: Welcome
```

## What changes in translation

- `es6::Element` extends `es5::Element` with what newer browsers added, such as `classList()`.
- A promise is a `js::promise<T>`: `then` transforms its value, `done` consumes it.
- The output is the one of the page served with [message.txt](message.txt).
