# MEMORY.md

Long-term memory of the `cpp2js` project: decisions taken (and why), code
structure, syntax conventions and the stylistic traits of everything the
project produces.

> Update this file at the end of every task that introduces or changes a
> decision. Never delete a decision: mark it as **Superseded by D-xxx** and
> explain why. See `AGENTS.md` for the full rules.

---

## 1. Decision log

Each entry: **ID — title**, status, decision, reason, discarded alternatives.

### D-001 — Implementation language: JavaScript ES5

- **Status**: Accepted (project brief).
- **Decision**: every source file of the transpiler is plain ES5.
- **Reason**: maximum backward compatibility; the tool must run on old
  JavaScript engines and Node.js versions.
- **Consequences**: no `let`/`const`, arrow functions, classes, template
  literals, destructuring, `Map`/`Set`/`WeakMap`, `Symbol`, Promises or ES
  modules in the transpiler sources. Modules use CommonJS
  (`require`/`module.exports`). Dictionaries use `Object.create(null)`.

### D-002 — Command-line tool

- **Status**: Accepted (project brief).
- **Decision**: the transpiler is a CLI program with flags controlling its
  behaviour. The CLI is a thin layer on top of a programmatic API, so the
  core can be reused (tests, other hosts).
- **Reason**: required by the brief; separating API and CLI keeps the core
  testable without spawning processes.

### D-003 — Output targets ES5 and ES6

- **Status**: Accepted (project brief).
- **Decision**: the generated code targets ES5 or ES6 (ES2015), selected by a
  flag. The default output is pretty-printed and readable; a flag enables
  minified output.
- **Reason**: required by the brief. Readable output is the default because
  it makes the transpiler's behaviour easy to inspect and debug.
- **Default target**: **ES5** (decided in D-011).

### D-004 — Optional source maps

- **Status**: Accepted (project brief).
- **Decision**: source maps (Source Map Revision 3, VLQ-encoded mappings)
  are generated on demand, either as a separate `.map` file or inline.
- **Reason**: lets users debug the generated JavaScript against the original
  C++ sources.

### D-005 — Self-contained bundle, no external tools

- **Status**: Accepted (project brief).
- **Decision**: all translation units given as input are combined into a
  single JavaScript bundle by the transpiler itself. No webpack, rollup,
  esbuild, Babel or any other third-party library — neither at build time
  nor inside the generated bundle.
- **Reason**: required by the brief; keeps the project dependency-free and
  fully understandable.

### D-006 — Full front-end responsibility

- **Status**: Accepted (project brief).
- **Decision**: the transpiler performs preprocessing (`#include`, macros,
  conditional compilation), syntax checking, type checking, name and include
  resolution, and access control (`public` / `protected` / `private`).
  Invalid programs are rejected with diagnostics, as a C++ compiler would.
- **Reason**: required by the brief; the generated JavaScript can then rely
  on the program being well-formed and well-typed.

### D-007 — Protection of private and protected members

- **Status**: Accepted (project brief); technique chosen in D-012.
- **Decision**: private and protected members must not be directly
  reachable from code outside the bundle; only public members are exposed
  directly.
- **Reason**: required by the brief; preserves the C++ encapsulation
  guarantees at runtime.

### D-008 — Language and style of the repository

- **Status**: Accepted (project brief).
- **Decision**: everything in the repository is written in English; chat
  with the owner is in Italian. Code follows standard JavaScript conventions
  (section 3).

### D-009 — Single branch, GPL-3.0

- **Status**: Accepted (project brief).
- **Decision**: all work on `main`; the project is licensed GPL-3.0 (full
  text in `LICENSE`).

### D-010 — Reference standard: basic C++11

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: the first goal is a basic C++11 subset: classes, single
  inheritance, virtual functions, namespaces, overloading, enums, plus the
  C++11 features `auto`, `nullptr`, `enum class`, range-based `for` and
  lambdas. Templates, exceptions and multiple inheritance are planned but
  come after the core works.
- **Discarded**: C++98/03 only (too limiting for modern code), C-like subset
  (too small to be useful).

### D-011 — Bundle runs as a program; default target ES5

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: the generated bundle is an executable program: it calls
  `main()` when loaded. If no target flag is given, the output is ES5.
- **Reason**: mirrors how a C++ program is built and run; ES5 default is
  consistent with the project's backward-compatibility goal.
- **Discarded**: library-style bundle exporting the public API (may be added
  later behind a flag); ES6 as default.
- **Later**: the library-style bundle is D-145.

### D-012 — Private/protected members: obfuscated names

- **Status**: Accepted (owner, 2026-11-12). Implements D-007.
- **Decision**: private and protected members are renamed to opaque names
  generated per build and defined as **non-enumerable** properties
  (`Object.defineProperty`, `enumerable: false`). The mapping from C++ names
  to obfuscated names exists only at compile time. The same technique is used
  on both targets.
- **Reason**: simple, fast, works identically on ES5 and ES6, no per-instance
  closures and no `WeakMap` requirement. Protected members and `friend`
  access are resolved at compile time, so derived classes and friends use the
  obfuscated names directly.
- **Known limit**: this is obfuscation, not hard privacy. The members do not
  appear in `for…in`, `Object.keys` or `JSON.stringify` and their names are
  unpredictable, but they can still be discovered via
  `Object.getOwnPropertyNames`. Accepted by the owner.
- **Discarded**: `WeakMap`/closure storage (hybrid), per-instance closures.

### D-013 — Standard library as a separate, tree-shaken, platform-aware bundle

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**:
  - the C++ standard library is implemented in JavaScript by the project
    (no third-party code);
  - when a target is generated, the transpiler also produces a **separate
    standard library bundle** containing **only the parts actually used** by
    the program (dead-code elimination at the level of headers, classes and
    functions);
  - a flag allows **embedding** that bundle inside the main output instead of
    emitting it as a separate file;
  - the library **adapts to the execution context**: browser, Node.js, and
    mixed environments such as Electron (Node + browser). Context-dependent
    parts (console/streams, file system, timers, process exit…) are isolated
    behind a small platform layer.
- **Reason**: owner requirement; keeps output small and lets several programs
  share one standard library file.
- **Header order and platform selection**: see D-015 and D-017.
- **Linking of the separate library file**: see D-019.

### D-014 — `extern "C"` symbols become the bundle's public exports

- **Status**: Accepted (owner, 2026-11-12); programs no longer export, only libraries do: superseded in part by
  D-145.
- **Decision**: functions and variables declared with C linkage
  (`extern "C" { ... }` or `extern "C" void f();`) are exported from the
  bundle under their **unmangled** C name:
  - **Node.js** target: on `exports` (`module.exports`);
  - **browser** target: on the global object — `globalThis`, falling back to
    `window` (and `self` in workers) where `globalThis` is not available,
    since `globalThis` is not part of ES5.
- **Reason**: owner requirement; `extern "C"` is the natural C++ way to mark
  a stable, unmangled interface, so it maps cleanly to the JavaScript side.
  This complements D-011: the bundle still runs `main()`, and additionally
  exposes its C-linkage API.
- **Consequences**: `extern "C"` functions cannot be overloaded (as in C++);
  the semantic phase reports duplicate C-linkage names across translation
  units. Exported names must be valid JavaScript identifiers.
- **Mixed contexts (Electron)**: the destination is chosen with a CLI flag
  (D-015).

### D-015 — Execution platform chosen only by CLI flags

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: the execution context is fixed at compile time with a flag
  (working name `--platform browser|node|mixed`); the generated code does
  **not** detect the context at runtime. For `mixed` (Electron and similar),
  a further flag (working name `--exports exports|global|both`) chooses where
  `extern "C"` symbols are exported. Final flag names are fixed in the CLI
  design task.
- **Reason**: owner choice; smaller and more predictable bundles, since only
  the platform layer for the selected context is emitted.
- **Discarded**: runtime detection only; flag plus runtime `auto` mode.

### D-016 — Faithful C++ integer semantics

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: integer types keep C++ behaviour in the generated code:
  32-bit `int`/`unsigned` with wrap-around (`| 0`, `>>> 0`, `Math.imul`),
  division truncated toward zero, `char`/`short` truncated to their width,
  `long long` implemented by a 64-bit runtime helper (ES5 has no `BigInt`).
  `float`/`double` map to JavaScript numbers (`float` rounded with a
  `Math.fround` polyfill on ES5).
- **Reason**: programs must produce the same results as when compiled
  natively.
- **Discarded**: plain JavaScript numbers everywhere (faster and more
  readable, but different overflow and division results).

### D-017 — Full standard library, most-used headers first

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: the goal is to implement **all** standard library headers
  that are meaningful in JavaScript, in order of real-world usage. Planned
  order (to be refined): `<iostream>`, `<string>`, `<vector>`, `<cmath>`,
  `<cstdlib>`, `<cstdio>`, `<cstring>`, `<algorithm>`, `<map>`, `<set>`,
  `<unordered_map>`, `<unordered_set>`, `<sstream>`, `<utility>`, `<memory>`,
  `<functional>`, `<stdexcept>`, `<fstream>`, `<iomanip>`, `<list>`,
  `<deque>`, `<queue>`, `<stack>`, `<array>`, `<tuple>`, `<chrono>`,
  `<random>`, `<limits>`, `<climits>`, `<cctype>`, `<numeric>`, `<iterator>`,
  then the remaining headers.
- **Reason**: owner requirement; implementing by usage gives useful programs
  as early as possible.
- **Notes**: many headers depend on templates, so templates (D-010) are a
  prerequisite for containers and algorithms. Headers that cannot work in a
  given context (e.g. `<fstream>` in the browser) report a compile-time
  diagnostic for that platform.

### D-018 — Pointers and references as JavaScript references

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**:
  - pointers and references to class objects become plain JavaScript object
    references; `nullptr` becomes `null`;
  - pointers and references to primitive values, and pointer arithmetic over
    arrays, use a small runtime helper (a *cell*: backing array + offset);
  - `new` creates the object, `delete` calls the destructor; memory itself is
    reclaimed by the JavaScript garbage collector. `new[]`/`delete[]` work on
    arrays the same way.
- **Reason**: keeps the output readable and fast while preserving the
  observable behaviour of well-formed programs.
- **Discarded**: simulated linear heap on `ArrayBuffer` (maximum fidelity,
  but unreadable output and `ArrayBuffer` is not guaranteed in ES5 engines).
- **Known limit**: casts between unrelated pointer types and
  `reinterpret_cast` on memory layout cannot be supported faithfully; they
  are reported as compile-time errors.

### D-019 — Separate standard library linked through a global object

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: when the standard library is emitted as a separate file, it
  always registers itself on the global object (working name `cpp2jsStd`) in
  every context (browser, Node.js, mixed), and the program reads it from
  there. The library file must therefore be loaded before the program
  (`<script>` order in the browser, `require` of the library first in
  Node.js). When the library is embedded (D-013), no global is created.
- **Reason**: owner choice; one linking mechanism for every platform.
- **Discarded**: platform-dependent linking (`require` on Node.js, global in
  the browser).

### D-020 — Minimum Node.js version for the CLI: 0.10

- **Status**: Accepted (owner, 2026-11-12).
- **Decision**: the transpiler CLI must run on Node.js **0.10 and later**.
  Only APIs available in Node 0.10 are used (`fs.*Sync`, `path`,
  `process.argv`, `process.exit`, `process.stdout.write`); no `fs.mkdirSync`
  with `recursive`, no `Buffer.from` (use `new Buffer` guarded by a helper).
- **Reason**: consistent with the ES5-only implementation (D-001).

### D-021 — Command-line interface

- **Status**: Accepted (owner, 2026-11-12). Fixes the names announced as
  "working names" in D-015 and D-019.
- **Synopsis**: `cpp2js [options] <file.cpp>...`

| Flag | Meaning | Default |
| ---- | ------- | ------- |
| `<file.cpp>...` | Translation units to compile and bundle | required |
| `-o`, `--output <file>` | Output bundle path | **standard output** |
| `--target <es5\|es6>` | JavaScript language level of the output | `es5` |
| `--platform <browser\|node\|mixed>` | Execution context (D-015) | **`browser`** |
| `--exports <exports\|global\|both>` | Where `extern "C"` symbols go (D-014) | `exports` on node, `global` on browser, `both` on mixed |
| `--minify` | Minified instead of pretty output | off |
| `--source-map [external\|inline]` | Emit a source map; bare flag means `external` | off |
| `--embed-std` | Embed the standard library in the bundle (D-013) | off |
| `--std-out <file>` | Path of the separate standard library file | ~~`<output>.std.js`~~ `stdlib.js` next to the bundle (D-028) |
| `-I <dir>` | Add an include search path (repeatable) | — |
| `-D <name>[=<value>]` | Define a macro (repeatable) | — |
| `-U <name>` | Undefine a macro (repeatable) | — |
| `--check` | Only syntax and type checking, no output | off |
| `-Werror` | Treat warnings as errors | off |
| `-w` | Suppress warnings | off |
| `--quiet` | Only errors are printed | off |
| `--verbose` | Print the phases and the files written | off |
| `-h`, `--help` | Show usage | — |
| `-v`, `--version` | Show version | — |

- **Rules**:
  - when the bundle goes to standard output (no `-o`), the files that need a
    path must get one explicitly: the separate standard library requires
    `--std-out` (or `--embed-std`), an `external` source map is not allowed
    (use `inline`). Otherwise the CLI stops with a usage error (exit code 2);
  - `--exports` is accepted on every platform; on `browser` the value
    `exports` is a usage error;
  - `-Werror` and `-w` together are a usage error; so are `--quiet` and
    `--verbose`;
  - diagnostics always go to standard error, never mixed with the bundle.
- **Reason**: owner choices for defaults (browser platform, stdout output,
  separate standard library) and for the extra flags (`--check`, `-Werror`,
  `-w`, `--quiet`, `--verbose`).
- **Discarded**: `-E` (preprocess only) for now; `a.js` as default output;
  `node` as default platform.

### D-028 — Command-line details: syntax, defaults, conflicts

- **Status**: Accepted (owner, 2026-11-19). Amends D-021 (default of
  `--std-out`, which is superseded) and completes it.
- **Decision**:
  - **standard library file name**: the default is **`stdlib.js` in the same
    directory as the bundle** (`-o dist/app.js` -> `dist/stdlib.js`), no
    longer `<output>.std.js`. If it would coincide with the bundle path, it
    is a usage error;
  - **standard output without a library destination**: D-021 is applied
    literally. Without `-o`, `--std-out` or `--embed-std` is always required
    (even if the program does not use the standard library); otherwise exit
    code 2. Not required with `--check`, which writes nothing;
  - **options without effect** (`--std-out` with `--embed-std`; `-o`,
    `--minify`, `--source-map`, `--embed-std`, `--std-out` with `--check`):
    a warning, and the compilation goes on. These usage warnings follow
    `-w`, `-Werror` (then exit 2) and `--quiet` like compiler warnings;
  - **repeated single-valued options**: the last value wins (as gcc/clang);
    `-I`, `-D`, `-U` and inputs accumulate; `-D`/`-U` keep their relative
    order and `-DNAME` means `NAME=1`;
  - **syntax**: `--opt value` and `--opt=value` for long options; attached
    values for `-o`, `-I`, `-D`, `-U` (`-Idir`); `--source-map` takes the
    next argument only if it is `external` or `inline`; `--` ends the
    options; a lone `-` (stdin) is rejected;
  - `--help` / `--version` win over every other option, unless an argument
    cannot be parsed; usage errors end with
    `Try 'cpp2js --help' for more information.`;
  - `bin/cpp2js.js` calls `process.exit()` only on failure, so that a bundle
    written to a pipe is never truncated (stdout may be asynchronous).
- **Reason**: owner choices for the file name, the stdout rule, conflicts
  and repeated options; the syntax matches what gcc/clang users expect.
- **Discarded**: `<output>.std.js` (owner preferred a fixed name shared by
  the programs of a directory); error only when the library is really used,
  or automatic embedding on stdout; usage errors for options without effect;
  errors for repeated options; separate-value syntax only.
- **Consequence to revisit**: two programs built into the same directory
  share `stdlib.js`, but each build writes only the parts its program uses
  (D-013); the second build overwrites the first. To be solved in Phase 9-10
  (see section 5).

### D-029 — Fixture-based end-to-end tests

- **Status**: Accepted (owner chose the task, 2026-11-19; format by agent).
- **Decision**: `test/fixtures.test.js` turns every directory under
  `test/fixtures/` that contains `.cpp` files or an `args` file into one
  test case, named after its path (`<group>/<name>`). Layout:
  - inputs (`*.cpp`, headers): paths in diagnostics are relative to the
    fixture directory, so expectations do not depend on the machine;
  - `args`: CLI arguments, one per line (no shell quoting); default is
    every `.cpp` file, sorted, followed by `-o out.js`;
  - `expected/`: the files the build must write, at their relative path
    (the exact set is checked);
  - `expected.stdout`, `expected.stderr` (default empty), `expected.exit`
    (default `0`).
  The CLI runs in memory through `cli.run()` with injected `readFile` and
  `writeFile`; nothing is written to disk. `CPP2JS_UPDATE_FIXTURES=1 npm
  test` rewrites the expectations from the actual results; the diff must
  then be reviewed before committing.
- **Reason**: a compiler is best tested on whole programs; going through the
  CLI covers argument handling, diagnostics and outputs together, and the
  update mode keeps large expected outputs maintainable.
- **Discarded**: one JSON file per case (awkward for multi-line C++ and JS);
  spawning `bin/cpp2js.js` (`child_process.spawnSync` is not in Node 0.10,
  and an in-memory run is faster).
- **Related**: `src/cli/main.js` now writes `compile()` outputs through
  `io.writeFile` (default `fs.writeFileSync`); an output with a null path is
  the bundle on standard output.

### D-030 — No tests or CI on GitHub

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: tests are **never** run on GitHub: no GitHub Actions
  workflow, no other GitHub-hosted CI, nothing under `.github/workflows/`.
  The test suite is run locally with `npm test` before every commit
  (AGENTS.md workflow, step 5).
- **Reason**: explicit owner requirement.
- **Consequence**: the Phase 2 item "Continuous integration workflow" is
  dropped. Compatibility with old Node versions (D-020) must be checked
  locally if needed.

### D-031 — Third-party JavaScript code through `extern "JS"`

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: C++ code calls existing JavaScript code (npm CommonJS
  packages, libraries loaded by `<script>`) through declarations inside
  `extern "JS" { ... }`, the counterpart of `extern "C"` for exports
  (D-014). Only declarations are allowed there; the definitions already
  exist in JavaScript.
  - a namespace marked with the attribute `[[js::module("name")]]` is a
    **CommonJS module**: `namespace [[js::module("left-pad")]] leftpad {...}`
    is emitted as `var leftpad = require('left-pad');` and calls become
    `leftpad.leftPad(...)`. Any package name works (`@scope/pkg`,
    `lodash/fp`);
  - a namespace without the attribute is a **global object** (e.g.
    `jQuery` loaded by `<script>`, or built-ins such as `Math`);
  - modules are always loaded with **`require` at run time**; their code is
    never embedded in the bundle;
  - on `--platform browser`, where `require` does not exist, importing a
    module is a compile-time **error**; global objects are allowed
    (agent choice, the owner had no preference).
- **Reason**: owner requirement; one mechanism, symmetric with `extern "C"`.
  The attribute keeps the module name next to the namespace it describes.
  Attributes on namespaces are standard from C++17; cpp2js accepts them as
  an extension of its C++11 subset (D-010).
- **Rule 2 of AGENTS.md**: it forbids dependencies of the transpiler and of
  its tooling. Packages chosen by the user are dependencies of the user's
  program, as libraries are for a C++ program, and are never bundled.
- **Discarded**: `extern "JS:<module>"` linkage strings; `#pragma` before
  the block; namespace name as module name (fails for `left-pad`); a purely
  dynamic `js::require()`; embedding module code with an in-house CommonJS
  loader; emitting `require` in the browser anyway.

### D-032 — Shared `stdlib.js` is always overwritten

- **Status**: Accepted (owner, 2026-11-19). Resolves the consequence noted
  in D-028.
- **Decision**: the standard library file is **always overwritten**, with no
  check of what it contained. Building two programs into the same directory
  with the default `stdlib.js` is the user's responsibility: each one should
  get its own file with `--std-out <file>` (or use `--embed-std`).
- **Reason**: owner choice; rebuilding a program after it starts using new
  library parts must just work.
- **Discarded**: incremental union of parts; warning on overwrite; error
  when the existing file has different parts; recording the owning bundle
  in the file; a new flag to change the library file (`--std-out` already
  covers it).

### D-033 — Preprocessor

- **Status**: Accepted (owner for system headers and predefined macros,
  2026-11-19; the other points by the agent, owner had no preference on
  extensions).
- **Decision**:
  - **architecture**: `src/preprocessor/pp-lexer.js` (phases 1-3: BOM, line
    splicing reverted inside raw strings, comments, pp-tokens),
    `expression.js` (`#if` evaluation), `preprocessor.js` (phase 4). Macro
    expansion uses **Prosser's hide-set algorithm**; the output is a list
    of pp-tokens for the lexer (Phase 4). Each translation unit gets a
    fresh macro table;
  - **tokens** carry `kind`, `text` (spelling), `value` (canonical: digraphs
    normalized), `source`/`start`/`end` (offsets in the original text),
    `spaceBefore`, `lineStart`, `hideset` and `expansion: {site, macro}`.
    Diagnostics on expanded tokens are reported at the outermost
    invocation (`rootOf`);
  - **system headers** (`<iostream>`, `<js>`, `<es5>`, `<node/fs>`...) are
    **real header files** in the package directory `include/` (owner
    choice), without extension like the standard ones;
  - **search order**: `"..."`: directory of the including file, then `-I`
    paths, then `include/`; `<...>`: `-I` paths, then `include/` (as GCC);
  - **predefined macros** (owner choice): `__cplusplus` = `201103L`,
    `__STDC_HOSTED__`, `__FILE__`, `__LINE__`, `__DATE__`, `__TIME__`;
    `__CPP2JS__` = major*10000 + minor*100 + patch;
    `__CPP2JS_TARGET_ES5__` / `_ES6__`; `__CPP2JS_PLATFORM_BROWSER__` /
    `_NODE__` / `_MIXED__` (value 1). `-D`/`-U` apply after them, in order;
  - **extensions** (agent choice): `__has_include` (C++17), `#warning`,
    `__COUNTER__`, binary literals in `#if`, GNU `, ## __VA_ARGS__`,
    omitting the variadic argument, `defined` produced by a macro
    expansion (evaluated as GCC/Clang do). Not supported: `#include_next`,
    `__VA_OPT__`, GNU line markers (`# 12 "file"`), trigraphs (removed in
    C++17; GCC ignores them by default);
  - **`#if` arithmetic** in 64-bit intmax_t/uintmax_t via `src/util/int64.js`
    (no BigInt in ES5). Character literals: plain `char` is **signed
    8-bit**, `wchar_t` signed 32-bit, `char16_t`/`char32_t` unsigned;
    multi-character literals and non-ASCII plain literals (UTF-8 bytes)
    follow GCC, with a warning. Errors in unevaluated operands are not
    reported;
  - **diagnostics**: a missing include and `#include` nested more than 200
    levels are **fatal** for the translation unit (as GCC/Clang);
    `#error`/`#warning` print `#error <text>`; `#line` changes the presumed
    location used by `__LINE__`, `__FILE__` and diagnostics
    (`SourceFile.addLineMapping`). Unknown pragmas are ignored; `#pragma
    once` and `_Pragma("once")` work; `#pragma once` in the main file
    warns.
- **Reason**: faithful C++11 behaviour, checked against the examples of
  C++11 16.3.5; GCC/Clang behaviour where the standard leaves room.
- **Discarded**: virtual headers known only to the compiler (owner); only
  standard predefined macros; lower-case macro names; doubles for `#if`
  arithmetic (wrong above 2^53).

