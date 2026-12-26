# es5 — DOM of ES5 browsers

`#include <es5>` (or [`<dom>`](../dom/README.md), which follows the target), namespace `es5::` (`Document`, `Element`, `Event`, `Window`, `Storage`, `XMLHttpRequest`, ...).
It covers the interfaces of IE11, in the headers `<es5>` includes:

| Header | Content |
| ------ | ------- |
| `<dom5/core>` | events, nodes, documents, ranges, selections, tree walkers, mutation observers, parsers |
| `<dom5/html>` | the elements of HTML and forms |
| `<dom5/window>` | window, location, history, navigator, screen, geolocation, performance, storage, console |
| `<dom5/css>` | style declarations, style sheets and rules |
| `<dom5/graphics>` | canvas 2D, images, audio and video |
| `<dom5/io>` | files, `XMLHttpRequest`, `FormData`, sockets, workers, messages, IndexedDB |
| `<dom5/svg>` | SVG |

Not covered: WebGL, the path segment lists of SVG and the application cache, which browsers have since removed or
which need headers of their own. An element of a more specific interface is taken with a cast:
`static_cast<es5::HTMLElement *>(document->getElementById("x"))`.
Members that only IE11 or old browsers have (`KeyboardEvent::locale`, `Node::isSupported`) do not work elsewhere.
Properties are read with `x->pathname()` and written with `x->setPathname(v)`, in camelCase.

The classes are used only through pointers, which are the references of JavaScript (`nullptr` when there is nothing):
copying one does not copy the object. Every class is a
`js::reference` (`get`, `set`, `call`, `has`, `is_null`, `is_undefined`, `equals`) for what the header does not
declare. A pointer converts to `js::value` by itself; `static_cast<es5::Element *>(value)` goes back, unchecked.
`Storage::getItem` and `Element::getAttribute` give an empty string when there is nothing: use `hasItem` and
`hasAttribute` to tell the difference.

Needs `--platform browser` or `mixed` (any target). See `bindings/README.md` for the package rules.

## Examples

[examples/](examples/README.md) holds programs ready to build and run.
