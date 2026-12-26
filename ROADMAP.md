# ROADMAP.md

Progress tracker of the `cpp2js` project: what has been done and what is
still to do, both globally and phase by phase.

> Update this file at the end of every task: tick completed items, add newly
> discovered work, and keep the status table in sync. See `AGENTS.md`.

Legend: `[x]` done · `[~]` in progress · `[ ]` to do

---

## Overall status

| #   | Phase                                   | Status       | Progress |
| --- | --------------------------------------- | ------------ | -------- |
| 0   | Project setup                           | Done         | 8 / 8    |
| 1   | Scope definition                        | Done         | 16 / 16  |
| 2   | Infrastructure (CLI, diagnostics, tests)| In progress  | 7 / 8    |
| 3   | Preprocessor                            | Done         | 9 / 9    |
| 4   | Lexer                                   | Done         | 7 / 7    |
| 5   | Parser and AST                          | Done         | 14 / 14  |
| 6   | Semantic analysis                       | Done         | 14 / 14  |
| 7   | Lowering and code generation            | In progress  | 27 / 28  |
| 8   | Printer, minifier, source maps          | Done         | 8 / 8    |
| 9   | Bundler                                 | In progress  | 7 / 8    |
| 10  | Runtime, standard library, JS bindings  | In progress  | 26 / 29  |
| 11  | Quality, documentation, release         | In progress  | 10 / 15   |

**Overall: 153 / 164 items done.**

---

## Phase 0 — Project setup

- [x] Create the repository `cpp2js` with `main` as the only branch.
- [x] Write `AGENTS.md` (rules for agents and humans).
- [x] Write `MEMORY.md` (decisions, structure, conventions).
- [x] Write `ROADMAP.md` (this file).
- [x] Write `README.md` and add the GPL-3.0 `LICENSE`.
- [x] Add `package.json` (no dependencies; `bin` entry, `engines` field).
- [x] Add `.gitignore` and `.editorconfig`.
- [x] Create the empty source tree described in `MEMORY.md`.

## Phase 1 — Scope definition

Decisions to take with the owner before writing the compiler core.

- [x] Reference C++ standard and supported language subset — basic C++11 (D-010).
- [x] Standard library policy — separate, tree-shaken, platform-aware bundle (D-013).
- [x] Standard library header order — all headers, most used first (D-017).
- [x] Platform selection — CLI flags only (D-015).
- [x] `extern "C"` exports in mixed contexts — chosen by a CLI flag (D-014, D-015).
- [x] Linking of the separate standard library file — global object (D-019).
- [x] Integer and floating-point semantics — faithful to C++ (D-016).
- [x] Pointer, reference and memory management semantics (D-018).
- [x] Technique for hiding private/protected members — obfuscated names (D-012).
- [x] Default output target — ES5 (D-011).
- [x] Full list and names of CLI flags (D-021).
- [x] Bundle shape — executable program calling `main()` (D-011).
- [x] Minimum supported Node.js version — 0.10 (D-020).
- [x] Design of the `__js__` inline JavaScript construct: syntax, operands, checks (D-026).
- [x] Design of the JavaScript binding headers: names, target/platform rules (D-025).
- [x] Third-party CommonJS modules and global objects: `extern "JS"` (D-031).

## Phase 2 — Infrastructure

- [x] CLI entry point `bin/cpp2js.js` with argument parser (no libraries) (D-028).
- [x] `--help` and `--version`; usage errors and checks of D-021 (exit code 2).
- [~] Programmatic API `compile(options)` in `src/index.js` (loads and preprocesses inputs,
  CLI writes its outputs; later phases and `--verbose` still to do).
- [x] Source file abstraction with line/column mapping (`src/source/source-file.js`).
- [x] Diagnostics: errors, warnings, notes; compiler-style formatting (D-023); error limit
  (D-070).
- [x] Minimal in-house test runner (`npm test`), no external framework (D-022).
- [x] Automatic ES5 check of the project's own sources, run by `npm test` (D-024).
- [x] Fixture-based tests (C++ input -> expected JS output) (D-029).
- ~~Continuous integration workflow running the test suite.~~ Dropped: no tests on GitHub
  (D-030).

