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
  var sandbox = { process: { exitCode: undefined, hrtime: process.hrtime, stdout: { write: function (s) { out.push(s); } }, stderr: { write: function () {} } },
    Math: Math, parseInt: parseInt, parseFloat: parseFloat, require: require, console: { log: function (s) { out.push(s + '\n'); }, error: function (s) { out.push(s + '\n'); } } };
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
  assert.equal(code("#include <string>\n#include <cstring>\nint main() {\n  std::string a = \"hello\", b(\" world\");\n  std::string c = a + b + '!';\n  c[0] = 'H';\n  int r = c.size();                          // 12\n  r += c.find(\"wor\") * 100;                  // 6\n  r += (c == \"Hello world!\") ? 10000 : 0;\n  std::string d = c.substr(6, 5);\n  r += d.compare(\"world\") == 0 ? 20000 : 0;\n  c.insert(5, \",\");\n  c.erase(c.size() - 1);\n  r += c == \"Hello, world\" ? 40000 : 0;\n  r += std::stoi(\"42\") + std::to_string(123).size() * 1000;\n  std::string e; for (int i = 0; i < 3; ++i) e += 'a' + i;\n  r += e == \"abc\" ? 100000 : 0;\n  int n = 0; for (char ch : e) n += ch; r += n % 7;\n  r += strlen(c.c_str()) + (c < \"Hello\" ? 0 : 1000000) + (int)(a.rfind('l') == 3) * 2000000;\n  return r % 1000003;\n}\n"), 173657);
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

test('initializer_list: braced lists reach constructors that take one', function () {
  assert.equal(code("#include <initializer_list>\nstruct S { int sum; S(std::initializer_list<int> l) : sum(0) { for (const int *p = l.begin(); p != l.end(); ++p) sum += *p; } S(int a, int b) : sum(a * b) {} };\nstruct P { int a, b; };\nstruct V { int n; V(std::initializer_list<P> l) : n(l.size()) {} };\nint main() { S s{1, 2, 3, 4}; S t = {5, 6}; S u(5, 6); V v{{1, 2}, {3, 4}, {5, 6}}; return s.sum * 1000 + t.sum * 100 + u.sum + v.n * 10000; }\n"), 41130);
});

test('<vector>: elements, iterators, copies, destructors of elements (as g++)', function () {
  assert.equal(exec("#include <vector>\n#include <iostream>\nstruct D { int id; static int live; D(int i) : id(i) { ++live; } D(const D &o) : id(o.id) { ++live; } ~D() { --live; } };\nint D::live = 0;\nint main() {\n  std::vector<int> v;\n  for (int i = 0; i < 5; ++i) v.push_back(i * i);\n  v.insert(v.begin() + 1, 100);\n  v.erase(v.begin());\n  int sum = 0;\n  for (std::vector<int>::iterator it = v.begin(); it != v.end(); ++it) sum += *it; std::cout << 'a' << sum << ' ';\n  for (int x : v) sum += x; std::cout << 'b' << sum << ' ';\n  std::vector<int> w = {7, 8, 9};\n  w[1] = 80;\n  std::vector<int> c(w);\n  c.push_back(1); std::cout << 'c' << sum << ' ';\n  sum += w.size() * 1000 + c.size() * 10000 + c.back() + (w == c) + w[1];\n  std::cout << 'd' << sum << ' ' << w.size() << ' ' << c.size() << ' ' << c.back() << ' ' << (w == c) << ' ' << w[1] << std::endl;\n  { std::vector<D> d; for (int i = 0; i < 4; ++i) d.push_back(D(i)); d.pop_back(); d.erase(d.begin()); sum += D::live * 100000; }\n  std::cout << 'e' << sum << ' ' << D::live << std::endl; sum += D::live * 1000000;\n  std::vector<int> r(v.rbegin(), v.rend()); sum += r[0];\n  std::vector<std::vector<int> > g(3, std::vector<int>(2, 5)); g[1][1] = 6; sum += g[1][1] + g[0][0];\n  std::cout << sum << std::endl;\n  return 0;\n}\n", 'es5').out, "a130 b260 c260 d43341 3 4 1 0 80\ne243341 0\n243368\n");
  assert.equal(exec("#include <vector>\n#include <iostream>\nstruct D { int id; static int live; D(int i) : id(i) { ++live; } D(const D &o) : id(o.id) { ++live; } ~D() { --live; } };\nint D::live = 0;\nint main() {\n  std::vector<int> v;\n  for (int i = 0; i < 5; ++i) v.push_back(i * i);\n  v.insert(v.begin() + 1, 100);\n  v.erase(v.begin());\n  int sum = 0;\n  for (std::vector<int>::iterator it = v.begin(); it != v.end(); ++it) sum += *it; std::cout << 'a' << sum << ' ';\n  for (int x : v) sum += x; std::cout << 'b' << sum << ' ';\n  std::vector<int> w = {7, 8, 9};\n  w[1] = 80;\n  std::vector<int> c(w);\n  c.push_back(1); std::cout << 'c' << sum << ' ';\n  sum += w.size() * 1000 + c.size() * 10000 + c.back() + (w == c) + w[1];\n  std::cout << 'd' << sum << ' ' << w.size() << ' ' << c.size() << ' ' << c.back() << ' ' << (w == c) << ' ' << w[1] << std::endl;\n  { std::vector<D> d; for (int i = 0; i < 4; ++i) d.push_back(D(i)); d.pop_back(); d.erase(d.begin()); sum += D::live * 100000; }\n  std::cout << 'e' << sum << ' ' << D::live << std::endl; sum += D::live * 1000000;\n  std::vector<int> r(v.rbegin(), v.rend()); sum += r[0];\n  std::vector<std::vector<int> > g(3, std::vector<int>(2, 5)); g[1][1] = 6; sum += g[1][1] + g[0][0];\n  std::cout << sum << std::endl;\n  return 0;\n}\n", 'es6').out, "a130 b260 c260 d43341 3 4 1 0 80\ne243341 0\n243368\n");
});

