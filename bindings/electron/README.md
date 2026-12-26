# electron — Electron APIs

`<electron/main>` (main process: `electron::app()`, `BrowserWindow`, `ipcMain()`, `dialog()`, `shell()`, `clipboard()`)
and `<electron/renderer>` (renderer process: `ipcRenderer()`), loaded with `require('electron')` at run time (D-031).

The classes are the ones of Electron, used through pointers (`win->loadFile(path)`), with the dynamic access of
`js::reference`; `static_cast<electron::BrowserWindow *>(value)` takes a `js::value` as one of them.

Needs `--platform node` or `mixed` for the main process and `mixed` for the renderer. Uses `js::promise` of `<js>`.
Meant to move to its own repository: it depends only on `<js>`. See `bindings/README.md`.
