'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

// The exports of each module in Node.js 24; names starting with `_` are internal.
var EXPORTS = {
  path: ['resolve', 'normalize', 'isAbsolute', 'join', 'relative', 'toNamespacedPath', 'dirname', 'basename',
    'extname', 'format', 'parse', 'matchesGlob', 'sep', 'delimiter', 'win32', 'posix'],
  os: ['arch', 'availableParallelism', 'cpus', 'endianness', 'freemem', 'getPriority', 'homedir', 'hostname',
    'loadavg', 'networkInterfaces', 'platform', 'release', 'setPriority', 'tmpdir', 'totalmem', 'type', 'userInfo',
    'uptime', 'version', 'machine', 'constants', 'EOL', 'devNull']
};

test('<node/path>, <node/os>: every export of the module has a binding (D-135)', function () {
  Object.keys(EXPORTS).forEach(function (name) {
    var header = fs.readFileSync(path.join(__dirname, '../include/node', name), 'utf8');
    var missing = EXPORTS[name].filter(function (e) { return header.indexOf('"' + e + '"') < 0; });
    assert.deepEqual(missing, [], name);
  });
});

var PROGRAM = '#include <node/path>\n#include <node/os>\n#include <node/process>\n' +
  'namespace p = node::path;\n' +
  'namespace os = node::os;\n' +
  'int main() {\n' +
  '  std::string dir = "/a/b";\n' +
  '  p::ParsedPath f = p::parse("/x/y/z.tar.gz");\n' +
  '  std::string out = p::join(dir, "c", "..", "d") + " " + p::relative("/a/b/c", "/a/d") + " " + f.dir + " " + f.name + f.ext;\n' +
  '  f.base = ""; f.ext = ".zip";\n' +
  '  out += " " + p::format(f) + " " + p::win32().join("a", "b") + " " + p::posix().sep() + p::delimiter();\n' +
  '  out += " " + os::type() + " " + os::endianness() + " " + std::to_string(os::loadavg().size()) + " " + os::userInfo().username;\n' +
  '  out += " " + std::to_string((int)os::cpus().size() == os::cpuCount()) + " " + std::to_string(os::constants().get("signals").get("SIGINT").to_int());\n' +
  '  out += " " + std::to_string(os::interfaceNames().size()) + " " + std::to_string(os::networkInterfaces("none").size());\n' +
  '  node::process::write(out.c_str());\n' +
  '  return 0;\n' +
  '}\n';

test('<node/path>, <node/os>: the values are those of Node.js, es5 and es6', function () {
  var nodePath = require('path');
  var os = require('os');
  var parsed = nodePath.parse('/x/y/z.tar.gz');
  var expected = [nodePath.join('/a/b', 'c', '..', 'd'), nodePath.relative('/a/b/c', '/a/d'), parsed.dir,
    parsed.name + parsed.ext, nodePath.format({ root: parsed.root, dir: parsed.dir, name: parsed.name, ext: '.zip' }),
    nodePath.win32.join('a', 'b'), '/' + nodePath.delimiter, os.type(), os.endianness(), os.loadavg().length,
    os.userInfo().username, 1, os.constants.signals.SIGINT, Object.keys(os.networkInterfaces()).length, 0].join(' ');
  ['es5', 'es6'].forEach(function (target) {
    var out = [];
    support.run(PROGRAM, { target: target, platform: 'node' }, { require: require,
      process: { exitCode: undefined, stdout: { write: function (s) { out.push(s); } } } });
    assert.equal(out.join(''), expected);
  });
});
