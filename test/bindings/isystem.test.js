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
