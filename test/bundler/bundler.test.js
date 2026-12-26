'use strict';

var assert = require('assert');
var fs = require('fs');
var vm = require('vm');
var test = require('../harness').test;
var compile = require('../../src/index').compile;
var format = require('../../src/diagnostics/format');

function report(result) {
  return result.diagnostics.getAll().map(format.formatDiagnostic).join('');
}

/** Compiles the given files (name -> text); the first entry is not special. */
function build(files, options) {
  var names = Object.keys(files).filter(function (n) { return /\.cpp$/.test(n); });
  var opts = { inputs: names, target: 'es5', platform: 'node', readFile: function (f) {
    if (!files.hasOwnProperty(f)) {
      throw new Error('missing ' + f);
    }
    return files[f];
  } };
  var key;
  for (key in options) {
    if (options.hasOwnProperty(key)) {
      opts[key] = options[key];
    }
  }
  return compile(opts);
}

function exitCode(files, target) {
  var result = build(files, { target: target });
  var sandbox = { process: { exitCode: undefined } };
  assert.ok(result.success, report(result));
  vm.runInNewContext(result.files[0].contents, sandbox);
  return sandbox.process.exitCode;
}

function bothTargets(files, expected) {
  assert.equal(exitCode(files, 'es5'), expected);
  assert.equal(exitCode(files, 'es6'), expected);
}

function errors(files) {
  var result = build(files, {});
  assert.ok(!result.success);
  return report(result);
}

var HEADER = '#pragma once\n' +
  'struct P { int x; P(int v) : x(v) {} int get() const { return x; } };\n' +
  'inline int twice(int v) { return v * 2; }\nint f(int);\n';

test('two units share a header: classes and inline functions are emitted once, overloads agree', function () {
  bothTargets({
    'h.h': HEADER,
    'm1.cpp': '#include "h.h"\nint g(int v);\nint main() { P p(3); return p.get() + twice(2) + f(1) + g(2); }\n',
    'm2.cpp': '#include "h.h"\nint f(int v) { return P(v).get() + 10; }\nint f(double v) { return 0; }\n' +
      'int g(int v) { return twice(P(v).get()); }\n'
  }, 22);
});

test('internal linkage: static functions and constants of the same name in two units', function () {
  bothTargets({
    't.h': '#pragma once\ntemplate <class T> struct Box { T v; Box(T x) : v(x) {} };\n' +
      'template <class T> T sq(T x) { return x * x; }\nstruct Counter { static int count; };\n',
    's1.cpp': '#include "t.h"\nstatic int helper() { return 1; }\nconst int K = 10;\n' +
      'namespace n { int v = 5; int get(); }\nint other();\n' +
      'int main() { Box<int> b(3); return helper() * 100 + other() + n::get() + K + b.v + sq(3) + Counter::count; }\n',
    's2.cpp': '#include "t.h"\nstatic int helper() { return 2; }\nconst int K = 20;\n' +
      'namespace n { extern int v; int get() { return v * 2; } }\nint Counter::count = 7;\n' +
      'int other() { return helper() * 1000 + K; }\n'
  }, 2159);
});

test('multiple definitions of a function or a variable are reported', function () {
  var text = errors({
    'a.cpp': 'int helper(int x) { return x; }\nint shared = 3;\nint main() { return helper(shared); }\n',
    'b.cpp': 'int helper(int x) { return x + 1; }\nint shared = 4;\n'
  });
  assert.ok(text.indexOf('b.cpp:1:5: error: multiple definition of \'helper(int)\'') >= 0);
  assert.ok(text.indexOf('a.cpp:1:5: note: previous definition is here') >= 0);
  assert.ok(text.indexOf('b.cpp:2:5: error: multiple definition of \'shared\'') >= 0);
});

test('inline functions, templates and static functions may be defined in every unit', function () {
  var result = build({
    'h.h': '#pragma once\ninline int a() { return 1; }\ntemplate <class T> T b(T x) { return x; }\nstatic int c() { return 3; }\n',
    'x.cpp': '#include "h.h"\nint main() { return a() + b(2) + c(); }\n',
    'y.cpp': '#include "h.h"\nint other() { return a() + b(1) + c(); }\n'
  }, {});
  assert.ok(result.success, report(result));
});

