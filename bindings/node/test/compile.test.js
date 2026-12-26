'use strict';

var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var HEADERS = ['path', 'os', 'events', 'process', 'fs', 'child_process', 'querystring', 'url', 'util', 'buffer', 'stream', 'net', 'http', 'https', 'crypto', 'dns', 'readline', 'zlib', 'timers', 'string_decoder', 'tty', 'dgram', 'tls', 'http2', 'worker_threads', 'cluster', 'vm', 'v8', 'perf_hooks', 'assert', 'console', 'module', 'async_hooks', 'diagnostics_channel', 'inspector', 'test', 'sqlite', 'repl', 'trace_events', 'wasi', 'sea'];

test('<node/...>: every function and method of every header compiles, es5 and es6', function () {
  support.checkDeclarations(HEADERS.map(function (name) {
    return { file: path.join(__dirname, '../include/node', name), include: 'node/' + name, min: /^(trace_events|wasi|sea)$/.test(name) ? 1 : 7 };
  }), ['es5', 'es6'], 'node');
});
