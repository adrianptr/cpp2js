# One source, two targets

`<dom>` gives `dom::`, which is `es5::` for an ES5 output and `es6::` for an ES6 one.
The page has an input with id `name` and an element with id `greeting`.

## Files

- [greeting.cpp](greeting.cpp)
- [index.html](index.html)

## Build and run

From this folder, with `cpp2js` installed (from a clone of the repository, `node <repository>/bin/cpp2js.js`):

```sh
cpp2js greeting.cpp -o greeting.js
```

Then open [index.html](index.html) in a browser.

## Generated JavaScript

```js
(function () {
  'use strict';
  var cpp2jsStd = (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : global).cpp2jsStd;
  if (cpp2jsStd.p !== 'browser/es5') {
    throw new Error('cpp2js: the standard library was built for (platform/target) ' + (cpp2jsStd.p + ', but this program is browser/es5'));
  }
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $jsStr = cpp2jsStd.h.$jsStr, $ref = cpp2jsStd.h.$ref, std = cpp2jsStd.g.std;
  var es5 = {};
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
  function $js_Node_textContent() {
    return std.basic_string$$char.__fromjs(this.textContent);
  }
  function $js_Node_setTextContent(v) {
    var $t1;
    this.textContent = ($t1 = new std.basic_string$$char().$init$const_char_ptr(v)).__tojs(), $t1.$dtor();
  }
  function $js_HTMLInputElement_value() {
    return std.basic_string$$char.__fromjs(this.value);
  }
  es5.document$ = function () {
    return $ref(document);
  };
  es5.console$ = function () {
    return $ref(console);
  };
  function main() {
    var $t1, $t2;
    var document$ = es5.document$();
    var input = $ref(document$.a.getElementById($jsStr(new $Ptr('name', 0))));
    var greeting = $ref(document$.a.getElementById($jsStr(new $Ptr('greeting', 0))));
    var name = $js_HTMLInputElement_value.call(input.a);
    try {
      $js_Node_setTextContent.call(greeting.a, ($t1 = std.operator_add$$char$const_char_ptr$const_std_basic_string_char_ref(new $Ptr('Hello, ', 0), name.empty() ? new std.basic_string$$char().$init$const_char_ptr(new $Ptr('stranger', 0)) : name)).c_str()), $t1.$dtor();
      es5.console$().a.log(($t2 = $js_Node_textContent.call(greeting.a)).__tojs()), $t2.$dtor();
    } finally {
      name.$dtor();
    }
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
  main();
  $runExit();
})();
```

## Output

```text
Hello, Ada
```

## What changes in translation

- The same file compiles with `--target es6`, without changes.
- The output is the one with `Ada` in the input.
