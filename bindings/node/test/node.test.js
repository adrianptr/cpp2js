'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/fs>\n#include <node/path>\n#include <node/os>\n#include <node/process>\n#include <node/child_process>\n' +
  'int main() {\n' +
  '  std::string p = node::path::join("/tmp", "x.txt");\n' +
  '  node::fs::writeFileSync(p.c_str(), "hi");\n' +
  '  js::array<std::string> names = node::fs::readdirSync("/tmp");\n' +
  '  node::fs::readFile(p.c_str(), [](js::value err, std::string data) { node::process::write(("read " + data + "\\n").c_str()); });\n' +
  '  node::process::write((node::fs::readFileSync(p.c_str()) + " " + node::path::basename(p.c_str(), ".txt") + " " + names[0] + " " +\n' +
  '     node::process::env("HOME") + " " + node::os::platform() + " " + node::child_process::execSync("echo ok")).c_str());\n' +
  '  return node::fs::existsSync(p.c_str()) ? 3 : 0;\n' +
  '}\n';

test('<node/...>: fs, path, os, process and child_process; an error on a browser (D-025, D-118)', function () {
  var out = [];
  var files = {};
  var modules = {
    fs: { writeFileSync: function (p, d) { files[p] = d; }, readFileSync: function (p) { return files[p]; },
      readdirSync: function () { return ['a', 'b']; }, existsSync: function (p) { return p in files; },
      readFile: function (p, enc, cb) { cb(null, files[p]); } },
    path: { join: function (a, b) { return a + '/' + b; }, basename: function (p, e) { return p.split('/').pop().replace(e, ''); } },
    os: { platform: function () { return 'linux'; } },
    child_process: { execSync: function (c) { return c.replace('echo ', ''); } }
  };
  var bad = support.build(PROGRAM, { platform: 'browser' });
  var result;
  assert.ok(!bad.success);
  assert.ok(/needs --platform node or mixed/.test(support.report(bad)));
  ['es5', 'es6'].forEach(function (target) {
    out = [];
    result = support.run(PROGRAM, { target: target, platform: 'node' }, {
      require: function (name) { return modules[name]; },
      process: { exitCode: undefined, env: { HOME: '/home/x' }, stdout: { write: function (s) { out.push(s); } } } });
    assert.equal(out.join(''), 'read hi\nhi x a /home/x linux ok');
  });
});