### D-034 — Lexer and literal representation

- **Status**: Accepted (agent, 2026-11-19; owner chose to proceed with
  Phase 4).
- **Decision**:
  - `src/lexer/lexer.js` converts pp-tokens into C++ tokens of kind
    `identifier`, `keyword` (the 73 C++11 keywords plus `__js__`),
    `integer`, `float`, `char`, `string`, `punct`, `eof`. The token list
    always ends with `eof`;
  - **alternative tokens** (`and`, `or`, `not`, `bitand`, ...) are turned
    into operators already by the pp-lexer, as C++11 2.6 requires: they
    work in `#if` and cannot be macro names;
  - **integer literals** record `value` (Int64), `radix`, `unsigned`,
    `longs` (0, 1, 2) and `udSuffix`; their **type is chosen by semantic
    analysis** (C++11 2.14.2), so the lexer does not depend on the size of
    `long`. Too large for 64 bits is an error;
  - **floating literals**: `value` (JS number), `suffix` (`''`, `f`, `l`),
    `udSuffix`; overflow to infinity is a warning;
  - **character literals**: value as in D-033 (`literals.characterValue`,
    shared with `#if`);
  - **string literals** hold the **code units of their encoding**: UTF-8
    bytes (no prefix, `u8`), UTF-16 units (`u`), code points (`U`, `L`).
    Raw strings keep backslashes, their line ends become `\n`. Adjacent
    literals are concatenated (phase 6): a prefix combines with no prefix,
    `u8` with no prefix; other mixes are errors, as are differing
    user-defined suffixes. The run-time representation of strings is
    decided later;
  - **extensions**: binary integer literals (C++14), hexadecimal floating
    literals (C++17); user-defined literal suffixes are lexed, their
    semantics come later. An unknown escape (`\q`) is a warning that keeps
    the character (GCC/Clang), also in `#if`;
  - **diagnostics**: `stray 'x' in program` for `#`, `##` and stray
    characters; errors in tokens produced by macros point at the outermost
    invocation, with `expanded from macro 'X'` notes at the spelling.
- **Reason**: C++11 2.14 semantics; keeping types out of the lexer
  separates lexical rules from the data model, as Clang does.
- **Discarded**: typing integer literals in the lexer; decoding strings
  directly to JavaScript strings (would lose the C++ byte view).

### D-035 — Parser and semantic analysis are interleaved

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: as in Clang, the parser asks semantic analysis, while
  parsing, what a name denotes (type, template, namespace, value) and
  semantic analysis builds scopes and declarations as the parser reports
  them. Phases 5 and 6 are developed together; the AST produced is
  already resolved (names bound to declarations, expressions typed).
- **Reason**: C++ syntax depends on name lookup (`a * b;`, `T(x);`,
  `a < b > c;`); only lookup with full scoping (namespaces, class members,
  base classes) follows the standard exactly.
- **Discarded**: a parser-side table of type names (wrong with namespaces
  and inherited members); an ambiguous AST resolved later (GLR-style,
  more complex AST).

### D-036 — Data model ILP32

- **Status**: Accepted (owner, 2026-11-19). Completes D-016.
- **Decision**: `char` 8 bits (signed, D-033), `short` 16, `int` 32,
  **`long` 32**, `long long` 64, pointers 32 bits; `size_t` and
  `ptrdiff_t` are 32-bit (`unsigned int` / `int`); `wchar_t` 32 bits signed;
  `float` 32 and `double` 64 IEEE-754; `long double` = `double`; `bool` 1
  byte. This is the model of Windows 32-bit, wasm32 and Emscripten.
- **Reason**: 32-bit arithmetic is fast and exact in JavaScript (`| 0`,
  `>>> 0`, `Math.imul`); 64-bit values need the slow int64 helper, so they
  are limited to `long long`.
- **Discarded**: LP64 (`long`, pointers and `size_t` on 64 bits).

### D-037 — Narrow strings are UTF-8 bytes at run time

- **Status**: **Superseded by D-044** (owner, 2026-11-19: performance and
  interoperability matter more than byte fidelity for non-ASCII text).
- **Decision**: `std::string`, `char` arrays and narrow string literals
  hold **UTF-8 bytes**, as in native C++: `"é"` has `size() == 2`, `s[i]` is
  a byte, `strlen`/`memcpy` behave as expected. Conversion to and from
  JavaScript strings (UTF-16) happens only at the boundaries: console and
  streams, DOM and Node.js bindings, `extern "JS"` calls, `__js__`
  operands of string type.
- **Reason**: programs must produce the same results as natively (D-016);
  the lexer already delivers UTF-8 units (D-034).
- **Discarded**: `std::string` backed by a JavaScript string (fast interop,
  but sizes and indexing differ from C++).

### D-038 — Development strategy: phase by phase

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: the parser and semantic analysis (Phases 5-6, developed
  together per D-035) cover the whole C++11 subset of D-010 before code
  generation (Phase 7) starts. Order inside Phases 5-6: type
  representation, AST nodes, scopes/declarations/lookup, then the parser
  for declarations, statements and expressions with their semantic checks.
- **Reason**: owner choice.
- **Discarded**: a vertical slice (minimal subset carried to runnable JS
  first, then widened).

### D-039 — Type representation

- **Status**: Accepted (agent, 2026-11-19).
- **Decision**: `src/semantic/types.js`. A `TypeContext` creates and
  **interns** every type, so type identity is `===`. Each type carries its
  cv-qualifiers (`isConst`, `isVolatile`) and `unqualified`; kinds are
  `builtin` (canonical names such as `'unsigned long long'`,
  `'std::nullptr_t'`), `pointer`, `lvalue-ref`, `rvalue-ref`, `array`
  (size or null), `function` (return, adjusted params, variadic, method
  cv and ref-qualifier), `record` and `enum` (pointing to their
  declaration, which must have a unique numeric `id`). Built in: reference
  collapsing, cv on arrays applied to elements, parameter adjustment,
  decay, ILP32 `sizeOf`, integral promotion, usual arithmetic conversions
  and Clang-style printing (`const int *`, `int (*)[3]`, `void (int, ...)`)
  for diagnostics.
- **Reason**: interning makes type comparison trivial and fast, which
  overload resolution and conversions need constantly; Clang spelling is
  what users already know.
- **Discarded**: structural comparison of non-interned types; Clang's
  separate `QualType` wrapper (more objects to handle in ES5).

### D-040 — AST nodes

- **Status**: Accepted (agent, 2026-11-19).
- **Decision**: `src/ast/nodes.js`. Nodes are plain objects
  `{kind, range, ...fields}` created by `createNode(kind, range, fields)`,
  which fills every field declared for the kind in `NODE_KINDS` and rejects
  unknown ones. Each kind lists `children` (fields holding nodes or arrays
  of nodes, visited by `walk`/`childrenOf`) and `props`. Declarations are
  AST nodes and scope entries at once (D-035); expressions carry `type`
  and `valueCategory` (`lvalue`, `xvalue`, `prvalue`); implicit
  conversions are explicit `CastExpr` nodes with `written: false`.
  `range` is the spelling range in the user's file. Field names never use
  `kind`, `range` or Object.prototype names (`constructor` -> `constructorDecl`).
- **Reason**: a data-driven definition keeps the many node kinds
  consistent and gives traversal for free; plain objects are cheap in ES5.
- **Discarded**: one constructor function per node kind (much more code,
  no benefit for traversal).

### D-041 — Scopes and name lookup

- **Status**: Accepted (agent, 2026-11-19).
- **Decision**: `src/semantic/scope.js`. A `Scope` (kinds: namespace,
  class, enum, function, block, prototype, template) maps names to
  declarations in order, with its using-directives; namespace, class and
  enum scopes point to their declaration (`entity`) and back (`scope`).
  Lookup results are `{decls, ambiguous}`; several functions form an
  overload set. Implemented rules:
  - unqualified lookup (3.4.1) outwards, stopping at the first scope with
    a result; class scopes search their bases (10.2);
  - members of namespaces nominated by `using namespace` count as
    declared in the nearest namespace enclosing both the directive and
    the nominated namespace (7.3.4/2), transitively; a clash with a name
    of that namespace is ambiguous;
  - qualified lookup in namespaces (3.4.3.2): own members (plus inline
    namespaces, 7.3.1/8) first, then nominated namespaces recursively;
  - member lookup: a name in the class hides its bases; the same name in
    several bases is ambiguous unless it is the same declaration;
  - class/enum names are hidden by variables, functions and enumerators
    of the same name in the same scope (3.3.10/2); `tagsOnly` finds them
    for elaborated specifiers; using-declarations expand to their targets.
- **Reason**: the parser depends on exact lookup (D-035).
- **Discarded**: approximating using-directives by injecting names into
  the scope that contains the directive (wrong in the ambiguous case).

### D-042 — Parser structure and declarators

- **Status**: Accepted (agent, 2026-11-19; owner approved the step order).
- **Decision**:
  - `src/parser/parser.js` (tokens, recovery, declarations) is extended by
    `parse-expr.js` and `parse-stmt.js` on `Parser.prototype`;
    `src/semantic/sema.js` holds the semantic actions it calls;
    `src/ast/dump.js` prints the AST like `clang -ast-dump` for tests;
  - a **declarator** is parsed into `{ptrOps, name, nested, suffixes}` and
    turned into a type by `Sema.typeFromDeclarator`: pointer operators
    apply left to right, array/function suffixes right to left, a nested
    declarator last (C++11 8.3). Invalid compositions (arrays of
    references, functions returning arrays, references to `void`, ...)
    are reported with Clang's wording;
  - **disambiguation**: after a named declarator, `(` starts parameters
    only if followed by `)`, `...` or something that can begin a
    declaration (`int b(2);` is a variable, `int f(int);` a function, as
    C++11 8.2/1 requires); in abstract declarators `(` followed by a
    decl-specifier, `)` or `...` is a parameter list (8.2/7);
  - **recovery**: a `ParseError` abandons the current declaration or
    statement; the parser skips to `;` or the closing `}` at the same
    depth. Missing tokens at the end of a line are reported after the
    previous token, as Clang does;
  - **redeclarations**: functions chain to their most recent matching
    declaration (`previous`); default arguments merge; variables may be
    redeclared only with `extern` at namespace scope; typedefs may repeat
    with the same type; literal types follow C++11 table 6 with ILP32.
- **Reason**: the declarator model mirrors the grammar and keeps type
  construction in one place; Clang's messages are familiar.
- **Discarded**: building types while parsing declarators (hard to get the
  inside-out order right with nested declarators).

### D-043 — Namespaces, linkage specifications and attributes

- **Status**: Accepted (agent, 2026-11-19; implements D-014 and D-031).
- **Decision**:
  - every `namespace` occurrence is its own AST node; reopenings point to
    the first one (`previous`) and share its scope; unnamed namespaces add
    an implicit using-directive; `inline` cannot be added on reopening;
  - qualified names (`::opt (name ::)* name`) are scanned without
    consuming tokens (`_scanQualifiedName`) so that the parser can decide
    between declarations and expressions; qualifiers must be namespaces,
    classes or enumerations;
  - an out-of-namespace definition (`void ns::f() {}`) must match an
    existing member and be made in an enclosing namespace; its body is
    looked up in the namespace scope first;
  - **linkage**: `extern "C"`, `"C++"`, `"JS"`; the unbraced form makes
    variables declarations; two `extern "C"` functions with the same name
    and different parameters are `conflicting types` (D-014); in
    `extern "JS"` everything is a declaration, definitions and
    initializers are errors (D-031);
  - **attributes** `[[...]]` are parsed generically; standard ones
    (`noreturn`, `deprecated`, ...) are ignored silently, unknown ones
    with a warning; `[[js::module("name")]]` is valid only on a namespace
    inside `extern "JS"`, and is an error on `--platform browser`.
- **Reason**: C++11 7.3 and 7.5 semantics, Clang diagnostics.
- **Discarded**: a single node per namespace with merged declaration
  lists (loses the source order needed by code generation).

### D-044 — Strings are JavaScript strings, exact for ASCII

- **Status**: Accepted (owner, 2026-11-19). Supersedes D-037.
- **Decision**: `std::string` and narrow string literals are represented
  at run time by **JavaScript strings** (UTF-16). For **ASCII** text the
  behaviour is exactly that of C++: `size()`, `s[i]`, comparisons,
  `find`, `strlen` give the same results. For non-ASCII text lengths and
  indexes count UTF-16 code units instead of UTF-8 bytes; this divergence
  is documented. Code generation converts the UTF-8 units delivered by the
  lexer (D-034) into JavaScript strings. Concatenation, comparison,
  search and hashing use the native string operations; strings pass to
  console, DOM, Node.js and `extern "JS"` without conversion.
- **Reason**: owner choice after comparing performance: native strings are
  much faster for the common operations and free at the JavaScript
  boundaries.
- **Discarded**: UTF-8 byte arrays (D-037); "byte strings" with one UTF-8
  byte per character (exact but with conversions at the boundaries).
- **Open detail (Phase 10)**: value of `char c = s[i]` when the unit is
  above 127, and in-place modification `s[i] = c` (JavaScript strings are
  immutable).

### D-045 — No npm publication before the project is finished

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: the package is installable (`npm install -g .` from a
  clone, checked with `npm pack` and a global install) but is **not
  published** on the npm registry until the project is finished. The
  name `cpp2js` was free on 2026-11-19.
- **Reason**: owner choice; the compiler does not generate code yet.
- **Discarded**: publishing a 0.0.x placeholder now; publishing at v0.1.0.

### D-046 — Push at the end of every phase

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: commits stay local during a phase; when a phase of
  `ROADMAP.md` is completed, all commits are pushed to `origin main`.
  Phases 5 and 6 are developed together (D-035), so the next push comes
  when Phase 5 is complete.
- **Reason**: owner choice.
- **Discarded**: pushing after every step; pushing immediately.

### D-047 — Expressions, conversions and overload resolution

- **Status**: Accepted (agent, 2026-11-19; owner approved the step order).
- **Decision**:
  - `src/semantic/conversions.js`: implicit conversion sequences (C++11
    clause 4, 8.5.3, 13.3.3.1) are computed without side effects and then
    applied as implicit `CastExpr` nodes, one per step, whose `conversion`
    names the operation (`LValueToRValue`, `ArrayToPointerDecay`,
    `IntegralCast`, `FloatingToIntegral`, `NullToPointer`, `BitCast`,
    `MaterializeTemporary`, ...). Reference binding follows 8.5.3,
    including temporaries for const lvalue and rvalue references;
  - `src/semantic/overload.js`: overload resolution over standard
    conversion sequences with the 13.3.3.2 tie-breakers (bool
    conversions, rvalue vs lvalue reference binding, less cv-qualified
    references and pointers). A single non-overloaded function gets
    Clang's direct messages; an overload set gets "no matching function"
    or "is ambiguous" with one note per candidate. The address of an
    overload set is resolved by the target type (13.4);
  - `src/semantic/constant.js`: integral constant expressions evaluated
    with exact 64-bit arithmetic, truncated to each type (ILP32), including
    const integral variables with constant initializers;
  - `src/semantic/sema-expr.js`: built-in operators with promotions and
    usual arithmetic conversions, pointer arithmetic and comparisons
    (composite pointer type), value categories, casts (`static_cast`,
    `const_cast`, `reinterpret_cast`, C-style trying them in the 5.4
    order, functional), `sizeof`/`alignof`, `new`/`delete` for non-class
    types, and initialization (copy, direct, list with narrowing errors,
    arrays with bound deduction, char arrays from strings, references);
  - warnings on by default as in Clang: `expression result unused`,
    `division by zero is undefined`, value-changing conversions of
    constants (not in list-initialization, where narrowing is an error).
- **Reason**: every conversion is explicit in the AST, so code generation
  can implement the integer semantics of D-016 exactly.
- **Not yet**: class types (user-defined conversions, overloaded
  operators, member access), `dynamic_cast`, exceptions, lambdas.

### D-048 — Statements; goto translated with a hybrid technique

- **Status**: Accepted (owner for the goto technique, 2026-11-19; the rest
  by the agent).
- **Decision (Phases 5-6)**: `parse-stmt.js` and `sema-stmt.js` implement
  C++11 clause 6: compound, expression, declaration, `if`/`else`,
  `switch`/`case`/`default`, `while`, `do`, `for`, `break`, `continue`,
  `return`, `goto` and labels. Substatements and conditions that declare
  variables get their own block scope. Checked: contextual conversion of
  conditions to bool; integral switch conditions, constant and unique
  case values, a single default; break/continue placement (`target`
  points to the loop or switch); labels with function scope, undeclared
  and duplicate labels; **jumps (goto, case, default) that bypass a
  variable with an initializer or a non-scalar type** (6.7/3).
  Default-on warnings as in Clang: assignment used as condition, empty
  body on the same line, non-void function without a return value (in
  all control paths), except `main`.
- **Decision (Phase 7, owner)**: `goto` is translated with a **hybrid
  technique**: functions without goto stay structured code; forward jumps
  that leave enclosing blocks become `break label` on labeled blocks; only
  the smallest region that needs it (backward jumps, jumps into blocks or
  loops) becomes a state machine (`for (;;) switch ($L)` with
  `continue $dispatch`).
- **Reason**: readable and fast output for the common cases, support for
  every goto allowed by C++.
- **Discarded**: always a state machine for functions with goto (less
  readable output); only forward gotos (rejects valid C++).
- **Not yet**: range-based for (C++11 step), exceptions.

### D-049 — Enumerations

- **Status**: Accepted (agent, 2026-11-19; part of step 5a approved by the
  owner).
- **Decision**: `src/semantic/sema-tag.js` (tags) and
  `Parser.parseEnumSpecifier`:
  - unscoped and scoped (`enum class` / `enum struct`) enumerations, fixed
    underlying types, opaque declarations (`enum class E;`,
    `enum E : int;`), elaborated references (`enum E e;`) and anonymous
    enumerations; redeclarations check scoped-ness and underlying type;
  - enumerator values are **Int64**; during the definition an enumerator
    has the type of its initializer (or of the previous one, widened on
    overflow); after `}` every enumerator has the enumeration type;
  - without a fixed type the underlying type is the first of `int`,
    `unsigned int`, `long long`, `unsigned long long` holding all values
    (GCC's choice; `long` equals `int` in ILP32); with a fixed type every
    value must be representable (checked before conversion);
  - unscoped enumerators are members of both the enumeration scope and the
    enclosing scope (`E::a` and `a`); scoped ones only of the former;
    unscoped enumerations promote to integers, scoped ones never convert
    implicitly;
  - an opaque declaration and the later definition are the same EnumDecl
    node (enumerations generate no code of their own).
- **Reason**: C++11 7.2 semantics with GCC/Clang diagnostics.
- **Discarded**: a separate node per enumeration redeclaration (no benefit:
  enumerators are compile-time constants).

### D-050 — Classes: members, this, access, layout

- **Status**: Accepted (agent, 2026-11-19; part of step 5b approved by the
  owner).
- **Decision**: `src/semantic/sema-class.js` and `src/parser/parse-class.js`:
  - `class`/`struct`/`union` definitions, forward declarations and
    elaborated references (`struct S *p;` declares S in the nearest
    namespace or block scope); default access private for `class`,
    public otherwise; data members (with `mutable`, bit-fields and default
    member initializers), member functions, nested types and typedefs;
  - **member function bodies written in the class are parsed when the
    outermost class is complete** (C++11 9.2/2), by saving and restoring
    the token position; default arguments and member initializers are
    still parsed in place (later members are not visible there yet);
  - `this` is a prvalue `cv C *` with the method's cv; members named
    without an object become implicit `this->m`; member access computes
    cv (object cv + member cv, `mutable` excluded) and category (lvalue,
    or xvalue for prvalue objects); reference members are lvalues;
  - member function calls resolve overloads with the **implicit object
    argument** (a const object only accepts const methods; a non-const
    object prefers non-const ones); out-of-line definitions `R C::f()`
    must match a declaration exactly (cv and return type included);
  - **access control**: private members only from members of the class
    and of classes nested in it; protected also from derived classes
    (step 5d); Clang's messages with a `declared private here` note;
  - **layout** (ILP32, natural alignment as wasm32): fields aligned to
    their size (max 8), bit-fields packed in units of their type, unions
    sized by the largest member, empty classes 1 byte; `sizeof` uses it;
  - aggregates (no constructors, private fields, bases, virtuals) accept
    brace initialization member by member, with narrowing checks.
- **Reason**: C++11 clauses 9 and 11; native `sizeof` values (D-016).
- **Not yet**: constructors and destructors (5c), inheritance and virtual
  functions (5d), operators (5e), friends and static members (5f),
  anonymous structs/unions, qualified class names in definitions.

### D-051 — Constructors, destructors and special members

- **Status**: Accepted (agent, 2026-11-19; part of step 5c approved by the
  owner).
- **Decision**: `src/semantic/sema-special.js` and the constructor parts of
  `parse-class.js`:
  - constructors (`explicit`, delegating), destructors, member
    initializer lists (fields and delegation; bases in 5d), `= default`,
    `= delete` (for any function), in-class and out-of-line definitions
    (`S::S(...) : ... {}`, `S::~S() {}`, also qualified by namespaces);
  - **implicit special members** declared when a class is complete:
    default constructor (only without user constructors), copy
    constructor, copy assignment, move constructor and move assignment
    (not when the class declares copy operations, move operations or a
    destructor), destructor; each is deleted when members require it
    (references, const members, members without the needed operation,
    user-declared moves for copies);
  - **every copy of a class object is explicit in the AST**: objects are
    JavaScript references (D-018), so initializing an object from a
    glvalue of its class is a `ConstructExpr` with the copy or move
    constructor (`ConstructorConversion` step), assignment calls the
    assignment operator (`BinaryExpr '='` with `function`), and
    prvalues initialize directly (elision). A local returned by value is
    treated as an rvalue first (implicit move, 12.8/32);
  - initialization forms: default, direct `S s(a)`, copy `S s = e`
    (explicit constructors excluded; Clang's "no viable conversion"),
    list `S s{a}` and copy-list `S s = {a}` (explicit chosen is an
    error), aggregates through the same entry point; `new S(...)`,
    functional casts `S(a)`, `S{a}`, `S()`;
  - constructor errors with Clang's wording: no matching / ambiguous /
    deleted / implicitly-deleted constructor, private constructor,
    uninitialized const and reference members.
- **Reason**: C++11 clause 12 semantics; explicit copies are what the
  JavaScript object model needs.
- **Not yet**: base class initializers (5d), user-defined conversions
  through constructors in function arguments (5e), destructor calls at
  scope exit (generated in Phase 7).

### D-052 — Inheritance and virtual functions

- **Status**: Accepted (agent, 2026-11-19; part of step 5d approved by the
  owner).
- **Decision**: `src/semantic/sema-inherit.js` with hooks in classes,
  conversions and casts:
  - **single inheritance** with `public`/`protected`/`private` bases
    (default private for `class`, public for `struct`); multiple and
    virtual bases are parsed and rejected with "not supported yet"
    (D-010); final classes, unions and incomplete classes cannot be bases;
  - **access through inheritance** (11.2): the access of a member named in
    a derived class is the more restrictive of its own and the
    inheritance access, private members of bases are inaccessible;
    Clang's `constrained by private inheritance here` note; inaccessible
    bases block derived-to-base conversions;
  - **conversions**: `D*` to `B*`, `D&` to `B&` (rank Conversion,
    `DerivedToBase` casts), slicing copies through the base copy
    constructor; a closer base beats a farther one and any base beats
    `void *` (13.3.3.2/4); `static_cast` down (`BaseToDerived`);
  - **virtual functions**: `virtual`, implicit virtual on overriders,
    `override` and `final` (contextual keywords), pure `= 0`, virtual
    destructors inherited by derived destructors (also implicit ones),
    covariant return types; calls through a non-qualified member are
    marked `isVirtualCall`, `Base::f()` is a direct call;
  - **abstract classes**: no variables, `new`, or fields of them; Clang's
    notes list the unimplemented pure methods; abstract bases are still
    constructed as subobjects;
  - **layout**: the base subobject first (empty bases take no space); a
    class introducing virtual functions starts with a 4-byte vtable
    pointer; base initializers in constructors, required when the base
    has no default constructor.
- **Reason**: C++11 clauses 10-11 with Clang's diagnostics.
- **Discarded for now**: multiple inheritance, virtual bases,
  `dynamic_cast` (planned after the core, D-010).

### D-053 — Overloaded operators and user-defined conversions

- **Status**: Accepted (agent, 2026-11-19; part of step 5e approved by the
  owner).
- **Decision**: `src/semantic/sema-operator.js` with parser support for
  `operator@` names (also qualified, `S::operator+`) and conversion
  functions (`operator T()`, `explicit operator bool()`, also out of
  line):
  - an operator with a class or enumeration operand looks for
    `operator@` as a member of the left operand's class and as a
    non-member through ordinary lookup **plus the namespaces of the
    operands' classes** (simplified ADL, 3.4.2); member candidates take
    the implicit object argument; the best viable candidate is called
    (`CallExpr` with `overloadedOperator`). With no viable user operator
    the built-in rules apply (built-in candidates are not mixed into
    the overload set);
  - covered: all binary and unary operators, compound assignments,
    prefix and postfix `++`/`--` (dummy `int`), `[]`, `()` (function
    objects), `->` (applied until a pointer results); class `=` uses the
    assignment operators (D-051); `&` and `,` are always built-in;
  - declarations are checked: arity, member-only operators (`=`, `()`,
    `[]`, `->`), a class or enumeration parameter for non-members, the
    `int` of postfix forms; `new`/`delete` overloads are not supported;
  - **user-defined conversions** (13.3.3.1.2): a non-explicit
    converting constructor of the target or a conversion function of the
    source (or its bases), followed by a standard conversion; ranked
    below standard conversions and above `...`; at most one per
    sequence; `explicit` ones only in direct and contextual contexts
    (`explicit operator bool` works in conditions and `!`, `&&`, `||`).
- **Reason**: C++11 13.3.1.2 and 12.3 with Clang-compatible results for
  common code.
- **Limits**: built-in candidates with converted class operands (e.g.
  `obj + 1` through `operator int`) are not considered; comparison of two
  user-defined sequences through different functions is a tie.

### D-054 — Friends and static members

- **Status**: Accepted (agent, 2026-11-19; part of step 5f approved by the
  owner).
- **Decision**: `src/semantic/sema-friend.js`:
  - `friend class X;` / `friend X;` add X to the class's friends (an
    undeclared X is declared in the nearest enclosing namespace, not
    in the class); `friend R f(...)` declares f in the innermost
    enclosing namespace and makes it a friend; inline friend
    definitions are parsed with the delayed member bodies, in the scope
    of the class. Friends pass access checks, also through bases.
    Friend member functions of other classes are not supported yet;
  - static data members are `VarDecl`s with `isStaticMember`: declared
    in the class (not laid out), defined out of line (`int S::n = 0;`,
    matched by name and type, a single definition), in-class
    initializers only for const integral/enumeration or constexpr
    members, usable in constant expressions; not allowed in local
    classes; `obj.s` and `S::s` name the member itself;
  - static member functions are called as `S::f()` or `obj.f()` and have
    no `this`; qualified uses of private static members are checked;
  - after a qualified declarator-id, the rest of the declarator is
    looked up in the scope of the qualifier (3.4.1/8): `int S::a[k]`,
    `void S::f(Nested x)`; local classes print without their function.
- **Reason**: C++11 11.3 and 9.4.

### D-055 — auto, decltype, static_assert

- **Status**: Accepted (agent, 2026-11-20; part of step 6a approved by the
  owner).
- **Decision**: `src/semantic/sema-cxx11.js`:
  - `auto` is a placeholder type while the declarator is built and is
    deduced from the initializer like a template argument (14.8.2.1):
    the declared form (`auto`, `auto *`, `const auto &`, `auto &&`) is
    matched against the initializer's type level by level; plain `auto`
    decays and drops top-level cv; `auto &&` is a forwarding reference
    (an lvalue gives `A &`). All declarators of one declaration must
    deduce the same `auto`;
  - **`auto x{e}` deduces e's type** (N3922, applied by GCC and Clang
    also in C++11 mode); `auto x = {e}` would need
    `std::initializer_list` and is rejected for now (*superseded* by D-134);
  - `auto` is rejected in parameters, non-static members and typedefs;
    `auto f()` without a trailing return type is an error (deduced
    return types are C++14); parameters are visible in trailing return
    types;
  - `decltype(e)`: declared type of an unparenthesized name or member,
    otherwise `T&` / `T&&` / `T` by value category;
  - `static_assert(cond, "msg")` at namespace, class and block scope;
    Clang's `static assertion failed: msg`; the message may be omitted
    with a C++17-extension warning.
