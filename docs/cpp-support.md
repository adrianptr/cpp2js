# C++ support and limits

cpp2js implements **C++11**, with a few library additions from C++17. This page lists what works, what is rejected
and where a translated program behaves differently from a native one.

- [Behaviour that differs from a native compiler](#behaviour-that-differs-from-a-native-compiler)
- [Language](#language)
- [Standard library](#standard-library)
- [Platforms](#platforms)
- [Threads](#threads)
- [Talking to JavaScript](#talking-to-javascript)

## Behaviour that differs from a native compiler

These programs compile without a diagnostic and can print something else than they would natively. Read this list
first.

| Area | cpp2js |
| ---- | ------ |
| Exception handlers | Handlers match by type name: `catch (Base *)` does not catch a thrown `Derived *`. Catching a base class by reference or value works. |
| Rounding in output | Ties such as `2.25` with one decimal are rounded as JavaScript does (`2.3`; a native `printf` prints `2.2`). This affects `printf` and streams. |
| `rand` | The generator is not the one of your native C library, so a seed gives a different sequence. |
| Multi-dimensional arrays | A `T *` into a multi-dimensional array sees only its row. |
| Threads | Cooperative, see [Threads](#threads). |

Sizes of the fundamental types:

| Type | `sizeof` |
| ---- | -------- |
| `char`, `bool` | 1 |
| `short` | 2 |
| `int`, `long`, pointers | 4 |
| `long long`, `double`, `long double` | 8 |

Integers keep their width, signedness and wrap-around; `long long` is exact. `long double` has the precision of
`double`.

## Language

### Supported

- The preprocessor: `#include`, object-like and function-like macros, variadic macros, conditional compilation.
- Type checking, name lookup (including argument-dependent lookup), overload resolution and access control.
- Fundamental types, enumerations (scoped and unscoped), arrays, C strings, unions, anonymous unions and structs.
- Pointers, pointer arithmetic, references, function pointers, pointers to members, `new` and `delete`.
- Classes: constructors (delegating too), destructors, copy and move, operator overloading, friend functions and
  classes, static and nested and local classes.
- Single, multiple and virtual inheritance, virtual functions, abstract classes, `override`, `final`.
- Templates: class, function, member and alias templates, full and partial specializations, non-type parameters,
  variadic templates, SFINAE.
- `auto`, `decltype`, trailing return types, lambdas, range-based `for`, `nullptr`, raw strings, `noexcept`
  as an operator.
- Exceptions, `goto`, `switch` with fall-through, bit-fields.
- Variable arguments: variadic templates, variadic macros, and C functions with `...` read through `<cstdarg>`
  (`va_list`, `va_start`, `va_arg`, `va_copy`, `va_end`).
- `int main()` and `int main(int argc, char **argv)`. In Node.js `argv[0]` is the path of the running script; in a
  browser there is one empty argument.

### Not supported

The compiler stops with an error on these.

| Feature | Note or workaround |
| ------- | ------------------ |
| `dynamic_cast`, `typeid` | Use virtual functions. |
| `friend` functions **defined** inside the class | Compiles, then fails with `ReferenceError` when run. Declare it in the class and define it outside. |
| `new T{...}` | Use a constructor with parentheses, or assign the members. |
| `constexpr` function calls where a constant is required | `constexpr` variables work in array bounds; calls to `constexpr` functions do not (array bounds, template arguments). At run time they work. |
| `auto x = {1, 2};`, `for (int v : {1, 2})` | Name the type: `std::vector<int>` or an array. |
| `obj.Base::member` | `Base::member` inside the class works. |
| Inheriting constructors (`using Base::Base;`) | Write the constructor and call the base one. |
| Ref-qualified overloads (`f() &` and `f() &&`) | Reported as ambiguous. |
| `reinterpret_cast` that changes the layout behind a pointer, pointer to integer | |
| Pointer to an overloaded member function | Give the functions different names. |
| Template template parameters, conversion function templates | |
| Friend member function of another class, `friend` class template specialization | Make the whole class a friend. |
| Placement `new`, user-declared `operator new` | |
| Function-try-blocks, user-defined literals | |
| Out-of-class definition of a nested class (`struct O::I {}`) | Define it inside the outer class. |
| C++14 and later (generic lambdas, ...) | Only the library additions listed below. |

Some of these are only detected while JavaScript is generated, so `--check`, which stops after the type checks,
can accept a program that a normal run rejects.

## Standard library

The headers are part of cpp2js; the headers of your system compiler are never read. Each one covers the commonly
used part of its standard counterpart, not all of it.

| Group | Headers |
| ----- | ------- |
| Containers | `<array>` `<bitset>` `<deque>` `<list>` `<map>` `<queue>` `<set>` `<stack>` `<unordered_map>` `<unordered_set>` `<vector>` |
| Algorithms and utilities | `<algorithm>` `<functional>` `<initializer_list>` `<iterator>` `<memory>` `<numeric>` `<optional>` `<tuple>` `<type_traits>` `<utility>` `<variant>` |
| Text | `<regex>` `<string>` `<string_view>` |
| Streams | `<fstream>` `<iomanip>` `<ios>` `<iostream>` `<istream>` `<ostream>` `<sstream>` |
| Numbers and time | `<chrono>` `<climits>` `<cfloat>` `<cmath>` `<cstdint>` `<ctime>` `<limits>` `<random>` `<ratio>` |
| Errors | `<cassert>` `<exception>` `<stdexcept>` |
| Threads | `<thread>` `<mutex>` `<condition_variable>` |
| C library | `<cctype>` `<cstdarg>` `<cstddef>` `<cstdio>` `<cstdlib>` `<cstring>` and the `.h` forms (`<stdio.h>`, `<string.h>`, ...) |

`<optional>`, `<string_view>` and `<variant>` come from C++17.

Known gaps:

- No `<atomic>`, `<complex>`, `<forward_list>`, `<future>`, `<new>`, `<typeinfo>`.
- `<cstdlib>` has no `malloc`, `calloc`, `free`, `qsort`, `bsearch`, `atexit` or `getenv`: use `new`/`delete` and
  `std::sort`.
- `<cstdio>` is for output: no `scanf`, `getchar`, `fgets` or `fopen`. Read with `std::cin`; use `<fstream>` for
  files.
- `std::bind` takes up to three bound arguments and is called with up to three; it does not accept member function
  pointers. Use a lambda.
- `std::ref` has no call operator.
- Assigning through `std::tie(a, b) = t` does not compile: use `std::get<N>(t)`.
- `std::regex` supports the ECMAScript grammar only.

## Platforms

`--platform` says where the bundle runs.

| | `browser` (default) | `node` | `mixed` |
| --- | --- | --- | --- |
| Standard output | `console`, one line at a time | `process.stdout` | detected at run time |
| `std::cin` | asks once with `prompt()` | standard input | detected at run time |
| `<fstream>` | compile error | `fs` module | `fs` module |
| `exit(n)` and the value returned by `main` | `exit` throws `Error('exit(n)')`; the return value is ignored | set the exit status | detected at run time |

`main` runs when the bundle is loaded. Functions declared `extern "C"` are also exported, so JavaScript can call
them:

```cpp
extern "C" int square(int x) { return x * x; }
```

The preprocessor defines `__cplusplus` (`201103L`), `__CPP2JS__`, one of `__CPP2JS_TARGET_ES5__` and
`__CPP2JS_TARGET_ES6__`, and one of `__CPP2JS_PLATFORM_BROWSER__`, `__CPP2JS_PLATFORM_NODE__` and
`__CPP2JS_PLATFORM_MIXED__`.

## Threads

JavaScript has one flow of execution, so threads are **cooperative**: a thread runs until it blocks (`join`, a locked
mutex, a condition variable, `yield`, a sleep).

- A loop that only reads a variable never lets the other threads run.
- A sleep waits actively while no other thread is ready.
- Blocking is not possible in static initialization, in constructors and destructors of array elements, or inside a
  callback called by JavaScript.
- Programs using threads need `--embed-std` and cannot export `extern "C"` functions.
- A member function run by a thread takes at most two arguments.
- No `<atomic>`, `<future>`, `jthread`, `shared_mutex` or `scoped_lock`.

## Talking to JavaScript

Three tools, from the most structured:

- **Binding libraries** for the DOM, Node.js and Electron (see [`bindings/`](../bindings/README.md)). They cover the
  common parts of those APIs only.
- **`js::value`** of `<js>`, to read, set and call anything JavaScript has.
- **`extern "JS"`** declarations and **`__js__`** fragments, shown in the
  [interoperability example](../examples/interop.md).
