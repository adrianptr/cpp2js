# node — core modules of Node.js

One header per module, namespace `node::<module>`: `<node/fs>`, `<node/path>`, `<node/os>`, `<node/process>`,
`<node/child_process>`. Modules are loaded with `require` at run time (D-031). Functions return `std::string`,
`js::array<std::string>` or `js::value`; callbacks are `js::function`.

Needs `--platform node` or `mixed` (any target). See `bindings/README.md`.