- **Reason**: C++11 7.1.6.2, 7.1.6.4 and 7, matching current compilers.

### D-056 — Range-based for

- **Status**: Accepted (agent, 2026-11-20; part of step 6b approved by the
  owner).
- **Decision**: `for (decl : range)` is expanded as C++11 6.5.4 says into
  hidden variables of the `RangeForStmt` node: `__range` (`auto &&`
  bound to the range), `__begin` and `__end` (`auto`), plus the
  condition `__begin != __end` and the increment `++__begin`, all typed;
  the loop variable is initialized with `*__begin`. begin/end are
  `__range` and `__range + N` for arrays (`rangeKind: 'array'`), member
  functions `begin()`/`end()` when the class has both (`'member'`), or
  free functions found by argument-dependent lookup only (`'adl'`).
  Braced lists as ranges need `std::initializer_list` and are rejected
  (*superseded* by D-134: they are deduced as `initializer_list` now).
- **Reason**: code generation gets every operation already resolved
  (overloaded `!=`, `++`, `*` included).

### D-057 — Lambda expressions

- **Status**: Accepted (agent, 2026-11-20; part of step 6c approved by the
  owner).
- **Decision**: `src/semantic/sema-lambda.js` and
  `Parser.parseLambdaExpression`:
  - each lambda gets a unique closure class named like Clang
    (`(lambda at file:line:col)`) with a public `operator()` (const
    unless `mutable`), one private member per capture, deleted default
    constructor and assignment, and — without captures — an implicit
    conversion to a function pointer;
  - the body is a function scope nested in the enclosing scope; every
    automatic variable records its function (`ownerFunction`); using one
    of an enclosing function captures it on every lambda in between,
    explicitly (`[x]`, `[&x]`) or through the default (`[=]`, `[&]`),
    otherwise Clang's "cannot be implicitly captured" error with notes.
    Copies are const in non-mutable lambdas; `DeclRefExpr` records
    `isCapture`/`capturedByCopy`;
  - `this` in a lambda is the enclosing member function's object and
    must be captured (`[this]`, or implicitly by a default); capture
    lists are validated (duplicates, `[=, x]`, `[&, &x]`, non-automatic
    variables);
  - without `-> R` the return type is deduced from the returns, which
    must all agree (the C++14 rule GCC and Clang also apply in C++11
    mode); no return gives `void`; `break`/`continue` cannot leave the
    body.
- **Reason**: C++11 5.1.2; the explicit capture list in the AST is what
  code generation needs to build JavaScript closures (D-057 hands them
  over to Phase 7).

### D-058 — `__js__` syntax details

- **Status**: Accepted (agent, 2026-11-20; completes D-026).
- **Decision**: `src/semantic/sema-js.js`:
  - statement `__js__("code" [: outputs [: inputs]]);` with outputs
    `"=" (lvalue)` (write) or `"+" (lvalue)` (read-write), which must be
    modifiable lvalues, and inputs `(expr)`; expression
    `__js__<T>("expr" [: inputs])`, a prvalue of `T` (not a reference,
    array or function; `void` allowed); `__js__("...")` used as a value
    without `<T>` is an error;
  - the code is a narrow (or `u8`) string literal, possibly raw or
    concatenated, decoded from UTF-8 to a JavaScript string and stored
    as a list of text pieces and operand indexes (`JsStmt.code`,
    `JsExpr.code`); operands are numbered outputs first, then inputs;
  - **`%N` is an operand only when a digit follows `%`**; `%%` is a
    literal `%`; any other `%` stays as written, so `a % b` needs no
    escaping (`a %2` must be written `a % 2` or `a %%2`);
  - scalar inputs are passed as rvalues, class objects as references
    (JavaScript objects, D-018); operand numbers are checked.
- **Reason**: GCC extended-asm familiarity (D-026) without making the
  common JavaScript `%` operator awkward.

### D-059 — Templates by token replay

- **Status**: Accepted (owner chose to implement templates now,
  2026-11-20; technique by the agent).
- **Decision**: `src/semantic/sema-template.js`, `src/parser/parse-template.js`:
  - a template declaration is **not analysed where it is written**: its
    parameter list is parsed, the declaration's tokens are skipped and
    their range is stored in a `TemplateDecl`;
  - **instantiation re-parses those tokens** with the parser moved back
    to them and a template scope binding each parameter (types as
    typedefs, values as constants); the instantiated code is therefore
    fully checked with concrete types, and errors name the concrete
    types (`Array<int, 4>`). Instantiations are cached by their
    arguments; a class instantiation is cached before its body is
    parsed, so it may refer to itself; inside it the template's name
    alone is the injected-class-name, followed by `<` the template;
  - **member function bodies of class templates are instantiated only
    when used** (14.7.1): their positions are recorded and the body is
    parsed at the end of the translation unit when the function is
    called (virtual functions and destructors always);
  - template arguments: `>` and `>>` close the list (C++11 14.2/3; a
    `>>` leaves one `>` pending), parentheses make `>` an operator
    again; template-ids are parsed once per position (also during
    tentative name scanning) and cached; default arguments are replayed
    with the earlier parameters bound; non-type arguments are converted
    constant expressions (no narrowing, no floating point); non-type
    parameters are integral or enumeration types for now;
  - instantiated classes are listed in `TranslationUnit.instantiations`.
- **Reason**: re-parsing reuses the whole parser and semantic analysis,
  gives exact checking of instantiations and handles dependent code
  without a separate representation of dependent types.
