'use strict';

var assert = require('assert');
var vm = require('vm');
var test = require('../harness').test;
var J = require('../../src/codegen/js-ast');
var printer = require('../../src/codegen/printer');
var renameLocals = require('../../src/codegen/minify-names').renameLocals;
var compile = require('../../src/index').compile;

function minified(program) {
  renameLocals(program);
  return printer.print(program, { minify: true }).replace(/\n$/, '');
}

/** `(function () { body })();` */
function iife(body) {
  return J.program([J.exprStmt(J.call(J.functionExpr(null, [], J.block(body)), []))]);
}

test('locals and parameters get short names, globals and properties keep theirs', function () {
  var program = iife([
    J.functionDecl('compute', ['first', 'second'], J.block([
      J.varDecl('var', [{ name: 'total', init: J.binary('+', J.id('first'), J.id('second')) }]),
      J.exprStmt(J.call(J.member(J.id('console'), 'log'), [J.id('total')])),
      J.returnStmt(J.member(J.id('total'), 'length'))]))
  ]);
  assert.equal(minified(program),
    '(function(){function a(b,c){var a=b+c;console.log(a);return a.length;}})();');
});

test('an inner binding never captures a name the inner code needs from outside', function () {
  var program = iife([
    J.varDecl('var', [{ name: 'outer', init: J.literal(1) }]),
    J.functionDecl('f', ['x'], J.block([
      J.varDecl('var', [{ name: 'local', init: J.literal(2) }]),
      J.returnStmt(J.binary('+', J.binary('+', J.id('outer'), J.id('x')), J.id('local')))]))
  ]);
  assert.equal(minified(program),
    '(function(){var a=1;function b(b){var c=2;return a+b+c;}})();');
});

test('a global used inside is not taken as a new name', function () {
  var program = iife([
    J.functionDecl('f', ['x'], J.block([
      J.returnStmt(J.binary('+', J.id('a'), J.id('x')))]))
  ]);
  // `a` is a global here, so neither the function nor the parameter can be named `a`.
  assert.equal(minified(program), '(function(){function b(b){return a+b;}})();');
});

test('names used by inline JavaScript stay', function () {
  var program = iife([
    J.functionDecl('f', ['$0', 'other'], J.block([
      J.returnStmt(J.binary('+', J.raw('$0 * 2', 0), J.id('other')))]))
  ]);
  assert.equal(minified(program), '(function(){function a($0,a){return ($0 * 2)+a;}})();');
});

test('property names, object keys, labels and method names are not renamed', function () {
  var program = iife([
    J.functionDecl('f', ['value'], J.block([
      J.labeled('loop', J.forStmt(null, null, null, J.block([J.breakStmt('loop')]))),
      J.returnStmt(J.object([J.property('value', J.member(J.id('value'), 'value'))]))]))
  ]);
  assert.equal(minified(program),
    '(function(){function a(a){loop:for(;;){break loop;}return {value:a.value};}})();');
});

test('ES6 classes: the class and the methods keep working', function () {
  var program = iife([
    J.classNode('Counter', null, [
      J.method('constructor', [], J.block([J.exprStmt(J.assign(J.member(J.thisExpr(), 'n'), J.literal(0)))])),
      J.method('add', ['amount'], J.block([J.exprStmt(J.assign(J.member(J.thisExpr(), 'n'),
        J.id('amount'), '+='))]))]),
    J.varDecl('var', [{ name: 'c', init: J.newExpr(J.id('Counter')) }])
  ]);
  assert.equal(minified(program),
    '(function(){class a{constructor(){this.n=0;}add(a){this.n+=a;}}var b=new a();})();');
});

function runBoth(text, target) {
  function go(minify) {
    var result = compile({ inputs: ['main.cpp'], target: target || 'es5', platform: 'node', minify: minify,
      readFile: function () { return text; } });
    var sandbox = { process: { exitCode: undefined } };
    assert.ok(result.success, result.diagnostics.format ? result.diagnostics.format() : '');
    vm.runInNewContext(result.files[0].contents, sandbox);
    return { code: sandbox.process.exitCode, text: result.files[0].contents };
  }
  return { plain: go(false), min: go(true) };
}

var PROGRAMS = [
  'struct A { int v; A(int x) : v(x) {} virtual int get() const { return v; } };\n' +
    'struct B : A { B(int x) : A(x * 2) {} int get() const { return A::get() + 1; } };\n' +
    'int apply(const A &a) { return a.get(); }\n' +
    'int main() { B b(5); int total = 0; for (int i = 0; i < 4; i++) { total += i * apply(b); } return total; }\n',
  'extern "JS" { namespace Math { double floor(double x); } }\n' +
    'int main() { int x = 7; int r = 0; __js__("%0 = %1 * 3;" : "=" (r) : (x)); return r + (int)Math::floor(2.5); }\n',
  'int main() { int s = 0; auto f = [&s](int k) { s += k; return s; }; for (int i = 1; i <= 4; i++) f(i); return s; }\n'
];

test('minified programs behave like the plain ones, on both targets', function () {
  PROGRAMS.forEach(function (text) {
    ['es5', 'es6'].forEach(function (target) {
      var r = runBoth(text, target);
      assert.equal(r.min.code, r.plain.code);
      assert.ok(r.min.text.length < r.plain.text.length);
    });
  });
  assert.equal(runBoth(PROGRAMS[0]).min.code, 66);
  assert.equal(runBoth(PROGRAMS[1]).min.code, 23);
  assert.equal(runBoth(PROGRAMS[2]).min.code, 10);
});
