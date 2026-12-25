'use strict';

var assert = require('assert');
var fs = require('fs');
var vm = require('vm');
var test = require('../harness').test;
var compile = require('../../src/index').compile;

/** The program uses the console, the error output, the clocks, the standard input and exit(). */
var PROGRAM = '#include <iostream>\n#include <cstdio>\n#include <chrono>\n#include <cstdlib>\n#include <string>\n' +
  'int main() {\n' +
  '  std::string word; int n = 0;\n' +
  '  std::cin >> word >> n;\n' +
  '  std::cout << "a" << n << word << "\\n";\n' +
  '  std::cerr << "e\\n";\n' +
  '  std::printf("p%d\\n", 2);\n' +
  '  std::cout << "partial";\n' +
  '  std::chrono::steady_clock::time_point t = std::chrono::steady_clock::now();\n' +
  '  if (t.time_since_epoch().count() < 0) { return 9; }\n' +
  '  std::exit(5);\n' +
  '}\n';

function build(platform, text) {
  var result = compile({ inputs: ['main.cpp'], target: 'es5', platform: platform, embedStd: true,
    readFile: function (f) { return f === 'main.cpp' ? (text || PROGRAM) : fs.readFileSync(f, 'utf8'); } });
  assert.ok(result.success, result.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
  return result.files[0].contents;
}

/** Runs the code; returns what the fake host saw. */
function run(code, host) {
  var seen = { out: [], err: [], log: [], error: [], exit: null };
  var context = { Math: Math, Date: Date, parseInt: parseInt, parseFloat: parseFloat };
  if (host.process) {
    context.process = { exitCode: undefined, hrtime: process.hrtime,
      stdout: { write: function (s) { seen.out.push(s); } }, stderr: { write: function (s) { seen.err.push(s); } },
      exit: function (c) { seen.exit = c; } };
  }
  if (host.console) {
    context.console = { log: function (s) { seen.log.push(s); }, error: function (s) { seen.error.push(s); } };
  }
  if (host.stdin !== undefined) {
    context.require = function () { return { readFileSync: function () { return host.stdin; } }; };
  }
  if (host.prompt) {
    context.prompt = function () { return host.prompt; };
    context.performance = { now: function () { return 5; } };
  }
  try {
    vm.runInNewContext(code, context);
  } catch (e) {
    seen.thrown = String(e.message);
  }
  return seen;
}

test('platform node: standard streams of process, process.exit, no browser objects (D-013, D-015)', function () {
  var code = build('node');
  var seen = run(code, { process: true, stdin: 'hello 42' });
  assert.equal(seen.out.join(''), 'a42hello\np2\npartial');
  assert.equal(seen.err.join(''), 'e\n');
  assert.equal(seen.exit, 5);
  assert.ok(!/console\.|prompt|performance/.test(code), 'only the Node.js layer is generated');
});

test('platform browser: console lines, prompt() as the input, exit() throws, no Node.js objects (D-013, D-015)', function () {
  var code = build('browser');
  var seen = run(code, { console: true, prompt: 'hello 42' });
  assert.deepEqual(seen.log, ['a42hello', 'p2']);
  assert.deepEqual(seen.error, ['e']);
  assert.equal(seen.thrown, 'exit(5)');
  assert.ok(!/process|require\(/.test(code), 'only the browser layer is generated');
});

test('platform mixed: Node.js objects when they exist, the console otherwise (D-013, D-015)', function () {
  var code = build('mixed');
  var withProcess = run(code, { process: true, console: true, stdin: 'hello 42' });
  var withoutProcess = run(code, { console: true });
  assert.equal(withProcess.out.join(''), 'a42hello\np2\npartial');
  assert.equal(withProcess.exit, 5);
  assert.deepEqual(withProcess.log, []);
  assert.deepEqual(withoutProcess.log, ['a0', 'p2']);
  assert.deepEqual(withoutProcess.error, ['e']);
});

test('an uncaught exception is reported on the error output of each platform', function () {
  var text = '#include <stdexcept>\nint main() { throw std::runtime_error("x"); }\n';
  var node = run(build('node', text), { process: true });
  var browser = run(build('browser', text), { console: true });
  assert.ok(/terminate called after throwing an instance of/.test(node.err.join('')));
  assert.ok(/terminate called after throwing an instance of/.test(browser.error.join('')));
  assert.ok(!/process/.test(build('browser', text)));
});

test('a program refuses a standard library built for another platform or target (D-120)', function () {
  var text = '#include <iostream>\nint main() { std::cout << "x"; return 0; }\n';
  function files(platform, target) {
    var r = compile({ inputs: ['main.cpp'], target: target, platform: platform, stdOut: 'lib.js', output: 'p.js',
      readFile: function (f) { return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8'); } });
    assert.ok(r.success, r.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    return { lib: r.files.filter(function (f) { return f.path === 'lib.js'; })[0].contents,
      program: r.files.filter(function (f) { return f.path === 'p.js'; })[0].contents };
  }
  function runBoth(lib, program) {
    var out = [];
    var context = vm.createContext({ process: { stdout: { write: function (s) { out.push(s); } } }, console: { log: function () {} }, Math: Math });
    vm.runInContext(lib, context);
    vm.runInContext(program, context);
    return out.join('');
  }
  var nodeEs5 = files('node', 'es5');
  var browserEs5 = files('browser', 'es5');
  var nodeEs6 = files('node', 'es6');
  assert.equal(runBoth(nodeEs5.lib, nodeEs5.program), 'x');
  assert.throws(function () { runBoth(browserEs5.lib, nodeEs5.program); }, /built for \(platform\/target\) browser\/es5, but this program is node\/es5/);
  assert.throws(function () { runBoth(nodeEs6.lib, nodeEs5.program); }, /node\/es6/);
});

test('variadic functions of a separate standard library receive their arguments', function () {
  var text = '#include <cstdio>\nint main() { char b[32]; snprintf(b, sizeof b, "%d-%d", 3, 4); printf("%s %.1f\\n", b, 2.5); return 0; }\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = [];
    var context = vm.createContext({ process: { stdout: { write: function (s) { out.push(s); } } },
      console: { log: function () {} }, Math: Math });
    var r = compile({ inputs: ['main.cpp'], target: target, platform: 'node', stdOut: 'lib.js', output: 'p.js',
      readFile: function (f) { return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8'); } });
    assert.ok(r.success, r.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    ['lib.js', 'p.js'].forEach(function (path) {
      vm.runInContext(r.files.filter(function (f) { return f.path === path; })[0].contents, context);
    });
    assert.equal(out.join(''), '3-4 2.5\n');
  });
});
