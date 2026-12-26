# Files

Writes, reads and lists files with `<node/fs>` and `<node/path>`, first at once and then with promises.

## Files

- [files.cpp](files.cpp)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js files.cpp --platform node -o files.js
```

Then run it with Node.js 24 or later:

```sh
node files.js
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
  var $mod_fs;
  var $mod_path;
  var $mod_os;
  var js = {};
  var node = {};
  node.fs = {};
  node.fs.promises = {};
  js.value = function value() {
    $def(this, '$1d3lig', $nil);
  };
  js.object = function object() {
    js.value.call(this);
  };
  $extends(js.object, js.value);
  js.__conv$$std_basic_string_char = function __conv$$std_basic_string_char() {};
  js.promise$$js_value = function promise$$js_value() {
    js.value.call(this);
  };
  $extends(js.promise$$js_value, js.value);
  std.function$$fn_void_of_std_basic_string_char = function function$$fn_void_of_std_basic_string_char() {
    $def(this, '$184qdj', $nil);
  };
  std.function$$fn_void_of_std_basic_string_char.base = function base() {};
  js.function$$fn_void_of_std_basic_string_char = function function$$fn_void_of_std_basic_string_char() {
    $def(this, '$1uu5io', 0);
    $def(this, '$12161f', null);
  };
  js.promise$$std_basic_string_char = function promise$$std_basic_string_char() {
    js.value.call(this);
  };
  $extends(js.promise$$std_basic_string_char, js.value);
  std.function$$fn_void_of_std_basic_string_char.holder$$lambda_at_files_cpp_18_37 = function holder$$lambda_at_files_cpp_18_37() {
    this.f = null;
  };
  $extends(std.function$$fn_void_of_std_basic_string_char.holder$$lambda_at_files_cpp_18_37, std.function$$fn_void_of_std_basic_string_char.base);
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
  js.value.prototype.$init$bool = function (b) {
    this.$1d3lig = (function ($0) {
      return !!$0;
    }).call(this, b);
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
  js.value.array = function () {
    var r = new js.value().$init$void();
    r.$1d3lig = (function () {
      return [];
    }).call(this);
    return new js.value().$move(r);
  };
  js.value.global = function (name) {
    var r = new js.value().$init$void();
    r.$1d3lig = (function ($0) {
      return (function () { var g = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this)); return g[$0]; })();
    }).call(this, $jsStr(name));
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
  js.value.prototype.length$ = function () {
    return (function ($0) {
      return $0.length | 0;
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
  js.object.prototype.keys = function () {
    return js.value.global(new $Ptr('Object', 0)).call$$js_object(new $Ptr('keys', 0), this);
  };
  js.object.prototype.size = function () {
    return this.keys().length$();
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
  js.__conv$$std_basic_string_char.from = function (v) {
    return v.to_string();
  };
  js.promise$$js_value.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
  };
  std.function$$fn_void_of_std_basic_string_char.base.prototype.$dtor = function () {};
  std.function$$fn_void_of_std_basic_string_char.prototype.$dtor = function () {
    $del(this.$184qdj);
  };
  std.function$$fn_void_of_std_basic_string_char.prototype.operator_call = function (a) {
    try {
      return this.$184qdj.get().call$(new std.basic_string$$char().$init$const_std_basic_string_char_ref(a));
    } finally {
      a.$dtor();
    }
  };
  $def(js.function$$fn_void_of_std_basic_string_char, '$1dzwjc', function (k, args) {
    return js.__run$$void$std_basic_string_char$std_function_void_std_basic_string_char_ref$void_ptr(k, args);
  });
  js.function$$fn_void_of_std_basic_string_char.prototype.operator_js_value = function () {
    return new js.value().$copy(this.$12161f);
  };
  js.promise$$std_basic_string_char.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
  };
  js.promise$$std_basic_string_char.__fromjs$$promise$$std_basic_string_char = function (x) {
    return new js.promise$$std_basic_string_char().$init$const_js_value_ref(js.value.__from(x));
  };
  js.promise$$std_basic_string_char.prototype.done = function (f) {
    return new js.promise$$js_value().$init$const_js_value_ref(this.call$$js_function_void_std_basic_string_char(new $Ptr('then', 0), f));
  };
  js.value.prototype.call$$js_object = function (name, a) {
    var args = js.value.array();
    js.__fill$$js_object$void_ptr$const_js_object_ref(args.$1d3lig, a);
    return js.value.__from((function ($0, $1, $2) {
      return $0[$1].apply($0, $2);
    }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
  };
  js.function$$fn_void_of_std_basic_string_char.prototype.$init$lambda_at_files_cpp_18_37 = function (fn) {
    this.$12161f = new js.value().$init$void();
    var keep = new $Ptr(new std.function$$fn_void_of_std_basic_string_char().$init$lambda_at_files_cpp_18_37(fn));
    this.$12161f.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
      return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
    }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_std_basic_string_char.$1dzwjc)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
    return this;
  };
  js.value.prototype.call$$js_function_void_std_basic_string_char = function (name, a) {
    var args = js.value.array();
    js.__fill$$js_function_void_std_basic_string_char$void_ptr$const_js_function_void_std_basic_string_char_ref(args.$1d3lig, a);
    return js.value.__from((function ($0, $1, $2) {
      return $0[$1].apply($0, $2);
    }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
  };
  std.function$$fn_void_of_std_basic_string_char.holder$$lambda_at_files_cpp_18_37.prototype.$init = function (x) {
    std.function$$fn_void_of_std_basic_string_char.base.prototype.$init.call(this);
    this.f = x;
    return this;
  };
  std.function$$fn_void_of_std_basic_string_char.holder$$lambda_at_files_cpp_18_37.prototype.call$ = function (a) {
    try {
      return this.f(new std.basic_string$$char().$init$const_std_basic_string_char_ref(a));
    } finally {
      a.$dtor();
    }
  };
  std.function$$fn_void_of_std_basic_string_char.prototype.$init$lambda_at_files_cpp_18_37 = function (f) {
    this.$184qdj = new $Ptr(new std.function$$fn_void_of_std_basic_string_char.holder$$lambda_at_files_cpp_18_37().$init(f));
    return this;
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
  std.function$$fn_void_of_std_basic_string_char.base.prototype.$init = function () {
    return this;
  };
  js.__fill$void_ptr = function ($unnamed) {};
  function $js_Stats_size() {
    return this.size;
  }
  node.fs.readFileSync$const_std_basic_string_char_ref = function (path) {
    return std.basic_string$$char.__fromjs($mod_fs.readFileSync(path.__tojs(), new js.value().$init$const_char_ptr(new $Ptr('utf8', 0)).__tojs()));
  };
  node.fs.promises.readFile$const_std_basic_string_char_ref = function (path) {
    return js.promise$$std_basic_string_char.__fromjs$$promise$$std_basic_string_char($mod_fs.promises.readFile(path.__tojs(), new js.value().$init$const_char_ptr(new $Ptr('utf8', 0)).__tojs()));
  };
  function main() {
    var $t1, $t2, $t3, $t4, $t5, $t6, $t7;
    var dir = ($t3 = std.basic_string$$char.__fromjs($mod_fs.mkdtempSync(($t2 = std.basic_string$$char.__fromjs($mod_path.join(($t1 = std.basic_string$$char.__fromjs($mod_os.tmpdir())).__tojs(), 'demo-'))).__tojs())), $t2.$dtor(), $t1.$dtor(), $t3);
    try {
      var file = std.basic_string$$char.__fromjs($mod_path.join(dir.__tojs(), 'notes.txt'));
      try {
        $mod_fs.writeFileSync(file.__tojs(), ($t4 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('first line\n', 0))).__tojs()), $t4.$dtor();
        $mod_fs.appendFileSync(file.__tojs(), ($t5 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('second line\n', 0))).__tojs()), $t5.$dtor();
        std.printf(new $Ptr('%s', 0), ($t6 = node.fs.readFileSync$const_std_basic_string_char_ref(file)).c_str()), $t6.$dtor();
        std.printf(new $Ptr('%s, %d bytes\n', 0), ($t7 = std.basic_string$$char.__fromjs($mod_path.basename(file.__tojs()))).c_str(), $js_Stats_size.call($ref($mod_fs.statSync(file.__tojs())).a) | 0), $t7.$dtor();
        node.fs.promises.readFile$const_std_basic_string_char_ref(file).done(new js.function$$fn_void_of_std_basic_string_char().$init$lambda_at_files_cpp_18_37((function (dir) {
          return function (text) {
            try {
              std.printf(new $Ptr('read again: %d characters\n', 0), text.size() | 0);
              var options = new js.object().$init$void();
              options.set$const_char_ptr$const_js_value_ref(new $Ptr('recursive', 0), new js.value().$init$bool(true));
              $mod_fs.rmSync(dir.__tojs(), options.__tojs());
            } finally {
              text.$dtor();
            }
          };
        })(new std.basic_string$$char().$init$const_std_basic_string_char_ref(dir))));
        std.printf(new $Ptr('waiting\n', 0));
      } finally {
        file.$dtor();
      }
    } finally {
      dir.$dtor();
    }
  }
  js.__fill$$js_object$void_ptr$const_js_object_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$copy(x)));
    js.__fill$void_ptr(arr);
  };
  js.__fill$$js_function_void_std_basic_string_char$void_ptr$const_js_function_void_std_basic_string_char_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$move(x.operator_js_value())));
    js.__fill$void_ptr(arr);
  };
  js.__run$$void$std_basic_string_char$std_function_void_std_basic_string_char_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$std_basic_string_char(a, 0));
  };
  js.__arg$$std_basic_string_char = function (args, i) {
    return js.__conv$$std_basic_string_char.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  function $startup($main) {
    $needs('node', 24);
    $mod_fs = require('fs');
    $mod_path = require('path');
    $mod_os = require('os');
    return $main;
  }
  var $status = $startup(main)();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
first line
second line
notes.txt, 23 bytes
waiting
read again: 23 characters
```

## What changes in translation

- Each module is loaded with one `require`, when the program starts.
- A result with a fixed shape is an object used through a pointer: `statSync(file)->size()`.
- The callback of a promise runs after `main` has returned.
