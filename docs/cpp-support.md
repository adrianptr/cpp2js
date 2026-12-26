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
| `rand` | The generator is not the one of your native C library, so a seed gives a different sequence. |
| Multi-dimensional arrays | A `T *` into a multi-dimensional array sees only its row. |
| Virtual calls during construction | A virtual function reached indirectly from a constructor or destructor (through another function) is the derived class's. Direct calls are bound to the class being built, as in C++. |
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
- `dynamic_cast`.
- Exceptions, `goto`, `switch` with fall-through, bit-fields.
- Variable arguments: variadic templates, variadic macros, and C functions with `...` read through `<cstdarg>`
  (`va_list`, `va_start`, `va_arg`, `va_copy`, `va_end`).
- As in C++, statements are allowed only inside functions. The initializers and constructors of global variables run
  before `main`: the generated JavaScript keeps them in a start-up function, so that outside functions it has only
  declarations, constant data and the one call that starts the program.
- `int main()` and `int main(int argc, char **argv)`. In Node.js `argv[0]` is the path of the running script; in a
  browser there is one empty argument. `main` runs as soon as the file is loaded (a page is not waited for). Its
  result is the exit code of Node.js, and the browser ignores it. The destructors of global objects run when `main`
  returns, before the callbacks that are still pending.

### Not supported

The compiler stops with an error on these.

| Feature | Note or workaround |
| ------- | ------------------ |
| `typeid`, `std::type_info` | Use virtual functions. |
| Ref-qualified overloads (`f() &` and `f() &&`) | Reported as ambiguous. |
| `reinterpret_cast` that changes the layout behind a pointer, pointer to integer | |
| Pointer to an overloaded member function | Give the functions different names. |
| Template template parameters, conversion function templates | |
| Friend member function of another class, `friend` class template specialization | Make the whole class a friend. |
| Placement `new`, user-declared `operator new` | |
| Function-try-blocks, user-defined literals | |
| Out-of-class definition of a nested class (`struct O::I {}`) | Define it inside the outer class. |
| C++14 and later (generic lambdas, ...) | Only the library additions listed below. |

When `auto x = {a, b}` or `for (x : {a, b})` holds objects with destructors, the array behind the list is never
destroyed.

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
| Errors | `<cassert>` `<exception>` `<stdexcept>` `<typeinfo>` (`std::bad_cast` only) |
| Threads | `<thread>` `<mutex>` `<condition_variable>` |
| C library | `<cctype>` `<cstdarg>` `<cstddef>` `<cstdio>` `<cstdlib>` `<cstring>` and the `.h` forms (`<stdio.h>`, `<string.h>`, ...) |

`<optional>`, `<string_view>` and `<variant>` come from C++17.

Known gaps:

- No `<atomic>`, `<complex>`, `<forward_list>`, `<future>`, `<new>`.
- `<cstdlib>` has no `atexit` or `getenv`.
- Memory is typed: `(T *)malloc(n * sizeof(T))` and `calloc` give an array of `T`, like `new T[n]`; an untyped block
  reads 0 where it was not written. `realloc` of an array of class objects is an error.
- `<cstdio>` reads with `scanf`, `fscanf` and `sscanf`; there is no `getchar`, `fgets` or `fopen` (use `<fstream>`
  for files).
- `std::bind` takes up to three bound arguments (the object of a member function is one of them) and is called with
  up to three.
- `std::ref` has no call operator.
- `std::regex` supports the ECMAScript grammar only.

## Platforms

`--platform` says where the bundle runs.

| | `browser` (default) | `node` | `mixed` |
| --- | --- | --- | --- |
| Standard output | `console`, one line at a time | `process.stdout` | detected at run time |
| `std::cin` | asks once with `prompt()` | standard input | detected at run time |
| `<fstream>` | compile error | `fs` module | `fs` module |
| `exit(n)` and the value returned by `main` | `exit` throws `Error('exit(n)')`; the return value is ignored | set the exit status | detected at run time |

`main` runs when the bundle is loaded. A program exports nothing: to call C++ from JavaScript, build a library.

The preprocessor defines `__cplusplus` (`201103L`), `__CPP2JS__`, one of `__CPP2JS_TARGET_ES5__` and
`__CPP2JS_TARGET_ES6__`, and one of `__CPP2JS_PLATFORM_BROWSER__`, `__CPP2JS_PLATFORM_NODE__` and
`__CPP2JS_PLATFORM_MIXED__`.

## Libraries

`--library` builds a library instead of a program. Only a library exports: its `extern "C"` functions and variables
go on `exports` (Node.js), on the global object (browser) or on both, as `--exports` says.

```cpp
extern "C" int square(int x) { return x * x; }
```

- A library needs no `main`. It may define one, but nothing starts it: unless the code calls it, it is dead code.
- **Initialization** is automatic: globals are initialized when the library is loaded (`require` or `<script>`).
  Put your own initialization in the constructor of a global object.
- **Destruction** is automatic too, and runs only once: destructors of globals and functions given to `atexit`.
  It is also exported, as `destroy` on `exports` and as `<name>_destroy` on the global object, where `<name>` comes
  from the name of the output file.

