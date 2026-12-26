# JavaScript interoperability

Calling JavaScript with `extern "JS"` and `__js__`.

## C++

```cpp
#include <iostream>
#include <string>
#include <vector>

extern "JS" {
  double parseFloat(const char *text);
  namespace JSON { const char *stringify(const char *value); }
  void setTimeout(void (*callback)(), int milliseconds);
}

int clamp(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }

int length(const char *s) { return __js__<int>("%0.length" : (s)); }

void later() { std::cout << "from the event loop\n"; }

int main() {
  std::cout << parseFloat("3.25 metres") * 2 << '\n';
  std::cout << JSON::stringify("say \"hi\"") << '\n';
  std::cout << length("cpp2js") << ' ' << clamp(12, 0, 10) << '\n';
  __js__("console.log([%0, %1].join(' + '));" : : (1), (2));
  setTimeout(later, 0);
  std::cout << "end of main\n";
}
```

## Command

```sh
cpp2js interop.cpp --platform node -o interop.js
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
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $cstr = cpp2jsStd.h.$cstr, $jsFn = cpp2jsStd.h.$jsFn, $jsStr = cpp2jsStd.h.$jsStr, std = cpp2jsStd.g.std;
  function clamp(v, lo, hi) {
    v = [v];
    lo = [lo];
    hi = [hi];
    return (v[0] < lo[0] ? new $Ptr(lo, 0) : v[0] > hi[0] ? new $Ptr(hi, 0) : new $Ptr(v, 0)).get();
  }
  function length(s) {
    return (function ($0) {
      return $0.length;
    }).call(this, $jsStr(s)) | 0;
  }
  function later() {
    std.cout.operator_shl$const_char_ptr(new $Ptr('from the event loop\n', 0));
  }
  function main() {
    std.cout.operator_shl$double(parseFloat($jsStr(new $Ptr('3.25 metres', 0))) * 2).operator_shl$char(10);
    std.cout.operator_shl$const_char_ptr($cstr(JSON.stringify($jsStr(new $Ptr('say "hi"', 0))))).operator_shl$char(10);
    std.cout.operator_shl$int(length(new $Ptr('cpp2js', 0))).operator_shl$char(32).operator_shl$int(clamp(12, 0, 10)).operator_shl$char(10);
    (function ($0, $1) {
      console.log([$0, $1].join(' + '));
    }).call(this, 1, 2);
    setTimeout($jsFn(new $Ptr(later)), 0);
    std.cout.operator_shl$const_char_ptr(new $Ptr('end of main\n', 0));
  }
  var $status = main();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
6.5
"say \"hi\""
6 10
1 + 2
end of main
from the event loop
```

## What changes in translation

- Names declared in `extern "JS"` are used as they are, unmangled.
- A `char` pointer argument becomes a JavaScript string (`$jsStr`), a `char` pointer result a read-only C string (`$cstr`). `std::string` is converted in both directions.
- A function pointer argument is passed as the function itself.
- Each `__js__` fragment is its own function, so names inside it cannot clash with the generated ones.
