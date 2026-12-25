# Binding packages

Each directory here is a **self-contained binding package**: typed C++ headers that describe a JavaScript host API
(D-025, D-118). A package can be moved to its own repository without touching cpp2js.

```
bindings/<name>/
  include/<headers>      what `#include <...>` finds (e.g. include/es5, include/node/fs)
  test/*.test.js         tests; they use only test/support/bindings.js of cpp2js
  README.md              scope, requirements (target, platform), limits
```

Rules for a package:

- It depends only on the core library of cpp2js (`<js>`, `<string>`, `<vector>`, ...) and on other packages through
  `#include <other>` (for example `<es6>` includes `<es5>`).
- It states its requirements itself with `#error` on the predefined macros `__CPP2JS_TARGET_ES5__`,
  `__CPP2JS_TARGET_ES6__`, `__CPP2JS_PLATFORM_BROWSER__`, `__CPP2JS_PLATFORM_NODE__`, `__CPP2JS_PLATFORM_MIXED__`.
- It is not part of the shared standard library file (`--std-out`): its code is compiled into the program.

Where cpp2js looks for packages: every `bindings/*/include` is a system include directory by default; any other
directory (a package checked out elsewhere, or installed from npm) is added with `--isystem <dir>`, which behaves
like the shipped ones (its code is shaken when unused). Plain `-I` also works but treats the headers as user code.

| Package    | Headers                               | Needs                      |
| ---------- | ------------------------------------- | -------------------------- |
| `es5`      | `<es5>`                               | browser or mixed           |
| `es6`      | `<es6>` (includes `<es5>`)            | browser or mixed, `es6`    |
| `node`     | `<node/fs>`, `<node/path>`, ...       | node or mixed              |
| `electron` | `<electron/main>`, `<electron/renderer>` | node or mixed           |
