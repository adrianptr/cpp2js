# Basics

Functions, namespaces, `enum class`, references, pointers and integer arithmetic.

## C++

```cpp
#include <cstdio>

namespace math {
int gcd(int a, int b) { return b == 0 ? a : gcd(b, a % b); }
double average(const int *values, int n) {
  double sum = 0;
  for (int i = 0; i < n; ++i) sum += values[i];
  return n ? sum / n : 0;
}
}

enum class Color { red, green, blue };

const char *name(Color c) {
  switch (c) {
    case Color::red: return "red";
    case Color::green: return "green";
    default: return "blue";
  }
}

void minmax(const int (&v)[6], int &lo, int &hi) {
  lo = hi = v[0];
  for (int x : v) {
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
}

int main() {
  int data[] = {42, 7, 19, 88, 3, 27};
  int lo, hi;
  minmax(data, lo, hi);
  std::printf("min %d max %d avg %.3f\n", lo, hi, math::average(data, 6));
  std::printf("gcd %d\n", math::gcd(1071, 462));
  unsigned int hash = 2166136261u;
  for (const char *p = "cpp2js"; *p; ++p) hash = (hash ^ static_cast<unsigned char>(*p)) * 16777619u;
  std::printf("fnv1a %08x\n", hash);
  long long big = 1;
  for (int i = 1; i <= 20; ++i) big *= i;
  std::printf("20! = %lld\n", big);
  std::printf("%s %s\n", name(Color::red), name(Color::blue));
  return 0;
}
```

## Command

```sh
cpp2js basics.cpp --platform node -o basics.js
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
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $i64 = cpp2jsStd.h.$i64, $imul = cpp2jsStd.h.$imul, std = cpp2jsStd.g.std;
  var math = {};
  math.gcd = function (a, b) {
    return b === 0 ? a : math.gcd(b, (a % b) | 0);
  };
  math.average = function (values, n) {
    var sum = 0;
    for (var i = 0; i < n; i = (i + 1) | 0) {
      sum = sum + values.at(i);
    }
    return n !== 0 ? sum / n : 0;
  };
  function name(c) {
    switch (c) {
      case 0:
        return new $Ptr('red', 0);
      case 1:
        return new $Ptr('green', 0);
      default:
        return new $Ptr('blue', 0);
    }
  }
  function minmax(v, lo, hi) {
    lo.set(hi.set(v[0]));
    {
      var __range = v;
      var __begin = new $Ptr(__range, 0);
      var __end = new $Ptr(__range, 0).add(6);
      for (; !__begin.eq(__end); __begin = __begin.add(1)) {
        var x = __begin.get();
        {
          if (x < lo.get()) {
            lo.set(x);
          }
          if (x > hi.get()) {
            hi.set(x);
          }
        }
      }
    }
  }
  function main() {
    var data = [42, 7, 19, 88, 3, 27];
    var lo = [0];
    var hi = [0];
    minmax(data, new $Ptr(lo, 0), new $Ptr(hi, 0));
    std.printf(new $Ptr('min %d max %d avg %.3f\n', 0), lo[0], hi[0], math.average(new $Ptr(data, 0), 6));
    std.printf(new $Ptr('gcd %d\n', 0), math.gcd(1071, 462));
    var hash = 2166136261;
    for (var p = new $Ptr('cpp2js', 0); p.get() !== 0; p = p.add(1)) {
      hash = $imul((hash ^ p.get() & 255) >>> 0, 16777619) >>> 0;
    }
    std.printf(new $Ptr('fnv1a %08x\n', 0), hash);
    var big = new $i64.Int64(1 >> 31, 1);
    for (var i = 1; i <= 20; i = (i + 1) | 0) {
      big = $i64.mul(big, new $i64.Int64(i >> 31, i));
    }
    std.printf(new $Ptr('20! = %lld\n', 0), big);
    std.printf(new $Ptr('%s %s\n', 0), name(0), name(2));
    return 0;
  }
  var $status = main();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
min 3 max 88 avg 31.000
gcd 21
fnv1a bd4a3b07
20! = 2432902008176640000
red blue
```

## What changes in translation

- A namespace becomes an object (`math.gcd`); an enumeration is its numbers.
- `int` results are truncated with `| 0`, unsigned ones with `>>> 0`, and multiplication uses `Math.imul`, so overflow wraps as in C++.
- `long long` does not fit in a JavaScript number: on ES5 it is handled by a small 64-bit runtime, on ES6 by `BigInt`.
- A variable whose address is taken, or that is bound to an `int &`, is kept in a one-element array, and a `$Ptr` designates it.
- A string literal used as a `const char *` is a `$Ptr` into a JavaScript string.
- The program loads the standard library from `stdlib.js`, written next to it.
