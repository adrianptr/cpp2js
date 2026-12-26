# es6 — DOM and APIs of ES2015+ browsers

`#include <es6>` includes `<es5>` and declares `namespace es6` (D-147). Its classes extend those of `es5` with what
newer browsers added (`es6::Element : es5::Element`); every other name of `es5` is also a name of `es6`.
`es6::document()` and `es6::window()` give the modern classes, whose methods give modern pointers.

| Header | Content |
| ------ | ------- |
| `<dom6/web>` | modern elements and documents, shadow DOM, fetch, `URL`, streams, observers, custom elements, clipboard, service workers, caches, notifications, crypto, permissions, touch, Web Animations, newer canvas |
| `<dom6/webgl>` | WebGL 1 and 2 (`canvas->getWebGL()`, constants in `es6::gl`), typed arrays for buffers |
| `<dom6/audio>` | WebAudio |
| `<dom6/media>` | camera, microphone and screen capture, recording, WebRTC |

A pointer of `es5` becomes one of `es6` with a cast: `static_cast<es6::HTMLElement *>(element)`. Since a class has one
base, `es6::HTMLElement` is not an `es6::Element`: it has the same modern members. C++ classes cannot be custom
elements yet: `customElements()->define` takes a constructor written in JavaScript.

Needs `--target es6` and `--platform browser` or `mixed`. Depends on the `es5` package. Limits: JavaScript `Map`/`Set`,
`Symbol` and typed arrays are not wrapped (use `js::value`). See `bindings/README.md`.

## Examples

[examples/](examples/README.md) holds programs ready to build and run.