## Phase 3 — Preprocessor

- [x] `#include "..."` and `#include <...>` with include search paths (`-I`).
- [x] Include guards and `#pragma once`.
- [x] Object-like macros (`#define`, `#undef`).
- [x] Function-like macros, `#` stringizing, `##` token pasting, variadics.
- [x] Conditionals: `#if`, `#ifdef`, `#ifndef`, `#elif`, `#else`, `#endif`.
- [x] Constant expression evaluation and `defined()`.
- [x] `#error`, `#warning`, `#line`; predefined macros (`__FILE__`, `__LINE__`, …).
- [x] Command-line defines (`-D`, `-U`).
- [x] Origin tracking of every token for diagnostics and source maps.

## Phase 4 — Lexer

- [x] Identifiers and keywords.
- [x] Integer, floating-point, character and string literals (with escapes) (D-034).
- [x] Operators and punctuators (including `::`, `->*`, `<<=` …, digraphs, `and`/`or`).
- [x] Comments and whitespace handling (done by the pp-lexer, D-033).
- [x] Token positions mapped back to original files (pp-lexer and expansion chain, D-033).
- [x] Lexical error diagnostics.
- [x] `__js__` keyword and its raw JavaScript payload (D-026): a keyword followed by
  ordinary (possibly raw, concatenated) string literals.

## Phase 5 — Parser and AST

Developed together with Phase 6: the parser queries semantic analysis while parsing
(D-035).

- [x] AST node definitions and visitor utilities (D-040).
- [x] Declarations: variables, functions, typedefs, `using` aliases (D-042); using-declarations
  and directives come with namespaces.
- [x] Namespaces, using-declarations/directives, aliases, linkage specifications,
  attributes (D-043).
- [x] Classes and structs: members, access specifiers, constructors, destructors (D-050, D-051).
- [x] Inheritance (single; multiple and virtual bases later, D-010) (D-052).
- [x] Statements: blocks, `if`, `switch`, loops, `break`/`continue`, `return`, `goto` (D-048).
- [x] Expressions with full C++ precedence and associativity (D-047).
- [x] Enumerations (including `enum class`) (D-049).
- [x] C++11 syntax: `auto`, `nullptr`, range-based `for`, lambdas, `decltype`,
  `static_assert` (D-055, D-056, D-057).
- [x] Templates (D-059 to D-066): class and function templates, specializations,
  variadic, alias and member templates, out-of-line members, dependent names and values.
- [x] Syntax error recovery and diagnostics (D-069).
- [x] `__js__` statements/expressions in the AST (D-026, D-058).
- [x] `extern "JS"` blocks and `[[js::module("...")]]` attributes on namespaces (D-031).
- [x] A base named by a template-id in a member initializer (`: Box<int>(v)`) (found with D-141).

## Phase 6 — Semantic analysis

- [x] Scopes and symbol tables (D-041).
- [x] Name lookup (qualified, unqualified, member lookup) (D-041).
- [x] Type representation (fundamental, class, pointer, reference, array, const) (D-039).
- [x] Type checking of expressions and implicit conversions (D-047, D-053).
- [x] Function overload resolution (D-047; user-defined conversions D-053).
- [x] Constructors, destructors and object lifetime rules (D-051; destructor calls are
  emitted in Phase 7).
- [x] Access control: `public` / `protected` / `private`, through inheritance and friends,
  protected access restricted to the derived class's objects (D-050, D-052, D-054, D-067).
- [x] `friend` functions and classes (D-054).
- [x] Virtual functions and overriding (D-052).
- [x] `auto` type deduction and lambda captures (D-055, D-057).
- [x] `extern "C"` linkage: no overloading, one entity per name across namespaces, names
  exportable to JavaScript (D-014, D-068); checks across translation units in Phase 9.
- [x] Semantic diagnostics: Clang's default warnings (D-071).
- [x] `__js__`: checks of operands (lvalue outputs, types of `__js__<T>`) (D-026, D-058).
- [x] `extern "JS"`: declarations only; module imports rejected on browser (D-031, D-043).

## Phase 7 — Lowering and code generation