test('<algorithm>, <numeric>, <functional>: sorting, searching, permutations (as g++)', function () {
  assert.equal(exec("#include <vector>\n#include <algorithm>\n#include <numeric>\n#include <functional>\n#include <iostream>\n#include <string>\nstruct P { std::string name; int age; };\nbool byAge(const P &a, const P &b) { return a.age < b.age; }\nint main() {\n  std::vector<int> v;\n  for (int i = 0; i < 40; ++i) v.push_back((i * 37 + 11) % 41);\n  std::sort(v.begin(), v.end());\n  bool ok = std::is_sorted(v.begin(), v.end());\n  std::sort(v.begin(), v.end(), std::greater<int>());\n  std::cout << ok << ' ' << v[0] << ' ' << v[39] << ' ' << std::accumulate(v.begin(), v.end(), 0) << std::endl;\n  std::reverse(v.begin(), v.end());\n  std::vector<int>::iterator it = std::lower_bound(v.begin(), v.end(), 20);\n  std::cout << (it - v.begin()) << ' ' << std::binary_search(v.begin(), v.end(), 5) << ' ' << std::count_if(v.begin(), v.end(), [](int x) { return x % 2 == 0; }) << std::endl;\n  v.erase(std::unique(v.begin(), v.end()), v.end());\n  v.erase(std::remove_if(v.begin(), v.end(), [](int x) { return x > 30; }), v.end());\n  std::cout << v.size() << ' ' << *std::max_element(v.begin(), v.end()) << ' ' << *std::min_element(v.begin(), v.end()) << std::endl;\n  std::vector<P> ps; P a = {\"bob\", 30}, b = {\"al\", 25}, c = {\"cy\", 35}; ps.push_back(a); ps.push_back(b); ps.push_back(c);\n  std::sort(ps.begin(), ps.end(), byAge);\n  for (size_t i = 0; i < ps.size(); ++i) std::cout << ps[i].name << ps[i].age << ' ';\n  std::cout << std::endl;\n  std::vector<int> w(5); std::iota(w.begin(), w.end(), 1); std::transform(w.begin(), w.end(), w.begin(), [](int x) { return x * x; });\n  do { std::cout << w[0]; } while (std::next_permutation(w.begin(), w.begin() + 3) && w[0] < 9);\n  std::cout << ' ' << std::min(3, 4) << std::max(3.5, 2.0) << std::endl;\n  int arr[5] = {5, 3, 1, 4, 2}; std::sort(arr, arr + 5); for (int i = 0; i < 5; ++i) std::cout << arr[i]; std::cout << std::endl;\n  return 0;\n}\n", 'es5').out, "1 40 0 805\n19 1 21\n30 30 0\nal25 bob30 cy35 \n1144 33.5\n12345\n");
  assert.equal(exec("#include <vector>\n#include <algorithm>\n#include <numeric>\n#include <functional>\n#include <iostream>\n#include <string>\nstruct P { std::string name; int age; };\nbool byAge(const P &a, const P &b) { return a.age < b.age; }\nint main() {\n  std::vector<int> v;\n  for (int i = 0; i < 40; ++i) v.push_back((i * 37 + 11) % 41);\n  std::sort(v.begin(), v.end());\n  bool ok = std::is_sorted(v.begin(), v.end());\n  std::sort(v.begin(), v.end(), std::greater<int>());\n  std::cout << ok << ' ' << v[0] << ' ' << v[39] << ' ' << std::accumulate(v.begin(), v.end(), 0) << std::endl;\n  std::reverse(v.begin(), v.end());\n  std::vector<int>::iterator it = std::lower_bound(v.begin(), v.end(), 20);\n  std::cout << (it - v.begin()) << ' ' << std::binary_search(v.begin(), v.end(), 5) << ' ' << std::count_if(v.begin(), v.end(), [](int x) { return x % 2 == 0; }) << std::endl;\n  v.erase(std::unique(v.begin(), v.end()), v.end());\n  v.erase(std::remove_if(v.begin(), v.end(), [](int x) { return x > 30; }), v.end());\n  std::cout << v.size() << ' ' << *std::max_element(v.begin(), v.end()) << ' ' << *std::min_element(v.begin(), v.end()) << std::endl;\n  std::vector<P> ps; P a = {\"bob\", 30}, b = {\"al\", 25}, c = {\"cy\", 35}; ps.push_back(a); ps.push_back(b); ps.push_back(c);\n  std::sort(ps.begin(), ps.end(), byAge);\n  for (size_t i = 0; i < ps.size(); ++i) std::cout << ps[i].name << ps[i].age << ' ';\n  std::cout << std::endl;\n  std::vector<int> w(5); std::iota(w.begin(), w.end(), 1); std::transform(w.begin(), w.end(), w.begin(), [](int x) { return x * x; });\n  do { std::cout << w[0]; } while (std::next_permutation(w.begin(), w.begin() + 3) && w[0] < 9);\n  std::cout << ' ' << std::min(3, 4) << std::max(3.5, 2.0) << std::endl;\n  int arr[5] = {5, 3, 1, 4, 2}; std::sort(arr, arr + 5); for (int i = 0; i < 5; ++i) std::cout << arr[i]; std::cout << std::endl;\n  return 0;\n}\n", 'es6').out, "1 40 0 805\n19 1 21\n30 30 0\nal25 bob30 cy35 \n1144 33.5\n12345\n");
});