test('a function used but never defined is an undefined reference', function () {
  var text = errors({
    'a.cpp': 'int missing(int);\nint main() { return missing(1); }\n'
  });
  assert.ok(text.indexOf('a.cpp:2:21: error: undefined reference to \'missing(int)\'') >= 0);
  assert.ok(text.indexOf('a.cpp:1:5: note: declared here') >= 0);
  text = errors({
    'a.cpp': 'extern int value;\nint main() { return value; }\n'
  });
  assert.ok(text.indexOf('error: undefined reference to \'value\'') >= 0);
});

test('a function declared in one unit and defined in another links', function () {
  bothTargets({
    'a.cpp': 'int f(int);\nextern int v;\nint main() { return f(v); }\n',
    'b.cpp': 'int v = 5;\nint f(int x) { return x * 3; }\n'
  }, 15);
});

test('C-linkage declarations of one name with different types in two units are reported', function () {
  var text = errors({
    'a.cpp': 'extern "C" int api(int x) { return x; }\nint main() { return api(1); }\n',
    'b.cpp': 'extern "C" double api(double x);\n'
  });
  assert.ok(text.indexOf('b.cpp:1:19: error: conflicting types for \'api\' with C linkage: ' +
    '\'double (double)\' vs \'int (int)\'') >= 0);
  assert.ok(text.indexOf('a.cpp:1:16: note: previous declaration is here') >= 0);
});

var EXPORTS = 'int counter = 4;\n' +
  'extern "C" int api(int x) { return x + counter; }\n' +
  'extern "C" int level = 9;\n' +
  'namespace n { extern "C" void touch() { counter++; } }\n';

function runExports(options) {
  options.library = true;
  var result = build({ 'e.cpp': EXPORTS }, options);
  var sandbox = { process: { exitCode: undefined, on: function () {} }, exports: {} };
  assert.ok(result.success, report(result));
  vm.runInNewContext(result.files[0].contents, sandbox);
  return sandbox;
}

test('extern "C" symbols are exported on `exports` for Node.js', function () {
  ['es5', 'es6'].forEach(function (target) {
    var sb = runExports({ target: target, platform: 'node' });
    assert.equal(sb.exports.api(2), 6);
    assert.equal(sb.exports.level, 9);
    sb.exports.touch();
    assert.equal(sb.exports.api(2), 7);
    sb.exports.level = 11;
    assert.equal(sb.exports.level, 11);
    assert.equal(sb.api, undefined);
  });
});

test('extern "C" symbols are exported on the global object for the browser', function () {
  var sb = runExports({ platform: 'browser' });
  assert.equal(sb.api(2), 6);
  assert.equal(sb.level, 9);
  assert.equal(Object.keys(sb.exports).length, 0);
  assert.equal(typeof sb.library_destroy, 'function');
});

test('--exports both and mixed platforms use both targets', function () {
  var sb = runExports({ platform: 'node', exports: 'both' });
  assert.equal(sb.api(1), 5);
  assert.equal(sb.exports.api(1), 5);
  sb = runExports({ platform: 'mixed' });
  assert.equal(sb.api(1), 5);
  assert.equal(sb.exports.api(1), 5);
});

test('a program exports nothing: only a library does', function () {
  var result = build({ 'e.cpp': EXPORTS + 'int main() { return api(0); }\n' }, { exports: 'both' });
  var sandbox = { process: { exitCode: undefined }, exports: {} };
  assert.ok(result.success, report(result));
  assert.ok(result.files[0].contents.indexOf('$export') < 0);
  vm.runInNewContext(result.files[0].contents, sandbox);
  assert.equal(Object.keys(sandbox.exports).length, 0);
  assert.equal(sandbox.api, undefined);
});

test('minified bundles keep the exported names', function () {
  var sb = runExports({ platform: 'node', minify: true });
  assert.equal(sb.exports.api(2), 6);
  assert.equal(sb.exports.level, 9);
});