- [x] Intermediate representation oriented to JavaScript (D-074).
- [x] Deterministic name mangling (overloads, namespaces, reserved words) (D-073).
- [x] Free functions and global variables (D-074).
- [x] Classes -> ES5 constructor functions (D-075) and ES6 classes (D-084).
- [x] Single inheritance and virtual dispatch (D-076); multiple bases (D-090) and virtual bases (D-091).
- [x] Private/protected members as obfuscated non-enumerable properties (D-012, D-075).
- [x] Lambdas -> JavaScript closures (by-value / by-reference captures) (D-081).
- [x] Pointers, references to scalars, arrays, `new[]`/`delete[]`, strings (D-018, D-077, D-078).
- [x] Numeric semantics: 32-bit integers, float and division, 64-bit integers (D-016, D-083).
- [x] Control flow: if, loops, switch with fall-through, `goto` with the hybrid technique (D-048, D-085).
- [x] ES5 emitter and program wrapper (D-074).
- [x] ES6 emitter: classes, arrow functions, BigInt for 64-bit integers (D-084).
- [x] Emission of `__js__` as an isolated function with its operands bound (D-026, D-082).
- [x] Emission of `extern "JS"` access: `require()` of modules, global objects (D-031, D-082).
- [x] Class templates: instantiations, member templates, static members, specializations (D-086).
- [x] Local classes and unions (D-087).
- [x] Anonymous unions and structs as class members (D-088); at namespace/block scope they are reported.
- [x] Destructors of temporaries (end of the full-expression) and of global, static local and static
  member objects (at program exit) (D-089).
- [x] Destructors of temporaries whose lifetime is extended (`const T &r = T();`, range-`for` ranges) (D-095).
- [x] Destructors of temporaries in member and base initializers; arrays of members without a default
  constructor initialised in the constructor list (D-096).
- [x] A statement such as `D(2);` is an expression, not a declaration (D-093).
- [x] Multiple (non-virtual) inheritance: subobjects for the secondary bases (D-090).
- [x] Virtual base classes: one shared subobject per complete object (D-091).
- [x] Pointers to members: data and functions, `.*` and `->*`, conversions to derived classes (D-092).
- [x] `friend` functions defined inside their class are generated.
- [x] Braced `new`: `new S{1, 2}`, `new int{3}`, `new int[3]{1, 2, 3}`.
- [ ] Pointers to overloaded member functions, to members of anonymous unions, and to members of
  template-ids (`X<int>::*`); deduction of member pointer types in templates.
- [x] Destructors of objects declared in `for`/condition/`case` (D-094).

## Phase 8 — Printer, minifier, source maps

- [x] Pretty printer (default output) (D-074).
- [x] Minifier: whitespace removal (D-098).
- [x] Minifier: safe renaming of local identifiers (D-099).
- [x] Source Map v3 generation (VLQ encoding).
- [x] External `.map` file output.
- [x] Inline source map output.
- [x] Source maps tested against known mappings.
- [x] Minifier keeps `__js__` code and the names it refers to working (D-026) (D-099).
- ~~Optional syntax check of `__js__` code with an in-house JS parser~~ — dropped by the owner, will not be implemented (D-100).

## Phase 9 — Bundler

- [x] Combine multiple translation units into one output file (shared classes, inline functions and
  templates emitted once, overloads and internal-linkage names agree across units) (D-101).
- [x] Link symbols across translation units (one definition rule checks, C-linkage names
  declared with different types in different units, D-068) (D-101).
- [x] Module wrapper of the bundle (IIFE) (D-074).
- [x] Entry point: call `main()` and propagate its return code (D-011).
- [x] Export `extern "C"` symbols: `exports` on Node.js, global object in the browser (D-014, D-101).
- [x] Libraries (`--library`): only they export; initialized when loaded, destroyed when the host ends (D-145).
- [x] Embed only the runtime helpers actually used (D-074).
- [ ] Smaller bundles (not started, owner 2026-12-26): drop unused static variables of the library, emit only the
  `$Ptr` methods used, and shake methods by class rather than by name (`js::value::get` stays because of `$Ptr`).

