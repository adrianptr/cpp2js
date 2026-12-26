# A counter

A button that counts its clicks, in any browser from IE11.
The page has a button with id `add`; the script is at the end of the body, so that the button exists.

## Files

- [counter.cpp](counter.cpp)
- [index.html](index.html)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js counter.cpp -o counter.js
```

Then open [index.html](index.html) in a browser, press the button and look at the console.

## Generated JavaScript

```js
(function () {
  'use strict';
  var cpp2jsStd = (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : global).cpp2jsStd;
  if (cpp2jsStd.p !== 'browser/es5') {
    throw new Error('cpp2js: the standard library was built for (platform/target) ' + (cpp2jsStd.p + ', but this program is browser/es5'));
  }
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $def = cpp2jsStd.h.$def, $del = cpp2jsStd.h.$del, $extends = cpp2jsStd.h.$extends, $jsFn = cpp2jsStd.h.$jsFn, $jsStr = cpp2jsStd.h.$jsStr, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var js = {};
  var es5 = {};
  js.value = function value() {
    $def(this, '$1d3lig', $nil);
  };
  js.__conv$$void = function __conv$$void() {};
  std.function$$fn_void_of_es5_Event_ptr = function function$$fn_void_of_es5_Event_ptr() {
    $def(this, '$162f8w', $nil);
  };
  std.function$$fn_void_of_es5_Event_ptr.base = function base() {};
  js.function$$fn_void_of_es5_Event_ptr = function function$$fn_void_of_es5_Event_ptr() {
    $def(this, '$1mprdo', 0);
    $def(this, '$1jbb58', null);
  };
  std.function$$fn_void_of_es5_Event_ptr.holder$$lambda_at_counter_cpp_13_37 = function holder$$lambda_at_counter_cpp_13_37() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_es5_Event_ptr.holder$$lambda_at_counter_cpp_13_37, std.function$$fn_void_of_es5_Event_ptr.base);
  js.__conv$$es5_Event_ptr = function __conv$$es5_Event_ptr() {};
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
  js.value.array = function () {
    var r = new js.value().$init$void();
    r.$1d3lig = (function () {
      return [];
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
  js.value.prototype.push = function (x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, this.$1d3lig, x.$1d3lig);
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
  js.__conv$$void.from = function ($unnamed) {};
  std.function$$fn_void_of_es5_Event_ptr.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_es5_Event_ptr.prototype.$dtor = function () {
    $del(this.$162f8w);
  };
  std.function$$fn_void_of_es5_Event_ptr.prototype.operator_call = function (a) {
    return this.$162f8w.get().call$(a);
  };
  $def(js.function$$fn_void_of_es5_Event_ptr, '$1asglw', function (k, args) {
    return js.__run$$void$es5_Event_ptr$std_function_void_es5_Event_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_es5_Event_ptr.prototype.operator_call = function (a) {
    a = [a];
    var args = js.value.array();
    js.__fill$$es5_Event_ptr$void_ptr$es5_Event_ptr_const_ref(js.value.__raw(args), new $Ptr(a, 0));
    return js.__conv$$void.from(js.value.__from((function ($0, $1) {
      return $0.apply(null, $1);
    }).call(this, js.value.__raw(this.$1jbb58), js.value.__raw(args))));
  };
  js.function$$fn_void_of_es5_Event_ptr.prototype.__tojs = function () {
    return js.value.__raw(this.$1jbb58);
  };
  js.function$$fn_void_of_es5_Event_ptr.prototype.$init$lambda_at_counter_cpp_13_37 = function (fn) {
    this.$1jbb58 = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_es5_Event_ptr().$init$lambda_at_counter_cpp_13_37(fn));
    this.$1jbb58.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_es5_Event_ptr.$1asglw)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  std.function$$fn_void_of_es5_Event_ptr.holder$$lambda_at_counter_cpp_13_37.prototype.$init = function (x) {
    std.function$$fn_void_of_es5_Event_ptr.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_es5_Event_ptr.holder$$lambda_at_counter_cpp_13_37.prototype.call$ = function (a) {
    return this.f(a);
  };
  std.function$$fn_void_of_es5_Event_ptr.prototype.$init$lambda_at_counter_cpp_13_37 = function (f) {
    this.$162f8w = new $Ptr(new std.function$$fn_void_of_es5_Event_ptr.holder$$lambda_at_counter_cpp_13_37().$init(f));
    return this;
  };
  js.value.prototype.$init$const_es5_Event_ptr = function (object) {
    this.$1d3lig = object.a;
    return this;
  };
  js.__conv$$es5_Event_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.value.prototype.$move = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  js.value.prototype.$moveAssign = function (o) {
    this.$1d3lig = o.$1d3lig;
    return this;
  };
  std.function$$fn_void_of_es5_Event_ptr.base.prototype.$init = function () {
    return this;
  };
  js.__fill$void_ptr = function ($unnamed) {};
  function $js_Node_textContent() {
    return std.basic_string$$char.__fromjs(this.textContent);
  }
  function $js_Node_setTextContent(v) {
    var $t1;
    this.textContent = ($t1 = new std.basic_string$$char().$init$const_char_ptr(v)).__tojs(), $t1.$dtor();
  }
  function $js_Document_body() {
    return $ref(this.body);
  }
  es5.document$ = function () {
    return $ref(document);
  };
  es5.console$ = function () {
    return $ref(console);
  };
  function main() {
    var $t1;
    var document$ = es5.document$();
    var button = $ref(document$.a.getElementById($jsStr(new $Ptr('add', 0))));
    var label = $ref(document$.a.createElement($jsStr(new $Ptr('p', 0))));
    $js_Node_setTextContent.call(label.a, new $Ptr('no clicks yet', 0));
    $ref($js_Document_body.call(document$.a).a.appendChild(label.a));
    button.a.addEventListener($jsStr(new $Ptr('click', 0)), new js.function$$fn_void_of_es5_Event_ptr().$init$lambda_at_counter_cpp_13_37((function (label) {
      return function (event) {
        var $t1, $t2, $t3;
        clicks = (clicks + 1) | 0;
        $js_Node_setTextContent.call(label.a, ($t2 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('clicks: ', 0), $t1 = std.to_string$int(clicks))).c_str()), $t2.$dtor(), $t1.$dtor();
        es5.console$().a.log(($t3 = $js_Node_textContent.call(label.a)).__tojs()), $t3.$dtor();
      };
    })(label)).__tojs(), false);
    es5.console$().a.log(($t1 = $js_Node_textContent.call(label.a)).__tojs()), $t1.$dtor();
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
  js.__fill$$es5_Event_ptr$void_ptr$es5_Event_ptr_const_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$init$const_es5_Event_ptr(x.get())));
    js.__fill$void_ptr(arr);
  };
  js.__run$$void$es5_Event_ptr$std_function_void_es5_Event_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$es5_Event_ptr(a, 0));
  };
  js.__arg$$es5_Event_ptr = function (args, i) {
    return js.__conv$$es5_Event_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  var clicks = 0;
  main();
  $runExit();
})();
```

## Output

```text
no clicks yet
clicks: 1
clicks: 2
```

## What changes in translation

- The page loads `stdlib.js`, the standard library the compiler writes, and then `counter.js`.
- `label` is a pointer, which the lambda captures by value: it is the element itself.
- The output above is what two clicks print.
