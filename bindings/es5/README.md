# es5 — DOM of ES5 browsers

`#include <es5>`, namespace `dom::` (`Document`, `Element`, `Event`, `Window`, `Storage`, `XMLHttpRequest`, ...).
The aim is every interface of IE11, one part at a time. Complete so far: events, nodes and documents, ranges,
selections, tree walkers, mutation observers, parsers (`<dom/core>`), the elements of HTML (`<dom/html>`), and the window with its location, history, navigator, geolocation, performance, storage and console (`<dom/window>`), the CSS object model (`<dom/css>`), canvas 2D, audio and video (`<dom/graphics>`; WebGL is not part of it), and files, `XMLHttpRequest`, `FormData`, sockets, workers, messages and IndexedDB (`<dom/io>`). An element of a more
specific interface is taken with a cast: `static_cast<dom::HTMLElement *>(document->getElementById("x"))`.
Members that only IE11 or old browsers have (`KeyboardEvent::locale`, `Node::isSupported`) do not work elsewhere.
Properties are read with `x->pathName()` and written with `x->setPathName(v)`, in camelCase.

The classes are used only through pointers, which are the references of JavaScript (`nullptr` when there is nothing):
copying one does not copy the object. Every class is a
`js::reference` (`get`, `set`, `call`, `has`, `is_null`, `is_undefined`, `equals`) for what the header does not
declare. A pointer converts to `js::value` by itself; `static_cast<dom::Element *>(value)` goes back, unchecked.
`Storage::getItem` and `Element::getAttribute` give an empty string when there is nothing: use `hasItem` and
`hasAttribute` to tell the difference.

Needs `--platform browser` or `mixed` (any target). See `bindings/README.md` for the package rules.
