# dom — the DOM under one name

`#include <dom>` gives `namespace dom`: `es6::` with `--target es6`, `es5::` otherwise. Define `CPP2JS_DOM_ES5` (before
the include, or `-D CPP2JS_DOM_ES5`) to keep `es5::` for an ES6 target.

Code that only uses what `es5` declares compiles for both targets; the members added by `es6` need an ES6 target.

Needs `--platform browser` or `mixed`. Depends on the `es5` and `es6` packages.

## Examples

[examples/](examples/README.md) holds programs ready to build and run.
