# Examples of `<node/...>`

Each folder holds the C++ files of an example and a README with the commands that build and run it.
The test suite checks them against the compiler.

- [Files](files/README.md) — `fs` and `path`, synchronous calls and promises.
- [Statistics and settings](system/README.md) — Result classes with getters and setters.
- [HTTP server and client](server/README.md) — `http` with callbacks and events.
- [A third-party library: Express](express/README.md) — Declaring and using a package of npm.

After a change to code generation, rewrite the JavaScript blocks with `UPDATE_EXAMPLES=1 node test/run.js bindings`.
