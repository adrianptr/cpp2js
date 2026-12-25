# es5 — DOM of ES5 browsers

`#include <es5>`, namespace `dom::` (`Document`, `Element`, `Event`, `Window`, `Storage`, `XMLHttpRequest`, ...).
Properties are read with `x.name()` and written with `x.name(v)`. Every class is a `js::value`.

Needs `--platform browser` or `mixed` (any target). See `bindings/README.md` for the package rules.
