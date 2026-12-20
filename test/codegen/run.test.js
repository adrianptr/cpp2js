'use strict';

var assert = require('assert');
var vm = require('vm');
var test = require('../harness').test;
var compile = require('../../src/index').compile;

/**
 * Compiles a program for Node.js, runs it in a sandbox and returns the exit
 * code that `main()` leaves in `process.exitCode`.
 *
 * @param {string} text C++ source.
 * @param {string} [target] `es5` (default) or `es6`.
 * @returns {number}
 */
function run(text, target) {
  var result = compile({
    inputs: ['main.cpp'],
    target: target || 'es5',
    platform: 'node',
    readFile: function () { return text; }
  });
  var sandbox = { process: { exitCode: undefined } };
  assert.ok(result.files.length === 1, result.diagnostics.format ? result.diagnostics.format() : 'no output');
  vm.runInNewContext(result.files[0].contents, sandbox);
  return sandbox.process.exitCode;
}

test('main() result becomes the exit code', function () {
  assert.equal(run('int main() { return 42; }'), 42);
});

test('functions, loops and integer arithmetic', function () {
  assert.equal(run('int add(int a, int b) { return a + b; }\n' +
    'int main() { int s = 0; for (int i = 0; i < 5; ++i) s = add(s, i); return s; }'), 10);
});

test('int arithmetic wraps and divides like C++', function () {
  assert.equal(run('int main() { int x = 2147483647; x = x + 1; return x < 0 ? 1 : 0; }'), 1);
  assert.equal(run('int main() { return -7 / 2; }'), -3);
  assert.equal(run('int main() { return -7 % 3; }'), -1);
});

test('while, do-while, if and switch', function () {
  assert.equal(run('int main() { int n = 0; while (n < 3) n++; do { n += 2; } while (n < 4);' +
    ' switch (n) { case 5: return 7; default: return 1; } }'), 7);
});

test('namespaces and overloaded functions', function () {
  assert.equal(run('namespace a { int f(int x) { return x; } double f(double x) { return x * 2; } }\n' +
    'int main() { return a::f(3) + (int)a::f(2.5); }'), 8);
});