## Phase 10 — Runtime, standard library and JavaScript bindings

- [x] Integer arithmetic helpers (D-016; audited against g++ in D-121).
- [x] Memory model helpers (pointers / references) (audited against g++ in D-121; known limit: pointers do not cross the rows of a multi-dimensional array).
- [x] Per-build generator of obfuscated member names (D-012).
- [x] Platform layer: browser, Node.js, mixed contexts such as Electron (D-013, D-120). The program checks at start-up that the library has its platform and target.
- [~] Standard library headers, written in C++ and transpiled with the program (D-102), most used first
  (D-017). Done: `<cstddef>`, `<type_traits>`, `<cmath>`/`<math.h>`, `<cstdlib>`, `<climits>`, `<cfloat>`,
  `<limits>`, `<cstdint>`, `<cctype>`, `<utility>`, `<cstring>`, `<string>`, `<cstdarg>`, `<cstdio>`, `<ios>`,
  `<ostream>`, `<iostream>`, `<iomanip>`, `<initializer_list>`, `<iterator>`, `<vector>`, `<functional>` (function
  objects), `<algorithm>`, `<numeric>`, `<istream>` (`cin`), `<sstream>`, `<map>`, `<set>`, `<array>`, `<deque>`, `<list>`, `<stack>`,
  `<queue>`, `<unordered_map>`, `<unordered_set>` (with `std::hash`), `<memory>`, `std::function`, `std::bind`, `<tuple>`, `<ratio>`, `<chrono>`, `<random>`. `<exception>`, `<stdexcept>`, `<string_view>`, `<fstream>` (D-123), `<cassert>`, `<optional>`, `<bitset>` (D-124), `<variant>`, `<ctime>`, `<regex>` (D-125). Next: `<thread>`/`<mutex>` ... (D-017 order).
  `auto x = {a, b}` and `for (x : {a, b})` deduce `initializer_list` (D-134); braced function arguments work (D-129).
- [x] Exceptions: `throw`, `try`/`catch` (by type, base class, `...`, rethrow), unwinding through the destructor
  `finally` blocks, uncaught exceptions end the program like `std::terminate`; `<exception>`, `<stdexcept>`;
  `at()` of the containers throws `out_of_range` (D-112). Open: function-try-blocks, `noexcept` checks,
  `exception_ptr`, `bad_alloc`.
- [x] `<thread>`, `<mutex>`, `<condition_variable>` with cooperative threads (D-126, owner decision; implemented as
  D-127). Open: `<atomic>`, `<future>`, `std::jthread`, `std::shared_mutex`, `std::scoped_lock`; threads with the
  separate standard library (`--std-out`) and with `extern "C"` exports.
- [ ] Template features left for the standard library (D-066): template template
  parameters, non-type parameters of pointer type (`template<class T, T v>` done, D-103),
  conversion function templates,
  explicit specializations of members, out-of-line members of partial specializations.
- [x] Usage analysis and dead-code elimination of the standard library (D-102).
- [x] Separate standard library bundle output (D-113).
- [x] Flag to embed the standard library bundle in the main output (D-113).
- [ ] Runtime and standard library tests on ES5 and ES6, per platform.
- [x] Base types header `<js>` (D-114, D-115, D-116): `js::value`, `js::object`, `js::array<T>`, `js::function` (D-025).
- [x] Binding header `<es5>`: DOM of ES5 browsers, namespace `dom::` (D-025, D-117; platform check done, target check with `<es6>`).
- [x] Binding header `<es6>`: includes `<es5>`, adds ES2015+ APIs (D-025, D-118): promises in `<js>`, `fetch`, `classList`.
- [x] Node.js binding headers `<node/fs>`, `<node/path>`, `<node/os>`, `<node/process>`, `<node/child_process>` (D-025, D-118). Open: more modules (`http`, `crypto`, `stream`, `events`, ...).
- [x] Bindings written with `extern "JS"` (D-138): module loading, variables, conversions, `[[js::name]]` and classes
  done; all the bindings rewritten: the six Node.js modules, `<es5>`, `<es6>` and Electron.
