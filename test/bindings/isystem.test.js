'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var test = require('../harness').test;
var compile = require('../../src/index').compile;

test('--isystem adds the include directory of a binding package that lives outside cpp2js (D-118)', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-pkg-'));
  var source = '#include <mylib>\nint main() { return mylib::twice(21) + mylib::unused(); }\n';
  var result;
  var code;
  fs.mkdirSync(path.join(dir, 'include'));
  fs.writeFileSync(path.join(dir, 'include', 'mylib'),
    'namespace mylib { inline int twice(int x) { return 2 * x; } inline int unused() { return 0; } }\n');
  function build(extra) {
    var opts = { inputs: ['main.cpp'], target: 'es5', platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? source : fs.readFileSync(f, 'utf8'); } };
    var key;
    for (key in extra) {
      opts[key] = extra[key];
    }
    return compile(opts);
  }
  try {
    assert.ok(!build({}).success);
    result = build({ isystem: [path.join(dir, 'include')] });
    assert.ok(result.success);
    code = result.files[0].contents;
    assert.ok(code.indexOf('twice') !== -1);
  } finally {
    fs.unlinkSync(path.join(dir, 'include', 'mylib'));
    fs.rmdirSync(path.join(dir, 'include'));
    fs.rmdirSync(dir);
  }
});

test('-L and -l find a library in a search path, like a linker; a missing library is an error (D-119)', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-lib-'));
  var source = '#include <mylib>\nint main() { return mylib::twice(21); }\n';
  function build(extra) {
    var opts = { inputs: ['main.cpp'], target: 'es5', platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? source : fs.readFileSync(f, 'utf8'); } };
    var key;
    for (key in extra) {
      opts[key] = extra[key];
    }
    return compile(opts);
  }
  fs.mkdirSync(path.join(dir, 'cpp2js-mylib'));
  fs.mkdirSync(path.join(dir, 'cpp2js-mylib', 'include'));
  fs.writeFileSync(path.join(dir, 'cpp2js-mylib', 'include', 'mylib'), 'namespace mylib { inline int twice(int x) { return 2 * x; } }\n');
  try {
    assert.ok(!build({}).success);
    assert.ok(!build({ libraries: ['mylib'] }).success);
    assert.ok(build({ libraries: ['mylib'], libraryPaths: [dir] }).success);
    assert.ok(/cannot find library 'nothing'/.test(build({ libraries: ['nothing'], libraryPaths: [dir] })
      .diagnostics.getAll().map(function (d) { return d.message; }).join('\n')));
    // The packages shipped in bindings/ are libraries too.
    assert.ok(!/cannot find library/.test(build({ libraries: ['node', 'electron'] }).diagnostics.getAll()
      .map(function (d) { return d.message; }).join('\n')));
  } finally {
    fs.unlinkSync(path.join(dir, 'cpp2js-mylib', 'include', 'mylib'));
    fs.rmdirSync(path.join(dir, 'cpp2js-mylib', 'include'));
    fs.rmdirSync(path.join(dir, 'cpp2js-mylib'));
    fs.rmdirSync(dir);
  }
});
