# cpp2js

**cpp2js** is a command-line transpiler that turns C++ source code into a
single, self-contained JavaScript bundle targeting **ES5** or **ES6**.

> **Status: in development, before the first release.** cpp2js compiles a large part of C++11, with gaps and some
> differences in behaviour: read [C++ support and limits](docs/cpp-support.md) before relying on it.

## Goals

- **Real C++ front end** — preprocessing (`#include`, macros, conditional
  compilation), syntax checking, type checking and access control are
  performed before any code is generated. Invalid programs are rejected with
  clear, compiler-style diagnostics.
- **Readable output by default** — the generated JavaScript is pretty-printed
  and easy to read; a flag produces minified output instead.
- **Two targets** — choose between ES5 (maximum compatibility) and ES6 output
  with a command-line flag.
- **Optional source maps** — debug the generated JavaScript against the
  original C++ files.
- **Single bundle, zero dependencies** — all input files are linked into one
  JavaScript file. No webpack, rollup, Babel or any other external tool or
  library is used, neither by the transpiler nor by the output.
- **Encapsulation preserved** — `private` and `protected` members are
  protected in the generated code, so that external code can only access the
  public members directly.
- **Runs anywhere** — the transpiler itself is written entirely in
  JavaScript ES5 for broad backward compatibility.

## Installation

cpp2js needs only Node.js 0.10 or later and has no dependencies.

```sh
# From npm (once published)
npm install -g cpp2js

# From a clone of the repository
git clone https://github.com/adrianptr/cpp2js.git
cd cpp2js
npm install -g .
```

Then run `cpp2js --help`.

## Usage

```
cpp2js [options] <file.cpp>...
```

List every `.cpp` file of the program; headers are found through `#include`. The output directory must already exist.

```sh
# Browser bundle (ES5, readable) plus the separate standard library dist/stdlib.js
cpp2js main.cpp shape.cpp -I include -o dist/app.js

# A single self-contained Node.js file, ES6, minified, with an external source map
cpp2js main.cpp --platform node --target es6 --embed-std --minify --source-map -o dist/app.js

# Run a program directly
cpp2js main.cpp --platform node --embed-std | node

# Only check syntax and types
cpp2js main.cpp --check
```

### Output

| Option | Description |
| ------ | ----------- |
| `-o, --output <file>` | Write the bundle to `<file>`. Default: standard output. |
| `--target <es5\|es6>` | JavaScript level of the output. Default: `es5`. |
| `--platform <browser\|node\|mixed>` | Where the bundle runs. Default: `browser`. See [Platforms](docs/cpp-support.md#platforms). |
| `--library` | Build a library instead of a program. See [Libraries](docs/cpp-support.md#libraries). |
| `--exports <exports\|global\|both>` | With `--library`, where `extern "C"` functions and variables are exported: the `exports` object of Node.js, the global object, or both. Default: `global` for `browser`, `exports` for `node`, `both` for `mixed`. `exports` is not available for `browser`. |
| `--minify` | Minified output instead of readable code. |
| `--source-map [external\|inline]` | Generate a source map back to the C++ files. `external` (the default when no value is given) writes a map file and needs `-o`; `inline` puts the map inside the bundle. |
| `--embed-std` | Put the parts of the standard library the program uses inside the bundle. |
| `--std-out <file>` | Where to write the separate standard library. Default: `stdlib.js` next to the bundle. |

Without `--embed-std` the complete standard library is written to its own file, which must be shipped with the
bundle: Node.js bundles load it with `require`; in a browser, include it with a `<script>` tag before the bundle.

### Preprocessor and libraries

| Option | Description |
| ------ | ----------- |
| `-I <dir>` | Add a directory to search for headers. Repeatable. |
| `--isystem <dir>` | Add a system header directory, searched after the shipped ones. Code of system headers that the program does not use is not generated. Repeatable. |
| `-D <name>[=<value>]` | Define a macro; the value is `1` when omitted. Repeatable. |
| `-U <name>` | Undefine a macro. Repeatable. |
| `-l <name>` | Use a library: its `include/` directory becomes a header directory. Repeatable. |
| `-L <dir>` | Add a directory to search for libraries. Repeatable. |

A library `<name>` is a directory called `<name>` or `cpp2js-<name>` (in `node_modules` also `@cpp2js/<name>`) with an
`include/` folder. It is searched in the `-L` directories, then in the directories of the `CPP2JS_LIBRARY_PATH`
environment variable, in `./node_modules` and among the bindings shipped with cpp2js. The headers of the shipped
bindings (`<es5>`, `<node/fs>`, ...) are found without `-l`.

```sh
cpp2js main.cpp -L vendor -l mylib -o app.js
```

### Diagnostics and information

| Option | Description |
| ------ | ----------- |
| `--check` | Check syntax and types without writing any output. Output options have no effect. |
| `-Werror` | Treat warnings as errors. Not with `-w`. |
| `-w` | Do not report warnings. |
| `--error-limit <n>` | Stop after `n` errors, `0` for no limit. Default: 20. |
| `--quiet` | Report errors only. Not with `--verbose`. |
| `--verbose` | Also print the phases and the files written. |
| `-h, --help` | Show the help. |
| `-v, --version` | Show the version. |

Diagnostics go to standard error. The exit status is `0` on success, `1` when compilation fails and `2` when the
command line is invalid.

### Writing options

- Long options accept `--name=value`: `--target=es6`.
- `-o`, `-I`, `-D`, `-U`, `-L` and `-l` accept an attached value: `-Iinclude`, `-DDEBUG=0`, `-lmylib`.
- `--` ends the options.
- Reading a source file from standard input (`-`) is not supported.
- When an option that takes one value is repeated, the last one wins.
- With the bundle on standard output (no `-o`), `--embed-std` or `--std-out <file>` is required, and a source map
  must be `inline`.

## Examples

[`examples/`](examples/README.md) shows C++ programs next to the JavaScript generated for them.

## How it works

```
C++ sources -> preprocessor -> lexer -> parser -> semantic analysis
            -> lowering -> code generation (ES5/ES6) -> printer -> bundle (+ source map)
```

What is and is not supported is described in [C++ support and limits](docs/cpp-support.md).

Architecture details and design decisions are documented in
[`MEMORY.md`](MEMORY.md).

## Contributing

The project is a hobby project open to everyone. Before contributing — human
or AI agent — please read [`AGENTS.md`](AGENTS.md), which describes the rules
of the repository, then [`MEMORY.md`](MEMORY.md) and
[`ROADMAP.md`](ROADMAP.md).

In short:

- all code and documentation are written in English;
- the transpiler is written in plain JavaScript ES5 with no dependencies;
- all work happens on the `main` branch.

## License

cpp2js is free software, released under the
[GNU General Public License v3.0](LICENSE).
