# node — core modules of Node.js

One header per module, namespace `node::<module>`: `<node/fs>`, `<node/path>`, `<node/os>`, `<node/process>`,
`<node/child_process>`. Modules are loaded with `require` at run time (D-031). Functions return `std::string`,
`js::array<std::string>`, plain structs or `js::value`; callbacks are `js::function`.

Needs `--platform node` or `mixed` (any target). See `bindings/README.md`.

## Coverage

`<node/path>` and `<node/os>` bind every export of their module (checked by `test/coverage.test.js`). The other
modules are partial; they are completed one at a time.

- `path::parse()` returns a `ParsedPath`; `path::posix()` and `path::win32()` give the two flavours.
- `os::cpus()`, `os::networkInterfaces(name)` and `os::userInfo()` return structs; `os::constants()` is a `js::value`.
