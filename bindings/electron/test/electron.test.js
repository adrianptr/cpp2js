'use strict';

var assert = require('assert');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var MAIN = '#include <electron/main>\n' +
  'int main() {\n' +
  '  electron::app()->whenReady().done([](js::value) {\n' +
  '    js::object o; o.set("width", 800); o.set("height", 600);\n' +
  '    electron::BrowserWindow *w = new electron::BrowserWindow(o);\n' +
  '    w->loadFile("index.html"); w->setTitle("hi");\n' +
  '    electron::ipcMain()->on("ping", [w](electron::IpcMainEvent *e, js::value data) mutable { w->webContents()->send("pong", data); });\n' +
  '    electron::ipcMain()->handle("sum", [](electron::IpcMainInvokeEvent *e, js::value d) { return js::value(d.get("a").to_int() + d.get("b").to_int()); });\n' +
  '  });\n' +
  '  electron::app()->on("window-all-closed", []() { electron::app()->quit(); });\n' +
  '  return 0;\n' +
  '}\n';

var RENDERER = '#include <electron/renderer>\n' +
  'int main() { js::value d = js::value::object(); d.set("a", 1); electron::ipcRenderer()->send("ping", d);\n' +
  '  electron::ipcRenderer()->invoke("sum", d).done([](js::value r) { electron::ipcRenderer()->send("got", r); }); return 0; }\n';

function sync(value) {
  return { then: function (f) { return sync(f(value)); } };
}

test('<electron/main> drives app, windows and IPC; platform checks (D-118)', function () {
  var log = [];
  var handlers = {};
  var window;
  var electron = {
    app: { whenReady: function () { return sync(null); }, on: function (e, f) { handlers[e] = f; }, quit: function () { log.push('quit'); } },
    BrowserWindow: function (o) {
      window = this;
      log.push('window ' + o.width + 'x' + o.height);
      this.loadFile = function (p) { log.push('load ' + p); return sync(null); };
      this.setTitle = function (t) { log.push('title ' + t); };
      this.webContents = { send: function (c, d) { log.push('send ' + c + ' ' + d); } };
    },
    ipcMain: { on: function (c, f) { handlers[c] = f; }, handle: function (c, f) { handlers[c] = f; } }
  };
  var bad = support.build(MAIN, { platform: 'browser' });
  assert.ok(!bad.success);
  assert.ok(/needs --platform node or mixed/.test(support.report(bad)));
  assert.ok(!support.build(RENDERER, { platform: 'node' }).success);
  support.run(MAIN, { target: 'es6', platform: 'node' }, { require: function () { return electron; } });
  handlers.ping({}, 'hello');
  handlers['window-all-closed']();
  assert.equal(handlers.sum({}, { a: 2, b: 3 }), 5);
  assert.deepEqual(log, ['window 800x600', 'load index.html', 'title hi', 'send pong hello', 'quit']);
  assert.ok(window);
});

test('<electron/renderer> sends and invokes over IPC (D-118)', function () {
  var sent = [];
  var electron = { ipcRenderer: { send: function (c, d) { sent.push(c + ':' + (d.a !== undefined ? d.a : d)); },
    invoke: function () { return sync(7); } } };
  // A sandboxed preload script can load `electron` only: a module nothing uses is not required.
  assert.ok(!/require\('events'\)/.test(support.build(RENDERER, { target: 'es6', platform: 'mixed' }).files[0].contents));
  support.run(RENDERER, { target: 'es6', platform: 'mixed' }, { require: function () { return electron; } });
  assert.deepEqual(sent, ['ping:1', 'got:7']);
});

var WIDE = '#include <electron/main>\n' +
  'int main() {\n' +
  '  electron::BrowserWindow *w = new electron::BrowserWindow();\n' +
  '  electron::Rectangle *r = w->getBounds();\n' +
  '  w->setBounds(r);\n' +
  '  w->webContents()->send("data", r->width(), "two");\n' +
  '  w->on("closed", []() { electron::app()->quit(); });\n' +
  '  electron::Tray *tray = new electron::Tray("icon.png");\n' +
  '  js::object item; item.set("label", "Quit");\n' +
  '  js::array<js::value> items; items.push_back(item);\n' +
  '  tray->setContextMenu(electron::Menu::buildFromTemplate(items));\n' +
  '  tray->setToolTip(electron::app()->getName().c_str());\n' +
  '  electron::Display *d = electron::screen()->getPrimaryDisplay();\n' +
  '  electron::TouchBarButton *b = electron::TouchBar::createButton(js::object());\n' +
  '  b->setLabel(electron::BrowserWindow::getAllWindows().size() ? "open" : "none");\n' +
  '  electron::nativeTheme()->setThemeSource("dark");\n' +
  '  electron::app()->exit((int)d->workAreaSize()->width());\n' +
  '  return 0;\n' +
  '}\n';

test('<electron/main>: windows, menus, tray, screen and touch bar (D-150)', function () {
  var log = [];
  var bounds = { width: 640 };
  var events = {};
  function BrowserWindow() {
    this.getBounds = function () { return bounds; };
    this.setBounds = function (b) { log.push('bounds ' + (b === bounds)); };
    this.webContents = { send: function () { log.push('send ' + Array.prototype.join.call(arguments, ',')); } };
    this.on = function (name, f) { events[name] = f; };
  }
  BrowserWindow.getAllWindows = function () { return [1]; };
  var button = {};
  var TouchBar = { TouchBarButton: function () { return button; } };
  var electron = {
    app: { getName: function () { return 'demo'; }, exit: function (c) { log.push('exit ' + c); }, quit: function () { log.push('quit'); } },
    BrowserWindow: BrowserWindow,
    Tray: function (icon) {
      this.setContextMenu = function (m) { log.push(icon + ' ' + m); };
      this.setToolTip = function (t) { log.push('tip ' + t); };
    },
    Menu: { buildFromTemplate: function (t) { return { toString: function () { return t[0].label; } }; } },
    screen: { getPrimaryDisplay: function () { return { workAreaSize: { width: 3 } }; } },
    TouchBar: TouchBar,
    nativeTheme: {}
  };
  support.run(WIDE, { target: 'es6', platform: 'node' }, { require: function () { return electron; } });
  events.closed();
  assert.strictEqual(electron.nativeTheme.themeSource, 'dark');
  assert.strictEqual(button.label, 'open');
  assert.deepEqual(log, ['bounds true', 'send data,640,two', 'icon.png Quit', 'tip demo', 'exit 3', 'quit']);
});

test('<electron/...>: every function and method of the header compiles', function () {
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/electron/__common'), include: 'electron/__common', min: 300 },
    { file: path.join(__dirname, '../include/electron/main'), include: 'electron/main', min: 300 },
    { file: path.join(__dirname, '../include/electron/renderer'), include: 'electron/renderer', min: 10 }
  ], ['es5', 'es6'], 'mixed');
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/electron/utility'), include: 'electron/utility', min: 5 }
  ], ['es5', 'es6'], 'node');
});