- **Trade-off**: errors in a template that is never instantiated are not
  reported (as with Microsoft's compiler before two-phase lookup);
  names are looked up from the template's definition scope at
  instantiation.

### D-060 — Function templates: deduction, SFINAE, ordering

- **Status**: Accepted (agent, 2026-11-20; templates step T2).
- **Decision**:
  - the signature of a function template is analysed once with each
    template parameter replaced by a placeholder (a distinct dependent
    class type, or a constant without value; `T a[N]` gets a deducible
    size), giving the **pattern** used for deduction; errors there are
    discarded. Redeclarations merge when their patterns match
    (parameter names ignored); `X<T>` in a pattern is a dependent
    specialization, `typename Q::name` an opaque non-deducible type;
  - **deduction** (14.8.2.1) matches each parameter pattern against the
    argument type: references bind the argument type, other parameters
    see the decayed, cv-unqualified argument; forwarding references
    deduce `A&` for lvalues; pointers, arrays (bounds), function types
    and specializations of class templates (also through a base class)
    are matched structurally; extra cv on P is allowed; non-deduced
    contexts are skipped; conflicts and missing arguments give Clang's
    "candidate template ignored" notes; explicit arguments (`f<int>`)
    are not deduced and exclude non-template functions;
  - the deduced declaration is then instantiated by token replay in
    **SFINAE mode** (errors go to a throwaway bag and only discard the
    candidate); its body is recorded and instantiated when the function
    is used;
  - **best viable function**: better conversions, then a non-template
    beats a template specialization, then the more specialized template
    (simplified partial ordering by mutual deduction of the patterns).
- **Reason**: C++11 14.8 with Clang-compatible results on common code.
- **Limits**: partial ordering ignores some special rules; deduction from
  a template-id's address (`&f<int>` to a pointer) is not supported yet.

### D-061 — Template specializations

- **Status**: Accepted (agent, 2026-11-20; templates step T3).
- **Decision**:
  - **explicit class specializations** `template <> struct X<args> {...}`
    are parsed as ordinary classes and stored as the instantiation for
    their arguments; after an implicit instantiation of the same
    arguments they are an error (Clang's message);
  - **partial specializations** `template <params> struct X<pattern>`
    store their pattern arguments (analysed with placeholders) and their
    tokens on the primary template; at instantiation every pattern is
    matched exactly against the arguments (`matchExact`: placeholders
    bind, the rest must be identical, repeated parameters must agree,
    array bounds and value arguments deducible); the most specialized
    match (mutual matching of patterns) is replayed with its own
    parameters bound, ambiguity is an error;
  - **explicit function specializations** `template <> R f<args>(...)` or
    with arguments deduced from the declared type are parsed as ordinary
    functions in a hidden scope and stored as the specialization for
    their arguments, so calls deducing those arguments use them;
  - `X<args>::member` works in expressions and types.
- **Reason**: C++11 14.5.5 and 14.7.3; enough for type traits and the
  standard library.
- **Not yet**: explicit specializations of members of class templates.

### D-062 — Variadic templates by per-element replay

- **Status**: Accepted (agent, 2026-11-20; templates step T4).
- **Decision**:
  - a template parameter pack is bound to a list of arguments; a function
    parameter pack `Ts... args` expands into one parameter per element
    (all named `args`), and the body sees a pack holder `args` whose
    elements are those parameters (an empty pack still declares it);
  - every **pack expansion** (`f(args...)`, `g(h(args)...)`, `{xs...}`,
    `X<Ts...>`) re-parses the tokens of its pattern once per element,
    with each pack in the pattern naming that element
    (`sema.packIndices`); packs of different lengths are an error, and a
    pack named outside an expansion is
    `expression contains unexpanded parameter pack`;
  - in patterns (signatures and partial specializations) a pack has one
    placeholder element; a trailing function parameter pack takes the
    remaining call arguments (each deduced against the element pattern),
    and a trailing `T...` in a partial specialization matches the
    remaining template arguments;
  - `sizeof...(X)` is an integer constant;
  - a partial specialization is used even if the primary template is
    only declared;
  - inside an instantiated function body, the function name denotes the
    template again (the specialization is removed from the template
    scope), so recursion over packs reaches other specializations.
- **Reason**: the token-replay design (D-059) makes expansion a loop
  over the same tokens, without a separate tree transformation.
- **Discarded**: substituting into a dependent AST (needs a full
  dependent-type representation).
- **Not yet**: several packs in function templates (only the last one is
  accepted, as for class templates); pack expansions in base lists,
  member initializers and lambda captures; diagnosing unexpanded packs in
  templates that are never instantiated.

### D-063 — Alias templates

- **Status**: Accepted (agent, 2026-11-20; templates step T5).
- **Decision**: `template <params> using A = type-id;` stores its tokens;
  `A<args>` re-parses the type-id with the parameters bound and is that
  type (aliases are transparent, 14.5.7/2). Results with complete
  arguments are cached; with dependent arguments (in patterns) the result
  is the dependent type itself, so deduction sees through the alias.
- **Reason**: same token-replay design as D-059; no alias node is needed.

### D-064 — Member templates

- **Status**: Accepted (agent, 2026-11-20; templates step T5).
- **Decision**:
  - `template <...>` inside a class declares a member TemplateDecl
    (function, class or alias) in the class scope, with its access and
    `static`; constructor templates are kept in `record.constructorTemplates`
    (not found by name lookup) and join the constructor candidates;
  - a member function specialization is parsed as a member declaration
    of the class in a scope of its own (a class scope without member
    lookup, so the template parameters stay visible): it is not added to
    the class members or constructors, it is reached through the
    template's instantiations; its body is deferred like other template
    bodies;
  - calls `obj.f(x)`, `obj.f<T>(x)`, `obj.template f<T>(x)`, `S::f<T>()`
    and implicit `f(x)` in member functions deduce and instantiate member
    templates as for free functions; the non-template tie-break of
    13.3.3/1 also applies to constructors;
  - `template` after `.`/`->` must name a member template.
- **Reason**: reuses the class member parser, so specializations get all
  member checks (const, static, constructors) without duplicated code.
- **Not yet**: conversion function templates, out-of-line definitions of
  member templates, explicit specializations of members.

### D-065 — Out-of-line members of templates

- **Status**: Accepted (agent, 2026-11-20; templates step T5).
- **Decision**:
  - `template <params> ... X<params>::member ...` (functions,
    constructors, static data members, and `template <...> template <...>`
    member templates) is recognized by its qualifier, stored on the
    primary class template (`outOfLine`) and replayed for every
    instantiation of the primary, existing or later, with the
    definition's own parameter names bound to the instantiation's
    arguments; bodies are deferred and linked to the in-class declaration
    (`pendingDefinition`), so uses before or after the definition
    instantiate it; the class scope used for the declarator and body
    keeps the definition's parameters visible behind the class members
    (14.6.1/9);
  - an out-of-line member template definition (`template <class U> U
    S::f(U)`, also inside a replay for `X<int>`) is matched to the member
    template by signature pattern; its tokens are copied after the end of
    the token stream without the qualifier, and specializations are
    parsed from that copy like the in-class form (`static` and
    `explicit` come from the in-class declaration);
  - members of partial specializations defined out of line are rejected
    for now.
- **Reason**: keeps the single token-replay mechanism (D-059); copying
  tokens avoids a second, qualified, member-declaration parser.
- **Discarded**: recording member bodies at class level by scanning
  ahead (out-of-line definitions can follow uses).

### D-066 — Dependent values in signature patterns; template scope

- **Status**: Accepted (agent, 2026-11-20; templates step T5).
- **Decision**:
  - in a signature pattern, `X<T>::name` with a dependent qualifier is a
    `DependentExpr`; a non-type template argument computed from template
    parameters (`is_int<T>::value`, `N + 1`) is a non-deduced dependent
    value, identified by its spelling, so `enable_if<C<T>::value>` and
    `enable_if<!C<T>::value>` give different signatures; the real value
    is checked when the deduced arguments are substituted (SFINAE);
  - out-of-line members are recognized only when `X<params>::` is
    directly followed by a declarator-id (`f(`, `n =`, `n;`, `~X`,
    `operator`), so `typename X<T>::type f(...)` and `X<T>::value`
    inside template arguments are not taken for them;
  - the templates item of Phase 5 is complete; template template
    parameters, non-type parameters of pointer type, conversion function
    templates, explicit specializations of members and out-of-line
    members of partial specializations are deferred to Phase 10, when the
    standard library needs them.
- **Reason**: covers the standard type-trait / SFINAE idioms; the
  deferred features are rare in user code.

### D-067 — Protected access through objects (11.4)

- **Status**: Accepted (agent, 2026-11-20).
- **Decision**: a protected non-static member that is accessible only
  because the current class derives from its class may be used only on
  an object of the current class (or of a class derived from it); the
  object class is passed to `checkAccess` by member accesses and member
  calls; static members, types, enumerators and constructors are exempt.
  The error names the declaring class with Clang's note `can only access
  this member on an object of type 'E'`. A member made inaccessible by
  private inheritance further up keeps the note `constrained by private
  inheritance here`.
- **Reason**: completes C++11 clause 11 with Clang's diagnostics.

### D-068 — C-linkage checks

- **Status**: Accepted (agent, 2026-11-20; implements D-014 in Sema).
- **Decision**: within a translation unit, every C-linkage function or
  variable with a given name, in any namespace, is the same entity
  (C++11 7.5/6): declarations with different types are errors (Clang's
  `conflicting types for` / `redeclaration of 'v' with a different type`),
  a function and a variable cannot share the name, and matching
  declarations in other namespaces point to the first one
  (`cLinkageEntity`, exported once). Names that are JavaScript reserved
  words and not C++ keywords (`in`, `function`, `var`, `let`, `typeof`,
  `yield`, ...) or unreplaceable globals (`arguments`, `eval`,
  `undefined`, `NaN`, `Infinity`) are rejected, since the name is the
  export name. Checks across translation units belong to the bundler's
  symbol linking (Phase 9).
- **Reason**: D-014 requires stable unmangled exports.

### D-069 — Syntax error recovery

- **Status**: Accepted (agent, 2026-11-20).
- **Decision**: the parser keeps D-035's model (a ParseError unwinds to
  the enclosing declaration or statement, which skips to `;` or `}`), and
  adds Clang's main recoveries:
  - a `;` missing before a new line, a `}` or the end of file is reported
    and taken as present (`expectSemi`), so the next line is parsed
    normally; on the same line the construct is skipped as before;
  - after a class or enum definition, a token that cannot continue the
    declaration (a type keyword, a type name on the next line, `}`, end
    of file) gives `expected ';' after struct` and ends the declaration;
  - `foo x` with an unknown `foo` (also in statements and parameters) is
    `unknown type name 'foo'`, typed as `int`;
  - a trailing `,` in a parameter list is `expected parameter declarator`;
  - `non-void function does not return a value` is not reported for a
    function whose body had errors (recovery may have dropped a return);
  - messages follow Clang: `after top level declarator` (namespace
    scope), `at end of declaration` (blocks), `at end of declaration list`
    (classes); brackets keep their `to match this '('` notes.
- **Reason**: fewer cascading errors with Clang-compatible output.
- **Not done**: an error limit (Clang's `-ferror-limit`, default 20) would
  need a CLI flag; to be decided with the owner.

### D-070 — Error limit

- **Status**: Accepted (owner, 2026-11-20, poll).
- **Decision**: `--error-limit <n>` (default 20, `0` = no limit), like
  Clang's `-ferror-limit`: the error after the n-th is replaced by
  `fatal error: too many errors emitted, stopping now [--error-limit=]`
  (new severity `fatal error`, not counted in `n errors generated`) and
  the compilation stops (`DiagnosticBag.ErrorLimitReached`, caught by
  `compile`). Errors promoted by `-Werror` count. The throwaway bags of
  tentative parses (SFINAE, patterns) have no limit.
- **Discarded**: no limit (owner choice).

### D-071 — Default warnings

- **Status**: Accepted (owner chose the set, 2026-11-20, poll: Clang's
  default-on warnings).
- **Decision**: `src/semantic/sema-warn.js` adds, with Clang's messages:
  shift count negative or `>=` width; signed overflow of constant
  `+ - *` (`overflow in expression; result is X with type 'int'`);
  constant array index before the beginning or past the end (with the
  `array 'a' declared here` note; `&a[N]` withdraws the warning through
  `DiagnosticBag.retract`); address of / reference to a local variable or
  parameter returned (also a local array decaying); unused equality and
  relational comparisons (with the `use '='` note); enumeration values
  without a case in a switch without `default` (Clang's 1/2/3/many
  wordings); `"str" + n` unless `n` is a constant within the string;
  `variable 'x' is uninitialized when used here` for a scalar local
  without initializer read before any other use of it in the body, not
  inside a loop it outlives and not after a label.
- **Reason**: matches what Clang reports without flags; the analyses
  are syntactic and never warn where Clang would not.
- **Not done**: `-Wsometimes-uninitialized` (needs flow analysis),
  `-Wall`-only warnings (unused variables, sign compare...).

### D-072 — Examples as Markdown pages

- **Status**: Accepted (owner request, 2026-11-20).
- **Decision**: `examples/` holds one Markdown file per example plus
  `examples/README.md`, the index linking them. Each example shows the
  original C++ code and the JavaScript that cpp2js generates for it, side
  by side or one after the other, with a short explanation of the
  differences. The generated code in the pages must be the real output
  of the compiler (checked by the end-to-end tests of Phase 11).
- **Reason**: owner request; it documents the translation choices.

### D-073 — Code generation: shape of the output

- **Status**: Accepted (owner, 2026-11-20, poll).
- **Decision**:
  - **namespaces become nested objects**: `var geo = {}; geo.dot =
    function (a, b) {...};`, reopened namespaces reuse the object, nested
    ones are properties (`a.b = {}`); names of the global namespace are
    plain functions and variables of the bundle scope;
  - **overloaded functions get a deterministic suffix built from their
    parameter types** (`f$int`, `f$double`, `f$void` for no parameters);
    a function name that is not overloaded in its scope stays unchanged;
  - **development order is vertical**: JavaScript IR, ES5 emitter, a
    minimal printer and the program wrapper calling `main()` come first,
    so tests run the generated code from the start; then classes,
    inheritance, lambdas, goto, ES6, `__js__` and `extern "JS"`. The full
    printer, minifier and source maps stay in Phase 8, the bundler in
    Phase 9.
- **Discarded**: flat mangled names (`geo$dot`); Itanium-like or numeric
  overload names; implementing Phase 7 item by item without running the
  output.

### D-074 — Code generation: first vertical slice

- **Status**: Accepted (agent, 2026-12-20; implements D-073).
- **Decision**:
  - `src/codegen/` holds the whole slice: `js-ast.js` (ESTree-like IR),
    `lower.js` / `lower-expr.js` (C++ AST -> IR), `names.js` (D-073 names; reserved
    words and runtime globals get a trailing `$`), `helpers.js` (runtime helpers
    `$imul`, `$fround`, emitted only when used), `printer.js` (minimal pretty
    printer, parentheses by precedence) and `emit.js` (program wrapper).
    The planned `lowering/`, `printer/` directories are replaced by this one for now.
  - the program is an IIFE with `'use strict'`; `main()` is called at the end. On
    `node` its result is stored in `process.exitCode`; on `mixed` only when
    `process` exists; on `browser` it is ignored.
  - `int` arithmetic uses `| 0`, products use `$imul`, `float` uses `$fround`
    (`src/util/fround.js` is the in-compiler twin), division and remainder
    truncate toward zero (D-016).
  - constructs not yet supported are reported as errors (`code generation for ...
    is not supported yet`) and replaced by placeholders, so one run lists them all.
    Currently: classes and member functions, arrays, pointers, references to
    non-trivial entities, lambda captures, 64-bit integers, `goto`, overloaded
    operators, initializer lists.
  - `--check` stops after semantic analysis; `Sema` exposes `globalNamespace` on the
    TranslationUnit node for the name table.
  - tests run the generated code in a `vm` sandbox (`test/codegen/run.test.js`).
- **Discarded**: emitting text directly from the AST (blocks minifier and source
  maps); generating every helper unconditionally (bloats small programs).

### D-075 — Code generation: classes (without inheritance)

- **Status**: Accepted (owner, 2026-12-20, poll: constructors, members, destructors; agent
  for the rest). Implements D-012 and D-018 for classes.
- **Decision** (`src/codegen/lower-class.js`):
  - a class is an ES5 constructor function that creates its fields (zero values; class
    typed fields start as `null`); this shape is used for both targets until the ES6
    emitter (ROADMAP) exists;
  - **constructors are `$init` methods** on the prototype that `return this`:
    `new P(1, 2)` is `new P().$init$int$int(1, 2)`. The suffix of parameter types is added
    only when the class has several user-declared constructors; implicit ones are
    `$init` (default), `$copy`, `$move`. A `return;` inside a constructor returns `this`;
  - **member functions** are properties of the prototype (static ones of the constructor
    function), named like free functions (D-073); an overriding function takes the name of
    the function it overrides, so JavaScript dispatches virtual calls;
  - **private and protected members** (fields, methods, static data) get opaque names
    `$xxxxxx` (base 36, unique in the build, from a xorshift generator seeded per build,
    `options.nameSeed` for reproducible output in tests) and are defined with the helper
    `$def` (non-enumerable). Public members that would hide JavaScript properties
    (`name`, `length`, `constructor`, `toString`...) get a trailing `$`;
  - **initialization order**: member initializers in declaration order, then the body;
    class-typed members without an initializer use their default constructor; default
    member initializers are honoured; delegating constructors call `this.$init...`;
  - **implicit and defaulted special members** (`$init`, `$copy`, `$move`, `$assign`,
    `$moveAssign`, `$dtor`) are generated field by field only when something uses them;
  - **destructors** are `$dtor` methods; a class needs one if it declares a non-trivial
    destructor or has a member that needs one. Local objects (and by-value parameters)
    of such classes are destroyed in reverse order by `try`/`finally`; `delete p` is
    `$del(p)` (null-safe), or just `void p` when the class needs no destructor;
  - pointers and references to class objects are the object references (`&a` and `*p`
    are the object itself), as D-018; copies are the explicit copy constructor calls that
    semantic analysis already puts in the AST (D-051);
  - overloaded operators (member or free) and call operators become method calls;
    postfix `++`/`--` pass the dummy argument `0`;
  - static data members: `P.count`, defined after the classes and functions; out-of-line
    member functions and static member definitions are supported.
- **Not yet** (reported as errors, ROADMAP Phase 7): inheritance and virtual bases, base
  initializers, unions, class templates, local classes, array members, initializer lists
  and aggregate initialization, references and pointers to non-class objects, destructors
  of temporaries (temporary objects are not destroyed) and of objects declared in `for`
  or condition statements or directly in `case` labels.
- **Discarded**: one constructor function per overload (fragile `instanceof` and
  delegation); methods as instance properties (memory); no destructors on early exit
  (breaks C++ semantics); creating class-typed fields eagerly in the constructor
  function (double allocation when a constructor initializes them).

### D-076 — Code generation: single inheritance and virtual functions

- **Status**: Accepted (agent, 2026-12-20; follows D-075 and the single inheritance of D-010).
- **Decision** (`lower-class.js`, `names.js`):
  - a derived class calls the constructor function of its base (`B.call(this)`, only when the
    base chain has fields) and the helper `$extends(D, B)` sets up the prototype chain
    (`Object.create`, non-enumerable `constructor`); a base class is lowered before its
    derived classes;
  - **base subobjects are initialized by name, not by dispatch**: constructors, destructors,
    copy and assignment of the base are called as `B.prototype.$init.call(this, ...)`,
    because the derived class defines methods with the same names. Order: bases, then fields
    (D-075); destructors run the body, the fields in reverse, then the base's `$dtor`;
  - **virtual dispatch is JavaScript dispatch**: an overriding function has the name of the
    function it overrides (D-075), so `p->f()` is `p.f()`. `Base::f()` is not virtual and
    becomes `B.prototype.f.call(obj, ...)`;
  - **hiding**: a member that hides a base-class member of the same C++ name (field, static
    or function, unless it overrides) gets the suffix `$$Class` (`g$$D`), because JavaScript
    would merge the two properties;
  - `DerivedToBase`, `BaseToDerived` and `MaterializeTemporary` conversions are no-ops;
    destructors of bases count in `needsDestructor`.
- **Not yet**: multiple and virtual inheritance (done in D-090, D-091), inherited constructors (rejected by
  semantic analysis). **Known limits**: a virtual call made inside a constructor or
  destructor dispatches to the most derived class, not the class under construction
  (C++11 12.7/4); a non-virtual `operator=` called through a base reference runs the
  derived class's `$assign`.
- **Discarded**: copying base members into the derived prototype; per-class name prefixes
  for every member (unreadable output).

### D-077 — Code generation: pointers, references to scalars and arrays

- **Status**: Accepted (owner, 2026-12-20, poll: cells with boxed variables; pointers to class
  objects as cells when they come from arrays; `char` pointers as string or cell). Implements D-018.
  **Partly superseded by D-078** (pointer representation: class pointers, `char` pointers, `$obj`,
  `$padd`, `$ld`/`$at`/`$st`/`$sti`, `null`): arrays, references, boxed variables, places and the
  first pass still stand.
- **Decision** (`src/codegen/lower-ptr.js`, runtime helpers in `helpers.js`):
  - **arrays** are JavaScript arrays, nested for several dimensions; `a[i]` is `a[i]`, an
    initializer list is an array literal (`$zeros`/`$pad`/`$array` for large or class-typed
    arrays), `char s[] = "..."` is `$chars`; array members are copied by `slice`/`map`;
  - **pointers to scalars** are cells `new $Ptr(array, index)` (the index is a property name for
    `&obj.field`); `null` is `null`; arithmetic is `$padd`, difference `$pdiff`, comparison
    `$peq` or `$pdiff(a, b) < 0` (cells are compared by content, never with `===`);
  - **references to scalars** are cells too, read and written through `r.a[r.i]`; binding a
    temporary (`const int &r = 5`) creates a cell holding it;
  - **boxed variables**: a variable whose address is taken or to which a reference is bound is
    declared `var x = [0]` and used as `x[0]` (parameters: `x = [x]` first). Which variables
    those are is found by a **first pass of code generation whose output is dropped**
    (`emit.js`; the facts live in `decl.cgBoxed` and `shared`), because uses may come before
    or after the declaration, even in other functions. Per-pass marks use `Lowering.seen`;
  - **`char` pointers** are a JavaScript string (a literal: `p + n` is `slice`, `*p` is
    `charCodeAt`, `0` at the end) or a cell over a `char` array; `*p`, `p[i]` and stores use
    `$ld`/`$at`/`$st`/`$sti`, which accept both, writing to a literal throws;
  - **pointers to class objects** stay plain object references (readable `p->x`) unless the
    program does arithmetic on them, decays an array of objects or uses `new T[n]` of a class
    (found by the first pass): then they may be cells and every dereference is `$obj(p)`,
    comparisons are `$peq`, `&arr[i]` is a cell (D-077 owner choice);
  - every lvalue of scalar type goes through a **place** (`var`, `elem`, `cell`, `dyn`,
    `dynIndex`, `val`) that gives read, write and address; compound assignments and `++` evaluate
    their operands once (temporaries, also outside functions);
  - `new int` / `new int[n]` produce cells over fresh arrays; `delete` of scalars only
    evaluates its operand; `delete[]` of objects with destructors calls `$delArr`; local
    arrays and array members of objects with destructors use `$dtorArray`;
  - aggregate initialization of classes without constructors assigns the fields in order.
- **Not yet**: range-based `for`, `static` local variables, pointers to members, arithmetic
  on `void *`, `reinterpret_cast` between unrelated pointers (error), arrays of unknown size
  without initializer, dereferencing a null pointer is not diagnosed.
- **Discarded**: getter/setter closures for pointers (no arithmetic or comparison); every
  pointer to a class object as a cell (unreadable); `const char *` as a `char` array (not
  passable to JavaScript).

### D-078 — Every data pointer is a `$Ptr` wrapper

- **Status**: Accepted (owner idea, 2026-12-21, then a poll: always a wrapper including class
  pointers; null as a null `$Ptr` with silent no-ops; one `$Ptr` with a (container, key) target).
  Supersedes the pointer representation of D-077.
- **Decision** (`lower-ptr.js`, `helpers.js`):
  - **every pointer to data is a `$Ptr(a, i)`**: `a` is the container (array, object or string
    literal), `i` the key; `i` is `undefined` when the pointer designates the object `a` itself
    (`&obj`, `this`, `new C`); `char *` literals are `new $Ptr('text', 0)`. Pointers are
    immutable (`add` returns a new wrapper). Pointers to **functions** are wrappers too
    (`new $Ptr(fn)`, called as `f.get()(args)`, owner request 2026-12-21): any operation they
    cannot support, such as `f + 1`, yields `$nil`;
  - **`nullptr` is `$nil`** (a `$Ptr` with `a === null`); `p == nullptr` is `p.a === null`,
    pointer to bool is `p.a !== null`;
  - methods: `get`/`set` (`*p`), `at`/`put` (`p[i]`), `add` (`p + n`), `diff` (`p - q`, `<`),
    `eq` (`==`, by container and key, or by identity of the designated object, so `&arr[1]` equals
    a pointer to the same object);
  - **operations the target cannot support do nothing and raise no error**: reading through
    `$nil` or past the end of a string gives `0`, writing through `$nil` or to a string literal is
    ignored, `p + n` on a pointer to a single object (or `$nil`) gives `$nil`, i.e. the pointer
    "loses its reference" as an address change would in C++;
  - `p->x` is `p.get().x`, but `this->x`/`&obj` are used directly (`objectOf`/`_rawObject`);
    `*this`, `this` as a value is `new $Ptr(this)`;
  - `delete p` is `$del(p)` (`p.get().$dtor()` when not null), `delete[]` is `$delArr`;
  - the `classCells` flag, `$obj`, `$padd`, `$pdiff`, `$peq`, `$ld`, `$at`, `$st`, `$sti` are gone;
    the first pass of D-077 still finds the boxed variables.
- **Known limit**: calling a *method* through a null pointer still throws a `TypeError` (the
  value read is `0`); a null-pointer diagnostic could be added behind a future `--checked`
  option.
- **Discarded**: class pointers as plain references (second representation, `classCells`); a
  `char *` that is sometimes a string and sometimes a cell; subclasses of `$Ptr` per target;
  throwing on null dereference (against the owner's idea of silent no-ops).

### D-079 — Code generation: range-based `for`

- **Status**: Accepted (2026-12-21). Follows the standard's expansion that semantic analysis
  already builds (`rangeVar`, `beginVar`, `endVar`, `condition`, `increment`, `variable`).
- **Decision** (`Lowering._rangeFor`): `{ var __range = r; var __begin = ...; var __end = ...;
  for (; __begin != __end; ++__begin) { var x = *__begin; body } }`. Arrays use pointer
  wrappers (`__begin` is `new $Ptr(a, 0)`), classes with `begin()`/`end()` or ADL `begin`/`end`
  use whatever those return; `T &x` over scalars binds the element's cell, so writes reach the
  array. A loop variable of class type is declared through `stmtList`, so its destructor runs at
  the end of every pass (also on `continue`/`break`).
- **Known limit**: the destructor of a temporary range (`for (x : f())`) is not run (as for all
  temporaries).
- **Discarded**: lowering arrays to indexed `for` loops (needs a second path, and would
  diverge from the standard expansion for class ranges).

### D-080 — Code generation: static local variables

- **Status**: Accepted (2026-12-21).
- **Decision** (`Lowering._staticLocal`): a `static` local variable lives at program level, named
  `$s<N>$<name>` (N counts static locals in lowering order), in a block emitted after the functions
  and before the namespace-scope variables (so a global initializer that calls the function sees
  the storage). With no initializer or a constant one (literals, enumerators, `-x`, lists of
  those) it simply starts with its value; any other initializer (calls, objects) is run the first
  time the declaration is reached: `if (!$s1$x$done) { $s1$x$done = true; $s1$x = init; }`. A
  static local whose address is taken is boxed like any variable.
- **Known limit**: destructors of static objects do not run at program exit (the same holds for
  namespace-scope objects); an exception thrown by the initializer is not modelled.
- **Discarded**: closures (`(function () { var n; return ... })()`) around each function (breaks
  methods and the uniform function output); per-function object properties (`counter.n`, readable
  from outside, clashes with overload suffixes).

### D-081 — Code generation: lambdas

- **Status**: Accepted (2026-12-21). Implements D-057 in the generated code
  (`src/codegen/lower-lambda.js`).
- **Decision**: a closure is a **JavaScript function**; the closure class that semantic analysis
  builds is never emitted. `f(args)` and `f.operator()(args)` are plain calls, also in function
  templates (`template <class F>`). The body is lowered as a nested function (a `FunctionContext`
  with a parent, so captured variables keep the names of the enclosing function):
  - **captures by reference** are the JavaScript variables themselves (shared lexically);
  - **captures by copy** are made by an immediately called function whose parameters are the copied
    variables: `(function (k) { return function (x) { ... }; })(k)`. Each closure owns its copy, so
    `mutable` works. A copied class object goes through its copy constructor, an array is copied, a
    boxed variable gets a new box and a reference to a scalar a new cell;
  - **`this`** is captured with `.bind(this)` (`.call(this, ...)` for the copying function);
  - a closure **without captures converts** to a function pointer: `new $Ptr(f)` (D-078);
  - copying a closure variable (`auto g = f`) shares the function.
- **Known limits**: copies of a closure share state (a copied `mutable` lambda changes the original's
  captures); captured objects' destructors do not run; init-captures and generic lambdas are C++14
  and not supported by the front end; variables captured by reference in a loop with `var`
  (ES5) are shared across iterations, as they would dangle in C++.
- **Discarded**: emitting a class per closure with `operator()` (every call goes through a method and
  copies need a class); arrow functions (the output is ES5).

### D-082 — Code generation: `extern "JS"` and `__js__`

- **Status**: Accepted (2026-12-21). Implements D-026 and D-031 (`src/codegen/lower-js.js`).
- **Decision**:
  - **`extern "JS"`**: functions and variables declared there are never emitted and are referred to by
    their own names, unmangled (no overload suffix): `console::log(s)` is `console.log(s)`, a global
    `int parseInt(...)` is `parseInt(...)`, `host::counter` is `host.counter` (read and written
    in place; `&host::counter` is a cell over the object). The parser marks namespaces declared in the
    block with `isJs`; they get no namespace object. A `[[js::module("m")]]` namespace becomes
    `var ns = require('m');`, emitted before everything else and **only when something from it is
    used**, so an unused import never fails at run time; the browser error is the parser's (D-031);
  - **values at the boundary**: numbers and booleans as they are; integer results are wrapped to their
    C++ type (`| 0`), `bool` results are `!!x`, `float` results rounded; a `char` pointer argument is
    a JavaScript string (`$jsStr`, `null` for the null pointer), a `char` pointer result is a read-only
    string pointer (`$cstr`, `$nil` unless it is a string); a function pointer argument is the
    function (`$jsFn`), a function pointer result is wrapped (`$fptr`). Other pointers and objects
    cross as the wrappers and objects the generated code uses;
  - **`__js__`**: each fragment is a function `(function ($0, $1, ...) { code }).call(this, ...)`
    whose parameters are the operands in order (outputs first, as in `%N`), so names declared inside
    never clash with generated names. `"="` outputs start undefined, `"+"` outputs start with the C++
    value; the function returns the outputs (one value or an array) and the call site stores them
    into the lvalues, converted like foreign results. `__js__<T>("expr")` is
    `return (expr)` converted to `T`.
- **Not yet**: classes declared in `extern "JS"`; JavaScript exceptions are not translated; an
  `extern "JS"` global used as a boxed variable cannot have its address taken (a copy is used).
- **Discarded**: emitting `var console = {}` for JS namespaces (would hide the real object); passing
  `char` pointers as wrappers to JavaScript (unusable by libraries).

### D-083 — Code generation: 64-bit integers

- **Status**: Accepted (2026-12-22). Implements D-016/D-036 for `long long` and `unsigned long long`
  (`long` is 32 bits, so only these two and the `int64_t` family are affected;
  `src/codegen/lower-wide.js`).
- **Decision**: a 64-bit value is an immutable **`$i64.Int64`** (two unsigned 32-bit halves, the bit
  pattern); signedness belongs to the operation, chosen from the C++ type, as on a CPU
  (`add/sub/mul/and/or/xor/shl/shrS/shrU/divS/divU/modS/modU/eq/ltS/ltU/neg/not`). The runtime library
  is **`src/util/int64.js` itself**: it was wrapped in a `createInt64` factory whose source (comments
  removed) becomes the `$i64` helper, so the transpiler (`#if`, constants) and the generated code
  share one implementation. It is emitted only by programs that use 64-bit integers.
  - literals: `new $i64.Int64(hi, lo)`; zero: `$i64.ZERO`; `++`/`--`: `add`/`sub` with `$i64.ONE`;
  - to a narrower integer: the low half, then the range of the type; from a narrower one: sign or
    zero extension (`new Int64(n >> 31, n)`); to `bool`: `!isZero`; to floating: `toNumber` (exact up
    to 2^53); from floating: `$tolong` (truncation toward zero);
  - comparisons use `eq`/`ltS`/`ltU` (`>`, `<=`, `>=` by swapping or negating); shift counts, array
    indexes, pointer offsets and `new[]` sizes of 64-bit type are converted to numbers (low half);
  - across `extern "JS"` and `__js__` (D-082) a 64-bit value is a JavaScript number (exact up to 2^53).
- **Verified** against g++ on two programs (hashing, factorial, wrap-around, division, shifts,
  conversions, compound assignments), both giving 16383.
- **Known limit**: `switch` on a 64-bit value is an error; enumerations with a 64-bit underlying type
  are not handled; BigInt on the ES6 target: see D-084.
- **Discarded**: JavaScript doubles (inexact above 2^53); BigInt on ES5 (not available; D-084 uses it on ES6); a separate runtime
  library duplicating `int64.js`.

### D-084 — Code generation: the ES6 emitter

- **Status**: Accepted (owner, 2026-12-22, poll: ES6 constructs and 64-bit representation). Completes
  D-003 for code generation; refines D-075 (class shape) and D-083 (64-bit values).
- **Decision** (`--target es6`; the ES5 output is unchanged):
  - **classes are ES6 `class`es**: `class B extends A { constructor() { super(); fields } ... }`;
    methods and `static` methods are written into the class body as they are lowered
    (`Lowering._addMethod`, `classNodes`); nested and namespaced classes are class expressions
    (`ns.C = class C {...}`); a derived class always calls `super()` (ES5 only calls the base
    constructor when the base has fields); hidden (private) members and static data are still added
    afterwards with `$def` / assignment; `$extends` is not emitted. Constructors stay `$init` methods;
  - **lambdas are arrow functions**: `this` is lexical, so `.bind(this)` and `.call(this, ...)` are
    not needed; by-copy captures use an arrow IIFE with same-name parameters;
  - **64-bit integers are BigInts** (`lower-wide.js`, `isBig()`): a value is always kept in the range
    of its C++ type (`BigInt.asIntN(64, ...)` for signed, `asUintN` for unsigned) after `+ - * << neg`,
    signed `/`, and unsigned `not`; `/` and `%` truncate like C++; comparisons and `===` are native;
    conversions between signed and unsigned 64-bit wrap; narrowing is
    `Number(BigInt.asIntN(32, v))`; shift counts become BigInts; double -> 64-bit uses `$tobig`
    (NaN/infinity give 0); literals are `123n`. `$i64`/`$tolong` are not emitted;
  - IR additions: `ArrowFunctionExpression`, `ClassDeclaration`/`ClassExpression` with `MethodDefinition`
    members, `Super`, `BigIntLiteral`.
- **Verified**: the whole run-time test suite runs on both targets; the 64-bit programs give the g++
  result on ES5 (`$i64`) and ES6 (BigInt) (hashing, wrap-around, signed/unsigned conversions).
- **Known limit**: BigInt literals and `BigInt` are ES2020, newer than ES2015: a program that uses
  64-bit integers needs an ES2020 runtime on the `es6` target (the owner chose this). Helpers
  (`$Ptr`, ...) are still ES5 functions; `const` is not used.
- **Discarded**: `const` for never-reassigned variables (needs reassignment analysis, little gain);
  default parameters, spread and template literals (no use in generated code); keeping `$i64` on ES6
  (safer, but slower and longer; the owner preferred BigInt).

### D-085 — Code generation: `goto` (implements the hybrid technique of D-048)

- **Status**: Accepted (owner, 2026-11-19 for the technique; agent for the details, 2026-12-22).
  `src/codegen/lower-goto.js`.