- [x] Bindings expose methods only, and results with a fixed shape are objects (D-139).
- [x] Classes of JavaScript are used only through pointers; `delete` runs the destructors written in them (D-140).
- [x] C++ classes can derive from classes of JavaScript, the bindings included (D-141).
- [x] Pointers to JavaScript objects are pointer wrappers; unrelated pointers have an order (D-143).
- [x] Bundles check the runtime versions the bindings they use need (D-144).
- [x] Complete Node.js bindings, module by module (D-135): every module of Node.js 24 except the deprecated
  `domain`, `punycode` and `constants`.
- [x] DOM bindings of ES5 browsers (`<es5>`): the interfaces of IE11 (D-135, D-146). Open: WebGL.
- [x] `<dom>`: `dom::` names `es5` or `es6` (D-148).
- [x] DOM bindings of ES2015+ browsers (`<es6>`) (D-135, D-147): modern DOM and common APIs, WebGL, WebAudio,
  WebRTC and media capture. Open: newer APIs outside this choice (WebGPU, WebXR, WebAssembly, device APIs).
- [x] Complete Electron bindings (D-135): every module of Electron 45 (D-150).
- [x] Fixed-shape results are classes with getters and setters (D-152).
- [x] Examples inside the binding packages, one folder each with its C++ files (D-153).
- [x] Electron binding headers `<electron/main>`, `<electron/renderer>` (D-118).
- [x] `-L <dir>` / `-l <name>`: external binding packages found like linker libraries; `bindings/README.md` explains the external future and the installation (D-119).
- [x] Binding packages are self-contained under `bindings/<name>/` (include, test, README), movable to their own repositories; `--isystem` (D-118).
- [x] Diagnostics for binding headers used with an incompatible target or platform (D-025): `#error` in each header.

## Phase 11 — Quality, documentation, release

- [x] Examples in `examples/` as Markdown pages (D-072, D-128): `examples/README.md` is the index;
  each example shows the original C++ source next to the generated JavaScript and explains
  the differences.
- [x] End-to-end tests over the `examples/` programs (D-128).
- [x] `dynamic_cast` (D-010, D-133).
- [x] First test campaign against g++ (D-134).
- [x] Second batch: construction-time virtual calls, strings and streams, insert iterators (D-134).
- [ ] Further campaign batches against g++ in areas not covered yet.
- [x] Usage guide for every CLI flag in `README.md`.
- [x] Documentation of the supported C++ subset and its limits (`docs/cpp-support.md`, D-130).
- [x] Truncate bit-fields to their width; `main(int argc, char **argv)`; 64-bit `va_arg` (D-131).
- [x] Rounding of ties in `printf` and streams (D-130).
- [x] Close the gaps found while documenting (D-130).
- [ ] Contribution guide (`CONTRIBUTING.md`).
- [ ] Changelog (`CHANGELOG.md`).
- [ ] First tagged release `v0.1.0`.
- [ ] Publish on npm, only when the project is finished (D-045). The package is already
  installable from a clone with `npm install -g .`.

---

## Change log of this roadmap

- **2026-11-12** — Roadmap created; Phase 0 started (documentation and license).
- **2026-11-12** — Phase 1: decisions D-010 to D-013 taken; Phases 5, 6, 7 and 10
  extended accordingly (C++11 features, standard library).
- **2026-11-12** — Decision D-014 (`extern "C"` exports); Phases 6 and 9 extended.
- **2026-11-12** — Decisions D-015 (platform flags), D-016 (integer semantics),
  D-017 (standard library order).
- **2026-11-12** — Decisions D-018 (pointers), D-019 (standard library linking),
  D-020 (Node.js 0.10+).
- **2026-11-12** — Phase 0 completed (`package.json`, `.gitignore`, `.editorconfig`,
  source tree). Next: CLI flag design (Phase 1), then Phase 2.
- **2026-11-12** — Phase 1 completed with D-021 (CLI). Next: Phase 2.
- **2026-11-19** — Phase 2 started: test runner, source files, diagnostics, ES5 check
  (D-022 to D-024; new item added; Phase 1 count fixed to 13). Next: CLI argument
  parser and D-021 checks.
