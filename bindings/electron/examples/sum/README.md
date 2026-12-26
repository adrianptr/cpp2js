# A window and its page

An application of two processes: the script of the window asks the main process for a sum and sends the
answer back to be printed.

## Files

- [main.cpp](main.cpp)
- [preload.cpp](preload.cpp)
- [index.html](index.html)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js main.cpp --platform node -o main.js
cpp2js preload.cpp --platform mixed --embed-std -o preload.js
```

Then run it with Electron 45 or later:

```sh
npx electron main.js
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
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $def = cpp2jsStd.h.$def, $del = cpp2jsStd.h.$del, $extends = cpp2jsStd.h.$extends, $jsFn = cpp2jsStd.h.$jsFn, $jsStr = cpp2jsStd.h.$jsStr, $needs = cpp2jsStd.h.$needs, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var $mod_electron;
  var $mod_path;
  var js = {};
  var node = {};
  var electron = {};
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
  js.promise$$js_value = function promise$$js_value() {
    js.value.call(this);
  };
  $extends(js.promise$$js_value, js.value);
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value = function function$$fn_void_of_electron_IpcMainEvent_ptr_js_value() {
    $def(this, '$1p6u94', $nil);
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.base = function base() {};
  js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value = function function$$fn_void_of_electron_IpcMainEvent_ptr_js_value() {
    $def(this, '$1pli6o', 0);
    $def(this, '$1kflgw', null);
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value = function function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value() {
    $def(this, '$1w21cb', $nil);
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.base = function base() {};
  js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value = function function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value() {
    $def(this, '$1jwxkc', 0);
    $def(this, '$1rask4', null);
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.holder$$lambda_at_main_cpp_7_40 = function holder$$lambda_at_main_cpp_7_40() {
    this.f = null;
  };
  $extends(std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.holder$$lambda_at_main_cpp_7_40, std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.base);
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.holder$$lambda_at_main_cpp_10_39 = function holder$$lambda_at_main_cpp_10_39() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.holder$$lambda_at_main_cpp_10_39, std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.base);
  std.function$$fn_void_of_js_value.holder$$lambda_at_main_cpp_6_37 = function holder$$lambda_at_main_cpp_6_37() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_js_value.holder$$lambda_at_main_cpp_6_37, std.function$$fn_void_of_js_value.base);
  js.__conv$$electron_IpcMainInvokeEvent_ptr = function __conv$$electron_IpcMainInvokeEvent_ptr() {};
  js.__conv$$electron_IpcMainEvent_ptr = function __conv$$electron_IpcMainEvent_ptr() {};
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
  js.value.prototype.$init$int = function (n) {
    this.$1d3lig = (function ($0) {
      return $0;
    }).call(this, n);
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
  js.value.prototype.set$const_char_ptr$const_js_value_ref = function (name, x) {
    (function ($0, $1, $2) {
      $0[$1] = $2;
    }).call(this, this.$1d3lig, $jsStr(name), x.$1d3lig);
  };
  js.value.prototype.push = function (x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, this.$1d3lig, x.$1d3lig);
  };
  js.value.prototype.to_int = function () {
    return (function ($0) {
      return $0 | 0;
    }).call(this, this.$1d3lig) | 0;
  };
  js.object.prototype.$init$void = function () {
    js.value.prototype.$move.call(this, js.value.object());
    return this;
  };
  js.object.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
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
  js.function$$fn_void_of_js_value.prototype.operator_js_value = function () {
    return new js.value().$copy(this.$1sboek);
  };
  js.promise$$js_value.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
  };
  js.promise$$js_value.__fromjs$$promise$$js_value = function (x) {
    return new js.promise$$js_value().$init$const_js_value_ref(js.value.__from(x));
  };
  js.promise$$js_value.prototype.done = function (f) {
    return new js.promise$$js_value().$init$const_js_value_ref(this.call$$js_function_void_js_value(new $Ptr('then', 0), f));
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.prototype.$dtor = function () {
    $del(this.$1p6u94);
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.prototype.operator_call = function (a, a$1) {
    return this.$1p6u94.get().call$(a, new js.value().$move(a$1));
  };
  $def(js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value, '$1hehcw', function (k, args) {
    return js.__run$$void$electron_IpcMainEvent_ptr$js_value$std_function_void_electron_IpcMainEvent_js_value_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.prototype.__tojs = function () {
    return js.value.__raw(this.$1kflgw);
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.base.prototype.$dtor = function () {};
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.prototype.$dtor = function () {
    $del(this.$1w21cb);
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.prototype.operator_call = function (a, a$1) {
    return this.$1w21cb.get().call$(a, new js.value().$move(a$1));
  };
  $def(js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value, '$1wqx54', function (k, args) {
    return js.__run$$js_value$electron_IpcMainInvokeEvent_ptr$js_value$std_function_js_value_electron_IpcMainInvokeEvent_js_value_ref$void_ptr(k, args);
  });
  js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.prototype.__tojs = function () {
    return js.value.__raw(this.$1rask4);
  };
  js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.prototype.$init$lambda_at_main_cpp_7_40 = function (fn) {
    this.$1rask4 = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value().$init$lambda_at_main_cpp_7_40(fn));
    this.$1rask4.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.$1wqx54)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.prototype.$init$lambda_at_main_cpp_10_39 = function (fn) {
    this.$1kflgw = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value().$init$lambda_at_main_cpp_10_39(fn));
    this.$1kflgw.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.$1hehcw)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.function$$fn_void_of_js_value.prototype.$init$lambda_at_main_cpp_6_37 = function (fn) {
    this.$1sboek = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_js_value().$init$lambda_at_main_cpp_6_37(fn));
    this.$1sboek.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_js_value.$17fso8)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.holder$$lambda_at_main_cpp_7_40.prototype.$init = function (x) {
    std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.holder$$lambda_at_main_cpp_7_40.prototype.call$ = function (a, a$1) {
    return this.f(a, new js.value().$move(a$1));
  };
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.prototype.$init$lambda_at_main_cpp_7_40 = function (f) {
    this.$1w21cb = new $Ptr(new std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.holder$$lambda_at_main_cpp_7_40().$init(f));
    return this;
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.holder$$lambda_at_main_cpp_10_39.prototype.$init = function (x) {
    std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.holder$$lambda_at_main_cpp_10_39.prototype.call$ = function (a, a$1) {
    return this.f(a, new js.value().$move(a$1));
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.prototype.$init$lambda_at_main_cpp_10_39 = function (f) {
    this.$1p6u94 = new $Ptr(new std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.holder$$lambda_at_main_cpp_10_39().$init(f));
    return this;
  };
  js.value.prototype.call$$js_function_void_js_value = function (name, a) {
    var args = js.value.array();
    js.__fill$$js_function_void_js_value$void_ptr$const_js_function_void_js_value_ref(args.$1d3lig, a);
    return js.value.__from((function ($0, $1, $2) {
      return $0[$1].apply($0, $2);
    }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_main_cpp_6_37.prototype.$init = function (x) {
    std.function$$fn_void_of_js_value.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_js_value.holder$$lambda_at_main_cpp_6_37.prototype.call$ = function (a) {
    return this.f(new js.value().$move(a));
  };
  std.function$$fn_void_of_js_value.prototype.$init$lambda_at_main_cpp_6_37 = function (f) {
    this.$13w0io = new $Ptr(new std.function$$fn_void_of_js_value.holder$$lambda_at_main_cpp_6_37().$init(f));
    return this;
  };
  js.__conv$$electron_IpcMainInvokeEvent_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.__conv$$electron_IpcMainEvent_ptr.from = function (v) {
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
  std.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value.base.prototype.$init = function () {
    return this;
  };
  std.function$$fn_void_of_js_value.base.prototype.$init = function () {
    return this;
  };
  js.__fill$void_ptr = function ($unnamed) {};
  function $js_Rectangle_height() {
    return this.height | 0;
  }
  function $js_Rectangle_width() {
    return this.width | 0;
  }
  electron.app = function () {
    return $ref($mod_electron.app);
  };
  electron.ipcMain = function () {
    return $ref($mod_electron.ipcMain);
  };
  function main() {
    js.promise$$js_value.__fromjs$$promise$$js_value(electron.app().a.whenReady()).done(new js.function$$fn_void_of_js_value().$init$lambda_at_main_cpp_6_37(function ($unnamed) {
      var $t1, $t2;
      electron.ipcMain().a.handle($jsStr(new $Ptr('sum', 0)), new js.function$$fn_js_value_of_electron_IpcMainInvokeEvent_ptr_js_value().$init$lambda_at_main_cpp_7_40(function (event, terms) {
        return new js.value().$init$int((terms.get(new $Ptr('a', 0)).to_int() + terms.get(new $Ptr('b', 0)).to_int()) | 0);
      }).__tojs());
      electron.ipcMain().a.on($jsStr(new $Ptr('report', 0)), new js.function$$fn_void_of_electron_IpcMainEvent_ptr_js_value().$init$lambda_at_main_cpp_10_39(function (event, sum) {
        std.printf(new $Ptr('the sum is %d\n', 0), sum.to_int());
        electron.app().a.quit();
      }).__tojs());
      var preferences = new js.object().$init$void();
      preferences.set$const_char_ptr$const_js_value_ref(new $Ptr('preload', 0), new js.value().$init$const_std_basic_string_char_ref($t2 = std.basic_string$$char.__fromjs($mod_path.join(($t1 = std.basic_string$$char.__fromjs(electron.app().a.getAppPath())).__tojs(), 'preload.js')))), $t2.$dtor(), $t1.$dtor();
      var options = new js.object().$init$void();
      options.set$const_char_ptr$const_js_value_ref(new $Ptr('width', 0), new js.value().$init$int(800));
      options.set$const_char_ptr$const_js_value_ref(new $Ptr('height', 0), new js.value().$init$int(600));
      options.set$const_char_ptr$const_js_value_ref(new $Ptr('webPreferences', 0), preferences);
      var window$ = $ref(new $mod_electron.BrowserWindow(options.__tojs()));
      var bounds = $ref(window$.a.getBounds());
      std.printf(new $Ptr('window %d x %d\n', 0), $js_Rectangle_width.call(bounds.a), $js_Rectangle_height.call(bounds.a));
      js.promise$$js_value.__fromjs$$promise$$js_value(window$.a.loadFile($jsStr(new $Ptr('index.html', 0))));
    }));
  }
  js.__run$$js_value$electron_IpcMainInvokeEvent_ptr$js_value$std_function_js_value_electron_IpcMainInvokeEvent_js_value_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$electron_IpcMainInvokeEvent_ptr(a, 0), js.__arg$$js_value(a, 1));
  };
  js.__run$$void$electron_IpcMainEvent_ptr$js_value$std_function_void_electron_IpcMainEvent_js_value_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$electron_IpcMainEvent_ptr(a, 0), js.__arg$$js_value(a, 1));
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
  js.__arg$$electron_IpcMainInvokeEvent_ptr = function (args, i) {
    return js.__conv$$electron_IpcMainInvokeEvent_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$js_value = function (args, i) {
    return js.__conv$$js_value.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  js.__arg$$electron_IpcMainEvent_ptr = function (args, i) {
    return js.__conv$$electron_IpcMainEvent_ptr.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  function $startup($main) {
    $needs('electron', 45);
    $needs('node', 24);
    $mod_electron = require('electron');
    $mod_path = require('path');
    return $main;
  }
  var $status = $startup(main)();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
window 800 x 600
the sum is 5
```

## What changes in translation

- `electron` is loaded with `require` when the program starts, and its version is checked.
- `getBounds()` gives a `Rectangle`, a class with getters and setters.
- A preload script cannot load files of its own, so the standard library is embedded in it (`--embed-std`).