- **Decision**: `analyzeGotos` runs once per function that has a `goto` (lambdas have their own);
  functions without one are unchanged. Per label:
  - **structured** when the label is a direct child of a statement list and every jump comes from
    that list: forward jumps are `break $gfN` out of a labeled block that holds the statements from
    the first jumping statement to the one before the label; backward jumps are `continue $gbN` of a
    labeled `for (;;)` that starts at the label and runs to the end of the list (ending in
    `break $gbN`). Declarations inside a forward block are hoisted before it (the C++ rule that a
    jump may not bypass an initialized variable guarantees they have no initializer). Leaving a scope
    by `break`/`continue` runs the `finally` blocks of D-075, so destructors run as in C++;
  - **state machine** when a jump enters a nested block, if branch or loop, or the regions of
    several labels cross each other: over the smallest statement-list region that holds the jumps
    and the labels, `var $pcN = 0; $dN: for (;;) { switch ($pcN) { case 0: ... case 1: ... } break $dN; }`;
    a jump is `$pcN = n; continue $dN;`. The statements of the region that contain labels are
    flattened into cases (compound, `if`, `while`, `do`, `for`; their `break`/`continue` become state
    jumps), the others are lowered normally. Variables declared in flattened scopes are hoisted
    before the machine. Labels in a flattened position, or lists whose regions overlap, are promoted
    to the machine until regions are nested or disjoint (fixpoint);
  - when a function has a backward or machine region, every loop or `switch` that is the target of a
    `break`/`continue` gets a JavaScript label (`$bN`) and those statements use it, so that the
    wrapper `for (;;)` does not capture them. The program wrapper and both targets behave alike.
- **Verified** against g++ on two programs (forward/backward/into-block/into-loop/crossing/
  into-else/do-while/for, destructors, break/continue through regions, lambdas with goto): same
  result on ES5 and ES6.
- **Known limit**: a jump into a `switch`, a range-based `for`, or into the condition-declaration
  form of `if`/`while`/`for` is reported as an error; a machine region cannot contain a declaration of
  an object with a destructor at a flattened level (error); jumping into a loop that is itself not
  flattened is impossible by construction. Backward regions are loops (not state machines), which is
  more readable than D-048 literally asked for; the observable behaviour is the same.
- **Discarded**: a state machine for every function with `goto` (unreadable output); loop labels
  on all loops always (noise when no goto region exists).

### D-086 — Code generation: class templates

- **Status**: Accepted (agent, 2026-12-22; the owner chose class-feature gaps as the next step).
- **Decision**: the instantiations the semantic phase lists in `TranslationUnit.instantiations` (D-059,
  D-061, D-064, D-065) are lowered like ordinary classes (`Lowering._record`), so ES5 and ES6 output,
  inheritance, virtual functions and destructors work unchanged:
  - a class instantiation is named after its arguments, as function templates are (D-073):
    `Box$$int`, `Pair$$double`, `Arr$$int$5`; dependent patterns are skipped;
  - member functions of an instantiation come from the class itself (lazily instantiated bodies);
    instantiations of member function templates come from the unit list and are lowered as methods
    (`conv$$int`);
  - a static data member defined out of line (`template <class T> int C<T>::x = 3;`) is initialized
    from `member.definition` of each instantiation;
  - explicit and partial specializations are ordinary instantiations of their own.
- **Verified** against g++ on a program with namespaces, member templates, static members, nested
  instantiations (`Stack<Stack<int>>`), a template base class with virtual functions, explicit and
  partial specializations, a destructor and defaulted non-type arguments: same result on both targets.
- **Discarded**: one shared JavaScript class for all instantiations (different zero values, `sizeof` and
  static members per argument).

### D-087 — Code generation: local classes and unions

- **Status**: Accepted (agent, 2026-12-22; the owner chose these two class-feature gaps).
- **Decision**:
  - **local classes** (declared in a function, also inside function templates) cannot capture the
    function's variables, so they are lowered at program level like any class, at the point where their
    declaration is reached; the name gets a program-wide counter (`Acc$L1`, `Loc$L3`) because two functions
    may declare classes with the same name; references to them are plain identifiers;
  - **unions** keep their bytes in one `ArrayBuffer`; each member is a typed-array view
    (`Int32Array`, `Float32Array`, `Uint8Array`, ...) created in the constructor (`this.$b`, `this.$v<i>`) and
    reached through an accessor property of the prototype (`$ufield`; `bool` members compare with 0,
    array members return the view itself). Type punning, aliasing and wrap-around follow from the byte
    storage, and `&u.m` works because pointers are (container, key) pairs (D-078). Implicit copy
    and assignment copy the bytes (`$ucopy`). Members may be integers up to 32 bits, enumerations,
    `bool`, `float`, `double` and arrays of them; other members (64-bit integers, pointers, classes) are
    reported as `unions with members of this type`;
  - the typed arrays are a run-time API, not syntax: they exist in the ES5 browsers and in Node, and
    the helpers are emitted only by programs that use unions.
- **Verified** against g++ on a program using byte, halfword and float views, copies and assignment,
  arrays of unions in structs, a union in a class, brace initialization, a pointer to a member and
  a union with a constructor and member function: same result on both targets (103732); a local class
  program with inheritance and a function template gives 1419.
- **Known limit**: anonymous unions (`struct S { union { int a; float b; }; };`) were rejected by the front end;
  *superseded* by D-088, which adds them as class members.
- **Discarded**: one JavaScript property per member with the last write winning (breaks type punning);
  `DataView` accessors on every access (slower than views created once).

### D-088 — Anonymous unions and structs as class members

- **Status**: Accepted (agent, 2026-12-24; follows the open item left by D-087).
- **Decision**: `union { ... };` and `struct { ... };` inside a class define an unnamed class, stored in a
  hidden public field `$anonN` of the enclosing class (also a member of its `members`, so that code
  generation lowers the nested class and layout, copy and construction treat it as any field). Name lookup
  (`lookupMember`) searches the `anonHolders` of a class after its own scope, so `o.i` and an implicit
  `this->i` find the inner member; `_buildMemberExpr` rewrites it to `o.$anonN.i`. Duplicate names with
  the enclosing class are reported; only data members are allowed in the anonymous class.
- **Verified** against g++ on both targets (type punning through the union, copy, pointer access: 109).
- **Known limits**: anonymous unions at namespace or block scope are reported
  (`only supported as class members`); aggregate initialization does not see through the hidden field.
- **Discarded**: copying the inner members into the enclosing class (breaks the sharing of bytes in unions).

### D-089 — Code generation: destructors of temporaries and of static objects

- **Status**: Accepted (agent, 2026-12-24; the owner chose this gap among the open class features).
- **Decision**:
  - **temporaries**: a class prvalue with a destructor that is the object of a member call or operator, bound
    to a reference parameter (also through `MaterializeTemporary`), or discarded as an expression statement is kept
    in a function variable (`($t1 = make(1)).get()`). Every statement lowers its expression as a
    *full-expression* (`fullExpression`): the destructors of its temporaries run in reverse order of creation,
    after the value has been saved when it is used (`($t = expr, $t1.$dtor(), $t)`). Temporaries in the
    branches of `?:`, `&&` and `||` are destroyed only if they exist (`$t1 && ($t1.$dtor(), $t1 = null)`);
  - **static storage**: after the initialization of a global, a static local (inside its first-time guard) or a
    static data member, `$atexit(function () { x.$dtor(); })` registers its destruction; the entry point calls
    `$runExit()` after `main()` returns, which runs the registrations last first. The helper is emitted only by
    programs that need it;
  - lowering outside a function body (initializers of globals, constructor prologues) tracks no temporaries.
- **Verified** against g++ on a program with globals, an array, a static member and a static local, and on
  one with temporaries in calls, operators, conditions, `?:` and loops (same sequence of constructions and
  destructions on both targets).
- **Known limits**: references bound to temporaries (`const T &r = T();`) and range-`for` ranges are not
  destroyed (lifetime extension); the order in which the operands of an operator are created follows the
  lowering, not g++'s right-to-left; by-value parameters are destroyed by the callee, before the caller's
  full-expression ends (unspecified in C++11); `D(2);` as a statement was parsed as a declaration
  (fixed, see D-093).
- **Discarded**: `try`/`finally` around every full-expression (no exceptions yet, and slower); destroying
  temporaries at the end of the enclosing block (wrong order of side effects).

### D-090 — Code generation: multiple inheritance

- **Status**: Accepted (owner, 2026-12-24, poll: subobjects for the secondary bases; virtual bases in a
  separate step). Extends D-076.
- **Decision**:
  - the **first base** stays the prototype chain (`$extends`); every **further base** is a subobject: an
    instance of the base created by the JavaScript constructor of the derived class and stored in the
    property `$sb$<Derived>$<Base>`; `$sub(obj, outer)` gives it `$outer`, the object that contains it;
  - **conversions** that change the object are explicit: derived-to-base is `obj.$sb$...` (steps along the
    path), base-to-derived is `obj.$outer`; pointers use `$pcast(p, f)` (null stays null). The same
    adjustment is applied to the object of a member access (`memberObject`: a field or function of a
    secondary base is reached through its subobject, also for `Base::member` and operators), and
    `_rawObject` no longer looks through casts that change the object;
  - **virtual functions of a secondary base**: for every virtual function of a subobject's class that a
    class overrides, its constructor installs `$thunk(sub, name, this, target)`, which forwards the call to the
    JavaScript object of the enclosing class (dynamic dispatch by name, so classes derived further down
    override in turn); the same for `$dtor` when the destructors are virtual, so `delete` through a secondary
    base destroys the whole object;
  - constructors, destructors (reverse order), copy and assignment call the base functions on
    the right subobject (`B.prototype.$init.call(this.$sb..., args)`), and a base initializer is matched to its
    own base (before, the first initializer was used for any base);
  - front end: several direct bases, error for a repeated direct base, ambiguous derived-to-base
    conversions and ambiguous non-static members found in several bases (non-virtual diamond has two
    subobjects), layout with one subobject per base, template matching through any base, and the
    composite type of `A *` and `C *` (C derived from A) in comparisons, which failed even with single
    inheritance.
- **Verified** against g++ on programs with three levels, secondary virtual functions and destructors,
  copies, `delete` through a secondary base, `static_cast` back to the derived class, a non-virtual
  diamond (two subobjects of the base) and same-named members in two bases.
- **Known limits**: virtual bases are D-091; pointers into arrays of derived objects lose their
  array position when converted to a secondary base; the parser does not accept `obj.Base::member`
  (a qualified member name after `.`).
- **Discarded**: flattening the secondary bases into the derived class (no subobject identity; non-virtual
  diamonds and same-named members would not behave as in C++).

### D-091 — Code generation: virtual base classes

- **Status**: Accepted (owner chose the separate step in the poll of D-090). Extends D-090.
- **Decision**:
  - the **primary base** is the first base that is *not* virtual; a virtual base is one instance per complete
    object, in the property `$vb$<Base>` of every object whose class has it in its hierarchy (also the
    subobjects of D-090 and the virtual bases themselves);
  - the JavaScript constructor of a class with a virtual base anywhere in its hierarchy takes the complete
    object (`$t`, defaulting to `this`) and passes it to the constructors of the bases and subobjects; the
    first constructor that needs a virtual base creates it (`this.$vb$A = $t.$vb$A || ($t.$vb$A = new A($t))`);
  - **constructors**: every constructor initializes all the virtual bases of the hierarchy first, in
    depth-first order, each once (`if (!v.$vi) { v.$vi = true; A.prototype.$init.call(v, ...) }`), with its own
    initializer or the default one; so the most derived class wins and a base class built alone initializes
    its own. A constructor may name an indirect virtual base in its initializer list. Implicit
    default and copy constructors do the same; assignment treats a virtual base like any base;
  - **destructors** get the hidden parameter `$b`: a base destructor is called with `true` and does not touch
    the virtual bases; the destructor of the complete object (no argument) destroys them last, in reverse order;
  - conversions to a virtual base are `obj.$vb$A`; `static_cast` from a virtual base to a derived class
    is an error, as in C++. Virtual functions of a virtual base are forwarded with thunks
    like those of D-090;
  - front end: virtual bases accepted; the subobjects of a class are counted by virtual sharing (so
    `A *` from a diamond with virtual `A` is not ambiguous and a member found twice is one); a member of a derived
    class hides that of its virtual base (dominance).
- **Verified** against g++ on a diamond with initializers of the most derived class, virtual calls
  through the shared base, copy, `delete` through the base, a standalone intermediate class, a virtual base
  that is not the first base: same sequence of constructions and destructions on both targets.
- **Known limits**: a virtual function with several final overriders is not diagnosed; layout and
  `sizeof` count the virtual base as an ordinary one; no `dynamic_cast`.
- **Discarded**: a pointer to the shared base in every object kept by a table (more indirection);
  constructor variants for "complete object" and "base subobject" (the `$vi` flag is enough, since
  constructors already have overloaded names).

### D-092 — Pointers to members

- **Status**: Accepted (agent, 2026-12-24; the owner chose the open item).
- **Decision**:
  - **types**: a new type kind `member-pointer` (`T C::*`, `cls` and `pointee`; `pointee` is a function type for
    member functions), printed as in Clang, with the declarator `C::*` in the parser (also nested, as in
    `int (C::*f)(int)`, and in abstract declarators and casts); `&C::m` is a `MemberPointerExpr`, `o.*p` and
    `p->*q` a `MemberPtrAccessExpr` (a member function pointer can only be called). The type of
    `&D::m` is the one of the class that declares `m`, as in C++;
  - **conversions**: null constants, `bool`, `T B::*` to `T D::*` (D derived from B, `MemberPointerBaseToDerived`),
    equality; the semantic checks of D-054 (access, complete class, derived-to-base access/ambiguity) apply;
  - **representation**: a pointer to a data member or function is the object `{k: 'property', s: [path]}`
    (`k` the JavaScript name of the member, with the obfuscated names of D-012 for private members); `null` is the
    null pointer. `s` lists the subobject properties (D-090) added when the pointer is converted to a derived
    class. `o.*p` is `$mobj(o, p)[p.k]` (an ordinary place: assignable, `&` allowed, compound operators),
    `(o.*f)(args)` is `$mcall(o, f, [args])`; virtual functions dispatch by name, so no extra work.
    The object is first converted to the class of the pointer (`classAdjustment`, D-090/D-091);
    comparison is `$meq`, conversion `$mcast`, `bool` is `p !== null`;
  - the pointer is evaluated once (a temporary when it is not an identifier).
- **Verified** against g++ on both targets with pointers to members of a base, of a secondary base, virtual and
  const functions, typedefs, arrays and fields of pointers, a private member and `->*` (27 values).
- **Known limits**: taking the address of an overloaded member function (rejected), members of anonymous
  unions (rejected), `X<args>::*` in declarators, deduction in templates; a null pointer to member function
  called is a JavaScript `TypeError`.
- **Discarded**: encoding a data member pointer as a number (offset) as C++ does (JavaScript objects have no
  layout); a closure per pointer (cannot be compared or converted).

### D-022 — In-house test runner

- **Status**: Accepted (agent, 2026-11-19; owner approved proceeding).
- **Decision**: `npm test` runs `test/run.js`, which loads every `*.test.js`
  under `test/` (except `test/fixtures/`) in sorted order. Test files
  register cases with `test(name, fn)` from `test/harness.js` and assert with
  Node's built-in `assert` module. Cases are synchronous; one `ok -` /
  `not ok -` line is printed per case, then a summary. Exit code 1 on any
  failure or on a file that cannot be loaded. An optional argument filters
  cases by the label `file > name`.
- **Reason**: rule 2 of AGENTS.md forbids external frameworks; a flat
  `test()` API is enough for a compiler whose phases are synchronous, and
  runs unchanged on Node 0.10 (D-020).
- **Discarded**: `describe`/`it` nesting (more code, no current need);
  asynchronous cases (none of the phases is asynchronous; can be added
  later if the CLI tests need it).

### D-023 — Diagnostic model and text format

- **Status**: Accepted (agent, 2026-11-19).
- **Decision**:
  - `src/source/source-file.js`: `SourceFile(path, text)` maps 0-based
    offsets (UTF-16 units) to 1-based line/column and back; `\n`, `\r\n`
    and lone `\r` all end a line;
  - `src/diagnostics/diagnostic.js`: `Diagnostic(severity, message, span)`
    with severities `error`, `warning`, `note`; a span is
    `{source, start, end}` (end exclusive), a whole file (no `start`) or
    absent; notes are attached with `addNote()`;
  - `src/diagnostics/diagnostic-bag.js`: `DiagnosticBag` collects and counts
    diagnostics and applies `-w` (drop warnings) and `-Werror` (promote
    warnings to errors, shown with a ` [-Werror]` suffix);
  - `src/diagnostics/format.js`: clang-like text. First line
    `file:line:col: severity: message` (`file: …` without a position,
    `cpp2js: …` without a file), then the source line and a marker line
    with `^` at the start and `~` up to the end of the range, clipped to the
    first line. Tabs before the column are copied into the marker line so
    the caret stays aligned. Summary: `N warnings and M errors generated.`
- **Reason**: the familiar compiler format (section 3.4) is understood by
  editors and users; copying tabs avoids guessing a tab width.
- **Discarded**: gcc's `12 | ` gutter (noisier, no benefit at this stage);
  colored output (may be added later behind a flag, after deciding on TTY
  detection).

### D-024 — Automatic ES5 check of the project's sources

- **Status**: Accepted (agent, 2026-11-19; proposed to the owner before the
  task).
- **Decision**: `test/es5.test.js` scans every `.js` file under `bin/`,
  `src/` and `test/` (fixtures excluded) with the heuristic scanner in
  `test/tools/es5-check.js` and fails on ES2015+ constructs: `let`, `const`,
  `class`, `import`/`export`, arrow functions, template literals, spread,
  `**`, ES2015+ globals (`Map`, `Set`, `Promise`, `Symbol`, `globalThis`, …),
  ES2015+ statics (`Object.assign`, `Math.imul`, `Buffer.from`, …) and common
  ES2015+ string/array methods (`.startsWith()`, `.includes()`, …).
- **Reason**: development happens on recent Node versions that accept
  ES2015+ silently; without the check, violations of rule 1 would only
  appear on old engines.
- **Limits**: it is a scanner, not a parser: shorthand methods, computed
  keys and destructuring are not detected, and method names common in
  user-defined APIs (`find`, `fill`, `keys`) are not checked.
- **Discarded**: running the suite on Node 0.10 only (not available locally;
  left to CI); a full ES5 parser (too much code for a test helper).

### D-025 — JavaScript binding headers: ES5 DOM, ES6 DOM, Node.js

- **Status**: Accepted (owner, 2026-11-19); design completed by the owner
  the same day (see *Design* below).
- **Decision**: besides the C++ standard library, the project provides
  headers that let C++ code use the JavaScript host APIs directly:
  - a header for the **DOM as available in ES5** browsers;
  - a header for the **DOM as available in ES6** browsers (ES2015+ APIs);
  - a header for the **Node.js** API.
  They declare C++ types and functions that the transpiler maps onto the
  corresponding JavaScript objects, instead of implementing them.
- **Reason**: owner requirement; a program running in a browser or in
  Node.js must be able to reach its host environment, not only the C++
  standard library.
- **Relations**: ties to `--target` (D-021: ES6 DOM requires `es6`) and to
  `--platform` (D-015: DOM on `browser`/`mixed`, Node.js on `node`/`mixed`);
  misuse should be a compile-time diagnostic, as for `<fstream>` (D-017).
- **Design** (owner, 2026-11-19):
  - header names are flat: `<es5>` (DOM of ES5 browsers) and `<es6>` (DOM of
    ES2015+ browsers); `<es6>` **includes** `<es5>` and only adds the newer
    APIs. Node.js has **one header per core module**: `<node/fs>`,
    `<node/child_process>`, `<node/path>`, ...;
  - namespaces: `dom::` for the DOM (`dom::Document`, `dom::Element`, ...),
    `node::fs`, `node::child_process`, ... for Node.js;
  - APIs are exposed as **typed C++ classes and functions**, checked by the
    type checker;
  - the shared base types live in namespace `js::`, header `<js>`:
    `js::value` (dynamic value with get/set/call), `js::object`,
    `js::array<T>`, `js::function<R(Args...)>` (callbacks);
  - a header used with an incompatible `--target` (`<es6>` with `es5`) or
    `--platform` (`<es5>`/`<es6>` on `node`, `<node/...>` on `browser`) is
    a compile-time **error**.
- **Discarded**: `<js/dom_es5>`-style names and `js::dom::` namespace,
  `<cpp2js/...h>` names, a single dynamic type only, independent ES5/ES6
  headers, a warning on misuse.
- **Implementation idea**: the binding headers can be written with
  `extern "JS"` (D-031), so DOM, Node.js and third-party modules share one
  mechanism.

### D-026 — `__js__`: inline JavaScript, like `__asm__`

- **Status**: Accepted (owner, 2026-11-19); syntax decided by the owner the
  same day (see *Syntax* below).
- **Decision**: the language gains a `__js__` construct, the counterpart of
  `__asm__`/`asm` in C++ compilers: it embeds JavaScript code verbatim in the
  generated output, at the point where it appears in the C++ source.
- **Reason**: owner requirement; as inline assembly gives access to the
  machine, `__js__` gives access to the JavaScript platform for anything the
  transpiler or the binding headers (D-025) do not cover.
- **Notes**: identifiers starting with `__` are reserved to the
  implementation in C++, so `__js__` cannot clash with user names. The
  minifier (D-004, phase 8) must not break code inside `__js__`, which is a
  strong reason to pass C++ values in and out through explicit operands
  rather than by name.
- **Syntax** (owner, 2026-11-19):
  - **optional operands, GCC extended-asm style**:
    `__js__("%0 = Math.max(%1, %2);" : "=" (r) : (a), (b));` binds the C++
    lvalue `r` as output `%0` and the values `a`, `b` as inputs `%1`, `%2`.
    Without operands the string is plain code: `__js__("debugger;");`.
    Adjacent string literals concatenate and raw strings `R"(...)"` work,
    as for any C++ string;
  - **statement and typed expression**: `__js__("...");` is a statement;
    `__js__<T>("expr")` is an expression of C++ type `T`
    (`double t = __js__<double>("Date.now()");`), so type checking keeps
    working;
  - **copied verbatim**: the JavaScript is not parsed or checked for now
    (as compilers do with `asm`); an optional syntax check is a later
    roadmap item, once an in-house JS parser exists;
  - **isolated in a function**: each `__js__` is emitted as an immediately
    invoked function whose parameters are the input operands, called with
    `.call(this, ...)`; outputs are returned by the wrapper and assigned to
    their C++ lvalues after the call. Names declared inside `__js__`
    therefore never clash with minified names.
- **Discarded**: plain string using C++ names directly (breaks with
  mangling, D-012 and minification); operands mandatory; statement only;
  syntax/target checking now; inline emission without isolation.
- **Consequence**: `return`, `break` or `continue` inside `__js__` act on
  the wrapper, not on the surrounding C++ code.

### D-027 — Every question to the owner goes through an interactive poll

- **Status**: Accepted (owner, 2026-11-19).
- **Decision**: agents ask **every** question or doubt addressed to the owner
  through the interactive multiple-choice tool (poll) of the tooling, never as
  plain text in the chat. This covers design choices, ambiguities,
  confirmations ("shall I proceed?") and the choice of the next task. Each
  poll states the context briefly, offers concrete options with their
  trade-offs and marks the recommended one; the owner can always answer
  with free text.