- **2026-11-19** — Owner requirements D-025 (JavaScript binding headers: ES5 DOM, ES6 DOM,
  Node.js) and D-026 (`__js__` inline JavaScript, like `__asm__`); Phase 1 reopened for
  their design, items added to Phases 4-8 and 10. Overall count corrected to 25 done.
- **2026-11-19** — CLI done (D-028: `stdlib.js` default, stdout rule, conflicts, syntax);
  `compile()` started. Next: fixture-based tests, then CI.
- **2026-11-19** — Fixture-based tests (D-029) with three CLI/pipeline fixtures.
- **2026-11-19** — CI item dropped: no tests on GitHub (D-030). Next: open questions.
- **2026-11-19** — Open questions closed: binding headers (D-025), `__js__` syntax (D-026),
  `extern "JS"` for third-party code (D-031), shared `stdlib.js` (D-032). Phase 1 done again;
  items added to Phases 5-8 and 10.
- **2026-11-19** — Phase 3 completed: pp-lexer, 64-bit `#if` arithmetic, Prosser macro
  expansion, includes, `#line` (D-033); two Phase 4 items done by the pp-lexer. Next: Phase 4.
- **2026-11-19** — Phase 4 completed: lexer, literal decoding, string concatenation (D-034).
  Next: Phase 5 (parser).
- **2026-11-19** — Decisions D-035 (parser and semantics interleaved), D-036 (ILP32 data
  model), D-037 (UTF-8 byte strings), D-038 (phase-by-phase strategy).
- **2026-11-19** — Phase 6 started: type representation (D-039). Phase 5 started: AST nodes
  (D-040). Scopes and name lookup (D-041). Parser step 1: declarations and declarators
  (D-042). Step 2: namespaces, linkage, attributes (D-043).
- **2026-11-19** — Package installable with npm, not published (D-045); strings become
  JavaScript strings (D-044, supersedes D-037); push at the end of every phase (D-046).
- **2026-11-19** — Parser step 3: expressions, conversions, overload resolution, constant
  evaluation (D-047).
- **2026-11-19** — Parser step 4: statements and jump checks; goto will use the hybrid
  technique (D-048).
- **2026-11-19** — Parser step 5a: enumerations (D-049).
- **2026-11-19** — Parser step 5b: classes, members, this, access, layout (D-050).
- **2026-11-19** — Parser step 5c: constructors, destructors, special members (D-051).
- **2026-11-19** — Parser step 5d: inheritance, virtual functions, abstract classes (D-052).
- **2026-11-19** — Parser step 5e: overloaded operators, user-defined conversions (D-053).
- **2026-11-19** — Parser step 5f: friends and static members (D-054); classes complete.
- **2026-11-20** — Parser step 6a: auto, decltype, static_assert (D-055).
- **2026-11-20** — Parser step 6b: range-based for (D-056).
- **2026-11-20** — Parser step 6c: lambda expressions (D-057).
- **2026-11-20** — Parser step 6d: `__js__` statements and expressions (D-058).
- **2026-11-20** — Templates T1: class templates by token replay (D-059).
- **2026-11-20** — Templates T2: function templates, deduction, SFINAE, ordering (D-060).
- **2026-11-20** — Templates T3: explicit and partial specializations (D-061).
- **2026-11-20** — Templates T4: variadic templates (D-062).
- **2026-11-20** — Templates T5a: alias templates (D-063).
- **2026-11-20** — Templates T5b: member templates (D-064).
- **2026-11-20** — Templates T5c: out-of-line members of templates (D-065).
- **2026-11-20** — Templates T5d: dependent names and values (D-066); templates item done,
  remaining template features moved to Phase 10.
- **2026-11-20** — Access control completed (D-067).
- **2026-11-20** — `extern "C"` checks within a translation unit (D-068).
- **2026-11-20** — Syntax error recovery (D-069); Phase 5 done.
- **2026-11-20** — `--error-limit` (D-070).
- **2026-11-20** — Clang's default warnings (D-071); Phase 6 done.
- **2026-11-20** — Item added to Phase 11: Markdown examples with an index, C++ next to
  JavaScript (D-072, owner request).
