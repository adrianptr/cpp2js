# es5 — DOM of ES5 browsers

`#include <es5>`, namespace `dom::` (`Document`, `Element`, `Event`, `Window`, `Storage`, `XMLHttpRequest`, ...).
Properties are read with `x->pathName()` and written with `x->setPathName(v)`, in camelCase.

The classes are used only through pointers, which are the references of JavaScript (`nullptr` when there is nothing):
copying one does not copy the object. Every class is a
`js::reference` (`get`, `set`, `call`, `has`, `is_null`, `is_undefined`, `equals`) for what the header does not
declare. A pointer converts to `js::value` by itself; `static_cast<dom::Element *>(value)` goes back, unchecked.
`Storage::getItem` and `Element::getAttribute` give an empty string when there is nothing: use `hasItem` and
`hasAttribute` to tell the difference.

Needs `--platform browser` or `mixed` (any target). See `bindings/README.md` for the package rules.
