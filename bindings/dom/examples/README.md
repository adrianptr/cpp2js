# Examples of `<dom>`

Each folder holds the C++ files of an example and a README with the commands that build and run it.
The test suite checks them against the compiler.

- [One source, two targets](greeting/README.md) — `dom::` for ES5 and ES6 browsers.

After a change to code generation, rewrite the JavaScript blocks with `UPDATE_EXAMPLES=1 node test/run.js bindings`.
