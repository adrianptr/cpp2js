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
  var sandbox = { process: { exitCode: undefined, stdout: { write: function (s) { out.push(s); } }, stderr: { write: function () {} } },
    Math: Math, parseInt: parseInt, parseFloat: parseFloat, console: { log: function (s) { out.push(s + '\n'); }, error: function (s) { out.push(s + '\n'); } } };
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

test('<string>: construction, modification, search, comparison and conversion (as g++)', function () {
  assert.equal(code("#include <string>\n#include <cstring>\nint main() {\n  std::string a = \"hello\", b(\" world\");\n  std::string c = a + b + '!';\n  c[0] = 'H';\n  int r = c.size();                          // 12\n  r += c.find(\"wor\") * 100;                  // 6\n  r += (c == \"Hello world!\") ? 10000 : 0;\n  std::string d = c.substr(6, 5);\n  r += d.compare(\"world\") == 0 ? 20000 : 0;\n  c.insert(5, \",\");\n  c.erase(c.size() - 1);\n  r += c == \"Hello, world\" ? 40000 : 0;\n  r += std::stoi(\"42\") + std::to_string(123).size() * 1000;\n  std::string e; for (int i = 0; i < 3; ++i) e += 'a' + i;\n  r += e == \"abc\" ? 100000 : 0;\n  int n = 0; for (char ch : e) n += ch; r += n % 7;\n  r += strlen(c.c_str()) + (c < \"Hello\" ? 0 : 1000000) + (int)(a.rfind('l') == 3) * 2000000;\n  return r % 1000003;\n}\n"), 123657);
});

test('<cstdarg>: variadic functions read their extra arguments', function () {
  assert.equal(code("#include <cstdarg>\nint sum(int n, ...) { va_list ap; va_start(ap, n); int s = 0; for (int i = 0; i < n; ++i) s += va_arg(ap, int); va_end(ap); return s; }\ndouble avg(const char *tag, int n, ...) { va_list ap; va_start(ap, n); double s = 0; for (int i = 0; i < n; ++i) s += va_arg(ap, double); return s / n + (tag[0] == 'a'); }\nconst char *pick(int k, ...) { va_list ap; va_start(ap, k); const char *r = 0; for (int i = 0; i <= k; ++i) r = va_arg(ap, const char *); return r; }\nint main() { return sum(3, 1, 2, 3) + (int)avg(\"a\", 2, 1.0, 4.0) * 10 + pick(1, \"x\", \"yz\")[1]; }\n"), 158);
});

test('<cstdio>: printf conversions, flags, widths and snprintf (as g++)', function () {
  assert.equal(exec("#include <cstdio>\n#include <cstring>\nint main() {\n  printf(\"hello %d %s|%5d|%-5d|%05d|%x|%X|%o|%c|%%\\n\", 42, \"world\", 7, 7, 7, 255, 255, 8, 'A');\n  printf(\"%f %.2f %8.3f %e %g %g %g\\n\", 3.14159, 2.5, 1.0, 12345.678, 0.0001, 100000.0, 1e10);\n  printf(\"%s|%10s|%-10s|%.3s\\n\", \"abc\", \"right\", \"left\", \"truncate\");\n  printf(\"%u %ld %lld %+d % d\\n\", 4000000000u, 123456789L, 5000000000LL, 5, 5);\n  char buf[32]; int n = snprintf(buf, sizeof buf, \"x=%d\", 99); puts(buf);\n  fprintf(stdout, \"n=%d len=%d\\n\", n, (int)strlen(buf));\n  putchar('Z'); putchar('\\n');\n  return 0;\n}\n", 'es5').out, "hello 42 world|    7|7    |00007|ff|FF|10|A|%\n3.141590 2.50    1.000 1.234568e+04 0.0001 100000 1e+10\nabc|     right|left      |tru\n4000000000 123456789 5000000000 +5  5\nx=99\nn=4 len=4\nZ\n");
  assert.equal(exec("#include <cstdio>\n#include <cstring>\nint main() {\n  printf(\"hello %d %s|%5d|%-5d|%05d|%x|%X|%o|%c|%%\\n\", 42, \"world\", 7, 7, 7, 255, 255, 8, 'A');\n  printf(\"%f %.2f %8.3f %e %g %g %g\\n\", 3.14159, 2.5, 1.0, 12345.678, 0.0001, 100000.0, 1e10);\n  printf(\"%s|%10s|%-10s|%.3s\\n\", \"abc\", \"right\", \"left\", \"truncate\");\n  printf(\"%u %ld %lld %+d % d\\n\", 4000000000u, 123456789L, 5000000000LL, 5, 5);\n  char buf[32]; int n = snprintf(buf, sizeof buf, \"x=%d\", 99); puts(buf);\n  fprintf(stdout, \"n=%d len=%d\\n\", n, (int)strlen(buf));\n  putchar('Z'); putchar('\\n');\n  return 0;\n}\n", 'es6').out, "hello 42 world|    7|7    |00007|ff|FF|10|A|%\n3.141590 2.50    1.000 1.234568e+04 0.0001 100000 1e+10\nabc|     right|left      |tru\n4000000000 123456789 5000000000 +5  5\nx=99\nn=4 len=4\nZ\n");
});

