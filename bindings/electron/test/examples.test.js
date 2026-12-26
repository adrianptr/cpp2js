'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

function now(value) {
  return { then: function (f) { return now(f(value)); } };
}

var handlers = {};
var listeners = {};
var electron = {
  app: { whenReady: function () { return now(); }, getAppPath: function () { return '/app'; }, quit: function () {} },
  ipcMain: {
    handle: function (channel, f) { handlers[channel] = f; },
    on: function (channel, f) { listeners[channel] = f; }
  },
  ipcRenderer: {
    invoke: function (channel, value) { return now(handlers[channel]({}, value)); },
    send: function (channel, value) { listeners[channel]({}, value); }
  },
  BrowserWindow: function (options) {
    this.loadFile = function () { return now(); };
    this.getBounds = function () { return { width: options.width, height: options.height }; };
  }
};

// Both processes run here, one after the other: `electron` is simulated, the other modules are of Node.js.
var HOSTS = {
  sum: {
    globals: function () {
      return { require: function (name) { return name === 'electron' ? electron : require(name); } };
    }
  }
};

examples(path.join(__dirname, '..', 'examples'), HOSTS);
