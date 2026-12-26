# node — core modules of Node.js

One header per module, namespace `node::<module>`: `<node/fs>`, `<node/path>`, `<node/os>`, `<node/events>`, `<node/process>`,
`<node/child_process>`. Modules are loaded with `require` at run time (D-031). Functions return `std::string`,
`js::array<std::string>`, plain structs or `js::value`; callbacks are `js::function`.

Needs `--platform node` or `mixed` (any target). See `bindings/README.md`.

## Coverage

`<node/path>`, `<node/os>`, `<node/events>` and `<node/process>` bind every public name of their module (checked by `test/coverage.test.js`). The other
modules are partial; they are completed one at a time.

- `path::parse()` returns a `ParsedPath`; `path::posix()` and `path::win32()` give the two flavours.
- `os::cpus()`, `os::networkInterfaces(name)` and `os::userInfo()` return structs; `os::constants()` is a `js::value`.
- Event listeners take zero to three `js::value` parameters. To remove one later, keep it in a `js::function`.
- `process::stdoutStream()`, `stderrStream()` and `stdinStream()` are the standard streams (`stdout` is a C macro).
- The value `main` returns replaces `process::setExitCode()` when `main` ends.
