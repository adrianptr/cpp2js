# A WebGL drawing

A triangle of three colours that turns on a canvas. The page has a canvas with id `scene`.

## Files

- [webgl.cpp](webgl.cpp)
- [index.html](index.html)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js webgl.cpp --target es6 -o webgl.js
```

Then open [index.html](index.html) in a browser.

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
    $init$const_es6_Float32Array_ptr(object) {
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
  js.__conv$$double = class __conv$$double {
    constructor() {}
    static from(v) {
      return v.to_double();
    }
  };
  std.function$$fn_void_of_double = class function$$fn_void_of_double {
    constructor() {
      $def(this, '$1s7qg5', $nil);
    }
    $dtor() {
      $del(this.$1s7qg5);
    }
    operator_call(a) {
      return this.$1s7qg5.get().call$(a);
    }
    $init$fn_void_of_double_ptr(f) {
      f = [f];
      this.$1s7qg5 = new $Ptr(new std.function$$fn_void_of_double.holder$$fn_void_of_double_ptr().$init(new $Ptr(f, 0)));
      return this;
    }
  };
  std.function$$fn_void_of_double.base = class base {
    constructor() {}
    $dtor() {}
    $init() {
      return this;
    }
  };
  js.function$$fn_void_of_double = class function$$fn_void_of_double {
    constructor() {
      $def(this, '$1bevzw', 0);
      $def(this, '$1t0n4g', null);
    }
    __tojs() {
      return js.value.__raw(this.$1t0n4g);
    }
    $init$fn_void_of_double_ptr(fn) {
      this.$1t0n4g = new js.value().$init$void();
      let keep = new $Ptr(new std.function$$fn_void_of_double().$init$fn_void_of_double_ptr(fn));
      this.$1t0n4g.$moveAssign(js.value.__from((function ($0, $1, $2, $3) {
        return (function (t, k, s, u) { return function () { var r = t(k, Array.prototype.slice.call(arguments)); return r instanceof s.constructor ? u(r) : r && r.diff && r.eq ? r.a : r; }; })($0, $1, $2, $3);
      }).call(this, $jsFn(new $Ptr(js.function$$fn_void_of_double.$11say4)), keep.get(), new js.value().$init$void(), $jsFn(new $Ptr(js.value.__raw)))));
      return this;
    }
  };
  js.array$$double = class array$$double extends js.value {
    constructor() {
      super();
    }
    $init$void() {
      js.value.prototype.$move.call(this, js.value.array());
      return this;
    }
    $init$const_js_value_ref(v) {
      js.value.prototype.$copy.call(this, v);
      return this;
    }
    static __fromjs$$array$$double(x) {
      return new js.array$$double().$init$const_js_value_ref(js.value.__from(x));
    }
    push_back(x) {
      this.push(new js.value().$init$double(x.get()));
    }
    $copy(o) {
      js.value.prototype.$copy.call(this, o);
      return this;
    }
  };
  std.function$$fn_void_of_double.holder$$fn_void_of_double_ptr = class holder$$fn_void_of_double_ptr extends std.function$$fn_void_of_double.base {
    constructor() {
      super();
      this.f = $nil;
    }
    $init(x) {
      std.function$$fn_void_of_double.base.prototype.$init.call(this);
      this.f = x.get();
      return this;
    }
    call$(a) {
      return this.f.get()(a);
    }
    clone() {
      return new $Ptr(new std.function$$fn_void_of_double.holder$$fn_void_of_double_ptr().$init(new $Ptr(this, 'f')));
    }
  };
  $def(js.function$$fn_void_of_double, '$11say4', function (k, args) {
    return js.__run$$void$double$std_function_void_double_ref$void_ptr(k, args);
  });
  js.__fill$void_ptr = function ($unnamed) {};
  es5.console$ = function () {
    return $ref(console);
  };
  es6.window$ = function () {
    return $ref(window);
  };
  es6.document$ = function () {
    return $ref(document);
  };
  function compile(type, source) {
    var $t1;
    let shader = $ref(gl.a.createShader(type));
    gl.a.shaderSource(shader.a, $jsStr(source));
    gl.a.compileShader(shader.a);
    if (!js.value.__fromjs(gl.a.getShaderParameter(shader.a, 35713)).to_bool()) {
      es5.console$().a.log(($t1 = std.basic_string$$char.__fromjs(gl.a.getShaderInfoLog(shader.a))).__tojs()), $t1.$dtor();
    }
    return shader;
  }
  function draw(milliseconds) {
    gl.a.clear(16384);
    gl.a.uniform1f(angle.a, milliseconds / 1000);
    gl.a.drawArrays(4, 0, 3);
    if ((((frames = (frames + 1) | 0) - 1) | 0) === 0) {
      es5.console$().a.log('first frame drawn');
    }
    es6.window$().a.requestAnimationFrame(new js.function$$fn_void_of_double().$init$fn_void_of_double_ptr(new $Ptr(draw)).__tojs()) | 0;
  }
  function main() {
    let element = $ref(es6.document$().a.getElementById($jsStr(new $Ptr('scene', 0))));
    let canvas = element;
    gl = $ref(canvas.a.getContext($jsStr(new $Ptr('webgl', 0))));
    if (gl.a === null) {
      es5.console$().a.log('WebGL is not available');
      return 1;
    }
    let program = $ref(gl.a.createProgram());
    gl.a.attachShader(program.a, compile(35633, vertexSource).a);
    gl.a.attachShader(program.a, compile(35632, fragmentSource).a);
    gl.a.linkProgram(program.a);
    gl.a.useProgram(program.a);
    let corners = [0, 0.8, 1, 0, 0, -0.7, -0.4, 0, 1, 0, 0.7, -0.4, 0, 0, 1];
    let vertices = new js.array$$double().$init$void();
    {
      let __range = corners;
      let __begin = new $Ptr(__range, 0);
      let __end = new $Ptr(__range, 0).add(15);
      for (; !__begin.eq(__end); __begin = __begin.add(1)) {
        let value = [__begin.get()];
        {
          vertices.push_back(new $Ptr(value, 0));
        }
      }
    }
    gl.a.bindBuffer(34962, $ref(gl.a.createBuffer()).a);
    gl.a.bufferData(34962, new js.value().$init$const_es6_Float32Array_ptr($ref(new Float32Array(vertices.__tojs()))).__tojs(), 35044);
    let position = gl.a.getAttribLocation(program.a, $jsStr(new $Ptr('position', 0))) | 0;
    gl.a.enableVertexAttribArray(position);
    gl.a.vertexAttribPointer(position, 2, 5126, false, 20, 0);
    let colour = gl.a.getAttribLocation(program.a, $jsStr(new $Ptr('colour', 0))) | 0;
    gl.a.enableVertexAttribArray(colour);
    gl.a.vertexAttribPointer(colour, 3, 5126, false, 20, 8);
    angle = $ref(gl.a.getUniformLocation(program.a, $jsStr(new $Ptr('angle', 0))));
    gl.a.clearColor(0.1, 0.1, 0.15, 1);
    es6.window$().a.requestAnimationFrame(new js.function$$fn_void_of_double().$init$fn_void_of_double_ptr(new $Ptr(draw)).__tojs()) | 0;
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
  js.__run$$void$double$std_function_void_double_ref$void_ptr = function (f, a) {
    return f.operator_call(js.__arg$$double(a, 0));
  };
  js.__arg$$double = function (args, i) {
    return js.__conv$$double.from(js.value.__from((function ($0, $1) {
      return $0[$1];
    }).call(this, args, i)));
  };
  var vertexSource;
  var fragmentSource;
  var gl = $nil;
  var angle = $nil;
  var frames = 0;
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
  function $startup($main) {
    vertexSource = new $Ptr('attribute vec2 position;\nattribute vec3 colour;\nuniform float angle;\nvarying vec3 shade;\nvoid main() {\n  mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));\n  gl_Position = vec4(turn * position, 0.0, 1.0);\n  shade = colour;\n}\n', 0);
    fragmentSource = new $Ptr('precision mediump float;\nvarying vec3 shade;\nvoid main() { gl_FragColor = vec4(shade, 1.0); }\n', 0);
    return $main;
  }
  $startup(main)();
  $runExit();
})();
```

## Output

```text
first frame drawn
```

## What changes in translation

- WebGL is part of `<es6>`: with `--target es6`, `dom::` is `es6::` and has `getWebGL()`.
- The constants are in `dom::gl`, and are numbers in the output.
- `new dom::Float32Array(vertices)` copies the numbers into the typed array WebGL wants.