- **Reason**: owner requirement; it makes decisions quick to take and easy to
  trace. It strengthens step 3 of the AGENTS.md workflow ("whenever the
  tooling allows it") into a rule for any question.
- **Fallback**: only if the tooling has no interactive tool, the question is
  asked in text with numbered options.

---

## 2. Source tree structure (planned)

This is the planned layout; it will be updated as the code is written.
Directories that are still empty contain a `.gitkeep` file, to be removed as
soon as the directory gets its first real file.

```
cpp2js/
├── bin/
│   └── cpp2js.js            # CLI entry point (shebang, argument parsing)
├── src/
│   ├── index.js             # Programmatic API: compile(options)
│   ├── cli/                 # parse-args, validate-options, help, main (D-028)
│   ├── diagnostics/         # Error/warning objects, formatting, source excerpts (D-023)
│   ├── source/              # Source files, positions, line/column mapping (D-023)
│   ├── preprocessor/        # pp-lexer, expression (#if), preprocessor (D-033)
│   ├── lexer/               # lexer.js (pp-tokens -> C++ tokens), literals.js (D-034)
│   ├── parser/              # parser.js, parse-expr.js, parse-stmt.js (D-042)
│   ├── ast/                 # nodes.js (D-040), dump.js (D-042)
│   ├── semantic/            # types, scope, sema, sema-expr, conversions, overload, constant
│   ├── codegen/             # js-ast, lower, lower-expr, names, helpers, printer, emit (D-074)
│   ├── printer/             # Pretty printer and minifier
│   ├── sourcemap/           # Source Map v3 builder, VLQ encoder
│   ├── bundler/             # Combines translation units into one bundle
│   ├── util/                # Shared helpers (int64.js: 64-bit arithmetic)
│   ├── runtime/             # Small JS helpers embedded in the bundle when needed
│   └── stdlib/              # C++ standard library in JS, split per header (D-013)
│       └── platform/        # Context layer: browser, node, mixed (Electron)
├── include/                 # C++ headers shipped with cpp2js (D-033)
├── test/                    # Unit tests (no external test framework)
│   ├── run.js               # Test runner (D-022)
│   ├── fixtures.test.js     # Fixture runner (D-029)
│   ├── harness.js           # test(name, fn) registry
│   ├── tools/               # Test helpers (es5-check.js, D-024)
│   └── fixtures/            # <group>/<name>/: inputs, args, expected* (D-029)
├── examples/                # Sample C++ programs
├── .editorconfig            # Mirrors the conventions of section 3.1
├── .gitignore
├── package.json             # No dependencies; "bin", "engines": node >=0.10
├── AGENTS.md
├── MEMORY.md
├── ROADMAP.md
├── README.md
└── LICENSE
```

### Compilation pipeline

```
C++ sources
  -> preprocessor   (includes, macros, conditionals; keeps origin locations)
  -> lexer          (tokens with source positions)
  -> parser         (AST)
  -> semantic       (symbols, types, overloads, access control, diagnostics)
  -> lowering       (JS-oriented IR: classes, members, mangled names)
  -> codegen        (ES5 or ES6 JavaScript AST)
  -> printer        (pretty or minified text + source map segments)
  -> bundler        (single output file + optional .map)
```

---

## 3. Conventions

### 3.1 Transpiler source code (ES5)

- `'use strict';` at the top of every file.
- CommonJS modules: `var x = require('./x');`, `module.exports = ...`.
- Indentation: **2 spaces**, no tabs. Line length: **100 columns** max.
- Strings: **single quotes**. Semicolons: always.
- Naming:
  - `camelCase` for variables, functions and methods;
  - `PascalCase` for constructor functions;
  - `UPPER_SNAKE_CASE` for constants;
  - a leading underscore (`_name`) for internal members not part of a
    module's API;
  - file names in `kebab-case.js`.
- Classes are constructor functions with methods on the prototype;
  inheritance via `Object.create` + resetting `constructor`.
- Every exported function and constructor has a **JSDoc** comment
  (`@param`, `@returns`, `@throws` where relevant). Inline comments explain
  *why*, not *what*.
- Always use `===` / `!==`. No implicit globals. No `eval` or `with`.
- Errors in the user's C++ code are reported as diagnostics, never as raw
  JavaScript exceptions.

### 3.2 Generated JavaScript

- Pretty mode: 2-space indentation, single quotes, semicolons, one statement
  per line, a short header comment naming the generator and its version.
- Identifiers keep the C++ names when possible; names that collide with
  JavaScript reserved words or with other symbols are mangled
  deterministically.
- Minified mode: whitespace removal and safe local renaming; public API names
  are never renamed.

### 3.3 Commits

- English, imperative mood, first line under 72 characters
  (e.g. `Add tokenizer for C++ literals`).
- One logical change per commit, always on `main`.

### 3.4 CLI output style

- Diagnostics follow the familiar compiler format:
  `file.cpp:12:5: error: message`, followed by the source line and a caret.
- Exit code `0` on success, `1` on compilation errors, `2` on invalid usage.

---

## 4. Notes and research

### Techniques considered for hiding private/protected members (D-007)

1. **Closure-scoped storage** keyed by instance: real privacy, needs a hidden
   instance key in ES5.
2. **`WeakMap`** (ES6 only): real privacy, no leaks.
3. **Obfuscated, non-enumerable properties**: chosen (D-012).
4. **Hybrid** of 2 and 1/3.

Protected members must stay accessible from derived classes in the same
bundle; `friend` declarations must be honoured. Both are resolved at compile
time and simply use the obfuscated names.

---

## 5. Open questions (to discuss with the owner)

To be asked through interactive polls (D-027).

- Details to settle when the relevant phase starts: how `std::string` and
  JavaScript strings map onto each other in bindings; lifetime of C++
  lambdas passed as `js::function` callbacks; which Node.js core modules get
  a header first.

### D-093 — `T(literal);` is an expression statement

- **Decision**: in a block, a statement that starts with a type name followed by `(` and then a token that
  cannot begin a declarator (anything but an identifier, keyword, `*`, `&`, `&&`, `(`, `::`, `)`) is parsed
  as an expression (`Parser._isFunctionalCastStatement`). `D(2);` builds a temporary; `D(x);` is still a
  declaration of `x`, as C++11 6.8 requires.
- **Reason**: the old rule always chose the declaration, so `D(2);` failed or produced wrong code.
- **Discarded**: full tentative parsing with backtracking (heavier, and the lookahead rule is enough for
  the cases that cannot be declarations).

### D-094 — Destructors of objects declared in conditions, `for` headers and cases

- **Decision**: `Lowering._guard` wraps the code that follows such a declaration in `try`/`finally`:
  per execution for `if`/`switch` condition variables, per iteration for `while`/`for` condition variables,
  around the whole loop for `for` init-declarations (reverse order), and to the end of a `case` for
  objects declared directly in it. `switch` also accepts a class operand with a conversion function to an
  integral type (C++11 6.4.2).
- **Reason**: these objects were constructed but never destroyed (gap noted in D-089 and earlier).
- **Discarded**: destroying case-level objects at the end of the whole `switch` (it could destroy objects
  that were never constructed when a later label is jumped to).

### D-095 — Lifetime extension of temporaries

- **Decision**: a local reference variable (not static) initialised with a class prvalue (call or
  construction) of exactly the referenced class destroys that object at the end of its scope
  (`Lowering.extendedTemporary`, used by `localDestructors`). Range-`for` guards the hidden `__range`
  the same way, so `for (x : R())` destroys the range after the loop.
- **Reason**: the reference variable already holds the object itself, so destroying it is the temporary's
  destruction; the earlier code left these temporaries undestroyed (D-089).
- **Limits**: temporaries bound through a conversion to a base class, a member (`T().m`) or `?:`
  are still not destroyed; references of static storage or class members likewise.

### D-096 — Temporaries in constructor initializers; member arrays without a default constructor

- **Decision**: each member, base and virtual-base initializer of a constructor is lowered as its own
  full-expression (`fullExpression`), so its class temporaries are destroyed right after it. A member array
  whose element class has no default constructor starts as `null` in the JavaScript constructor and is
  built by the C++ constructor's initializer list.
- **Reason**: both gaps were left open by D-089/D-095; they produced leaked temporaries and an
  "objects without a default constructor" error.

### D-097 — Source maps: statement granularity, location markers in the printed text

- **Decision**: JavaScript statements (and function/method definitions) carry `loc = {source, start}`, set by
  `Lowering.located` from the C++ range; `Lowering.stmt` locates every statement it produces. The printer
  puts a private marker (`\u0001<index>\u0002`) before the first line of a located statement;
  `printer.printWithMap` strips the markers while counting output lines and columns and feeds a
  `SourceMapBuilder` (`src/sourcemap/`). Segments therefore start at the first token of a statement.
  The map is Source Map v3 with `sourcesContent` (the C++ text, so the map is self-contained); `--source-map`
  external writes `<output>.map` and appends `//# sourceMappingURL=`, `inline` appends a base64 data URL
  (the base64 and VLQ encoders are in-house, D-005). Positions are the physical ones, not `#line` ones.
- **Reason**: the printer builds text by concatenating strings, so tracking columns during printing would
  have meant rewriting it; markers give exact positions with no change to the layout code.
- **Discarded**: per-expression mappings (larger maps, much more bookkeeping, little gain for stepping
  through C++ statements); a full rewrite of the printer around a position-aware writer.
- **Limits**: no `names`; the closing `}` of a function is not mapped.

### D-098 — Minified output: a printer mode, runtime helpers compacted by a small scanner

- **Decision**: `--minify` is a mode of the same printer (`minify` option): no indentation or line
  breaks, no optional spaces, no comments, no clarity parentheses around arithmetic under bitwise
  operators (`a+b|0`), a space kept only where two tokens would merge (`a- -b`, `typeof a`, `a instanceof B`).
  The runtime helpers are raw text lines: `compactJs` drops their comments and spaces (it copies strings
  untouched and assumes explicit semicolons and no regular expression literals, which holds for
  `helpers.js`). Source maps work in this mode (one generated line, mappings by column).
- **Reason**: the output is built from the same IR, so both modes share the correctness of the layout code;
  the whole runtime test suite was also run once with minification forced on and passed (only the tests
  that match the pretty text failed, as expected).
- **Discarded**: regex-based whitespace stripping of the final text (unsafe inside strings); dropping the
  braces of one-statement bodies (small gain, risk with `else`).

### D-099 — Renaming of local identifiers (`--minify`)

- **Decision**: `src/codegen/minify-names.js` renames, on the JavaScript IR just before printing, the
  parameters, `var`/`let`/`const` variables, function and class declarations and the names of function and
  class expressions. Scopes are per function (block-scoped `let`/`const` are treated as function-wide, which
  keeps every reference consistent). A binding gets the shortest name that is not reserved, not a global
  the subtree refers to, and not the (new) name of an outer binding that the subtree uses; the most used
  bindings get the shortest names. Property names, object keys, method names and labels are never renamed.
  Program-level (global) declarations are not renamed, so the future bundler can export by name (D-014).
- **Inline JavaScript and helpers (D-026)**: `Raw` and `RawStatement` text is scanned for identifier-like
  words; each word counts as a reference, and a binding it names is frozen. `__js__` operands are the
  parameters `$0…` of an isolated function, so they stay, as the decision of D-026 anticipated.
- **Reason**: needs no knowledge of the C++ program and is verified by running the whole runtime test suite
  with renaming forced on (all behaviour tests passed; only tests matching pretty-printed text failed).
- **Discarded**: renaming properties (unsafe with `__js__` and extern "JS" objects); per-block scopes
  (more bookkeeping, little gain).

### D-100 — No in-house JavaScript parser for `__js__` code

- **Decision (owner, 2026-12-25)**: the optional syntax check of `__js__` code with an in-house JavaScript
  parser (left as "later" in D-026) will not be implemented. `__js__` text is still passed through verbatim;
  a syntax error in it shows up when the generated JavaScript is loaded.
- **Reason**: owner choice; the cost of a JavaScript parser is not justified by the benefit.
- **Effect**: the item leaves the roadmap count (130 items instead of 131); D-026 stays valid otherwise.

### D-101 — Bundler: linking across units, emitting each entity once, exports

- **Decision**: `src/bundler/link.js` runs between parsing and code generation (not with `--check`).
  - *Entities*: functions and variables with a link key (qualified name + signature; the bare name with
    C linkage). Templates, local entities and `extern "JS"` take no part.
  - *Errors*: `multiple definition of 'f(int)'` (non-inline function or variable defined in two units, with
    a note on the first), `undefined reference to 'f(int)'` (a function or variable that code uses with no
    definition in any unit; at the first use per unit), and `conflicting types for 'f' with C linkage`
    (D-068 across units; also a C name that is a function in one unit and a variable in another).
  - *Naming*: a function name that has several signatures in the whole program is suffixed by signature in
    every unit (so `int f(int)` declared in one unit and defined next to `f(double)` in another still link);
    entities of internal linkage (`static`, anonymous namespace, namespace-scope `const`) that several units
    declare under one name get a per-unit suffix (`$u0`, `$u1`).
  - *Emission once*: `Lowering.once(key)` skips a class, method, function, static member or global that was
    already emitted by an earlier unit (a shared header is lowered once; ES6 would otherwise redeclare the
    class).
  - *Exports (D-014)*: `extern "C"` functions and variables defined in the program are published by
    `$exportValue` (functions) and `$exportVar` (variables, as live getter/setter properties) on `exports`
    (Node.js default), on the global object (`globalThis`, else `window`, `self`, `global`; browser default),
    or both (mixed default; `--exports`). Names are never touched by the minifier (they are string keys).
- **Reason**: units are analysed with separate global namespaces, so the same entity exists as several
  declaration objects; keys let the linker and the code generator treat them as one.
- **Limits**: an anonymous namespace's members of the same name in two units share a JavaScript namespace
  object name; inline functions declared but never defined are not diagnosed; the use scan covers the code of
  the units, not the bodies of template instantiations.
- **Discarded**: merging the units' ASTs (rewrites `previous` chains, high risk for the existing lowering);
  a dedicated linker output format (the bundle is one IIFE, D-005).

### D-102 — Standard library: transpiled C++ headers and dead-code elimination

- **Decision (owner, 2026-12-25)**: the standard library is written in **C++** under `include/` (the system
  include directory of the preprocessor) and transpiled together with the program, like any other source;
  only primitives go through `extern "JS"` (`Math`) and `__js__` (`%`, `parseInt`, ...). `std::string` is a
  C++ class that holds a JavaScript string (D-044), not a bare JS string.
  - *Naming*: the JavaScript globals used are declared inside `namespace std { namespace __js { extern "JS" ...` so
    that they do not pollute the user's namespaces; the integral overloads of `<cmath>` are templates guarded by
    `enable_if<is_integral<T>>`.
  - *Dead-code elimination* (`src/codegen/shake.js`, `lower-shake.js`): lowering marks (`std: true`) the
    statements generated for declarations that come from the system include directory. After lowering,
    `emit.js` keeps the user's code, statements with side effects, the exports and the entry point as roots and
    drops every other marked statement that nothing kept refers to. References are found by name: dotted
    paths (`std.sqrt$double`), property names (members and virtual functions may be called through any object)
    and the words of inline JavaScript. Members of ES5 prototypes and of ES6 class bodies of library classes are
    kept only when their name is used. The runtime helpers are decided after the analysis, from the names that
    the kept code and the helpers themselves use (so `$fround` is absent when no `float` function is kept).
  - The user's own code is never dropped (the output of a program still contains all its functions).
- **Reason**: C++ headers exercise the transpiler on real template code and need no special support in the code
  generator; DCE keeps `#include <cmath>` from costing more than the functions used.
- **Discarded**: header-only declarations with hand-written JavaScript (typed templates would need special
  treatment); a bare JS string for `std::string` (no writable `operator[]`, no references to characters; owner's
  choice of the class over a JS string); dropping unused user code too (surprising in pretty output).

### D-103 — Front-end additions needed by the library

- `template<class T, T v>`: the type of a non-type template parameter may be an earlier type parameter
  (`Parser._valueParameter` converts the argument to the type given for `T`).
- *Argument-dependent lookup* for unqualified calls (`f(x)` finds `n::f` when `x` has a type from `n`; an
  undeclared name is an error only when ADL finds nothing) and for operators; function templates take part
  (with deduction). Associated namespaces include those of the base classes and of the template arguments.
- `extern "JS"` names declared inside a C++ namespace use the foreign name only (`std.__js.Math` is `Math`).

### D-104 — Library: strings, console output, variadic functions

- **`std::string`** is `basic_string<CharT>`: a class whose only data is `d`, a JavaScript string held in a
  `void *` field (so that copying the field copies the string and no conversion happens). Every operation is a
  short `__js__` fragment. Characters are reached through pointers whose container is the string object
  (`new $Ptr(this, i)`): the `$Ptr` helper calls the container's `__cget(i)` / `__cset(i, c)` when it has them,
  so `s[i] = 'x'`, `&s[i]`, `begin()`/`end()` and range-based `for` work with real references and iterators;
  a write rebuilds the string (O(n)). `c_str()` is a `$Ptr` over the JS string itself (a read-only
  `const char *`). `at()` does not throw (no exceptions yet).
- **Variadic functions**: a function with `...` declares `var __va = Array.prototype.slice.call(arguments, n)`;
  `<cstdarg>` defines `va_list` (an array and an index), `va_start` as `ap.__start(__va)` (`__va` is an
  `extern "JS"` variable) and `va_arg(ap, T)` as `std::__va_next<T>(ap)`. 64-bit integer arguments are not
  supported by `va_arg`.
- **Console output** (`<cstdio>`): `std::__io::emit/write`: `process.stdout.write` / `process.stderr.write`
  when there is a Node.js process, else text cut into lines for `console.log` / `console.error`.
  `printf`-style formatting is one JavaScript function (`__io::format`) shared by `printf`, `fprintf`,
  `sprintf`, `snprintf` and the number output of streams (so `cout << 1.5` and `printf("%g")` agree).
- **Streams**: `ostream` is one class over either a console descriptor or an accumulated JS string (the base of
  the string streams); formatting state is in `ios_base`; manipulators are ordinary functions (the address of an
  overloaded function is resolved against the parameter type). `cout`, `cerr`, `clog` are globals of `<iostream>`;
  library globals may be defined in every unit (the linker accepts them, one is emitted).
- Front-end fixes: `extern int c; int c = 5;` no longer makes `c` ambiguous; in operator overload resolution a
  non-template function beats a template specialization with equal conversions; static `const` members with an
  in-class initializer need no definition at link time.

### D-105 — Library: vector, algorithms, initializer lists; template fixes

- **`std::vector<T>`** holds a JavaScript array `a` in a `void *` field. Elements are built on the heap with `new T(...)`
  and the object is stored (so the element's own destructor, not a temporary's, runs when it is removed); scalars are
  stored by value. `T *` is the iterator and the pointer type: `begin()` is `new $Ptr(a, 0)`, element access
  returns `*new $Ptr(a, i)`, so references and iterators are real. Removing elements calls `$dtor` of each
  (`__destroy`). Insert/erase use `Array.prototype.splice`.
- **`std::initializer_list<E>`** is an ordinary class (`const E *` and a count). Sema (`_initializerListConstruct`,
  `sema-special.js`) implements C++11 13.3.1.7: list-initialization of a class that has a constructor taking
  `initializer_list<X>` first builds `initializer_list<X>(array, n)` over a temporary array (elements converted and
  checked for narrowing) and picks among those constructors; otherwise the normal rules apply.
- **`<algorithm>`**: generic C++ over iterators; `sort` is a stable merge sort with insertion sort below 17 elements (the
  order of equal elements is unspecified in C++); `nth_element`/`partial_sort` sort everything.
- **Fixes found on the way**: (1) the template-id cache was keyed without the instantiation inside class scopes,
  so `typename A<T>::type` of a second instantiation reused the first (this also broke SFINAE with
  `enable_if<!is_integral<T>::value>` and member templates overloaded by return type); (2) member operator templates
  (`template<class A> bool operator()(A)`) are candidates; (3) a user-declared `operator=` is recognized as a copy
  assignment when an enclosing class gets its implicit assignment (`methodKind` was missing); (4) the constructors,
  assignment operators and destructors of subobject classes that come from templates are generated when the
  enclosing class gets implicit special members and when a user-defined conversion uses them.

### D-106 — Library: input streams, string streams, ordered containers; nested class fixes

`<istream>` (`cin`, `operator>>`, `get`, `getline`, `ignore`, `peek`, `read`, `ws`) reads stdin once with
`require('fs').readFileSync(0)` (node platform) into the stream buffer; `ios_base` now holds `__fd`, `__buf`,
`__pos` and is a virtual base of `ostream`/`istream`, so `iostream`, `stringstream` work. `<sstream>` has
`istringstream`, `ostringstream`, `stringstream`. `<map>`/`<set>` (and multi variants) sit on `<__tree>`, an AVL tree
with parent links (`erase` and iterators stay valid as in the standard); alternative discarded: red-black tree
(more code, no benefit here). Core fixes found by these headers: (1) a nested class was never added to the
`members` of its enclosing class, so it was never lowered (parse-class now records it); (2) the `once` keys of
classes, methods and statics used only the nested class name, so `set<int>::KeyOf` and `multiset<int>::KeyOf` collided
(`_recordPath`); (3) user-defined conversions also consider constructor templates (`pair<A,B>` to `pair<const A,B>`).
Tests compare against output recorded from g++ (`test/stdlib/cases/`).

### D-107 — Library: sequence containers and adapters

`<array>` is an aggregate over `T __e[N]`; `<list>` a doubly linked list (iterators keep the tail to support `--end()`;
`sort` is a stable insertion sort, O(n^2)); `<deque>` wraps a `vector` (`push_front` is O(n)) — alternative discarded:
a ring buffer, because element pointers of `vector` are `$Ptr` into one JS array and the wrapper reuses them for free;
`<stack>`, `<queue>`, `priority_queue` are adapters; `make/push/pop/sort_heap`, `is_heap` are in `<algorithm>`.

### D-108 — Library: hash containers and smart pointers

`<__hashtable>`: separate chaining plus a doubly linked list of nodes in insertion order, so iteration is
insertion-ordered (the standard leaves the order unspecified; tests therefore only compare order-independent
results). `std::hash` is in `<functional>` (integers, pointers, floating point) and, for `string`, in `<string>`
(djb2 over char codes). `<memory>` has `unique_ptr` (move only), `shared_ptr`/`weak_ptr` with a virtual control
block (`__ctrl`), `make_unique`, `make_shared`; no custom deleter for `shared_ptr`, no `enable_shared_from_this`,
no array forms. `shared_ptr` exposes `p`/`c` publicly because `friend class weak_ptr<T>;` is not parsed yet.

### D-109 — Library: std::function; front-end fixes it needed

`function<R(A...)>` is a partial specialization with a virtual `base`/`holder<F>` pair (type erasure, copy via
`clone`). Front-end: (1) `matchExact` binds a trailing pack placeholder of a function-type pattern to the remaining
parameters (`R(A...)`); (2) assignment to a class object also considers member `operator=` templates;
(3) `static_cast`, C-style and functional casts try explicit constructors and conversion functions (direct-init);
(4) two user-defined conversions through the same function are ranked by reference binding (rvalue reference wins
over lvalue reference for the prvalue result), which fixes `v.push_back(lambda)` ambiguity.

### D-110 — Library: tuple and bind; variadic template fixes

`tuple<H, R...>` stores `head` and a `tuple<R...>` tail; `get<I>` goes through `__tget<I>`; the default constructor is
a constructor template (`template<class D = void> tuple()`) so that tuples of references can be built without it
(implicit special members of subobjects force the definition of their user constructors). `bind` is not variadic:
`__bind1..3` (up to three bound arguments) with call operators of arity 0..3 (forwarding references); results are
computed with a trailing `decltype`. `placeholders::_1.._3`. Alternative discarded: a general index-sequence
implementation (needs `integer_sequence`-style expansion in the front-end). Front-end fixes: `X<T...>` as a nested
pattern argument (`matchArgumentLists`, `_matchSpecialization`, `_containsPlaceholder` understand pack arguments);
a value pattern is compared with a dependent value safely; `E<N>::member` inside `E` through the injected class
name; `_conversionFunctions` tolerates records without members.

### D-111 — Library: ratio, chrono, random

`ratio<N, D>` uses 32-bit `long` for N and D (a `static const long long` computed from template recursion was not
constant-folded on the targets; 32 bits cover every standard ratio up to `nano`/`mega`). `chrono::duration` converts
through `long double`; `system_clock` counts microseconds from `Date.now()`, `steady_clock` nanoseconds from
`performance.now()` or `process.hrtime`. `mt19937` is exact (same sequence as g++), `uniform_int_distribution` uses
Lemire's method as libstdc++ does, `uniform_real_distribution` follows `generate_canonical` with two draws, so seeded
output matches g++; `normal_distribution` is the polar method (does not match libstdc++ bit for bit), `random_device`
uses `Math.random`. Front-end: `(T(args) == x)` is no longer taken for a C-style cast (`_startsFunctionalCast`);
constructor names carry the signature suffix when the class has constructor templates (specializations collided with
`$init`). Open: static const `long long` members of templates computed from other templates are not folded.

### D-112 — Exceptions (owner decision: add them now)

`throw v` lowers to `$throw(v, [type names])`: the static type and all base class names of the thrown object; a
lvalue of class type is copied. `try`/`catch` lowers to one JavaScript `catch ($eN)` with an `if` chain on
`$catches($eN, 'type')`; a handler without match rethrows, `catch (...)` takes everything (also foreign JS errors),
`throw;` rethrows `$eN`. The handler variable is copy-initialized from a `CatchValueExpr` (`$eN.v`), so by-value,
by-reference and `const T&` handlers use the normal conversion code. Unwinding needs no new code: block-scoped
objects already had `try/finally` destructor calls (they are what runs the destructors while an exception travels).
An exception that nobody catches ends the program: `main` is wrapped by `$run`, which prints
`terminate called after throwing an instance of 'T'` and returns 134 (only when the program throws).
Handler matching is by type name: a pointer to a derived class does not match a handler for a pointer to its base.
`<exception>`/`<stdexcept>` follow the standard names; `at()` of vector, string, array, map, unordered_map, deque
throws `out_of_range` with libstdc++'s messages (the headers include `<stdexcept>`; `<string>` includes it at its end,
so the include cycle works with `#pragma once`). Discarded: a thrown-object wrapper class hierarchy at run time
(`instanceof`) — class names are not unique after minification and templates, strings are.
Bug found on the way (pre-existing): `basic_string::__cget`/`__cset` are called by the `$Ptr` helper only, so
nothing generated them and string element reads through pointers returned 0 and writes did nothing; the
expectation of the `<string>` test (123657) had been wrong for that reason (g++ gives 173657).

