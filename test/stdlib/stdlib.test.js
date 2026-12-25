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

/** Compiles `text` as main.cpp (headers come from `include/`). */
function build(text, target, extra) {
  var opts = { inputs: ['main.cpp'], target: target || 'es5', platform: 'node',
    readFile: function (f) {
      return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8');
    } };
  var key;
  for (key in extra) {
    if (extra.hasOwnProperty(key)) {
      opts[key] = extra[key];
    }
  }
  return compile(opts);
}

/**
 * Runs the program in a sandbox: returns the exit code and what the program
 * printed.
 */
function exec(text, target, extra) {
  var result = build(text, target, extra);
  var out = [];
  var sandbox = { process: { exitCode: undefined, stdout: { write: function (s) { out.push(s); } } },
    Math: Math, parseInt: parseInt, parseFloat: parseFloat, console: { log: function (s) { out.push(s + '\n'); } } };
  assert.ok(result.success, report(result));
  vm.runInNewContext(result.files[0].contents, sandbox);
  return { code: sandbox.process.exitCode, out: out.join(''), js: result.files[0].contents };
}

/** The exit code on both targets, which must agree. */
function code(text) {
  var a = exec(text, 'es5');
  var b = exec(text, 'es6');
  assert.equal(a.code, b.code, 'es5 and es6 differ');
  return a.code;
}

test('<cmath>: functions, integer overloads and macros', function () {
  assert.equal(code('#include <cmath>\nint main() { double r = std::sqrt(16) + std::pow(2, 10) + std::floor(-2.5)' +
    ' + std::round(2.5) + std::fabs(-3.0) + std::fmod(7.5, 2);\n float f = std::sqrt(9.0f);\n' +
    ' return (int)r + (int)f * 1000 + (std::isnan(0.0 / 0.0) ? 10000 : 0); }'), 14032);
  assert.equal(code('#include <math.h>\nint main() { return (int)(M_PI * 100) + (int)hypot(3, 4); }'), 319);
});

test('<cstdlib>, <climits>, <limits>, <cstdint>, <cctype> and <utility>', function () {
  assert.equal(code('#include <cstdlib>\n#include <climits>\n#include <limits>\n#include <cstdint>\n' +
    '#include <cctype>\n#include <utility>\n#include <cmath>\nint main() {\n' +
    '  std::pair<int, double> p = std::make_pair(3, 2.5); std::pair<int, double> q(1, 9.0);\n' +
    '  int a = 1, b = 2; std::swap(a, b); int r = 0;\n' +
    '  r += std::abs(-5) + (p < q ? 100 : 0) + a * 10 + b;\n' +
    '  r += std::numeric_limits<int>::max() == INT_MAX ? 1000 : 0;\n' +
    '  r += std::isdigit(\'7\') ? 10000 : 0; r += std::toupper(\'a\') == \'A\' ? 20000 : 0;\n' +
    '  r += atoi("123") == 123 ? 40000 : 0; uint8_t u = 250; u += 10; r += u;\n' +
    '  std::div_t d = std::div(17, 5); r += d.quot * 100 + d.rem;\n' +
    '  return r % 256 + (int)(std::numeric_limits<double>::infinity() > 1e300); }'), 165);
});

test('only the library code a program uses is emitted', function () {
  var js = exec('#include <cmath>\n#include <utility>\nint main() { return (int)std::sqrt(16.0); }', 'es5').js;
  assert.ok(js.indexOf('sqrt$double') !== -1);
  assert.ok(js.indexOf('cbrt') === -1 && js.indexOf('make_pair') === -1 && js.indexOf('$fround') === -1, js);
  assert.ok(js.indexOf('std.__js') === -1);
  js = exec('#include <cmath>\nint main() { float f = std::sqrt(2.0f); return f > 1; }', 'es5').js;
  assert.ok(js.indexOf('sqrt$float') !== -1 && js.indexOf('$fround') !== -1);
});

test('the user\'s own code is never dropped', function () {
  var js = exec('int unused(int x) { return x; }\nstruct U { int f() { return 1; } };\nint main() { return 0; }', 'es5').js;
  assert.ok(js.indexOf('function unused') !== -1 && js.indexOf('U.prototype.f') !== -1);
});

test('library classes keep the members that are used, virtual ones included', function () {
  var text = '#include <utility>\nint main() { std::pair<int, int> p(1, 2); p.swap(p); return p.first + p.second; }';
  var js = exec(text, 'es5').js;
  assert.ok(js.indexOf('swap') !== -1);
  assert.equal(code(text), 3);
  js = exec('#include <utility>\nint main() { std::pair<int, int> p(1, 2); return p.first + p.second; }', 'es6').js;
  assert.ok(js.indexOf('swap') === -1 && js.indexOf('operator$') === -1, js);
});

test('template<class T, T v>: the type of a non-type parameter is an earlier type parameter', function () {
  assert.equal(code('template<class T, T v> struct IC { static const T value = v; typedef T value_type; };\n' +
    'template<class T, T v = 3> struct ID { static const T value = v; };\n' +
    'template<class T> struct W { typedef IC<T, T(5)> type; };\n' +
    'int main() { return IC<int, 4>::value + IC<bool, true>::value * 10 + W<int>::type::value * 100' +
    ' + ID<int>::value * 1000 + (int)IC<char, \'a\'>::value; }') % 100000, 3611);
});

test('argument-dependent lookup: calls and operators, function templates, template arguments', function () {
  assert.equal(code('namespace n { struct P { int x; }; inline bool operator<(const P &a, const P &b) { return a.x < b.x; }\n' +
    ' template<class T> struct Q { T x; };\n' +
    ' template<class T> inline bool operator<(const Q<T> &a, const Q<T> &b) { return a.x < b.x; }\n' +
    ' template<class T> inline int f(const Q<T> &a) { return a.x; } inline int g(const P &p) { return p.x; } }\n' +
    'template<class T> struct Box { T v; };\n' +
    'int main() { n::P a, b; a.x = 1; b.x = 2; n::Q<int> c, d; c.x = 1; d.x = 2; Box<n::P> bx; bx.v.x = 7;\n' +
    ' return (a < b) + (c < d) * 2 + n::f(d) * 4 + f(d) * 8 + g(a) * 16 + g(bx.v) * 32 + (int)(g(b) == 2) * 1000; }'),
    1 + 2 + 8 + 16 + 16 + 224 + 1000);
  var result = build('int main() { return nothing(1); }', 'es5');
  assert.ok(!result.success && /use of undeclared identifier 'nothing'/.test(report(result)));
});

test('extern "JS" declarations inside C++ namespaces use the foreign name', function () {
  assert.equal(code('namespace a { namespace b { extern "JS" { namespace Math { double floor(double x); } } }\n' +
    ' inline int f(double x) { return (int)b::Math::floor(x); } }\nint main() { return a::f(7.9); }'), 7);
});