test('templates: nested typename members are resolved per instantiation, SFINAE on repeated types', function () {
  assert.equal(code('template<class T> struct A { typedef T type; };\n' +
    'template<class T> struct Q1 { typedef typename A<T>::type type; };\n' +
    'template<class T, class U> struct Same { static const int v = 0; };\n' +
    'template<class T> struct Same<T, T> { static const int v = 1; };\n' +
    'int a1[Same<Q1<int *>::type, int *>::v + 1]; int a2[Same<Q1<int>::type, int>::v + 1];\n' +
    'int a3[Same<Q1<char>::type, char>::v + 1];\n' +
    'int main() { return sizeof(a1) / 4 * 100 + sizeof(a2) / 4 * 10 + sizeof(a3) / 4; }'), 222);
});

test('member operator templates and user-declared assignment operators of members', function () {
  assert.equal(code('template<class T = void> struct L { bool operator()(const T &a, const T &b) const { return a < b; } };\n' +
    'template<> struct L<void> { template<class A, class B> bool operator()(const A &a, const B &b) const { return a < b; } };\n' +
    'struct S { int v; S() : v(0) {} S &operator=(const S &o) { v = o.v + 1; return *this; } };\n' +
    'struct P { S s; int k; };\n' +
    'int main() { L<void> l; P a, b; a.s.v = 5; b = a; return l(1, 2) + L<int>()(3, 2) * 2 + b.s.v * 10; }'), 61);
});

