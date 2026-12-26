# Statistics and settings

Results with a fixed shape are classes with getters and setters.

## Files

- [system.cpp](system.cpp)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js system.cpp --platform node -o system.js
```

Then run it with Node.js 24 or later:

```sh
node system.js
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
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $def = cpp2jsStd.h.$def, $extends = cpp2jsStd.h.$extends, $jsStr = cpp2jsStd.h.$jsStr, $needs = cpp2jsStd.h.$needs, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var $mod_os;
  var $mod_v8;
  var $mod_http2;
  var js = {};
  var node = {};
  js.value = function value() {
    $def(this, '$1d3lig', $nil);
  };
  js.object = function object() {
    js.value.call(this);
  };
  $extends(js.object, js.value);
  js.array$$node_v8_HeapSpaceInfo_ptr = function array$$node_v8_HeapSpaceInfo_ptr() {
    js.value.call(this);
  };
  $extends(js.array$$node_v8_HeapSpaceInfo_ptr, js.value);
  js.__conv$$node_v8_HeapSpaceInfo_ptr = function __conv$$node_v8_HeapSpaceInfo_ptr() {};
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
  js.value.prototype.operator_index = function (i) {
    var r = new js.value().$init$void();
    r.$1d3lig = (function ($0, $1) {
      return $0[$1];
    }).call(this, this.$1d3lig, i);
    return new js.value().$move(r);
  };
  js.value.prototype.__item = function (i) {
    return this.operator_index(i);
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
  std.basic_string$$char.prototype.empty = function () {
    return this.size() === 0 >>> 0;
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
  js.array$$node_v8_HeapSpaceInfo_ptr.prototype.$init$const_js_value_ref = function (v) {
    js.value.prototype.$copy.call(this, v);
    return this;
  };
  js.array$$node_v8_HeapSpaceInfo_ptr.__fromjs$$array$$node_v8_HeapSpaceInfo_ptr = function (x) {
    return new js.array$$node_v8_HeapSpaceInfo_ptr().$init$const_js_value_ref(js.value.__from(x));
  };
  js.array$$node_v8_HeapSpaceInfo_ptr.prototype.size = function () {
    return this.length$();
  };
  js.array$$node_v8_HeapSpaceInfo_ptr.prototype.operator_index$$array$$node_v8_HeapSpaceInfo_ptr = function (i) {
    return js.__conv$$node_v8_HeapSpaceInfo_ptr.from(this.__item(i));
  };
  js.value.prototype.call$$js_object = function (name, a) {
    var args = js.value.array();
    js.__fill$$js_object$void_ptr$const_js_object_ref(args.$1d3lig, a);
    return js.value.__from((function ($0, $1, $2) {
      return $0[$1].apply($0, $2);
    }).call(this, this.$1d3lig, $jsStr(name), args.$1d3lig));
  };
  js.__conv$$node_v8_HeapSpaceInfo_ptr.from = function (v) {
    return $ref(v.__tojs());
  };
  js.object.prototype.$init$const_node_http2_Settings_ptr = function (o) {
    js.value.prototype.$init$const_node_http2_Settings_ptr.call(this, o);
    return this;
  };
  js.value.prototype.$init$const_node_http2_Settings_ptr = function (object) {
    this.$1d3lig = object.a;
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
  js.object.prototype.$copy = function (o) {
    js.value.prototype.$copy.call(this, o);
    return this;
  };
  js.__fill$void_ptr = function ($unnamed) {};
  function $js_UserInfo_homedir() {
    return std.basic_string$$char.__fromjs(this.homedir);
  }
  function $js_HeapInfo_usedHeapSize() {
    return this.used_heap_size;
  }
  function $js_HeapInfo_heapSizeLimit() {
    return this.heap_size_limit;
  }
  function $js_HeapSpaceInfo_spaceName() {
    return std.basic_string$$char.__fromjs(this.space_name);
  }
  function $js_Settings_maxFrameSize() {
    return this.maxFrameSize;
  }
  function $js_Settings_setMaxFrameSize(v) {
    this.maxFrameSize = v;
  }
  function main() {
    var $t1, $t2;
    var heap = $ref($mod_v8.getHeapStatistics());
    std.printf(new $Ptr('heap in use: %s\n', 0), $js_HeapInfo_usedHeapSize.call(heap.a) < $js_HeapInfo_heapSizeLimit.call(heap.a) ? new $Ptr('below the limit', 0) : new $Ptr('full', 0));
    var spaces = js.array$$node_v8_HeapSpaceInfo_ptr.__fromjs$$array$$node_v8_HeapSpaceInfo_ptr($mod_v8.getHeapSpaceStatistics());
    std.printf(new $Ptr('spaces: %s\n', 0), spaces.size() > 0 ? ($t1 = $js_HeapSpaceInfo_spaceName.call(spaces.operator_index$$array$$node_v8_HeapSpaceInfo_ptr(0).a)).c_str() : new $Ptr('none', 0)), $t1 && ($t1.$dtor(), $t1 = null);
    var user = $ref($mod_os.userInfo());
    std.printf(new $Ptr('has a home directory: %d\n', 0), +!($t2 = $js_UserInfo_homedir.call(user.a)).empty()), $t2.$dtor();
    var settings = $ref($mod_http2.getDefaultSettings());
    $js_Settings_setMaxFrameSize.call(settings.a, 32768);
    var copy = $ref($mod_http2.getUnpackedSettings($ref($mod_http2.getPackedSettings(new js.object().$init$const_node_http2_Settings_ptr(settings).__tojs())).a));
    std.printf(new $Ptr('frame size: %d\n', 0), $js_Settings_maxFrameSize.call(copy.a) | 0);
  }
  js.__fill$$js_object$void_ptr$const_js_object_ref = function (arr, x) {
    (function ($0, $1) {
      $0.push($1);
    }).call(this, arr, js.value.__raw(new js.value().$copy(x)));
    js.__fill$void_ptr(arr);
  };
  function $startup($main) {
    $needs('node', 24);
    $mod_os = require('os');
    $mod_v8 = require('v8');
    $mod_http2 = require('http2');
    return $main;
  }
  var $status = $startup(main)();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
heap in use: below the limit
spaces: read_only_space
has a home directory: 1
frame size: 32768
```

## What changes in translation

- `usedHeapSize()` reads the property `used_heap_size`: names of several words are in camelCase.
- A pointer to such an object is also a `js::object`, so `settings` can be passed back to Node.js.
