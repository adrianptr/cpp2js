# Examples of `<electron/...>`

Each folder holds the C++ files of an example and a README with the commands that build and run it.
The test suite checks them against the compiler.

- [A window and its page](sum/README.md) — Main process, preload script and messages between them.

After a change to code generation, rewrite the JavaScript blocks with `UPDATE_EXAMPLES=1 node test/run.js bindings`.