/** Compiles test/stdlib/cases/<name>.cpp on both targets; the output must be the one recorded from g++. */
function sameAsGpp(name) {
  var dir = __dirname + '/cases/';
  var text = fs.readFileSync(dir + name + '.cpp', 'utf8');
  var expected = fs.readFileSync(dir + name + '.out', 'utf8');
  assert.equal(exec(text, 'es5').out, expected);
  assert.equal(exec(text, 'es6').out, expected);
}

test('<map>, <set>: ordered containers, balanced after many inserts and erases (as g++)', function () {
  sameAsGpp('map-set');
});

test('<sstream>, <istream>: formatted extraction and string streams (as g++)', function () {
  sameAsGpp('sstream');
});

test('nested classes of class templates are lowered once per instantiation', function () {
  assert.equal(code('template<class K> struct A { struct F { int operator()(const K &k) const { return k + 1; } }; int g(const K &k) { return F()(k); } };\n' +
    'template<class K> struct B { struct F { int operator()(const K &k) const { return k * 2; } }; int g(const K &k) { return F()(k); } };\n' +
    'int main() { A<int> a; B<int> b; A<long> c; return a.g(4) * 100 + b.g(4) * 10 + c.g(1); }'), 582);
});

test('implicit conversion through a constructor template (pair<A,B> to pair<const A,B>)', function () {
  assert.equal(code('#include <utility>\nint f(const std::pair<const int, int> &p) { return p.first + p.second; }\nint main() { std::pair<int, int> a(3, 4); return f(a) + f(std::make_pair(1, 1)); }'), 9);
});

test('<array>, <deque>, <list>, <stack>, <queue>, heap algorithms (as g++)', function () {
  sameAsGpp('sequences');
});

test('<unordered_map>, <unordered_set>, std::hash (as g++)', function () {
  sameAsGpp('unordered');
});

test('<memory>: unique_ptr, shared_ptr, weak_ptr, make_unique, make_shared (as g++)', function () {
  sameAsGpp('memory');
});

test('std::function: type erasure over functions, functors and lambdas (as g++)', function () {
  sameAsGpp('function');
});

test('partial specialization on a function type with a parameter pack: F<R(A...)>', function () {
  assert.equal(code('template<class S> struct F;\ntemplate<class R, class... A> struct F<R(A...)> { static const int n = sizeof...(A); R call(A... a) { return R(); } };\n' +
    'int main() { return F<int()>::n * 100 + F<int(int, char)>::n * 10 + F<void(int)>::n; }'), 21);
});

test('<tuple> and std::bind (as g++)', function () {
  sameAsGpp('tuple');
  sameAsGpp('bind');
});

test('templates: packs nested in patterns, injected class name with arguments in a body', function () {
  assert.equal(code('template<class... T> struct tup {};\ntemplate<class T> struct sz;\ntemplate<class... T> struct sz<tup<T...> > { static const int value = sizeof...(T); };\n' +
    'template<class... T> int cnt(tup<T...> &) { return sizeof...(T); }\n' +
    'template<int N> struct F { static int get() { return F<N - 1>::get() + 1; } };\ntemplate<> struct F<0> { static int get() { return 0; } };\n' +
    'int main() { tup<int, char, long> t; return sz<tup<int, char> >::value * 100 + cnt(t) * 10 + F<4>::get(); }'), 234);
});

test('<chrono>, <ratio>, <random>: durations, clocks, mt19937 and distributions (as g++)', function () {
  sameAsGpp('chrono');
  sameAsGpp('random');
  sameAsGpp('random-real');
});

test('a parenthesized functional cast is not a C-style cast; constructor templates get distinct names', function () {
  assert.equal(code('struct D { int v; D(int x) : v(x) {} template<class R> explicit D(const R &r) : v(r.v + 100) {} bool operator==(const D &o) const { return v == o.v; } };\n' +
    'int main() { D a(1); D b(a); return (D(1) == a) * 10 + (D(b).v == 1); }'), 11);
});