### D-113 — Separate standard library (`--std-out`) and embedded one (`--embed-std`) (owner decision)
Owner decision: embedded (`--embed-std`) keeps dead-code elimination per program; separate (`--std-out`, the default
next to the output) gives a COMPLETE library file with no elimination, registering `cpp2jsStd` (D-019). Template
instantiations the program needs stay in the program bundle.
Design: lib mode compiles a synthetic unit that includes every public header of `include/` (names not starting
with `_`) and registers `$global.cpp2jsStd = {g: top-level names, h: helper names}` (also `module.exports`).
Program mode drops std statements whose printed text equals a lib statement (their keys go to `std.provided`, so
members of provided classes are still kept by `shake(..., provided)`), binds helpers and `std` from `cpp2jsStd`
(`require` fallback on node/mixed) and forces `$atexit`/`$runExit`. ES6 classes whose text differs stay the lib's
and extra members are attached as `X.prototype.m = ...`. To make the two outputs agree: fixed name seed
(`0x5eed1b`), stable hashed opaque member names (`NameTable` `stable`), std scalar globals/statics always boxed.
Old `.h` headers (`ctype.h`, `math.h`, ...) became one-line wrappers of the C++ headers (duplicates caused
redefinitions). Fixed on the way: `istream >>` crashed on a failed token (`!t` on a JS null) and did not read hex
digits without `0x` with `std::hex`. The minimal-program fixture now passes `--embed-std` (default writes stdlib.js).
Limits: the library is tied to the headers of this cpp2js version; std scalar variables are boxed; a program must
load the library before itself. Discarded: sharing a pre-shaken library (breaks per-program DCE, rejected by owner).

### D-114 — `<js>`: `js::value` first (implements part of D-025)
`include/js` defines `js::value`, a class that holds any JavaScript value in a `void *` member and works only through
`__js__` fragments: constructors from bool/int/double/strings, `null/object/array/global/require` factories,
`get/set/[]/push/length`, `call(name, up to 3 args)`, `operator()` (up to 3 args), `construct`, type tests, conversions
(`to_int/to_double/to_bool/to_string`). Notes: a `const char *` operand of `__js__` arrives as a native JS string;
`__js__<std::string>` returns a raw string, so the result is wrapped as `std::string(__js__<const char *>(...))`.
Still to do: `js::object`, `js::array<T>`, `js::function<R(Args...)>` (C++ callables as JS callbacks), more than 3 args.
Only `<string>` is included; `<es5>/<es6>/<node/*>` will include `<js>` and the platform/target checks (D-025).

### D-115 — `js::function<R(A...)>` and two fixes found on the way (implements part of D-025)
`js::function<R(A...)>` holds a JS function in a `js::value`. Calling it packs the arguments in a JS array
(`__fill`), applies it and converts the result with `__conv<R>` (void, bool, int, unsigned, double, std::string,
js::value). Built from a C++ callable (lambda, function pointer, functor), it keeps a `std::function` and creates
a JS closure that calls a static trampoline (`__tramp`) which reads up to three arguments (`__run`, `__arg`).
Limits: at most three arguments in callbacks; callbacks cannot return `js::value` objects raw; the kept
`std::function` is never freed (garbage collector). `js::function` from a JS function: `explicit function(value)`.
Fixes: (1) the once-keys of class generation ignored namespaces, so `js::function<T>` was silently dropped when
`std::function<T>` existed (`_recordPath` now includes the namespaces); (2) taking `&Class::staticMember` did not
request the definition of members of class template instances (`_addressOf` calls `requireDefinition`).

### D-116 — `js::object`, `js::array<T>`; variadic `call`/`operator()`/`construct`
`js::object` (derived from `value`): dictionary view with `o["name"]`, `remove`, `keys`, `size`. `js::array<T>` (derived
from `value`): typed view of a JS array — `size/empty/[]/at/push_back/pop_back/set/clear/resize/slice/concat/reverse/
index_of/join/for_each/to_vector`; `T` is anything `__conv<T>` supports (numbers, bool, std::string, `value`, `object`).
`value::call`, `operator()` and `construct` are now variadic templates (arguments packed with `__fill`), so the
three-argument limit applies only to callbacks of `js::function` (D-115). Transpiler gap found: a qualified call of an
operator function (`value::operator[](i)`) is not parsed; the header uses a helper `__item(i)`. Open: `<js>` is
complete for the planned scope; the callback limit and that parser gap remain.

### D-117 — `<es5>`: typed DOM of ES5 browsers (implements part of D-025)
`include/es5`, namespace `dom::`. Every class derives from `js::value` (so the dynamic API still works):
`EventTarget`, `Event`, `Node`, `Element` (with form-control properties), `CSSStyleDeclaration`, `Document`, `Storage`,
`Location`, `XMLHttpRequest`, `Console`, `Window`; globals `dom::window()/document()/console()`. Properties: `x.name()`
reads, `x.name(v)` writes (C++ has no properties). Callbacks are `js::function` (`EventHandler`, `Callback`), so
lambdas work as listeners and timers. The check is a preprocessor `#error` on the predefined
`__CPP2JS_PLATFORM_*__` macros (browser or mixed only); `es6` will check the target the same way.
Binding headers (`js`, `es5`, `es6`, `node`) are NOT part of the separate standard library (`--std-out`): they depend on
the platform and are compiled into the program. Class conversions use the generic `js::__conv<T>` (`T(value)`).
Transpiler fixes on the way: a qualified base class in a mem-initializer (`: js::value(v)`) is now accepted (the last
identifier names a direct base). Limits: DOM subset only (no canvas, forms API, classList, fetch), `null` results are
tested with `is_null()`, no inheritance checks between DOM classes (`Element` is not narrowed from `Node`).

### D-118 — Binding packages: `<es6>`, `<node/*>`, `<electron/*>`, modular and movable (owner request)
Owner request: Electron APIs too, in a way that lets them move to a separate repository later, and `es5`, `es6`, `node`
modular and easy to move as well.
Decision: every host API lives in a **binding package** `bindings/<name>/` with `include/` (the headers), `test/`
(its own tests, run by `test/run.js` through `test/support/bindings.js`) and a README. Packages: `es5`, `es6`, `node`,
`electron`; the base types `<js>` stay in the core `include/`. `bindings/README.md` documents the layout and rules.
- Search: every `bindings/*/include` is a system include directory by default (`defaultSystemIncludePaths`); other
  packages (another repository, an npm install) are added with the new `--isystem <dir>` flag, so their code is
  treated like the shipped headers (dead-code elimination, no warnings). Plain `-I` works too but treats them as user code.
- A package depends only on `<js>` and the C++ library, and on other packages by `#include` (`<es6>` includes `<es5>`).
  It checks its own requirements with `#error` on the predefined macros (`__CPP2JS_TARGET_*__`, `__CPP2JS_PLATFORM_*__`):
  `<es5>` browser/mixed; `<es6>` also target es6; `<node/*>` node/mixed; `<electron/main>` node/mixed;
  `<electron/renderer>` mixed.
- The shared standard library (`--std-out`) contains only the core `include/` minus `<js>`; packages always compile into
  the program.
- `<es6>`: `fetch`/`Response`, `requestAnimationFrame`, `ClassList`, `matches/closest/remove/append/dataset` as free
  functions (the `<es5>` classes stay closed). `js::promise<T>` (`then/done/fail/always/resolve/reject`) is in `<js>`
  because Node and Electron use it too. `<node/*>`: `fs`, `path`, `os`, `process`, `child_process` (`node::<module>`).
  `<electron/main>`: `app`, `BrowserWindow`, `WebContents`, `ipcMain`, `dialog`, `shell`, `clipboard`;
  `<electron/renderer>`: `ipcRenderer`.
- `js::function` callbacks may now return `js::value` and its subclasses (the closure unwraps them).
Discarded: keeping all bindings in `include/` (hard to move); a manifest file per package (the directory layout is
enough); a package manager in cpp2js (the `--isystem` flag is enough, npm can ship the directories).
Open: more Node modules (`http`, `crypto`, `events`, `stream`), more DOM (canvas, forms, `fetch` options), Electron
`Menu`/`Tray`/`contextBridge`; callbacks are limited to three arguments.

### D-119 — Binding packages as external libraries: `-L` and `-l` (owner request)
Owner request: the binding packages will live outside the project one day; they must join the compilation the way
external libraries do for a compiler, and `bindings/README.md` must explain this and the installation (nothing about it
in the main README while they are internal).
Decision: new options `-L <dir>` (library search path, repeatable, attachable `-Ldir`) and `-l <name>` (use a library,
repeatable, `-lname`). `src/libraries.js` resolves each name to an `include` directory looking for `name`,
`cpp2js-name` (and `@cpp2js/name` in `node_modules`) in: the `-L` directories, `CPP2JS_LIBRARY_PATH` (PATH-style),
`./node_modules`, then the shipped `bindings/`. Not found: error `cannot find library 'name'`. The directories join the
system include paths (like `--isystem`, D-118). The shipped packages stay automatic (no option needed) while they are
internal, and also work with `-l`. API: `options.libraries`, `options.libraryPaths`.
Discarded: requiring `-l` for the shipped packages (breaks existing programs and tests); a manifest or registry file;
loading library code at run time (the packages are headers only, so there is nothing to link).

### D-120 — The platform layer: `<__platform>` and per-platform helpers (implements D-013, D-015)
Everything that depends on where the program runs is now in one internal header, `include/__platform`
(`std::__platform`), selected at compile time from the predefined `__CPP2JS_PLATFORM_*__` macros, so only the code of the
chosen context is generated: `write(fd, text)` (console), `read_stdin()`, `exit(code)`, `terminate(message)`,
`wall_ms()`, `steady_ms()`.
- `node`: `process.stdout/stderr.write`, `require('fs').readFileSync(0)`, `process.exit`, `process.hrtime`.
- `browser`: `console.log/error` line by line (text after the last newline waits for the next write), the input is asked
  once with `prompt()` (a page has no standard input), `exit()` throws `Error('exit(N)')`, `performance.now`.
- `mixed`: checks at run time which objects exist (the only context where the generated code detects it).
`<cstdio>`, `<cstdlib>` (`exit`), `<chrono>`, `<exception>` (`terminate`) and `<istream>` (`cin`) use it instead of their
own `typeof process` checks. The helper `$run` (uncaught exception) is generated per platform too
(`helpers.setPlatform`). Tests: `test/stdlib/platform.test.js` runs one program on the three platforms with fake hosts and
checks that the code of the other contexts is absent.
Limit: the separate standard library file (`--std-out`) is built for the platform it was compiled with; a program must
use the same `--platform` (not checked yet). Bug found on the way: `cin >> string` at the end of the input produced
garbage (`__token` returned a null `void *`, not a JavaScript null).

### D-121 — Integer and memory-model helpers: audit against g++, three fixes
The roadmap items "Integer arithmetic helpers" and "Memory model helpers" were already implemented by the code generator
(`$imul`, the Int64 helper/BigInt, `$Ptr`, boxed variables, `$sub`, ...). They are now covered by two large programs
compared with g++ on ES5 and ES6: `test/stdlib/cases/arith.cpp` (every width, signed/unsigned, shifts, compound
assignments, conversions, promotions, 64-bit, fixed-width types) and `memory-model.cpp` (pointer arithmetic and
comparison, pointers to pointers, references, structs and nested arrays, linked lists, `new[]`/`delete[]`, strings,
unions, void pointers, function pointers, arrays of pointers).
Fixes found by them: (1) `printf("%lld")`, `%llu`, `%llx` and `cout << long long` lost precision above 2^53 (the value
went through a double); the 64-bit digits are now computed exactly; (2) arrays of class objects initialized with nested
braces (`P a[2] = {{1, 2}, {3, 4}}`) were rejected ("excess elements in scalar initializer"); (3) a failing `cin >> string`
(D-120).
Known limit (kept): a `T *` into a multi-dimensional array sees only its row (`&m[0][0]` then `p[5]` does not cross into
the next row), because rows are separate JavaScript arrays. Discarded: a flat storage for multi-dimensional arrays (it would
slow every access for a rare idiom).

### D-122 — The program checks the platform and target of its `--std-out` library (closes the limit of D-120)
The library registers `cpp2jsStd.p = 'platform/target'`; the program compares it with its own at start-up and throws
`cpp2js: the standard library was built for (platform/target) X, but this program is Y`. Discarded: a compile-time check
(the library is a separate file the compiler may not see).

### D-123 — `<string_view>` and `<fstream>`; the remote moved to `adrianptr/cpp2js`
- `<string_view>`: `basic_string_view<CharT>` holds the selected text as a string (JavaScript strings are immutable, so
  it is cheap) and delegates to `basic_string`; it does not see later changes of the original. Full read API of C++17/20
  (`substr` throws `out_of_range`, `find*`, `compare`, `starts_with/ends_with`, `copy`, comparisons, `<<`, `hash`),
  `std::string(view)` through an explicit conversion function `str()`/`operator string`, `string += view`.
  The C++ rule that makes `std::string(view)` work is now in the compiler: in direct-initialization an explicit
  conversion function of the argument is a candidate (`construct` in `sema-special.js`). `string::substr` now throws
  `out_of_range` when `pos > size()`.
- `<fstream>`: `ifstream`, `ofstream`, `fstream` over Node's `fs`: the file is read whole on `open` and written whole on
  `flush`/`close`/destruction (append mode appends), `is_open`, `fail` state when the file does not exist, `std::ios::in/
  out/app/trunc`. Needs `--platform node` or `mixed`; on `browser` the header is an `#error` and the browser build of the
  shared library (`--std-out`) leaves it out. Limit: a stream is not a live view of the file (other writers are not seen
  while it is open); `fstream` has one buffer and `seekg` for reading back after writing.
- Origin: GitHub moved the repository; `origin` is now `git@github.com:adrianptr/cpp2js.git` (owner confirmed). The URLs in
  `package.json` and `README.md` still say `aptecstudio/cpp2js` (to update when the owner wants).

### D-124 — `<cassert>`, `<optional>`, `<bitset>`; front-end fixes they needed
- `<cassert>`: a false `assert` prints `file:line: function: Assertion `e' failed.` and calls `abort()` (status 134).
  The function is `__func__`, not g++'s full signature. Unlike a native program, output already written to stdout is
  not lost on `abort`.
- `<optional>`: the value is a heap object, so `T` needs no default constructor (in-place storage was discarded).
- `<bitset>`: 32-bit words.
- Front end: `T(literal)` / `T{` never starts a parameter list (`B b(S("a"));`); a class prvalue can be assigned to
  (proxy references); a user conversion through the same function is ranked by its second standard conversion;
  in partial ordering a parameter without template parameters is not deduced from a dependent one; `__func__` and
  `__FUNCTION__`; no `-Wunused-value` for `void` conditionals; a failed functional-cast argument no longer crashes.

### D-125 — `<variant>`, `<ctime>`, `<regex>`; front-end features they needed
- `<variant>`: the value is a heap object of its alternative (a union in linear storage was discarded: the memory model
  has none). The converting constructor uses real overload resolution over one `__select` overload per alternative.
  `visit` takes one variant only; `std::visit` over several is not provided yet.
- `<ctime>` (and `<time.h>`): over `Date`; `time_t` is 64-bit; `clock` measures elapsed, not processor, time.
- `<regex>`: over `RegExp`, ECMAScript grammar only (POSIX classes are translated); `match_results` is one class
  (`smatch`, `cmatch`), without `sub_match` iterators; `sregex_iterator` copies the text; no `sregex_token_iterator`.
- Front end: `using Base::member;` in classes (not inheriting constructors); qualified templates (`std::enable_if<`) in
  template default arguments; a substitution failure there removes the candidate silently; unqualified `X<a>::value`
  no longer depends on the declaration order; function templates differing only in the kind of their parameters are
  distinct, and explicit arguments of the wrong kind discard a candidate; a user conversion can deduce templates whose
  default arguments need conversions.

### D-126 — Threads are cooperative (owner decision)
`<thread>`, `<mutex>` and `<condition_variable>` will run all threads on one JavaScript flow, switching at blocking
points (`join`, `lock`, `wait`, `sleep_for`). Discarded: Web Workers / `worker_threads` as `std::thread` (no shared
heap: a program would compile and give wrong results; sharing needs a `SharedArrayBuffer` memory model, ES2017, against
D-078 and D-020); running the function inside the constructor of `std::thread` (programs that wait for each other fail);
a compile error. Workers may later be offered as a message-passing binding.

### D-127 — How cooperative threads are implemented (implements D-126)
- A program is rewritten only when it can block (the library calls `__cpp2js_park`); other output is unchanged.
- `src/codegen/coroutines.js` works on the JavaScript tree after lowering and shaking: **every** call becomes a
  delegation and every function with one becomes a coroutine (a call-graph analysis was discarded: virtual calls,
  function pointers and `std::function` hide the callee). ES6 uses `function*`/`yield*`; ES5 a state machine written by
  the same pass (ES6-only threads were discarded, D-020). The machine's own variables are `$co_*`.
- Constructor functions of classes, `__cget`/`__cset`, `__js__` fragments and element factories (`$array`) stay plain.
- The scheduler (`threads-runtime.js`) is round-robin; a new thread runs at once until it blocks. A round without
  progress and without sleepers is a deadlock: message and status 134. Sleeping busy-waits.
- Code that the runtime or JavaScript calls directly cannot block (static initializers, constructors and destructors
  of array elements, JavaScript callbacks): it stops with an error. A spin loop without a blocking call never yields.
- `<thread>` passes member functions to `std::bind` through a wrapper (`std::bind` itself does not take pointers to
  members yet) with at most two parameters.
- Threaded programs need the embedded standard library and cannot export functions. The separate library leaves
  `<thread>`, `<mutex>` and `<condition_variable>` out.
- `std::vector` destroys its elements through the `$destroyRange` helper (a `__js__` fragment cannot run coroutines).
- Front end: deduction and partial ordering see pointers to members; a parenthesis inside template arguments is not the
  parameter list of a function template; `T([...]...)` is an initializer, not a parameter; `decltype(` never is a
  construction.

### D-128 — Example pages and their tests (implements D-072)

- Each page has the sections `C++`, `Input` (optional), `Command`, `Generated JavaScript` (or `... (excerpt)`),
  `Output`, `What changes in translation`. The command line of the page gives the shown target and `--embed-std`.
- `test/examples/examples.test.js` compiles every program for both targets, compares what it prints with `Output`, and
  compares the JavaScript blocks with the compiler output of the shown target. `UPDATE_EXAMPLES=1` rewrites the blocks.
- Long outputs are shown as excerpts (whole blocks found by their first line): the full output is mostly template
  instantiations of the library. Discarded: committing the `.cpp` and `.js` files next to the pages (two copies of the
  same text to keep equal).

### D-129 — Defects exposed by the examples, and how they were fixed

- The separate library boxed `extern "JS"` globals like its own (D-113), so `va_start` received only the first extra
  argument and `printf` printed wrong values in the default output mode. JavaScript-linkage variables are never boxed.
- A braced list as a function argument is a list-initialization of the parameter (`ListInit` conversion step).
- Array cv-qualifiers are the elements' ones in reference binding and in `addQualifiers` (`const int (&)[6]`).
- Replaying a default template argument ignores a `>>` half consumed where the template was named.
- A conversion function returning a reference binds an lvalue reference (needed by `std::reference_wrapper`,
  `std::ref`, `std::cref`; no call operator on the wrapper yet).
- `sort`, `remove`, `unique` move elements instead of copying them (move-only types).
- `<cstring>` has `strtok`, `strspn`, `strcspn`, `strpbrk`.
- An `extern "JS"` function cannot return `std::string` (compile error): a JavaScript string is not that object, and the
  program crashed at run time. Discarded for now: converting the result implicitly.

### D-130 — User documentation of flags, C++ support and limits

- **Status**: Accepted (owner request, 2026-12-25: usage guide for the flags and documentation of the subset).
- The flag guide is the "Usage" section of `README.md`; the C++ subset and its limits are `docs/cpp-support.md`,
  shipped in the npm package. **Discarded**: everything in the README (too long to scan).
- Every limit listed was reproduced with a probe program compared with `g++ -std=c++11`. The page starts with the
  differences that produce no diagnostic, because they matter most to a user.
- A feature that starts working, or a new limit, must be updated in `docs/cpp-support.md` in the same commit.
- An output file that cannot be written is now a one-line `cannot write` error with exit code 1, not a Node.js
  stack trace. Missing directories are not created (as with C++ compilers).

### D-131 — Bit-fields, parameters of `main`, 64-bit `va_arg`

- **Status**: Accepted (owner request, 2026-12-25).
- Bit-fields are truncated where a member is stored (assignment, `++`/`--`, member initializers, aggregate
  initialization); reads are unchanged. An enumeration without negative enumerators is unsigned, as with GCC.
  **Discarded**: accessor properties on the class (slower, less readable output). Known gap: a bit-field chosen by
  a conditional or comma expression used as the target of an assignment is not truncated.
- `main(argc, argv)` is started through the `$argmain` helper; each argument is a mutable NUL-terminated array of
  UTF-16 units, like other runtime strings. `argv[0]` is the script path on Node.js; a browser gets one empty
  argument. Other parameter lists are errors; `envp` is not supported.
- `va_arg` of a 64-bit integer printed 0 (ES5) or threw (ES6): `$tolong` and `$tobig` now hand over a value that
  is already 64-bit.

### D-132 — `v...` functions of `<cstdio>`; declarations lost by `extern "C"` and by class definitions with declarators

- **Status**: Accepted (owner request for `vprintf`, 2026-12-25; the two fixes are defects found the same day).
- `vprintf`, `vfprintf`, `vsprintf`, `vsnprintf` print the arguments the `va_list` has not read yet; the variadic
  functions are written over them.
- The single-declaration form `extern "C" int f() {...}` marked the declarations of the body `extern`, and their
  definitions vanished from the output. The implied `extern` no longer reaches function bodies.