var LIFE = '#include <cstdio>\n' +
  'struct Log { Log() { printf("init\\n"); } ~Log() { printf("destroy\\n"); } };\n' +
  'Log life;\n' +
  'extern "C" int one() { return 1; }\n';

/** Compiles a library source that includes standard headers. */
function buildLibrary(source, options) {
  options.library = true;
  options.readFile = function (file) {
    return file === 'l.cpp' ? source : fs.readFileSync(file, 'utf8');
  };
  return build({ 'l.cpp': source }, options);
}

/** A host that records the listeners and the output of a library. */
function load(options, host, source) {
  var result = buildLibrary(source || LIFE, options);
  var seen = { out: '', on: {} };
  var listen = function (name, f) { seen.on[name] = f; };
  var write = function (text) { seen.out += text; };
  assert.ok(result.success, report(result));
  seen.sandbox = host(listen, write);
  vm.runInNewContext(result.files[0].contents, seen.sandbox);
  return seen;
}

test('a library is initialized when loaded and destroyed once when Node.js exits', function () {
  ['es5', 'es6'].forEach(function (target) {
    var seen = load({ target: target, output: 'out/my-lib.js' },
      function (listen, write) {
        return { exports: {}, process: { on: listen, stdout: { write: write } } };
      });
    assert.equal(seen.out, 'init\n');
    assert.equal(seen.sandbox.exports.one(), 1);
    seen.sandbox.exports.destroy();
    seen.on.exit();
    assert.equal(seen.out, 'init\ndestroy\n');
  });
});

test('Electron\'s main process also destroys a library when the application quits', function () {
  var events = {};
  var seen = load({}, function (listen, write) {
    return { exports: {}, require: function () {
      return { app: { on: function (name, f) { events[name] = f; } } };
    }, process: { on: listen, type: 'browser', versions: { electron: '40.0.0' },
      stdout: { write: write } } };
  });
  events.quit();
  assert.equal(seen.out, 'init\ndestroy\n');
});

test('a page destroys a library when it is left for good', function () {
  var seen = load({ platform: 'browser', output: 'ui.js' }, function (listen, write) {
    var sandbox = { console: { log: write }, addEventListener: listen, onpagehide: null };
    sandbox.window = sandbox;
    return sandbox;
  });
  assert.equal(typeof seen.sandbox.ui_destroy, 'function');
  assert.equal(seen.on.beforeunload, undefined);
  seen.on.pagehide({ persisted: true });
  assert.equal(seen.out.indexOf('destroy'), -1);
  seen.on.pagehide({ persisted: false });
  assert.ok(seen.out.indexOf('destroy') >= 0);
});

test('a page without pagehide destroys a library on beforeunload', function () {
  var seen = load({ platform: 'browser' }, function (listen, write) {
    var sandbox = { console: { log: write }, addEventListener: listen };
    sandbox.window = sandbox;
    return sandbox;
  });
  seen.on.beforeunload();
  assert.ok(seen.out.indexOf('destroy') >= 0);
});

test('a library may define main, which nothing starts', function () {
  var seen = load({ platform: 'node' }, function (listen, write) {
    return { exports: {}, process: { on: listen, stdout: { write: write } } };
  }, LIFE + 'int main(int argc, char** argv) { printf("main\\n"); return argc; }\n');
  seen.on.exit();
  assert.equal(seen.out, 'init\ndestroy\n');
  assert.equal(seen.sandbox.process.exitCode, undefined);
});

test('a library has no threads and keeps the name destroy', function () {
  var fail = function (source, message) {
    var result = buildLibrary(source, {});
    assert.ok(!result.success);
    assert.ok(report(result).indexOf(message) >= 0, report(result));
  };
  fail('extern "C" void destroy() {}\n', '\'destroy\' is the name of the destructor of the library');
  fail('#include <thread>\nvoid f() {}\nextern "C" void go() { std::thread t(f); t.join(); }\n',
    'a library cannot use threads');
});
