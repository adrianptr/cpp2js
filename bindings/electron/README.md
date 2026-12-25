# electron — Electron APIs

`<electron/main>` (main process: `electron::app()`, `BrowserWindow`, `ipcMain()`, `dialog()`, `shell()`, `clipboard()`)
and `<electron/renderer>` (renderer process: `ipcRenderer()`), loaded with `require('electron')` at run time (D-031).

Needs `--platform node` or `mixed` for the main process and `mixed` for the renderer. Uses `js::promise` of `<js>`.
Meant to move to its own repository: it depends only on `<js>`. See `bindings/README.md`.