- `struct S {...} s;` and `typedef struct {...} P;` generated no class: the parser now keeps the class in the
  declaration list.
- **Lesson**: these are basic constructs that no test covered; the examples and unit tests do not show that the
  language core is complete.

### D-133 — The core gaps closed before the bindings

- **Status**: Accepted (owner, 2026-12-25, poll: fix the whole list, then a test campaign against g++).
- **`dynamic_cast`**: `$dynobj` climbs `$outer` to the complete object and searches it and its `$sb$`/`$vb$`
  subobjects for the one instance of the class; virtual bases now get `$outer` too. **Discarded**: type tables
  built at compile time (the object graph already holds the information).
- **Memory** (`<cstdlib>`): a cast of `malloc`/`calloc` to `T *` is compiled as an array of `sizeof`-many `T`;
  untyped blocks are character arrays that grow when written, so `realloc` returns its argument. **Discarded**:
  byte-addressed memory with typed views (every pointer access would change).
- **`scanf` family**: one JavaScript scanner; `std::cin` and `scanf` share the text and position of the standard
  input (`__platform::stdin_text`, `stdin_pos`).
- **`constexpr`**: the constant evaluator runs a call by evaluating the single `return` of C++11 with the
  parameters bound; a template body is instantiated at once when needed.
- **Inheriting constructors** are synthesized as constructors that pass their parameters on, when the class is
  complete. **`std::tie`/`std::bind`**: element-wise tuple assignment; member functions are wrapped in `__memfn`.
- Compiler faults found on the way: member overload resolution ignored the non-template and more-specialized
  rules; partial specializations on `T C::*` never matched; a program whose only pointer was null missed `$nil`.

### D-134 — First test campaign against g++

- **Status**: Accepted (part of the plan the owner chose for D-133).
- **Method**: small programs compiled with `g++ -std=c++11` and with cpp2js (es5 and es6, Node); their outputs
  must be equal. Each fault found gets a test in `test/codegen/run.test.js`.
- **Braced lists with a deduced type** (`auto x = {a, b}`, `for (x : {a, b})`): the list becomes a
  `std::initializer_list<T>`, instantiated by the semantic analysis; range-for keeps it by value. **Discarded**:
  treating a braced range as a plain array (`auto l = {...}` would still need the class). Known limit: the backing
  array of such a list is never destroyed.
- **`__js__` operands**: a `char *` arrives as a JavaScript string, so templates that need the pointer itself
  (container insertion) pass it as `const void *`.
- **Other faults fixed**: partial ordering between variadic and non-variadic templates; `operator=(T)` by value
  is a copy assignment operator; arrays behind `initializer_list` arguments are destroyed; `%f` from 1e21 on;
  `std::make_tuple` decay; `numeric_limits::digits10`.
- **Second batch**: a virtual function called directly by a constructor or destructor is bound to their class
  (indirect calls still reach the derived class; **discarded**: swapping prototypes during construction, which
  costs every object). `<string>` brings in `<cctype>` and `<iterator>`, as programs expect from the usual library.
  Added the insert iterators, hinted `insert` and `eofbit` after `getline`.

### D-135 — Complete bindings, one package at a time

- **Status**: Accepted (owner, 2026-12-25, poll: all packages gradually, order chosen by the agent, complete
  coverage).
- **Order**: Node.js, then DOM ES5, ES6, Electron. **Reason**: Node.js can be run and measured locally.
- **Coverage is tested**: `bindings/node/test/coverage.test.js` keeps the export names of each finished module
  (Node.js 24) and requires a binding for each; names starting with `_` are internal and left out.
- **Shape**: typed functions and structs over `js::value`; strings are `const std::string &`; variadic JavaScript
  parameters are C++ variadic templates; variants of a module (`path.posix`, `path.win32`) are objects of one class.

### D-136 — Callback overloads and the `process` object

- **Status**: Accepted (agent, 2026-12-26, implements D-135).
- **`js::function` constructor is constrained** (SFINAE on calling `F` with the signature), so functions can be
  overloaded on their callbacks: `on()` takes listeners of zero to three `js::value` parameters. **Discarded**:
  one name per arity (`on1`, `on2`), an unconstrained `js::value` listener (every lambda would need a wrapper).
- **`<node/process>` includes `<node/events>`**; the streams are `stdoutStream()`, `stderrStream()`, `stdinStream()`
  because `stdout` is a macro of `<cstdio>`. Internal names of `process` are left out of the coverage list.
- **Parser**: a statement `T(...)` followed by `.` or `->` is an expression, never a declaration.
- **`<node/fs>`**: the three forms of the regular operations (sync, callback, promise) were written once by a
  throwaway script and are maintained by hand. **Discarded**: keeping a generator in the repository (the header is
  the source). `bindings/node/test/compile.test.js` calls every function and method of the headers, because code
  that no program calls is never translated.

### D-137 — Nothing runs outside a function

- **Status**: Accepted (owner, 2026-12-26, poll: as in C++, inside the start-up).
- **Requirement**: the JavaScript output must not execute code at the top level; everything starts from `main`.
  The C++ source already forbids statements outside functions. Initialization of globals stays allowed, as C++
  requires.
- **Implementation** (`assemble` in `src/codegen/emit.js`): initializers that run code, `atexit` registrations and
  `extern "C"` exports go into `$startup(main)`, which returns `main`; the entry point is `$startup(main)()`.
  Literal initializers stay as data. Built after the rewrite for threads, so `$startup` is not a coroutine. The
  separate standard library (`stdlib.js`) still initializes itself when loaded.
- **Discarded**: rejecting global initializers that call code (valid C++ would not compile).

### D-138 — The bindings use `extern "JS"`

- **Status**: Accepted (owner, 2026-12-26). Covers Node.js, Electron, `<es5>` and `<es6>`. Supersedes the way of
  writing bindings of D-117/D-118 (functions over `js::value`).
- **Plan**: extend `extern "JS"` (strings, classes, callbacks, conversions), then rewrite the bindings; the binding
  tests show that behaviour does not change.
- **Reason**: a binding becomes a declaration and the output a direct call.
- **Modules**: one variable per module, `$mod_<name>`, only when used, assigned by the start-up function (D-137).
  **Discarded**: naming it after the namespace (two namespaces `m` overwrote each other), `require` at each use.
- **Variables** of `extern "JS"` are converted when read and written, like parameters and results.
- **Lookup**: before `::` only namespaces, types and class templates are considered (C++11 3.4.3/1).
- **Conversions**: a class crosses the boundary through `__tojs()` / `__fromjs()`, so the compiler knows no library
  type; a class without them is passed as the generated code holds it. **Discarded**: type names built into the
  code generator. This supersedes the refusal of `std::string` results (D-082).
- **Faults found**: the arguments of foreign calls were evaluated twice; the name of a class did not hide a member
  of a base class inside it.
- **Classes** (2026-12-26, *superseded by D-140*): a variable of an `extern "JS"` class is a reference to the JavaScript object, used with
  `.`; copy and assignment copy the reference, there are no destructors. The code generator treats it as a scalar.
  Methods without a body are the object's own; methods with a body become functions `$js_Class_method`, called with
  the object as `this`. A member without an initializer gets `new C()` when the class declares a constructor without
  parameters. **Discarded**: pointer syntax (`Map *m`), which would change the code that uses the bindings.
- **Class-typed properties and variables** (`std::string name;`): read as `T::__fromjs(x)`, a constant temporary, so
  that modifying the copy is a compile error instead of being lost; assignment writes `value.__tojs()`.
- **Binding layout** (from `path` and `os`): C++ structs with `__tojs`/`__fromjs` first; then `extern "JS"` with the
  module namespace; then C++ inline wrappers where the public name is a function but JavaScript has a property
  (`sep()` over `__sep`), so that programs using the bindings do not change. Function templates declared in
  `extern "JS"` keep that linkage in their specializations. A C++ namespace reopened inside `extern "JS"` remembers
  the reopening (`jsReopening`) without becoming foreign itself. A namespace of JavaScript reopened by C++ code gets
  its object (`hasCpp`). Method bodies inside `extern "JS"` are C++.
- **Objects and `js::value`** (owner, 2026-12-26; the cast is now to a pointer, D-140): a JavaScript object converts to `js::value` implicitly, the other
  direction needs `static_cast<C>(value)`, unchecked. Implemented in `<js>`: a constructor template of `value`,
  enabled by the built-in operator `__js_handle(x)` (valid only for those objects), and the member
  `__holdsAnyValue` that allows the cast. **Discarded**: implicit both ways (a wrong value would pass silently),
  casts both ways (existing code would change).
- **DOM and Electron** (2026-12-26): their classes derive `js::reference` (in `<js>`), which keeps `get`, `set`,
  `call`, `is_null`, ... for what is not declared. The public API (`x.name()`, `x.name(v)`) is unchanged.
  **Discarded**: exposing properties as members (`e.innerHTML = s`), which would change every program. Properties that
  the browser may give as fractions are declared `double` and read as `int`, because reading a property converts
  nothing. A missing string (`getItem`, `getAttribute`) is now empty instead of `"null"`.
- **Compiler** (same work): a member of a JavaScript class may have the type of a JavaScript class that is still
  incomplete; its members take no part in the implicit copy and move; `C(value)` is `static_cast<C>(value)` when
  `C` declares no constructor (with one, it constructs: `Writable(options)` was cast by mistake at first); `*this`
  of a JavaScript class is the reference itself, so that a null one stays null.

### D-139 — Bindings expose methods, never data members

- **Status**: Accepted (owner, 2026-12-26). Applies to every binding, existing and future.
- **Rule**: a property is read with `x.name()` and written with `x.setName(v)` (owner, 2026-12-26; an earlier
  `x.name(v)` for writing is superseded). Names of several words are in camelCase (`pathName`, `hostName`,
  `homeDir`, `birthTimeMs`, `onReadyStateChange`); only accessors are renamed, functions and methods keep the
  names of JavaScript (`os::homedir()`, `getElementById`), as do acronyms (`pid`, `href`). **Discarded**: renaming
  every compound name (the documentation of Node.js and of the DOM would no longer apply). A result with a fixed shape (a JSON
  object) is a class with such methods, not a struct nor a `js::value`. Dictionaries with free keys (`env`,
  `parseEnv`, `querystring::parse`) stay `js::object`.
- **Shape**: a class of `extern "JS"` over the object itself; `ParsedPath` and `CpuUsage`, which are also arguments,
  are C++ classes with private fields, getters and setters. Supersedes the plain structs of D-135 and the member
  properties of `url` and `util`; `Report` keeps `setX(v)`.
- **Streams** (agent, 2026-12-26): `Duplex` derives `Readable` and repeats the writable members. **Discarded**:
  deriving `Readable` and `Writable`, whose common base would be ambiguous. Two compiler faults fixed with these
  modules: overloads of one name both static and not, and `T(x.f())` read as a parameter declaration.

### D-140 — Classes of JavaScript are used through pointers

- **Status**: Accepted (owner, 2026-12-26). Supersedes the "Classes" part of D-138 and the object syntax `x.name()`
  of D-139 (now `x->name()`; the naming rules stay).
- **Reason**: a JavaScript function returns a reference to an object, and a C++ pointer says so.
- **Pointers only**: no objects, `*p`, arrays of objects, arithmetic or unrelated casts, so a value never pretends to
  be copied. **Discarded**: allowing the object form too (two ways to write the same thing).
- **`delete`** runs the destructors with a body of the class and of its bases, by static type; the memory is
  JavaScript's. **Discarded**: making `delete` an error, or silently doing nothing.
- **No destructors in the bindings** (owner): resources are closed with their methods (`socket->destroy()`).
  **Discarded**: destructors that close them, since `delete` would have hidden effects.
- **Output** (*superseded by D-143*): a pointer of this kind is the object itself (no `Ref`); tests of truth are `!!p`, comparisons with null
  are `== null`, so `undefined` is null.
- **Not supported** (*superseded by D-141*): a C++ class cannot derive from a class of JavaScript.

### D-141 — C++ classes derive from classes of JavaScript

- **Status**: Accepted (owner, 2026-12-26).
- **Scope**: one base, not virtual; fields, constructors, destructors, virtual methods and further derivation. The
  objects are used through pointers, like all JavaScript objects (D-140).
- **Construction**: the constructor function of such a class only sets its fields; `$init` runs its body on the object
  returned by the constructor of the base, built with `$jsNew` (`Reflect.construct`). ES5-style functions are used in
  the ES6 output too. **Discarded**: emitting ES6 `class extends`, whose `super()` does not fit the constructors with
  separate overloads (`$init`, `$init$int`).
- **Prototype**: linked in the start-up function (`$jsExtends`), where the module of the base is loaded (D-137).
- **Names** (agent): fields and methods are suffixed (`$f`, `$m`) so that they never replace a property of the base;
  public methods are also installed under their names, converting parameters and results. That is how a method
  replaces one of the base. **Discarded**: replacing only the methods the binding declares, which would miss the ones
  JavaScript calls by convention (`_write`, custom element callbacks).

### D-142 — `dns`, `readline`, `zlib` and `timers`

- **Status**: Accepted (agent, 2026-12-26, implements D-135 and D-139).
- The records of `dns` are classes with getters; `ANY` answers stay `js::value`, their shape depends on the type.
- The error codes keep their names, as `os::EOL()` does; `EOF` is a macro of C and becomes `EOFCODE()`.
- `zlib::Zlib` gathers what the compressing streams share; JavaScript exports no such class. **Discarded**:
  repeating the members in the eleven classes.

### D-143 — Pointers to JavaScript objects are pointer wrappers

- **Status**: Accepted (owner, 2026-12-26). Supersedes the "Output" part of D-140; the rules on what a program may
  write stay.
- **Representation**: `new $Ptr(object)`, built by the helper `$ref(object)` (null and undefined give `$nil`).
  JavaScript receives the object itself (`p.a`): at calls, properties, `__js_handle` and `js::value`. A method is
  called on `p.a`, not `p.get()`, so that a null pointer stays null. **Discarded**: the raw object (proposed by the
  agent: numbering only the objects that are compared), since the owner prefers one representation for every pointer.
- **Order**: found while checking, sets and maps of pointers merged distinct objects, pointers to C++ classes
  included: `diff` returned 0 for unrelated targets. `$Ptr` now numbers a container the first time it is compared or
  printed (`$order`, not enumerable). `%p` and `<<` print that number, so only the null pointer prints zero.
- **Rejected**: `p - q` and `delete[]` on pointers to JavaScript objects.

### D-144 — Bundles check the runtime version the bindings need

- **Status**: Accepted (owner, 2026-12-26).
- **Rule**: each binding asks for a major version or newer; on an older runtime the bundle throws at start, before
  `main`. **Discarded** (owner): a minimum per module, checking that each member exists, a warning, a command-line
  switch.
- **Versions** (agent): `node` 24, the exports the bindings cover; `electron` 40, the first with Node.js 24.
  `<es5>`/`<es6>` ask for none.
- **Form**: `[[js::requires("node", 24)]]` on a namespace of `extern "JS"`, so that external binding packages can
  declare theirs. **Discarded**: a table of the shipped bindings inside the compiler.

### D-145 — Libraries: `--library`, automatic initialization and destruction

- **Status**: Accepted (owner, 2026-12-26). Supersedes D-011 and D-014 where they export from programs.
- **Rules** (owner): only a `--library` build exports; a library may define `main`, which nothing starts (dead code
  unless called). Without the flag a missing `main` stays an error. `--exports` without `--library` only warns.
- **Lifecycle** (owner): initialization at load and destructor at the end of the host, with no functions to write:
  the code goes in constructors and destructors of globals. **Discarded**: named `init`/`destroy` functions of
  the user.
- **Events** (agent, approved): `process` `exit`; Electron main `app` `quit`; `pagehide` when the page is not kept
  (`beforeunload` where there is none, IE 9/10); `destroy` is also exported and runs once. **Discarded**:
  `beforeunload` alone (it can be cancelled and disables the back/forward cache), signal handlers (they would
  change how the host process dies), `will-quit` (another listener can cancel it).
- **Names** (agent): `exports.destroy`, `<output name>_destroy` on the global object so that libraries do not
  collide; an `extern "C"` symbol with that name is an error.
- **Limits** (agent): a library embeds the standard library (its exit functions are its own), so `--std-out` is an
  error; no threads. An exception during initialization reaches whoever loads the library.

### D-146 — `<es5>` covers the interfaces of IE11

- **Status**: Accepted (owner, 2026-12-26, poll). Implements D-135 for the DOM.
- **Scope**: every interface IE11 has: DOM, events, HTML elements, forms, canvas 2D, media, SVG, files, XHR2,
  history, workers, WebSocket, geolocation. Newer APIs belong to `<es6>`. **Discarded**: the core only; all of the
  modern DOM.
- **Layout** (agent): headers under `es5/include/dom/`, one per area, all included by `<es5>`. **Order**: core,
  HTML elements, window, CSSOM, canvas and media, files and network, SVG.
- **Coverage is tested** (`bindings/es5/test/coverage.test.js`): the member list of each interface; names were
  checked once against TypeScript's `lib.dom.d.ts`. Headers were first written by a throwaway script, as in D-136,
  and are maintained by hand.
- **Compatibility** (agent): the form-control members (`value`, `checked`, `disabled`) and the mouse and keyboard
  members stay on `Element` and `Event` too, so that common handlers need no cast.
- **Left out** (agent): WebGL (the owner's choice named canvas 2D), `SVGPathSeg` lists and the application cache
  (removed from browsers), the vendor-prefixed members of IE. Objects that JavaScript exposes as constants of
  functions (`IDBKeyRange`) are a class with one global pointer (`dom::keyRange()`), since `js::name` does not
  rename a global namespace.

### D-147 — `es5::` and `es6::`: modern members in classes that extend the old ones

- **Status**: Accepted (owner, 2026-12-26). Supersedes the `dom::` namespace of D-117/D-118 and the free functions of
  `<es6>`.
- **Rule**: `<es5>` declares `namespace es5`; `<es6>` declares `namespace es6`, where `es6::Element : es5::Element`
  and so on. **Discarded**: members added inside the classes of es5 under a macro, reopening classes (not C++),
  `override` (it cannot add members), free functions.
- **Entry points** (agent): `es6::document()` and `es6::window()` return es6 classes, whose methods return es6
  pointers, so casts are rarely needed. Classes with nothing new are named in `es6` with `using`.
- **Limit**: one base class, so `es6::HTMLElement : es5::HTMLElement` is not an `es6::Element`; the modern members are
  repeated.
- **Scope of `<es6>`** (owner): the common modern APIs plus WebGL, WebAudio and WebRTC.

### D-148 — `<dom>`: one name for the DOM

- **Status**: Accepted (owner, 2026-12-26).
- **Rule**: `<dom>` declares `namespace dom` as an alias of `es6` with `--target es6`, of `es5` otherwise;
  `CPP2JS_DOM_ES5` keeps `es5` for an ES6 target (agent). `es6` has `using namespace es5`, so every name of `es5`
  exists in `dom`.
- **Layout** (agent): a package of its own (`bindings/dom`), so that `es5` does not depend on `es6`. The headers of
  `es5` moved from `dom/` to `dom5/`, which freed the name; those of `es6` are in `dom6/`.

### D-149 — Binding names: abbreviations stay, fields are private

- **Status**: Accepted (owner, 2026-12-26). Refines D-139.
- **Names**: camelCase is for compound words (`pathName`, `homeDir`, `birthTimeMs`, `onClick`). Concatenated
  abbreviations and system names keep their spelling: `bsize`, `ffree`, `nlink`, `rdev`, `atimeMs`, `netmask`,
  `lineno`, `srclang`; single words too (`subtype`, `dataset`).
- **Fields**: a `[[js::name]]` field with accessors is private (declared before `public:`), so only the accessors are
  the interface.

### D-150 — Electron bindings cover Electron 45

- **Status**: Accepted (owner, 2026-12-26). Implements D-135; supersedes the Electron version of D-144 (40).
- **Scope**: every module of the main, renderer, utility and common processes. Bundles need Electron 45. **Discarded**:
  keeping 40, whose missing APIs would fail while running.
- **Source** (agent): first written by a throwaway script from Electron's `electron.d.ts` (45.4.1), then maintained by
  hand.
- **Shape** (agent): classes extend `node::events::EventEmitter`; options are `js::value`, results with a fixed shape
  are classes; rest parameters are variadic templates; `ipcMain` and `ipcRenderer` keep typed listeners; touch bar
  items come from static `TouchBar::createX`, since the module does not export their constructors. Numbers are `int`
  only for ids, sizes, coordinates and counts.
- **Changed names**: `IpcEvent` is now `IpcMainEvent`, `IpcMainInvokeEvent`, `IpcRendererEvent`; `shell()` replaces
  `rendererShell()`; `clipboard` belongs to the main process only, as Electron 45 declares.

### D-151 — `username`, `homedir`, `hostname`, `pathname` keep the names of JavaScript

- **Status**: Accepted (owner, 2026-12-26, poll). Refines D-139 and D-149, whose `pathName` and `homeDir` examples it
  supersedes.
- **Rule**: they are system names like `dirname`: getters `username()`, `homedir()`, `hostname()`, `pathname()` and
  setters `setUsername()`, ... in every binding. **Discarded**: camelCase everywhere.


### D-152 — Results with a fixed shape are classes in every binding

- **Status**: Accepted (owner, 2026-12-26). Completes D-139, which several results did not follow.
- **Rule**: a result or property whose fields are known is a class with getters and setters, returned by pointer
  (V8 statistics, HTTP/2 settings and state, Web Crypto keys, file read and write results, WebRTC and media
  dictionaries, DOM errors, ...). Objects of a bound class (`BrowserWindow::fromId`, `frame()`) are pointers to
  it, also when they can be null. Snake case names become camelCase (`total_heap_size` is `totalHeapSize()`).
- **Kept as `js::value`** (agent): results that are one of several types (`generateKey`, `exportKey`,
  `dns::resolve`), free-key dictionaries, serializations of unknown shape (`process.report`, `process.config`,
  `toJSON` of `perf_hooks`), thrown values. `CryptoKeyPair` and `JsonWebKey` exist to cast them.
- **`js::object`** takes a pointer to a JavaScript class, so a result can be passed back as options.
  **Discarded**: an overload for each class in every function that takes options.
- **Limit**: result classes of earlier work may have getters only.

### D-153 — Examples of the binding packages

- **Status**: Accepted (owner, 2026-12-26).
- **Layout**: `bindings/<name>/examples/<example>/` holds the `.cpp` files, what is needed to run them and a README
  with the commands, the generated JavaScript and the output; `examples/README.md` of the package is the index.
  `test/support/examples.js` checks them. The pages of the root `examples/` use no binding package (checked).
  **Discarded**: Markdown pages with the C++ inside (the owner wants the file to compile).
- **Unused modules** (agent): a module nothing names after the unused code is dropped is not required any more.
  Found by running the Electron example: a sandboxed preload script cannot load `events`, which the bundle
  required without using it.

### D-154 — `[[js::module]]` on functions and variables

- **Status**: Accepted (owner, 2026-12-26, poll). Extends D-031.
- **Rule**: on a function or a variable of `extern "JS"` the attribute says that the declaration is the module
  itself (`express()` is `require('express')()`), as many packages of npm need. On a namespace it keeps binding the
  names to the exports.
- **Discarded**: calling `require` from a `__js__` fragment in the example only.
- **Example** (owner): `bindings/node/examples/express`, tested with a stand-in module because the tests install
  nothing; tried once by hand with Express 5.2.1.

### D-155 — No folder names in the generated names

- **Status**: Accepted (owner, 2026-12-26).
- **Rule**: a closure class is named after the file name, line and column of its lambda, without folders, so that a
  bundle does not show the directories (and the user name) of the machine that compiled it. Files of the same name
  get a number. Diagnostics keep the full path. `__FILE__`, `assert` and source maps keep the paths as given.
