# Binding packages

A **binding package** is a set of typed C++ headers that describe a JavaScript host API (the DOM, Node.js,
Electron, ...). cpp2js treats them like the external libraries of a C or C++ toolchain.

## Today and tomorrow

Today the packages in this directory are implemented **inside** the cpp2js repository and are found automatically:
`#include <es6>` or `#include <node/fs>` just works, with no option.

The plan is that they **will live outside the project**, each one in its own repository (for example `cpp2js-es5`,
`cpp2js-es6`, `cpp2js-node`, `cpp2js-electron`), versioned and released independently of the compiler. This
directory is organized so that moving a package is a plain copy of its folder: nothing in cpp2js depends on a
particular package.

| Package    | Headers                                                          | Needs                              |
| ---------- | ---------------------------------------------------------------- | ---------------------------------- |
| `es5`      | `<es5>`                                                          | `--platform browser` or `mixed`    |
| `es6`      | `<es6>` (includes `<es5>`)                                       | `--target es6`, browser or mixed   |
| `dom`      | `<dom>` (`dom::` is `es5::` or `es6::`)                          | `--platform browser` or `mixed`    |
| `node`     | `<node/fs>`, `<node/path>`, `<node/os>`, `<node/events>`, `<node/process>`, `<node/child_process>`, `<node/querystring>`, `<node/url>`, `<node/util>`, `<node/buffer>`, `<node/stream>`, `<node/net>`, `<node/http>`, `<node/https>`, `<node/crypto>` | `--platform node` or `mixed` |
| `electron` | `<electron/main>`, `<electron/renderer>`, `<electron/utility>`     | main, utility: node or mixed; renderer: mixed |

## Installing and using an external package

Once a package lives in its own repository, it is installed like any library and selected at compile time like a
library of a C++ linker: `-L <dir>` says where to look, `-l <name>` says which library to use.

```
# 1. install it (any of these)
npm install cpp2js-electron            # into ./node_modules (not published yet)
git clone <repository> libs/electron   # or a plain checkout

# 2. compile with it
cpp2js -lelectron -o app.js main.cpp                 # found in ./node_modules
cpp2js -L libs -l electron -o app.js main.cpp        # found in the -L directory
```

For `-l name`, cpp2js looks in this order, for a folder called `name`, `cpp2js-name` (and `@cpp2js/name` inside
`node_modules`) that contains an `include` directory:

1. every `-L <dir>` given on the command line, in order;
2. the directories of the environment variable `CPP2JS_LIBRARY_PATH` (separated like `PATH`);
3. `./node_modules`;
4. this `bindings/` directory.

A library that cannot be found is an error (`cannot find library 'name'`), as with a linker. The headers of a library
are system headers: code a program does not use is not generated. `--isystem <dir>` adds an `include` directory
directly, without the name lookup. The packages of this directory are also available with `-l` (`-l es6`), and are
used without it today only because they ship with the compiler.

## Layout and rules of a package

```
<name>/
  include/<headers>      what `#include <...>` finds (e.g. include/es5, include/node/fs)
  test/*.test.js         tests; they use only test/support/ of cpp2js
  examples/<example>/    the C++ files of an example and a README that says how to build and run it
  README.md              scope, requirements (target, platform) and limits
```

- A package depends only on the core library of cpp2js (`<js>`, `<string>`, `<vector>`, ...) and on other packages
  through `#include <other>` (`<es6>` includes `<es5>`).
- It states its requirements itself, with `#error` on the predefined macros `__CPP2JS_TARGET_ES5__`,
  `__CPP2JS_TARGET_ES6__`, `__CPP2JS_PLATFORM_BROWSER__`, `__CPP2JS_PLATFORM_NODE__`, `__CPP2JS_PLATFORM_MIXED__`.
- It is not part of the shared standard library file (`--std-out`): its code is compiled into the program.
- Its tests can be run from the cpp2js repository (`npm test`) while it lives here; from its own repository it can
  require `cpp2js/test/support/bindings` of the installed compiler.

## Runtime versions

A binding declares the oldest major version of the runtime it needs on a namespace of JavaScript:

```cpp
extern "JS" {
namespace [[js::requires("node", 24), js::module("fs")]] fs { ... }
}
```

The name is a key of `process.versions`. A bundle that uses such a namespace checks it when it starts, before loading
the modules, and throws an error on an older runtime or where the runtime is missing. The shipped bindings ask for
`node` 24 (the version whose exports they cover) and `electron` 45 (the version whose modules they cover). `<es5>` and
`<es6>` ask for nothing: browsers have no `process.versions`.