- **2026-12-20** — Phase 7 started: first vertical slice of code generation (D-073, D-074);
  free functions, namespaces, overloads and 32-bit arithmetic run end to end; obsolete
  "not implemented" tests replaced, execution tests added.
- **2026-12-20** — Classes without inheritance (D-075): constructors, methods, statics,
  special members, destructors at scope exit, opaque private names, overloaded operators.
- **2026-12-20** — Single inheritance, virtual functions, base initializers, name hiding (D-076).
- **2026-12-20** — Pointers, references to scalars and arrays (D-077): boxed variables found by a
  first pass, cells, C strings as strings or cells, aggregate initialization.
- **2026-12-21** — Uniform pointer model (D-078): every data pointer is a `$Ptr` wrapper, `$nil`
  for `nullptr`, unsupported operations are silent no-ops; replaces the class-pointer and
  `char *` special cases of D-077.
- **2026-12-21** — Range-based `for` (D-079).
- **2026-12-21** — Static local variables (D-080).
- **2026-12-21** — Lambdas (D-081): closures as functions, captures by copy and by reference, `this`.
- **2026-12-21** — `extern "JS"` and `__js__` (D-082): unmangled foreign names, lazy `require`, string and
  function conversions at the boundary, isolated inline fragments.
- **2026-12-22** — 64-bit integers (D-083): `$i64` runtime built from `util/int64.js`.
- **2026-12-22** — ES6 emitter (D-084): `class`/`extends`/`super`, arrow-function lambdas, BigInt 64-bit integers.
- **2026-12-22** — `goto` (D-085): labeled blocks and loops for local jumps, a state machine for jumps into blocks; one Phase 7 item added for the class-feature gaps.
- **2026-12-22** — Class templates (D-086).
- **2026-12-22** — Local classes and unions (D-087); anonymous unions added as an open front-end item.
- **2026-12-24** — Anonymous unions and structs as class members (D-088).
- **2026-12-24** — Destructors of temporaries and of objects of static storage duration (D-089).
- **2026-12-24** — Multiple inheritance with subobjects for secondary bases (D-090); comparison of pointers to a class and its base.
- **2026-12-24** — Virtual base classes (D-091).
- **2026-12-24** — Pointers to members (D-092).
- **2026-12-25** — Phase 10 started: first standard library headers, dead-code elimination of library code (D-102); argument-dependent lookup for calls and function templates, `template<class T, T v>`, `extern "JS"` inside C++ namespaces (D-103).
- **2026-12-25** — `<string>`, `<cstdio>`, `<cstdarg>`, `<iostream>` family (D-104).
- **2026-12-25** — `<vector>`, `<algorithm>`, `<numeric>`, `<iterator>`, `<initializer_list>` (D-105); fixes in template caching, ADL, implicit special members.
- **2026-12-25** — `<istream>`/`cin`, `<sstream>`, `<map>`, `<set>` over an AVL tree (D-106); fixes: nested classes were never lowered, nested classes of different templates collided, template constructors in implicit conversions.
- **2026-12-25** — `<array>`, `<deque>`, `<list>`, `<stack>`, `<queue>`/`priority_queue`, heap algorithms (D-107).
- **2026-12-25** — `<unordered_map>`, `<unordered_set>`, `std::hash`, `<memory>` (D-108). Open front-end gap: `friend class X<T>;` (a friend template-id) is not parsed.
- **2026-12-25** — `std::function` (D-109); front-end: partial specializations on `R(A...)`, member `operator=` templates, explicit conversions in `static_cast`/C casts, rvalue-reference tie-break between user conversions.
- **2026-12-25** — `<tuple>`, `std::bind` (D-110); front-end: packs nested in partial-specialization patterns and in deduction, `F<N-1>::x` through the injected class name.
- **2026-12-25** — `<ratio>`, `<chrono>`, `<random>` (D-111); parenthesized functional casts, names of constructor template specializations.
- **2026-12-25** — Exceptions and `<stdexcept>` added on the owner's request (D-112); a bug that made string element reads/writes through pointers return 0 is fixed.
- **2026-12-25** — Separate complete standard library (`--std-out`) and embedded shaken one (`--embed-std`) (D-113).
- **2026-12-25** — `<cassert>`, `<optional>`, `<bitset>` (D-124); front-end fixes: functional casts as initializers, assignment to class prvalues, partial ordering with non-template parameters, `__func__`.
- **2026-12-25** — `<variant>`, `<ctime>`, `<regex>` (D-125); cooperative threads chosen for `<thread>` (D-126, new item).
- **2026-12-25** — Cooperative threads (D-127): coroutine rewrite of the generated code; front-end fixes (member function pointers in deduction, template names after parenthesized return types, lambdas in initializers).
- **2026-12-25** — Example pages and their end-to-end tests (D-128); fixes they exposed (D-129), among them `printf` of the separate standard library printing wrong arguments.
- **2026-12-25** — Usage guide for the CLI flags and documentation of the C++ subset and its limits (D-130); gaps
  found by probing added to Phase 11; write errors reported without a stack trace.
