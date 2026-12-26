# electron — Electron APIs

Every module of Electron 45 (D-150), namespace `electron::`, loaded with `require('electron')` at run time.

| Header | Content | Platform |
| ------ | ------- | -------- |
| `<electron/main>` | main process: `app()`, `BrowserWindow`, `Menu`, `Tray`, `ipcMain()`, `dialog()`, `screen()`, `session`, ... | `node` or `mixed` |
| `<electron/renderer>` | renderer or preload script: `ipcRenderer()`, `contextBridge()`, `webFrame()`, `webUtils()` | `mixed` |
| `<electron/utility>` | utility process: `parentPort()`, `net()` | `node` or `mixed` |

The modules of every process (`shell()`, `crashReporter()`, `NativeImage`, ...) and the types more than one process
uses are included by all three.

- The classes are used through pointers. Properties are read with `x->name()` and written with `x->setName(v)`.
- Events use the methods of `node::events::EventEmitter` (`win->on("closed", []() {...})`); listeners take up to three
  `js::value` parameters, to cast to the class of the payload. `ipcMain()` and `ipcRenderer()` have typed listeners.
- Options are JavaScript objects (`js::object`); results with a fixed shape (`Rectangle`, `Display`) are classes.
- The items of a touch bar are created with `electron::TouchBar::createButton(options)` and the like.

- A sandboxed preload script (the default of Electron) can load `electron` only: in it, use no module of Node.js
  and embed the standard library (`--embed-std`). See [examples/sum](examples/sum/README.md).

A bundle that uses these headers needs Electron 45 or later. They depend on `<js>` and `<node/events>`. See
`bindings/README.md`.

## Examples

[examples/](examples/README.md) holds programs ready to build and run.
