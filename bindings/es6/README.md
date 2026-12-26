# es6 — DOM and language APIs of ES2015+ browsers

`#include <es6>` includes `<es5>` and adds: `js::promise<T>` (`then`, `done`, `fail`, `always`, `resolve`, `reject`),
`es5::fetch` and `es5::Response`, `es5::requestAnimationFrame`, `es5::classList`, `es5::matches`, `es5::closest`,
`es5::remove`, `es5::append`, `es5::dataset`.

The element functions take the objects of `<es5>`.

Needs `--target es6` and `--platform browser` or `mixed`. Depends on the `es5` package. Limits: JavaScript `Map`/`Set`,
`Symbol` and typed arrays are not wrapped (use `js::value`). See `bindings/README.md`.