- **2026-12-25** — Bit-field truncation, `main(argc, argv)`, 64-bit `va_arg` (D-131).
- **2026-12-25** — `v...` functions of `<cstdio>`; fixed lost declarations in `extern "C"` functions and classes defined with a declarator (D-132).
- **2026-12-25** — Core gaps closed: friend definitions, rounding, braced `new`, `std::tie`/`bind`, qualified members, inherited constructors, C memory and input functions, `constexpr` calls, `dynamic_cast` (D-133).
- **2026-12-25** — First test campaign against g++: variadic ordering, by-value `operator=`, `initializer_list` deduction and temporaries, `char` containers, formatting and library fixes (D-134).
- **2026-12-25** — Complete bindings started: `<node/path>` and `<node/os>` (D-135).
- **2026-12-26** — `<node/events>` and `<node/process>` complete; functional-cast statements followed by a member access parse (D-136).
- **2026-12-26** — Global initialization moved into a start-up function: only declarations and one call remain outside functions (D-137).
- **2026-12-26** — `<node/fs>` (with `fs.promises`) and `<node/child_process>` complete; every Node.js binding is compiled by a test.
- **2026-12-26** — Classes of JavaScript, and so the objects of every binding, are used through pointers (D-140).
- **2026-12-26** — C++ classes derive from classes of JavaScript (D-141).
- **2026-12-26** — `<node/dns>`, `<node/readline>`, `<node/zlib>` and `<node/timers>` complete (D-135).
- **2026-12-26** — `<node/string_decoder>`, `<node/tty>`, `<node/dgram>` and `<node/tls>` complete (D-135).
- **2026-12-26** — Pointers to JavaScript objects are wrapped like the other pointers; sets and maps of pointers fixed (D-143).
- **2026-12-26** — `<node/http2>`, `<node/worker_threads>`, `<node/cluster>` and `<node/vm>` complete (D-135).
- **2026-12-26** — Runtime version checks of the bindings (D-144).
- **2026-12-26** — Node.js bindings complete: `v8`, `perf_hooks`, `assert`, `console`, `module`, `async_hooks`, `diagnostics_channel`, `inspector`, `node:test`, `node:sqlite`, `repl`, `trace_events`, `wasi`, `node:sea`.
- **2026-12-26** — Libraries with automatic initialization and destruction; programs export nothing (D-145).
- **2026-12-26** — DOM bindings to IE11 started: events, nodes and documents (`<dom5/core>`, D-146).
- **2026-12-26** — `<es5>` covers the interfaces of IE11 (D-146).
- **2026-12-26** — `es5::` and `es6::`, the modern DOM and common APIs, `<dom>` (D-147, D-148).
- **2026-12-26** — Binding names: abbreviations kept, fields with accessors private (D-149).
- **2026-12-26** — `<es6>`: WebGL, WebAudio, WebRTC and media capture (D-147).
- **2026-12-26** — Electron bindings complete (D-150).
- **2026-12-26** — Results with a fixed shape are classes in all the bindings (D-152).
- **2026-12-26** — Third-party modules that export a function; Express and WebGL examples (D-154).
- **2026-12-26** — Examples in the binding packages, tried on Node.js 24, Electron 45 and Firefox (D-153).