test('exceptions: throw, try/catch by type and base, rethrow, unwinding runs destructors (as g++)', function () {
  var text = fs.readFileSync(__dirname + '/cases/exceptions.cpp', 'utf8');
  assert.equal(code(text), 460);
});

test('<stdexcept>: standard exceptions, at() throws, an uncaught exception ends the program', function () {
  var text = fs.readFileSync(__dirname + '/cases/exceptions-std.cpp', 'utf8');
  var expected = fs.readFileSync(__dirname + '/cases/exceptions-std.out', 'utf8');
  var r = exec(text, 'es5');
  assert.equal(r.out, expected);
  assert.equal(r.code, 134);
  assert.equal(exec(text, 'es6').code, 134);
  sameAsGppOut('at', 98);
});

/** Like sameAsGpp, for a program whose exit code matters too. */
function sameAsGppOut(name, exitCode) {
  var text = fs.readFileSync(__dirname + '/cases/' + name + '.cpp', 'utf8');
  var expected = fs.readFileSync(__dirname + '/cases/' + name + '.out', 'utf8');
  ['es5', 'es6'].forEach(function (target) {
    var r = exec(text, target);
    assert.equal(r.out, expected);
    assert.equal(r.code, exitCode);
  });
}

/** Runs a program built with a separate standard library: the library file first, in the same context. */
function execSeparate(text, target) {
  var result = build(text, target, { stdOut: 'stdlib.js', output: 'program.js' });
  var out = [];
  var context;
  var lib;
  var program;
  assert.ok(result.success, report(result));
  assert.equal(result.files.length, 2);
  lib = result.files.filter(function (f) { return f.path === 'stdlib.js'; })[0];
  program = result.files.filter(function (f) { return f.path === 'program.js'; })[0];
  context = vm.createContext({ process: { exitCode: undefined, hrtime: process.hrtime, stdout: { write: function (s) { out.push(s); } },
    stderr: { write: function () {} } }, Math: Math, parseInt: parseInt, parseFloat: parseFloat });
  vm.runInContext(lib.contents, context);
  assert.ok(context.cpp2jsStd, 'the library registers itself on the global object');
  vm.runInContext(program.contents, context);
  return { code: context.process.exitCode, out: out.join(''), program: program.contents, lib: lib.contents };
}

test('separate standard library: the program links to cpp2jsStd (D-019, D-113)', function () {
  var text = '#include <iostream>\n#include <vector>\n#include <map>\n#include <string>\n#include <sstream>\n#include <stdexcept>\n' +
    'int main() { std::vector<int> v(3, 4); std::map<std::string, int> m; m["a"] = 2; std::istringstream in("ff 7"); int x, y;\n' +
    '  in >> std::hex >> x >> std::dec >> y;\n' +
    '  try { v.at(9); } catch (const std::out_of_range &) { std::cout << "range "; }\n' +
    '  std::cout << v[1] << m["a"] << ' + "' '" + ' << x << ' + "' '" + ' << y << std::endl; return 3; }\n';
  ['es5', 'es6'].forEach(function (target) {
    var r = execSeparate(text, target);
    var embedded = exec(text, target);
    assert.equal(r.out, embedded.out);
    assert.equal(r.out, 'range 42 255 7\n');
    assert.equal(r.code, 3);
    assert.ok(r.program.length * 3 < r.lib.length, 'the program does not contain the library');
  });
});