test('<iostream> and <iomanip>: insertion, manipulators and flags (as g++)', function () {
  assert.equal(exec("#include <iostream>\n#include <iomanip>\n#include <string>\nint main() {\n  std::string s = \"str\";\n  std::cout << \"Hello \" << 42 << ' ' << 3.5 << ' ' << true << ' ' << s << std::endl;\n  std::cout << std::setw(6) << 12 << '|' << std::left << std::setw(6) << 12 << '|' << std::right << std::setfill('*') << std::setw(6) << 7 << std::endl;\n  std::cout << std::hex << 255 << ' ' << std::showbase << std::uppercase << 255 << std::dec << ' ' << std::noshowbase << std::nouppercase << 255 << std::endl;\n  std::cout << std::fixed << std::setprecision(2) << 3.14159 << ' ' << std::scientific << 12345.678 << std::defaultfloat << ' ' << 0.1 << ' ' << 1e10 << ' ' << 100000.0 << ' ' << 1234567.0 << std::endl;\n  std::cout << std::boolalpha << false << ' ' << 5000000000LL << ' ' << -7 << ' ' << 4000000000u << ' ' << (const char*)\"cs\" << ' ' << 1.5f << std::endl;\n  std::cerr << \"err\" << std::endl;\n  return 0;\n}\n", 'es5').out, "Hello 42 3.5 1 str\n    12|12    |*****7\nff 0XFF 255\n3.14 1.23e+04 0.1 1e+10 1e+05 1.2e+06\nfalse 5000000000 -7 4000000000 cs 1.5\n");
  assert.equal(exec("#include <iostream>\n#include <iomanip>\n#include <string>\nint main() {\n  std::string s = \"str\";\n  std::cout << \"Hello \" << 42 << ' ' << 3.5 << ' ' << true << ' ' << s << std::endl;\n  std::cout << std::setw(6) << 12 << '|' << std::left << std::setw(6) << 12 << '|' << std::right << std::setfill('*') << std::setw(6) << 7 << std::endl;\n  std::cout << std::hex << 255 << ' ' << std::showbase << std::uppercase << 255 << std::dec << ' ' << std::noshowbase << std::nouppercase << 255 << std::endl;\n  std::cout << std::fixed << std::setprecision(2) << 3.14159 << ' ' << std::scientific << 12345.678 << std::defaultfloat << ' ' << 0.1 << ' ' << 1e10 << ' ' << 100000.0 << ' ' << 1234567.0 << std::endl;\n  std::cout << std::boolalpha << false << ' ' << 5000000000LL << ' ' << -7 << ' ' << 4000000000u << ' ' << (const char*)\"cs\" << ' ' << 1.5f << std::endl;\n  std::cerr << \"err\" << std::endl;\n  return 0;\n}\n", 'es6').out, "Hello 42 3.5 1 str\n    12|12    |*****7\nff 0XFF 255\n3.14 1.23e+04 0.1 1e+10 1e+05 1.2e+06\nfalse 5000000000 -7 4000000000 cs 1.5\n");
});

test('two units that include <iostream> share one std::cout', function () {
  var files = { 'a.cpp': '#include <iostream>\nvoid b();\nint main() { std::cout << "a"; b(); return 0; }',
    'b.cpp': '#include <iostream>\nvoid b() { std::cout << "b" << std::endl; }' };
  var out = [];
  var result = compile({ inputs: ['a.cpp', 'b.cpp'], target: 'es5', platform: 'node',
    readFile: function (f) { return files.hasOwnProperty(f) ? files[f] : fs.readFileSync(f, 'utf8'); } });
  assert.ok(result.success, report(result));
  vm.runInNewContext(result.files[0].contents, { process: { stdout: { write: function (s) { out.push(s); } } },
    Array: Array, Math: Math, String: String });
  assert.equal(out.join(''), 'ab\n');
});

test('a console program prints line by line in the browser', function () {
  var lines = [];
  var result = build('#include <iostream>\nint main() { std::cout << "x" << 1; std::cout << "y\\nz"; return 0; }',
    'es5', { platform: 'browser' });
  assert.ok(result.success, report(result));
  vm.runInNewContext(result.files[0].contents, { console: { log: function (s) { lines.push(s); } },
    Array: Array, Math: Math, String: String });
  assert.deepEqual(lines, ['x1y']);
});