| Host | The library is destroyed |
| --- | --- |
| Node.js | when the process exits (not when a signal kills it) |
| Electron main process | when the application quits |
| Browser, Electron renderer | on `pagehide`, unless the page is kept for the back button; on `beforeunload` in IE 9 and 10 |

A browser may end a page without telling it, mostly on mobile: do not keep for the destructor what must not be
lost. A library embeds its part of the standard library and cannot use threads.

## Threads

JavaScript has one flow of execution, so threads are **cooperative**: a thread runs until it blocks (`join`, a locked
mutex, a condition variable, `yield`, a sleep).

- A loop that only reads a variable never lets the other threads run.
- A sleep waits actively while no other thread is ready.
- Blocking is not possible in static initialization, in constructors and destructors of array elements, or inside a
  callback called by JavaScript.
- Programs using threads need `--embed-std`; libraries cannot use them.
- A member function run by a thread takes at most two arguments.
- No `<atomic>`, `<future>`, `jthread`, `shared_mutex` or `scoped_lock`.

## Talking to JavaScript

Three tools, from the most structured:

- **Binding libraries** for the DOM, Node.js and Electron (see [`bindings/`](../bindings/README.md)). They cover the
  common parts of those APIs only.
- **`js::value`** of `<js>`, to read, set and call anything JavaScript has.
- **`extern "JS"`** declarations and **`__js__`** fragments, shown in the
  [interoperability example](../examples/interop.md). Numbers, booleans and `char` pointers cross as they are;
  `std::string`, the types of `<js>` and any class with `void *__tojs() const` / `static T __fromjs(void *)` are
  converted. `[[js::name("x")]]` gives a declaration or a class member another name in JavaScript. A function
  template declared there (`template<class... A> std::string join(const A &... parts);`) takes any arguments.
- **CommonJS modules** (Node.js): `namespace [[js::module("fs")]] fs { ... }` binds the names of a namespace to the
  exports of a module. On a function or a variable, `[[js::module("express")]] App *express();` says that the
  declaration is the module itself, for the packages that export a function. A module is loaded when the program
  starts, and only if something uses it. See the [Express example](../bindings/node/examples/express/README.md).

### Classes of JavaScript

A class declared in `extern "JS"` is a class of JavaScript:

```cpp
extern "JS" {
  class Map {
  public:
    Map();                                       // new Map()
    void set(const std::string &key, int value); // m->set(key, value)
    int size;                                    // a property
    int twice() const { return size * 2; }       // written in C++
  };
}

Map *m = new Map();
m->set("a", 1);
```

Its objects belong to JavaScript, so such a class is used **only through a pointer**, as a variable, parameter,
member or result. Declaring an object of it (`Map m;`), `*m`, arrays of objects, pointer arithmetic and casts from or
to unrelated pointers are compile errors, and so are `p - q` and `delete[]`. Copying the pointer copies no object. It
behaves like the other pointers: `==`, `nullptr` (`undefined` counts as null), `<`, and it can be the key of a
`std::set` or `std::map`. The order of unrelated objects is the order in which the program first compared or printed
them. A method called through a null pointer throws a `TypeError`.

`new C(...)` is `new` in JavaScript. JavaScript frees the object by itself: `delete p` only runs the destructors that
the class and its bases define with a body, and does nothing on a null pointer. There are no virtual destructors, so
the static type of `p` decides which ones run. The bindings define none: close what they open with their methods
(`socket->destroy()`).

A method without a body is the method of the object; one with a body is compiled. A converted property
(`std::string name;`) is read as a constant temporary and written by assignment: `+=` or a non-constant method on it
does not compile. Such a class derives only from other classes of JavaScript, and its static data members cannot have
a class type.

A pointer converts to `js::value` by itself; the other way is written, `static_cast<Map *>(value)`, and nothing is
checked at run time. `static_cast` to a pointer to a derived class of JavaScript is unchecked too. A parameter that is
a reference to a number receives the value: JavaScript cannot change it.

### C++ classes derived from a class of JavaScript

A C++ class can derive from a class of JavaScript, and so from the classes of the bindings. It can have fields,
constructors, a destructor and methods, and further C++ classes can derive from it:

```cpp
class Server : public node::events::EventEmitter {
public:
  int count = 0;
  void add() { count++; emit("add", count); }
};

Server *s = new Server();
```

- Its objects are JavaScript objects: it is used only through pointers, like its base. It has exactly one base, not
  virtual.
- The initializer of the base gives the arguments of `new` (`: Base("name")`).
- JavaScript sees the public methods under their names, with parameters and results converted, so a method replaces
  the one of the base with the same name (`_write` of a stream, a custom element callback, ...). Such a method cannot
  be overloaded, variadic or take a reference to a number. `Base::method()` calls the one of the base.
- Fields, and the private and static members, are not seen by JavaScript under their names, so they never replace a
  property of the base by chance.
- `delete` runs the destructors by the usual rules of C++, including those of the members.
- A constructor of the base runs before the fields of the class exist: it must not call a replaced method.
- With `--target es5` a base written with `class` needs an engine with `Reflect.construct`.

`js::reference` (in `<js>`) is a base class that gives `get`, `set`, `call`, `has`, `is_null`, `is_undefined` and
`equals`.