test('<js>: js::value reads, writes and calls host objects', function () {
  var text = '#include <js>\n#include <string>\n' +
    'int main() {\n' +
    '  js::value c = js::value::global("console"), o = js::value::object(), arr = js::value::array();\n' +
    '  o.set("a", 5); o.set("name", "bob"); arr.push(1); arr.push("x");\n' +
    '  c.call("log", "hello", o.get("a"));\n' +
    '  std::string s = o.get("name").to_string();\n' +
    '  c.call("log", s, arr.length(), arr[1]);\n' +
    '  c.call("log", js::value::null().is_null(), o.has("a"), js::value::global("Math").call("max", 3, 9.5).to_double());\n' +
    '  return js::value::global("Math").call("floor", 7.9).to_int();\n' +
    '}\n';
  ['es5', 'es6'].forEach(function (target) {
    var result = build(text, target, { embedStd: true });
    var logs = [];
    var context;
    assert.ok(result.success, report(result));
    context = vm.createContext({ process: { exitCode: undefined }, Math: Math, parseInt: parseInt, parseFloat: parseFloat,
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    vm.runInContext(result.files[0].contents, context);
    assert.deepEqual(logs, ['hello 5', 'bob 2 x', 'true true 9.5']);
    assert.equal(context.process.exitCode, 7);
  });
});

test('<js>: js::function wraps JavaScript functions and turns C++ callables into callbacks', function () {
  var text = '#include <js>\n' +
    'int twice(int x) { return 2 * x; }\n' +
    'int main() {\n' +
    '  js::value c = js::value::global("console"), arr = js::value::array();\n' +
    '  arr.push(3); arr.push(1); arr.push(2);\n' +
    '  int total = 0;\n' +
    '  js::function<void(int)> each = [&](int x) { total += x; };\n' +
    '  arr.call("forEach", each);\n' +
    '  c.call("log", total);\n' +
    '  js::function<int(int, int)> cmp = [](int a, int b) { return b - a; };\n' +
    '  arr.call("sort", cmp);\n' +
    '  c.call("log", arr.call("join", "-"));\n' +
    '  js::function<int(int)> tw = twice;\n' +
    '  c.call("log", arr.call("map", tw).call("join", ","));\n' +
    '  js::function<double(double, double)> mx(js::value::global("Math").get("max"));\n' +
    '  c.call("log", mx(4, 9.5), js::value::global("parseInt")("ff", 16).to_int());\n' +
    '  return (int)mx(1, 2);\n' +
    '}\n';
  ['es5', 'es6'].forEach(function (target) {
    var result = build(text, target, { embedStd: true });
    var logs = [];
    var context;
    assert.ok(result.success, report(result));
    context = vm.createContext({ process: { exitCode: undefined }, Math: Math, parseInt: parseInt, parseFloat: parseFloat,
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    vm.runInContext(result.files[0].contents, context);
    assert.deepEqual(logs, ['6', '3-2-1', '6,4,2', '9.5 255']);
    assert.equal(context.process.exitCode, 2);
  });
});

test('classes of the same name in different namespaces are both generated', function () {
  assert.equal(exec('namespace a { template<class T> struct box { T v; box(T x) : v(x) {} int get() const { return 1; } }; }\n' +
    'namespace b { template<class T> struct box { T v; box(T x) : v(x) {} int get() const { return 20; } }; }\n' +
    'int main() { a::box<int> x(1); b::box<int> y(2); return x.get() + y.get(); }\n', 'es5').code, 21);
});

test('<js>: js::object, js::array<T> and calls with any number of arguments', function () {
  var text = '#include <js>\n' +
    'int main() {\n' +
    '  js::value c = js::value::global("console");\n' +
    '  js::object o; o.set("a", 1); o.set("b", "two");\n' +
    '  c.call("log", o["b"].to_string(), o.size(), o.has("a"));\n' +
    '  o.remove("a");\n' +
    '  c.call("log", o.size(), o.keys().call("join", ","));\n' +
    '  js::array<int> a; a.push_back(5); a.push_back(7); a.push_back(9); a.set(1, 8);\n' +
    '  int sum = 0; a.for_each([&](int x) { sum += x; });\n' +
    '  c.call("log", a.size(), a[0], a.at(2), sum, a.join("+"));\n' +
    '  std::vector<int> v = a.to_vector();\n' +
    '  c.call("log", (int)v.size(), v[1], a.slice(1).size(), a.index_of(9));\n' +
    '  js::array<std::string> s; s.push_back("x"); s.push_back("yz");\n' +
    '  c.call("log", s[1], a.pop_back(), a.size());\n' +
    '  return a.empty();\n' +
    '}\n';
  ['es5', 'es6'].forEach(function (target) {
    var result = build(text, target, { embedStd: true });
    var logs = [];
    var context;
    assert.ok(result.success, report(result));
    context = vm.createContext({ process: { exitCode: undefined }, Math: Math, parseInt: parseInt, parseFloat: parseFloat,
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    vm.runInContext(result.files[0].contents, context);
    assert.deepEqual(logs, ['two 2 true', '1 b', '3 5 9 22 5+8+9', '3 8 2 2', 'yz 9 2']);
    assert.equal(context.process.exitCode, 0);
  });
});

test('integer arithmetic of every width, signed and unsigned, 64-bit and conversions give the results of g++ (D-016)', function () {
  sameAsGpp('arith');
});

test('memory model: pointers, references, arrays, lists, unions and arrays of aggregates give the results of g++', function () {
  sameAsGpp('memory-model');
});

test('<string_view>: views of strings and literals (as g++)', function () {
  sameAsGpp('string-view');
});

test('<fstream>: ofstream, ifstream and fstream on real files (as g++); an error on a browser (D-017)', function () {
  var bad = build('#include <fstream>\nint main() { std::ofstream f("x"); return 0; }\n', 'es5', { platform: 'browser' });
  assert.ok(!bad.success);
  assert.ok(/needs --platform node or mixed/.test(report(bad)));
  sameAsGpp('fstream');
});

test('<cassert>, <optional> and <bitset> (as g++)', function () {
  sameAsGpp('assert-optional-bitset');
});

test('<cassert>: a false assert reports the place and aborts; NDEBUG removes it', function () {
  var program = '#include <cassert>\nint main() { int n = 0; assert(++n == 2); return n + 10; }\n';
  var err = [];
  var sandbox = { process: { stdout: { write: function () {} }, stderr: { write: function (s) { err.push(s); } },
    exit: function (status) { err.push('exit ' + status); throw new Error('exit'); } } };
  assert.throws(function () { vm.runInNewContext(build(program, 'es5').files[0].contents, sandbox); });
  assert.ok(/:2: main: Assertion `\+\+n == 2' failed\.\nexit 134$/.test(err.join('')), err.join(''));
  assert.equal(code('#define NDEBUG\n' + program), 10);
});

test('front end: functional casts as initializers, proxy assignment, partial ordering, __func__', function () {
  assert.equal(code('struct S { int v; S(const char *s) : v(s[0]) {} };\n' +
    'struct B { int v; B(S s) : v(s.v) {} B(int n) : v(n) {} };\n' +
    'int main() { B a(1), b(S("a")); return b.v - a.v; }'), 96);
  assert.equal(code('struct R { int *p; R &operator=(bool v) { *p = v; return *this; } };\n' +
    'struct B { int w; R operator[](int) { R r = {&w}; return r; } };\n' +
    'int main() { B x = {0}; x[3] = true; return x.w; }'), 1);
  assert.equal(code('template<class T> struct O {};\nstruct N {};\n' +
    'template<class T> int f(const O<T> &, N) { return 1; }\n' +
    'template<class T, class U> int f(const O<T> &, const U &) { return 2; }\n' +
    'int main() { O<int> o; N n; return f(o, n) * 10 + f(o, 0); }'), 12);
  assert.equal(code('int length(const char *s) { int n = 0; while (s[n]) { n++; } return n; }\n' +
    'int main() { return length(__func__); }'), 4);
});

test('<variant>: alternatives, get, visit, comparisons (as g++)', function () {
  sameAsGpp('variant');
});

test('<regex>: match, search, replace, iterator, errors (as g++)', function () {
  sameAsGpp('regex');
});

test('<ctime>: gmtime, mktime, strftime, asctime (as g++)', function () {
  // The expected output does not depend on the time zone, except for 29 February normalization at noon.
  sameAsGpp('ctime');
});

test('front end: using-declarations, qualified templates in default arguments, SFINAE there, mixed overloads', function () {
  assert.equal(code('struct A { int f(int) { return 1; } };\nstruct B : A { using A::f; int f(double) { return 2; } };\n' +
    'int main() { B b; return b.f(1) * 10 + b.f(1.5); }'), 12);
  assert.equal(code('#include <type_traits>\nstruct V { int n; template<class U, class = typename std::enable_if<' +
    '!std::is_same<U, V>::value>::type> V(U u) : n(u) {} };\nint main() { V a = 4; V b = a; return b.n + ' +
    '!std::is_same<int, long>::value; }'), 5);
  assert.equal(code('namespace n { template<int I, class V> int get(V &) { return I; }\n' +
    'template<class U, class V> int get(V &) { return sizeof(U); } }\n' +
    'int main() { int x = 0; return n::get<int>(x) * 10 + n::get<3>(x); }'), 43);
});

test('<thread>, <mutex>, <condition_variable>: cooperative threads on both targets, also minified (as g++)', function () {
  sameAsGpp('threads');
  var text = fs.readFileSync(__dirname + '/cases/threads.cpp', 'utf8');
  var expected = fs.readFileSync(__dirname + '/cases/threads.out', 'utf8');
  assert.equal(exec(text, 'es5', { minify: true }).out, expected);
  assert.equal(exec(text, 'es6', { minify: true }).out, expected);
});

// Every construct the ES5 state machine rewrites is exercised by forcing the other cases to run as threads.
test('the other library cases give the same output when the program is rewritten for threads', function () {
  ['arith', 'memory', 'memory-model', 'variant', 'regex'].forEach(function (name) {
    var dir = __dirname + '/cases/';
    var text = '#include <thread>\n' + fs.readFileSync(dir + name + '.cpp', 'utf8').replace(
      /(int main\s*\([^)]*\)\s*\{)/, '$1 std::this_thread::yield();');
    var expected = fs.readFileSync(dir + name + '.out', 'utf8');
    ['es5', 'es6'].forEach(function (target) {
      var r = exec(text, target);
      assert.ok(/\$sched/.test(r.js), name + ' is not rewritten');
      assert.equal(r.out, expected, name + ' ' + target);
    });
  });
});

test('threads: a deadlock is reported with status 134; a separate standard library is refused', function () {
  var program = '#include <mutex>\nint main() { std::mutex m; m.lock(); m.lock(); return 0; }\n';
  assert.equal(code(program), 134);
  var refused = build(program, 'es5', { stdOut: 'std.js' });
  assert.ok(!refused.success);
  assert.ok(/threads need the embedded standard library/.test(report(refused)));
});

test('braced lists as arguments, const arrays, std::ref, sorting of move-only types and <cstring> searches (as g++)', function () {
  assert.equal(code('#include <cstring>\n#include <functional>\n#include <map>\n#include <memory>\n#include <string>\n#include <utility>\n#include <vector>\nstruct P { int x, y; };\nint sum(P p) { return p.x + p.y; }\nint sum2(const std::pair<int, int> &p) { return p.first * p.second; }\nint total(const std::vector<int> &v) { int s = 0; for (int x : v) s += x; return s; }\nint first(const int (&v)[3]) { int s = 0; for (auto &&x : v) s = s * 10 + x; return s; }\nvoid bump(int &v) { ++v; }\nint main() {\n  int r = sum({1, 2}) + sum2({3, 4}) * 10 + total({5, 6}) * 1000;\n  std::map<int, int> m;\n  m.insert({7, 8});\n  r += m[7] * 100000;\n  int a[] = {1, 2, 3};\n  r += first(a) * 1000000;\n  int n = 1;\n  auto w = std::ref(n);\n  bump(w);\n  r += n;\n  std::vector<std::unique_ptr<int>> p;\n  p.push_back(std::make_unique<int>(2));\n  char s[] = "a,,b c";\n  int tokens = 0;\n  for (char *t = std::strtok(s, ", "); t; t = std::strtok(nullptr, ", ")) ++tokens;\n  r += tokens * 10 + (int)std::strspn("aab", "a") + (int)std::strcspn("abc", "c") + *std::strpbrk("xyz", "zy") - \'y\' + *p[0];\n  return r % 1000003;\n}\n'), 810792);
});

test('an extern "JS" function cannot return std::string', function () {
  var result = build('#include <string>\nextern "JS" { std::string name(); }\nint main() { return 0; }\n');
  assert.ok(!result.success);
  assert.ok(/cannot return .*const char \*/.test(report(result)), report(result));
});
