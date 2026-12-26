'use strict';

var assert = require('assert');
var fs = require('fs');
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

test('classes: constructors, methods, copies and destructors', function () {
  var cls = 'class P { public: P() : x(0), y(0) { ++made; } P(int a, int b) : x(a), y(b) { ++made; }\n' +
    ' ~P() { --made; } int dot(const P &o) const { return x * o.x + y * o.y; }\n' +
    ' static int made; int x; private: int y; };\n int P::made = 0;\n';
  assert.equal(run(cls + 'int main() { P a(1, 2); P b = a; P *p = new P(3, 4);' +
    ' int r = a.dot(*p) + b.x + p->dot(a); delete p; a = b; return r * 100 + P::made; }'), 2301);
});

test('classes: destructors run in reverse order when a scope is left', function () {
  var cls = 'int log = 0; struct D { int id; D(int i) : id(i) {} ~D() { log = log * 10 + id; } };\n';
  assert.equal(run(cls + 'int main() { { D a(1); D b(2); D c(3); } return log; }'), 321);
  assert.equal(run(cls + 'int f() { D a(4); D b(5); return 0; } int main() { f(); return log; }'), 54);
  assert.equal(run(cls + 'int main() { for (int i = 0; i < 2; ++i) { D a(7); } return log; }'), 77);
});

test('classes: members of class type and implicit special members', function () {
  var cls = 'struct V { int a; V() : a(1) {} V(int q) : a(q) {} };\n' +
    'struct W { V v; int k = 5; W() {} W(int q) : v(q), k(q + 1) {} };\n';
  assert.equal(run(cls + 'int main() { W w; W u(10); W c = u; c.v.a = 99; return w.v.a * 1000 + w.k * 100 +' +
    ' u.v.a * 10 + u.k - 11 + c.v.a - 99 + (u.v.a == 10 ? 0 : 1000); }'), 1000 + 500 + 100 + 11 - 11);
});

test('classes: references and pointers to objects, member functions of namespaces', function () {
  assert.equal(run('namespace g { struct C { int n; C() : n(0) {} void inc() { n++; } int get() const { return n; } }; }\n' +
    'void bump(g::C &c) { c.inc(); } int main() { g::C c; bump(c); g::C &r = c; r.inc(); g::C *p = &c; p->inc();' +
    ' return c.get(); }'), 3);
});

test('classes: private members are opaque and out-of-line members work', function () {
  var text = 'class A { int secret; public: A(); int get() const; static A make(); };\n' +
    'A::A() : secret(41) {}\nint A::get() const { return secret + 1; }\n' +
    'A A::make() { return A(); }\nint main() { A a = A::make(); return a.get(); }';
  var result = compile({ inputs: ['m.cpp'], platform: 'node', nameSeed: 1,
    readFile: function () { return text; } });
  assert.equal(run(text), 42);
  assert.ok(result.files[0].contents.indexOf('secret') === -1);
});

test('classes: overloaded operators and delegating constructors', function () {
  assert.equal(run('struct N { int v; N(int x) : v(x) {} N() : N(7) {}\n' +
    ' N operator+(const N &o) const { return N(v + o.v); } bool operator==(const N &o) const { return v == o.v; }\n' +
    ' N &operator+=(int k) { v += k; return *this; } };\n' +
    'int main() { N a; N b(3); N c = a + b; c += 5; return c.v + (a == N(7) ? 100 : 0); }'), 115);
});

test('classes: namespaces, statics, reserved member names, by-value parameters', function () {
  var text = 'namespace a { namespace b { struct Q {\n' +
    '  Q(int v) : value(v) { if (v > 5) return; value = -v; }\n' +
    '  int name() const { return value; }\n' +
    '  static Q make(int v) { return Q(v); }\n' +
    '  static int twice(int x) { return 2 * x; }\n' +
    '  Q &self() { return *this; }\n' +
    '  int length;\n' +
    '  int value;\n' +
    '  private: static int hidden; public: static int peek() { return ++hidden; }\n' +
    '}; int Q::hidden = 10; } }\n' +
    'a::b::Q g(9);\n' +
    'struct S { int n; ~S() {} S(int k) : n(k) {} };\n' +
    'S pass(S s) { return s; }\n' +
    'int main() {\n' +
    '  a::b::Q q = a::b::Q::make(3);\n' +
    '  a::b::Q::peek();\n' +
    '  int t = q.name() + a::b::Q::twice(4) + q.self().self().value + g.value + a::b::Q::peek();\n' +
    '  S s = pass(S(5));\n' +
    '  return t * 10 + s.n;\n' +
    '}\n';
  assert.equal(run(text), 235);
  assert.equal(run(text, 'es6'), 235);
});

test('inheritance: virtual dispatch, hiding and qualified calls', function () {
  var text = 'struct B { int x; B(int a) : x(a) {} virtual int f() { return x; } int g() { return 1; }\n' +
    ' virtual ~B() {} };\n' +
    'struct D : B { int y; D() : B(3), y(4) {} int f() { return B::f() + y; } int g() { return 2; } };\n' +
    'int main() { D d; B &r = d; B *p = &d; return r.f() * 100 + p->g() * 10 + d.g(); }';
  assert.equal(run(text), 712);
});

test('inheritance: abstract classes, three levels and implicit constructors', function () {
  var text = 'struct Shape { virtual int area() const = 0; int twice() const { return 2 * area(); } };\n' +
    'struct Rect : Shape { int w, h; Rect(int a, int b) : w(a), h(b) {} int area() const { return w * h; } };\n' +
    'struct Sq : Rect { Sq(int s) : Rect(s, s) {} int area() const { return Rect::area() + 1; } };\n' +
    'struct Tagged : Sq { int tag = 9; Tagged() : Sq(2) {} };\n' +
    'int total(const Shape &s) { return s.twice(); }\n' +
    'int main() { Rect r(2, 3); Sq q(3); Tagged t; Tagged c = t; Shape *p = &q;' +
    ' return total(r) * 1000 + total(q) * 10 + c.area() + c.tag + p->area(); }';
  assert.equal(run(text), 12000 + 200 + 5 + 9 + 10);
});

test('inheritance: destructors and member initialization order', function () {
  var text = 'int log = 0;\n' +
    'struct A { int i; A(int v) : i(v) { log = log * 10 + 1; } virtual ~A() { log = log * 10 + 4; } };\n' +
    'struct M { M() { log = log * 10 + 2; } ~M() { log = log * 10 + 5; } };\n' +
    'struct B : A { M m; B() : A(1) { log = log * 10 + 3; } ~B() { log = log * 10 + 6; } };\n' +
    'int main() { { B b; } int first = log; log = 0; A *p = new B(); delete p;\n' +
    ' return first == 123654 && log == 123654 ? 1 : 0; }';
  assert.equal(run(text), 1);
});

test('inheritance: protected members and fields that hide base fields', function () {
  var text = 'struct A { protected: int v; public: A() : v(1) {} int a() const { return v; } };\n' +
    'struct B : A { int v; B() : v(20) {} int sum() const { return A::v + v; } int b() const { return v; } };\n' +
    'int main() { B b; A &a = b; return a.a() * 100 + b.b() + b.sum() * 1000; }';
  assert.equal(run(text), 21120);
});

function both(text, expected) {
  assert.equal(run(text), expected);
  assert.equal(run(text, 'es6'), expected);
}

test('references and pointers to scalars', function () {
  both('void swap(int &a, int &b) { int t = a; a = b; b = t; }\n' +
    'void set(int *p, int v) { *p = v; }\n' +
    'int &larger(int &a, int &b) { return a > b ? a : b; }\n' +
    'int main() { int x = 1, y = 2; swap(x, y); int *p = &y; set(p, 40); larger(x, y) += 2;\n' +
    ' int &r = x; r++; int **pp = &p; **pp += 1; const int &c = 5;\n' +
    ' return x * 100 + y * 10 + c + (p == &y ? 1000 : 0); }', 1735);
});

test('pointers to scalars: compare, null, global pointers', function () {
  both('int g = 7; int *gp = &g;\n int main() { int a = 1; int *p = 0; int *q = &a; int *r = &a;\n' +
    ' return (p == nullptr ? 1 : 0) + (q == r ? 10 : 0) + (q != &g ? 100 : 0) + *gp * 1000; }', 7111);
});

test('arrays: indexing, two dimensions, initializers and sizeof', function () {
  both('int g[4] = {1, 2};\n int main() { int a[5] = {1, 2, 3}; int m[2][3] = {{1, 2, 3}, {4, 5, 6}};\n' +
    ' int s = 0; for (int i = 0; i < 2; ++i) for (int j = 0; j < 3; ++j) s += m[i][j] * (i + 1);\n' +
    ' a[4] = 9; return s * 100 + a[0] + a[2] + a[3] + a[4] + g[1] + g[3] +' +
    ' (int)(sizeof(a) / sizeof(a[0])) * 1000; }', 8615);
});

test('pointer arithmetic over arrays', function () {
  both('int sum(const int *p, const int *end) { int s = 0; while (p != end) s += *p++; return s; }\n' +
    'int main() { int a[5] = {1, 2, 3, 4, 5}; int *p = a + 1; int *q = &a[4]; p += 1; *p = 30;\n' +
    ' return sum(a, a + 5) * 100 + (q - p) * 10 + p[1] + (p < q ? 1000 : 0) + *(a + 4) * 0; }', 42 * 100 + 20 + 4 + 1000);
});

test('C strings: literals, char buffers and pointer walks', function () {
  both('int length(const char *s) { int n = 0; while (*s++) n++; return n; }\n' +
    'void copy(char *d, const char *s) { while ((*d++ = *s++)) {} }\n' +
    'int main() { char buf[8]; copy(buf, "hello"); const char *p = buf + 1; const char *lit = "abc";\n' +
    ' return length(buf) * 100 + length(lit) * 10 + (*p == 101 ? 1 : 0) + (lit[2] == 99 ? 1000 : 0); }', 1000 + 500 + 30 + 1);
});

test('new and delete of scalars and arrays', function () {
  both('int main() { int *a = new int[4]; for (int i = 0; i < 4; ++i) a[i] = i * i; int *s = new int(5);\n' +
    ' int r = a[3] + *s; delete s; delete[] a; return r; }', 14);
});

test('arrays of objects, pointers to elements and destructors', function () {
  both('int dead = 0; struct E { int v; E() : v(2) {} ~E() { dead++; } };\n' +
    'int main() { int r; { E es[3]; es[1].v = 5; E *p = es; p++; r = es[0].v + p->v + p[1].v + (p - es) * 100; }\n' +
    ' E *h = new E[2]; delete[] h; return r * 10 + dead; }', (2 + 5 + 2 + 100) * 10 + 5);
});

test('reference members, array members and aggregate initialization', function () {
  both('struct Ref { int &r; Ref(int &x) : r(x) {} void bump() { r += 5; } };\n' +
    'struct Buf { int d[3]; int n; };\n struct Pair { int a, b; };\n' +
    'int main() { int v = 1; Ref f(v); f.bump(); Buf b = {{1, 2, 3}, 3}; Buf c = b; c.d[0] = 10;\n' +
    ' Pair p = {4, 5}; return v * 1000 + b.d[0] * 100 + c.d[0] + p.a + p.b; }', 6000 + 100 + 10 + 9);
});

test('every data pointer is a wrapper: null, this, string literals, single objects', function () {
  both('struct Node { int v; Node *next; Node(int x) : v(x), next(nullptr) {}\n' +
    ' Node *self() { return this; } };\n' +
    'int len(const char *s) { int n = 0; while (*s++) n++; return n; }\n' +
    'int main() { Node a(1), b(2); a.next = &b; Node *p = a.next; int r = 0;\n' +
    ' r += p->v; r += (p == &b) * 10; r += (a.self() == &a) * 100;\n' +
    ' Node *z = nullptr; r += (z == nullptr) * 1000; r += !z ? 10000 : 0;\n' +
    ' int *np = 0; *np = 5; int zero = *np; np++; r += zero;\n' +
    ' r += len("hello") * 100000;\n' +
    ' Node *single = &a; single++; r += (single == nullptr) * 2;\n' +
    ' return r; }', 511114);
});

test('operations a pointer target cannot support do nothing', function () {
  both('int main() { char *s = (char *)"abc"; s[0] = 120; *s = 121;\n' +
    ' const char *lit = "abc"; int r = lit[0] + lit[1] + lit[2] + lit[3];\n' +
    ' int *q = nullptr; q[3] = 7; *q = 1; r += q[3] + *q;\n' +
    ' return r; }', 294);
});

test('function pointers are wrappers too', function () {
  both('int twice(int x) { return x * 2; }\nint inc(int x) { return x + 1; }\n' +
    'int apply(int (*f)(int), int v) { return f ? f(v) : -1; }\n' +
    'int main() { int (*f)(int) = twice; int (*g)(int) = &inc; int (*h)(int) = nullptr;\n' +
    ' int r = f(5) + (*g)(1) * 10 + apply(inc, 3) * 100 + apply(h, 3) * 1000;\n' +
    ' r += (f == twice) * 10000 + (f != g) * 20000 + (h == nullptr) * 40000;\n' +
    ' f = g; r += f(0) * 100000; return r; }', 169430);
});

test('range-based for over arrays and classes with begin and end', function () {
  both('struct V { int n; int data[4]; int *begin() { return data; } int *end() { return data + n; } };\n' +
    'struct D { int id; static int sum; D() : id(0) {} D(int i) : id(i) {} ~D() { sum += id; } };\n' +
    'int D::sum = 0;\n' +
    'int main() { int a[5] = {1, 2, 3, 4, 5}; int s = 0;\n' +
    ' for (int x : a) s += x; for (int &x : a) x *= 2; for (auto x : a) s += x;\n' +
    ' V v; v.n = 3; v.data[0] = 7; v.data[1] = 8; v.data[2] = 9;\n' +
    ' for (int x : v) { if (x == 8) continue; s += x; }\n' +
    ' D ds[3] = {D(1), D(2), D(3)}; for (D d : ds) s += d.id;\n' +
    ' int m[2][2] = {{1, 2}, {3, 4}}; for (auto &row : m) for (int e : row) s += e;\n' +
    ' return s * 1000 + D::sum; }', 77006);
});

test('static local variables', function () {
  both('int g = 0; int counter();\nint early = counter();\n' +
    'int counter() { static int n = 10; return ++n; }\n' +
    'int fact(int k) { static int calls; calls++; return k <= 1 ? calls : k * fact(k - 1); }\n' +
    'struct T { int v; T() : v(100) { } int bump() { static int hits = 5; hits += v; return hits; } };\n' +
    'int mk() { return 7; }\nint lazy() { static int x = mk(); x++; return x; }\n' +
    'int *addr() { static int z = 3; return &z; }\n' +
    'int main() { counter(); int c = counter();\n' +
    ' T a, b; a.bump(); int h = b.bump(); int l = lazy() + lazy();\n' +
    ' *addr() += 1; int z = *addr();\n' +
    ' return c * 1000000 + h * 1000 + l * 10 + z + fact(3) * 0 + early * 0; }', 13205174);
});

test('lambdas: captures by copy and by reference, this, nesting, conversion', function () {
  both('struct C { int base; C() : base(7) {}\n' +
    '  int run(int d) { auto f = [this, d](int x) { return base * x + d; }; base = 8; return f(2); }\n' +
    '  int all(int d) { auto f = [=]() { return base + d; }; return f(); } };\n' +
    'struct P { int v; P(int x) : v(x) {} P(const P &o) : v(o.v + 1) {} };\n' +
    'template <class F> int twice(F f) { return f(f(1)); }\n' +
    'auto sq = [](int x) { return x * x; };\n' +
    'int main() {\n' +
    '  int n = 5;\n' +
    '  auto m = [n]() mutable { n += 10; return n; };      // own copy\n' +
    '  int a = m(), b = m();                                // 15, 25\n' +
    '  int r = 0;\n' +
    '  for (int i = 0; i < 3; i++) { auto g = [=]() { return i * 10; }; r += g(); }   // 30\n' +
    '  int total = 0;\n' +
    '  auto addTo = [&total](int x) { total += x; };\n' +
    '  addTo(4); addTo(6);                                  // 10\n' +
    '  int *pn = &n; *pn = 1;\n' +
    '  auto adder = [](int k) { return [k](int x) { return x + k; }; };\n' +
    '  auto add3 = adder(3);\n' +
    '  P p(100);\n' +
    '  auto cp = [p]() { return p.v; };                     // copy ctor -> 101\n' +
    '  int imm = [](int x) { return x + 1; }(41);           // 42\n' +
    '  C c;\n' +
    '  return a + b * 100 + r * 10000 + total * 1000000 + add3(1) * 7 + cp() + imm + c.run(1) + c.all(2)\n' +
    '     + twice(sq) + sq(3) + n;\n' +
    '}\n\n', 10302724);
});

test('a closure without captures converts to a function pointer', function () {
  both('int main() { int (*f)(int) = [](int x) { return x + 1; }; auto g = [](int a, int b) { return a * b; };\n' +
    ' return f(1) * 100 + g(3, 4) + (f != nullptr) * 1000; }', 1212);
});

function runWith(text, globals, platform) {
  var result = compile({ inputs: ['main.cpp'], platform: platform || 'node', readFile: function () { return text; } });
  var sandbox = globals;
  assert.ok(result.files.length === 1, result.diagnostics.format ? result.diagnostics.format() : 'no output');
  sandbox.process = { exitCode: undefined };
  vm.runInNewContext(result.files[0].contents, sandbox);
  return sandbox.process.exitCode;
}

test('extern "JS" declarations and inline JavaScript', function () {
  var logs = [];
  var globals = {
    console: { log: function (m) { logs.push(m); } }, Math: Math, parseInt: parseInt,
    host: { counter: 0, each: function (n, cb) { var i; for (i = 0; i < n; i++) { cb(i + 1); } } },
    require: function (name) {
      assert.equal(name, 'left-pad');
      return { leftPad: function (s, w) { while (s.length < w) { s = ' ' + s; } return s; } };
    }
  };
  assert.equal(runWith('extern "JS" {\n' +
    '  namespace [[js::module("left-pad")]] leftpad { const char *leftPad(const char *text, int width); }\n' +
    '  namespace Math { double max(double a, double b); double floor(double x); }\n' +
    '  namespace console { void log(const char *m); }\n' +
    '  int parseInt(const char *s, int radix);\n' +
    '  namespace host { int counter; void each(int n, void (*cb)(int)); }\n' +
    '}\n' +
    'int sum = 0;\n' +
    'void add(int v) { sum += v; }\n' +
    'int main() {\n' +
    '  console::log(leftpad::leftPad("ab", 5));\n' +
    '  int m = (int)Math::max(3, 9.5);\n' +
    '  int p = parseInt("ff", 16);\n' +
    '  host::counter = 4;\n' +
    '  host::counter += 3;\n' +
    '  host::each(3, add);\n' +
    '  int r = 0;\n' +
    '  __js__("%0 = %1 * 2 + %0;" : "+" (r) : (m));        // r = 9*2 = 18\n' +
    '  int t = __js__<int>("Math.floor(%0 / 2)" : (p));     // 127\n' +
    '  int x = 0, y = 0;\n' +
    '  __js__("%0 = %2 + 1; %1 = %2 + 2;" : "=" (x), "=" (y) : (t));  // 128 129\n' +
    '  const char *s = __js__<const char *>("\'hello\'");\n' +
    '  return r + t * 1000 + sum * 10 + host::counter + x + y + (s[1] == \'e\') * 1000000;\n' +
    '}\n', globals), 1127342);
  assert.deepEqual(logs, ['   ab']);
});

test('[[js::module]] on a function or a variable binds it to the module itself (D-154)', function () {
  var globals = {
    require: function (name) {
      var make = function (n) { return n * 2; };
      make.twice = function (n) { return n * 20; };
      assert.ok(name === 'make' || name === 'count', name);
      return name === 'make' ? make : 7;
    }
  };
  assert.equal(runWith('extern "JS" {\n' +
    '  [[js::module("make")]] int make(int n);\n' +
    '  [[js::module("count")]] extern int count;\n' +
    '  namespace [[js::module("make")]] more { int twice(int n); }\n' +
    '}\n' +
    'int main() { return make(1) + more::twice(1) * 10 + count * 1000; }\n', globals), 7202);
});

test('the folders of the source files do not appear in the generated names', function () {
  var files = {
    '/home/someone/main.cpp': '#include <functional>\n#include "a/util.h"\n#include "b/util.h"\n' +
      'int main() { return first() * 10 + second(); }\n',
    '/home/someone/a/util.h': 'inline int first() { std::function<int()> f = []() { return 1; }; return f(); }\n',
    '/home/someone/b/util.h': 'inline int second() { std::function<int()> f = []() { return 2; }; return f(); }\n'
  };
  var result = compile({ inputs: ['/home/someone/main.cpp'], embedStd: true, platform: 'node',
    readFile: function (f) {
      var text = files[f.replace(/\\/g, '/')];
      return text === undefined ? require('fs').readFileSync(f, 'utf8') : text;
    } });
  var context = { process: {} };
  assert.ok(result.success);
  assert.ok(result.files[0].contents.indexOf('someone') < 0);
  assert.ok(/lambda_at_util_h_1_/.test(result.files[0].contents));
  require('vm').runInNewContext(result.files[0].contents, context);
  // Two files of the same name keep their own lambdas.
  assert.equal(context.process.exitCode, 12);
});

test('unused CommonJS modules are not required', function () {
  var globals = { require: function () { throw new Error('required'); } };
  assert.equal(runWith('extern "JS" { namespace [[js::module("x")]] m { int f(int a); } }\nint main() { return 3; }', globals), 3);
});

test('64-bit integers: arithmetic, conversions, hashing (checked against g++)', function () {
  both('typedef long long ll; typedef unsigned long long ull;\n' +
    'll fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\n' +
    'ull hash(const char *s) { ull h = 14695981039346656037ULL; while (*s) { h ^= (unsigned char)*s++; h *= 1099511628211ULL; } return h; }\n' +
    'int main() {\n' +
    '  ll a = 1;\n' +
    '  for (int i = 0; i < 40; i++) a *= 3;          // 3^40 = 12157665459056928801 wraps? > 2^63\n' +
    '  ll f20 = fact(20);                            // 2432902008176640000\n' +
    '  ll big = 4000000000LL * 3;                    // 12000000000\n' +
    '  ull u = 0xffffffffffffffffULL;\n' +
    '  int r = 0;\n' +
    '  r += (f20 / 1000000000000LL == 2432902) * 1;\n' +
    '  r += (big % 7 == 12000000000LL % 7) * 2;\n' +
    '  r += (u + 1 == 0) * 4;\n' +
    '  r += ((u >> 60) == 15) * 8;\n' +
    '  r += (a < 0) * 16;                            // 3^40 mod 2^64 as signed: negative? \n' +
    '  ll n = -5; r += (n < 0 && -n == 5) * 32;\n' +
    '  r += (int)(big >> 2) == 3000000000u ? 64 : 0;\n' +
    '  double d = (double)big; r += (d == 12000000000.0) * 128;\n' +
    '  ll back = (ll)1e10; r += (back == 10000000000LL) * 256;\n' +
    '  ll k = 0; k++; ++k; k--; r += (k == 1) * 512;\n' +
    '  k += 5; k <<= 40; k |= 1; r += ((k & 1) == 1 && (k >> 40) == 6) * 1024;\n' +
    '  unsigned long long h = hash("hello"); r += (h == 11831194018420276491ULL) * 2048;\n' +
    '  r += (hash("") == 14695981039346656037ULL) * 4096;\n' +
    '  int small = (int)(f20); r += small != 0 ? 8192 : 0;   // low 32 bits of 20!\n' +
    '  return r;\n' +
    '}\n', 16383);
});

test('64-bit integers: fields, arrays, division, shifts and mixed types (checked against g++)', function () {
  both('struct Acc { long long total; unsigned long long mask[2]; Acc() : total(0) { mask[0] = 1; mask[1] = 0; } };\n' +
    'long long gcd(long long a, long long b) { return b == 0 ? a : gcd(b, a % b); }\n' +
    'int main() {\n' +
    '  Acc acc; long long v = -1234567890123LL;\n' +
    '  acc.total += v; acc.total -= 10; acc.mask[1] |= acc.mask[0] << 63; acc.mask[0] <<= 1;\n' +
    '  int r = 0;\n' +
    '  r += (acc.total == -1234567890133LL) * 1;\n' +
    '  r += (acc.mask[1] >> 63 == 1) * 2;\n' +
    '  r += (acc.mask[0] == 2) * 4;\n' +
    '  r += (gcd(1234567890123456LL, 9876543210LL) == 6) * 8;   // computed natively below\n' +
    '  r += (v / 1000 == -1234567890LL) * 16;\n' +
    '  r += (v % 1000 == -123) * 32;\n' +
    '  r += (-7LL >> 1 == -4) * 64;\n' +
    '  r += ((unsigned long long)-1LL / 3 == 6148914691236517205ULL) * 128;\n' +
    '  r += ((long long)3000000000u * 3 == 9000000000LL) * 256;\n' +
    '  long long arr[3] = {1LL << 40, 2, 3}; r += (arr[0] + arr[1] + arr[2] == 1099511627781LL) * 512;\n' +
    '  int sh = 33; r += ((1LL << sh) == 8589934592LL) * 1024;\n' +
    '  float f = (float)v; r += (f < 0) * 2048;\n' +
    '  long long sx = 7; sx *= 2.5; r += (sx == 17) * 4096;\n' +
    '  short s16 = (short)70000LL; r += (s16 == 4464) * 8192;\n' +
    '  return r;\n' +
    '}\n', 16383);
});

test('64-bit integers: signedness conversions and wrap-around (as g++, both targets)', function () {
  both('long long mix(long long a, unsigned long long b, int s) {\n' +
    '  unsigned long long u = (unsigned long long)a;       // negative -> wraps\n' +
    '  long long back = (long long)(b << s);\n' +
    '  long long q = a / -7, r = a % 7;\n' +
    '  unsigned long long m = b * 0x9E3779B97F4A7C15ULL;\n' +
    '  m ^= m >> 29; m += 1; m <<= 3;\n' +
    '  long long x = -9223372036854775807LL - 1;           // INT64_MIN\n' +
    '  x = x - 1;                                          // wraps to INT64_MAX\n' +
    '  int low = (int)(a * 1000003LL);\n' +
    '  double d = (double)a / 3.0;\n' +
    '  long long fromd = (long long)(d * -1.5);\n' +
    '  short sh = (short)b;\n' +
    '  unsigned long long un = -(unsigned long long)5;\n' +
    '  long long k = 5; k++; --k; k <<= 40; k >>= 3; k |= 7; k &= ~2LL;\n' +
    '  int cmp = (a < (long long)b) + 2 * (u > b) + 4 * (x > 0) + 8 * (un == 0xFFFFFFFFFFFFFFFBULL);\n' +
    '  return (u >> 60) + back % 1000 + q + r + (long long)(m & 0xFFFF) + low + fromd % 100 + sh + k % 1000 + cmp;\n' +
    '}\n' +
    'int main() {\n' +
    '  long long t = mix(-123456789012345LL, 0xFEDCBA9876543210ULL, 5) + mix(77, 3, 1);\n' +
    '  return (int)(t & 0xFFFFFF);\n' +
    '}', 9303584);
});

function emitted(text, target) {
  return compile({ inputs: ['main.cpp'], platform: 'node', target: target,
    readFile: function () { return text; } }).files[0].contents;
}

test('ES6 target: classes, arrow functions and BigInt; ES5 target: none of them', function () {
  var text = 'struct A { int v; A() : v(1) {} virtual int f() { return v; } static int k() { return 1; } };\n' +
    'struct B : A { int f() override { return v + 1; } };\n' +
    'int main() { int c = 2; auto l = [c](int x) { return x + c; }; B b; long long w = 5;\n' +
    ' return b.f() + l(1) + (int)(w * 3) + A::k(); }';
  var es5 = emitted(text, 'es5');
  var es6 = emitted(text, 'es6');
  assert.ok(/class B extends A \{/.test(es6) && /constructor\(\) \{/.test(es6) && /super\(\)/.test(es6));
  assert.ok(/static k\(\)/.test(es6) && /=> \{/.test(es6) && /5n/.test(es6));
  assert.ok(!/\$i64|\$extends|\.prototype\.f = /.test(es6));
  assert.ok(!/\bclass\b|=>|\dn\b/.test(es5) && /\$i64/.test(es5) && /\$extends/.test(es5));
  both(text, 2 + 3 + 15 + 1);
});

test('goto: forward and backward jumps, jumps into blocks and loops, crossing jumps (as g++)', function () {
  both('int f(int n) {            // forward out of nested loops + backward retry\n' +
    '  int tries = 0, sum = 0;\n' +
    'retry:\n' +
    '  tries++;\n' +
    '  for (int i = 0; i < n; i++) {\n' +
    '    for (int j = 0; j < n; j++) {\n' +
    '      if (i * j == 6) goto found;\n' +
    '      sum += i + j;\n' +
    '      if (sum > 1000) goto retry;\n' +
    '    }\n' +
    '  }\n' +
    '  sum = -1;\n' +
    'found:\n' +
    '  return sum * 10 + tries;\n' +
    '}\n' +
    'int g(int n) {            // jump into a block: state machine\n' +
    '  int r = 0;\n' +
    '  if (n > 2) goto inside;\n' +
    '  r += 1;\n' +
    '  {\n' +
    '    r += 10;\n' +
    '  inside:\n' +
    '    r += 100;\n' +
    '  }\n' +
    '  return r;\n' +
    '}\n' +
    'int h(int n) {            // jump into a loop body from outside\n' +
    '  int c = 0, i = 0;\n' +
    '  goto mid;\n' +
    '  while (i < n) {\n' +
    '    c += 1000;\n' +
    '  mid:\n' +
    '    c += 1;\n' +
    '    i++;\n' +
    '  }\n' +
    '  return c;\n' +
    '}\n' +
    'int k(int n) {            // crossing jumps\n' +
    '  int r = 0;\n' +
    'a:\n' +
    '  r++;\n' +
    '  if (r < n) goto b;\n' +
    '  goto end;\n' +
    'c:\n' +
    '  r += 100;\n' +
    '  goto end;\n' +
    'b:\n' +
    '  r += 10;\n' +
    '  if (r < 50) goto a;\n' +
    '  goto c;\n' +
    'end:\n' +
    '  return r;\n' +
    '}\n' +
    'int m(int n) {            // goto into if/else and break/continue in machine\n' +
    '  int s = 0;\n' +
    '  for (int i = 0; i < n; i++) {\n' +
    '    if (i == 1) goto inelse;\n' +
    '    if (i % 2) { s += 1; } else { s += 2;\n' +
    '    inelse:\n' +
    '      s += 5;\n' +
    '      if (s > 40) break;\n' +
    '    }\n' +
    '    if (i == 3) continue;\n' +
    '    s += 100;\n' +
    '  }\n' +
    '  return s;\n' +
    '}\n' +
    'int main() {\n' +
    '  return f(5) + g(1) * 3 + g(5) * 7 + h(4) * 11 + k(3) * 13 + k(9) * 17 + m(6) * 19 + h(0);\n' +
    '}', 36907);
});

test('goto: destructors, break/continue through regions, hoisted variables, lambdas (as g++)', function () {
  both('int log_ = 0;\n' +
    'struct D { int v; D(int x) : v(x) { log_ = log_ * 10 + x; } ~D() { log_ = log_ * 10 + 9; } };\n' +
    'int a(int n) {\n' +
    '  D d0(1);\n' +
    '  for (int i = 0; i < n; i++) {\n' +
    '    D d1(2);\n' +
    '    if (i == 2) goto out;\n' +
    '  }\n' +
    '  log_ += 5000;\n' +
    'out:\n' +
    '  return log_;\n' +
    '}\n' +
    'int b(int n) {            // break/continue targeting an outer loop through a backward-goto region\n' +
    '  int total = 0;\n' +
    '  for (int i = 0; i < n; i++) {\n' +
    '    int tries = 0;\n' +
    '  again:\n' +
    '    tries++;\n' +
    '    if (tries < 3) goto again;\n' +
    '    if (i == 4) break;\n' +
    '    if (i % 2) continue;\n' +
    '    total += tries * 10 + i;\n' +
    '  }\n' +
    '  return total;\n' +
    '}\n' +
    'int c(int n) {            // variable declared in the jumped region and used after the label\n' +
    '  int x;\n' +
    '  if (n > 0) goto skip;\n' +
    '  int y;\n' +
    '  y = 5;\n' +
    '  x = y;\n' +
    'skip:\n' +
    '  return n > 0 ? 7 : x;\n' +
    '}\n' +
    'int d(int n) {            // two labels on one statement; lambda with its own goto\n' +
    '  auto f = [](int q) { int r = 0; top: r += q; if (r < 20) goto top; return r; };\n' +
    '  int s = 0;\n' +
    'l1: l2:\n' +
    '  s++;\n' +
    '  if (s < n) goto l1;\n' +
    '  if (s < n + 2) goto l2;\n' +
    '  return s + f(3);\n' +
    '}\n' +
    'int e(int n) {            // do/while and for flattened\n' +
    '  int s = 0, i = 0;\n' +
    '  goto in;\n' +
    '  do {\n' +
    '    s += 3;\n' +
    '  in:\n' +
    '    s += 1;\n' +
    '    i++;\n' +
    '  } while (i < n);\n' +
    '  for (int j = 0; j < n; j++) {\n' +
    '    if (j == 1) goto into_for_body;\n' +
    '  }\n' +
    '  return s;\n' +
    'into_for_body:\n' +
    '  return s + 1000;\n' +
    '}\n' +
    'int main() {\n' +
    '  int r1 = a(5);\n' +
    '  return r1 % 1000 + b(8) * 7 + c(0) + c(1) * 3 + d(4) * 11 + e(3) * 13 + e(1);\n' +
    '}', 14804);
});

test('goto: structured code for local jumps, a state machine only for jumps into blocks', function () {
  var local = emitted('int main() { int i = 0; again: i++; if (i < 3) goto again; return i; }', 'es5');
  var into = emitted('int main() { int i = 0; goto in; while (i < 3) { i += 10; in: i++; } return i; }',
    'es5');
  assert.ok(/\$gb\d+: for \(;;\)/.test(local) && !/\$pc/.test(local));
  assert.ok(/\$pc\d+/.test(into) && /continue \$d\d+/.test(into));
  both('int main() { int i = 0; goto in; while (i < 3) { i += 10; in: i++; } return i; }', 12);
});

test('goto into a switch is reported', function () {
  var result = compile({ inputs: ['main.cpp'], platform: 'node', readFile: function () {
    return 'int main() { int i = 0; goto in; switch (i) { case 0: in: i++; } return i; }'; } });
  assert.ok(result.diagnostics._items.some(function (d) {
    return /goto into a statement of kind SwitchStmt/.test(d.message);
  }));
});

test('class templates: instantiations, members, statics, inheritance, specializations (as g++)', function () {
  both('namespace util {\n' +
    '  template <typename T> struct Pair {\n' +
    '    T a, b;\n' +
    '    Pair(T x, T y) : a(x), b(y) {}\n' +
    '    T sum() const { return a + b; }\n' +
    '    template <typename U> U conv() const { return (U)a * 2; }\n' +
    '    static T zero() { return T(); }\n' +
    '  };\n' +
    '}\n' +
    'template <typename T> struct Stack {\n' +
    '  T data[8]; int n;\n' +
    '  Stack() : n(0) {}\n' +
    '  void push(const T &v) { data[n++] = v; }\n' +
    '  T pop() { return data[--n]; }\n' +
    '  bool empty() const { return n == 0; }\n' +
    '};\n' +
    'template <typename T> struct Base { virtual int id() const { return sizeof(T) * 10; } virtual ~Base() {} };\n' +
    'struct Derived : Base<int> { int id() const override { return 77; } };\n' +
    'template <typename T> struct Traits { static const int kind = 0; static int f() { return 1; } };\n' +
    'template <> struct Traits<int> { static int f() { return 2; } };\n' +
    'template <typename T> struct Traits<T *> { static int f() { return 3; } };\n' +
    'int dtors = 0;\n' +
    'template <typename T> struct Guard { T v; Guard(T x) : v(x) {} ~Guard() { dtors += v; } };\n' +
    'template <typename T, int N = 3> struct Buf { T d[N]; int cap() const { return N; } };\n' +
    'int main() {\n' +
    '  util::Pair<int> p(3, 4);\n' +
    '  util::Pair<double> q(1.5, 2.5);\n' +
    '  Stack<int> s; s.push(5); s.push(6);\n' +
    '  Stack<Stack<int> > ss; ss.push(s);\n' +
    '  Base<char> bc; Derived d; Base<int> *bp = &d;\n' +
    '  int r = p.sum() + (int)q.sum() * 10 + p.conv<int>() * 100 + s.pop() * 1000 + ss.pop().pop() * 10000;\n' +
    '  r += bc.id() + bp->id() + util::Pair<int>::zero();\n' +
    '  r += Traits<double>::f() * 3 + Traits<int>::f() * 5 + Traits<char *>::f() * 7 + Traits<long>::kind;\n' +
    '  { Guard<int> g(20); Guard<int> h(30); }\n' +
    '  Buf<char> b; Buf<int, 9> c;\n' +
    '  return r + dtors + b.cap() + c.cap();\n' +
    '}', 66830);
});

test('class templates: static data of an instantiation and distinct classes per argument', function () {
  both('template <typename T> struct Box { T v; static int count; };\n' +
    'template <typename T> int Box<T>::count = 3;\n' +
    'int main() { Box<int> a; Box<double> b; a.v = 4; b.v = 1.5; Box<int>::count += 10;\n' +
    ' return a.v + (int)b.v + Box<int>::count + Box<double>::count; }', 21);
});

test('local classes: lowered at program level, also in function templates', function () {
  both('int f(int n) {\n' +
    '  struct Acc { int t; Acc() : t(0) {} void add(int x) { t += x; } int get() const { return t; } };\n' +
    '  struct Sq : Acc { void add(int x) { Acc::add(x * x); } ~Sq() {} };\n' +
    '  Sq a; Acc b;\n' +
    '  for (int i = 1; i <= n; i++) { a.add(i); b.add(i); }\n' +
    '  return a.get() * 100 + b.get();\n' +
    '}\n' +
    'template <typename T> T g(T x) { struct Loc { T v; T twice() const { return v + v; } }; Loc l; l.v = x; return l.twice(); }\n' +
    'int main() { return f(3) + g(5) + (int)g(1.5); }', 1419);
});

test('unions: shared bytes, copies, arrays, pointers to members (as g++)', function () {
  both('union Word { unsigned int w; unsigned short h[2]; unsigned char b[4]; signed char s; float f; };\n' +
    'union Mixed { double d; int i[2]; bool flag; };\n' +
    'struct Tagged { int tag; Word v; };\n' +
    'struct Cell { Mixed m; int extra; Cell() : extra(7) { m.d = 0; } };\n' +
    'union Init { int a; char c; };\n' +
    'union WithCtor { int x; float y; WithCtor() { x = 0x40000000; } int twice() const { return x * 2; } };\n' +
    'int main() {\n' +
    '  Word a; a.w = 0x11223344;\n' +
    '  int r = a.b[0] + a.b[3] * 2 + a.h[1] + (a.s == 0x44 ? 1 : 0);\n' +
    '  a.b[1] = 0xff; r += a.w >> 16 & 0xff;\n' +
    '  Word c = a; c.h[0] = 1; r += (c.w != a.w) + (a.w == 0x1122ff44u ? 1000 : 0);\n' +
    '  Word d; d = c; r += d.h[0];\n' +
    '  a.f = 1.5f; r += (a.w >> 20) & 0xff;\n' +
    '  Mixed m; m.d = 1.0; r += (m.i[1] == 0x3ff00000 ? 100000 : 0);\n' +
    '  m.i[0] = 0; m.i[1] = 0x40000000; r += (int)m.d;\n' +
    '  m.flag = true; r += m.flag;\n' +
    '  Tagged t[2]; t[0].tag = 1; t[0].v.w = 7; t[1] = t[0]; t[1].v.b[0] = 9; r += t[0].v.w + t[1].v.w;\n' +
    '  Cell cl; cl.m.i[0] = 5; r += cl.m.i[0] + cl.extra;\n' +
    '  Init in = { 66 }; r += in.c;\n' +
    '  unsigned int *p = &a.w; *p = 3; r += a.w;\n' +
    '  WithCtor wc; r += wc.twice() / 1000000 + (int)wc.y;\n' +
    '  return r;\n' +
    '}', 103732);
});

test('anonymous unions and structs as class members (as g++)', function () {
  both('struct V {\n' +
    '  int tag;\n' +
    '  union { int i; float f; unsigned char b[4]; };\n' +
    '  struct { int x, y; };\n' +
    '  V() : tag(0) { i = 0; }\n' +
    '};\n' +
    'int main() {\n' +
    '  V v; v.i = 0x3f800000; v.x = 3; v.y = 4;\n' +
    '  V w = v; w.f = 2.0f;\n' +
    '  V *p = &v; p->b[0] = 0;\n' +
    '  return (v.f > 0.9f && v.f < 1.1f) + (w.i == 0x40000000) * 10 + (v.x + v.y) * 14;\n' +
    '}', 109);
});

test('anonymous unions outside classes are reported', function () {
  var result = compile({ inputs: ['main.cpp'], platform: 'node', readFile: function () {
    return 'union { int a; float b; }; int main() { return 0; }'; } });
  assert.ok(result.diagnostics._items.some(function (d) {
    return /only supported as class members/.test(d.message);
  }));
});

test('unions of members that cannot be stored in bytes are reported', function () {
  var result = compile({ inputs: ['main.cpp'], platform: 'node', readFile: function () {
    return 'union U { int i; int *p; }; int main() { U u; return 0; }'; } });
  assert.ok(result.diagnostics._items.some(function (d) {
    return /unions with members of this type/.test(d.message);
  }));
});

/** Runs a program whose `out(int)` function logs its arguments; returns the log and the exit code. */
function runLogged(body, target) {
  var logs = [];
  var result = compile({ inputs: ['main.cpp'], target: target, platform: 'node', readFile: function () {
    return 'extern "JS" { namespace console { void log(int m); } }\nvoid out(int v) { console::log(v); }\n' + body;
  } });
  var sandbox = { console: { log: function (m) { logs.push(m); } }, process: { exitCode: undefined } };
  assert.ok(result.files.length === 1, result.diagnostics.format ? result.diagnostics.format() : 'no output');
  vm.runInNewContext(result.files[0].contents, sandbox);
  return { log: logs.join(' '), code: sandbox.process.exitCode };
}

test('destructors of global, static local and static member objects run at exit (as g++)', function () {
  var body = 'struct D {\n' +
    '  int id;\n' +
    '  D(int i) : id(i) { out(i); }\n' +
    '  D(const D &o) : id(o.id + 100) { out(id); }\n' +
    '  ~D() { out(-id); }\n' +
    '  int get() const { return id; }\n' +
    '};\n' +
    'struct S { static D sd; };\n' +
    'D S::sd(3);\n' +
    'D g1(1);\n' +
    'D arr[2] = { D(7), D(8) };\n' +
    'void f() { static D s(4); }\n' +
    'int main() {\n' +
    '  f(); f();\n' +
    '  out(0);\n' +
    '  return 0;\n' +
    '}\n';
  assert.equal(runLogged(body, 'es5').log, '3 1 7 8 4 0 -4 -8 -7 -1 -3');
  assert.equal(runLogged(body, 'es6').log, '3 1 7 8 4 0 -4 -8 -7 -1 -3');
});

test('destructors of temporaries run at the end of the full-expression (as g++)', function () {
  var body = 'struct D {\n' +
    '  int id;\n' +
    '  D(int i) : id(i) { out(i); }\n' +
    '  D(const D &o) : id(o.id + 100) { out(id); }\n' +
    '  ~D() { out(-id); }\n' +
    '  int get() const { return id; }\n' +
    '  D twice() const { return D(id * 2); }\n' +
    '  bool operator<(const D &o) const { return id < o.id; }\n' +
    '};\n' +
    'D make(int x) { return D(x); }\n' +
    'int take(const D &d) { return d.get(); }\n' +
    'int byval(D d) { return d.get(); }\n' +
    'int main() {\n' +
    '  out(make(1).get());            // temp destroyed after the statement\n' +
    '  D(2);\n' +
    '  int r = take(D(3)) + take(make(4));\n' +
    '  out(r);\n' +
    '  if (make(5).get() > 4) out(50);\n' +
    '  out(make(7).twice().get());\n' +
    '  int c = r > 0 && make(10).get() == 10 ? make(11).get() : make(12).get();\n' +
    '  out(c);\n' +
    '  for (int i = 0; i < 2; i++) out(make(20 + i).get());\n' +
    '  D k = make(30);\n' +
    '  out(31);\n' +
    '  return take(D(40));\n' +
    '}\n';
  var expected = '1 1 -1 2 -2 3 4 -4 -3 7 5 -5 50 7 14 14 -14 -7 10 11 -11 -10 11 20 20 -20 21 21 -21 30 31 40 -40 -30';
  assert.equal(runLogged(body, 'es5').log, expected);
  assert.equal(runLogged(body, 'es6').log, expected);
  assert.equal(runLogged(body, 'es5').code, 40);
});

test('multiple inheritance: subobjects, conversions, virtual dispatch and destructors (as g++)', function () {
  var expected = '1 2 18 1177 9 1001 1018 220 10 20 1010 -500 -20 -10 4 77 3 11 5 -3 -500 -50 -1001 -500 -60 -1';
  var body = 'struct X { int x; X(int v) : x(v) { out(v); } X(const X &o) : x(o.x + 1000) { out(x); } virtual ~X() { out(-x); } virtual int f() const { return x; } };\n' +
    'struct Y { int y; Y(int v) : y(v) { out(v); } virtual ~Y() { out(-y); } virtual int g() const { return y; } int h() const { return y * 2; } };\n' +
    'struct Z { int z; Z() : z(5) {} virtual int k() const { return z; } };\n' +
    'struct W : Y, Z { int w; W(int a) : Y(a), w(a + 1) {} int k() const { return 99; } int g() const { return 77; } };\n' +
    'struct M : X, W {\n' +
    '  int m;\n' +
    '  M(int a, int b) : X(a), W(b), m(a + b) { }\n' +
    '  ~M() { out(-500); }\n' +
    '  int f() const { return 1000 + x; }\n' +
    '  int total() const { return x + y + z + w + m + h(); }\n' +
    '};\n' +
    'struct Q { int x; Q() : x(8) {} };\n' +
    'struct R : Q, Y { R() : Y(3) {} int both() const { return Q::x + Y::y; } };\n' +
    'int callG(Y *p) { return p->g(); }\n' +
    'int callK(Z *p) { return p->k(); }\n' +
    'int callF(X *p) { return p->f(); }\n' +
    'struct N1 { int n; N1() : n(1) {} };\n' +
    'struct N2 : N1 {};\n' +
    'struct N3 : N1 {};\n' +
    'struct Dia : N2, N3 { int get2() const { return N3::n; } };\n' +
    'int main() {\n' +
    '  M m(1, 2);\n' +
    '  out(m.total());\n' +
    '  out(callG(&m) + callK(&m) + callF(&m));\n' +
    '  Y *py = &m;\n' +
    '  Z *pz = &m;\n' +
    '  out(py->h() + pz->z);\n' +
    '  M m2 = m;\n' +
    '  out(m2.total());\n' +
    '  m2.y = 50; static_cast<W&>(m).y = 60; \n' +
    '  out(m2.h() + m.h());\n' +
    '  X *px = new M(10, 20);\n' +
    '  out(px->f());\n' +
    '  delete px;\n' +
    '  W *pw = &m;\n' +
    '  out(pw->w + (pw == &m ? 1 : 0));\n' +
    '  Y *py2 = pw;\n' +
    '  out(callG(py2));\n' +
    '  R r; out(r.both());\n' +
    '  Dia d; static_cast<N2&>(d).n = 4; out(static_cast<N2&>(d).n + d.get2());\n' +
    '  return 0;\n' +
    '}\n';
  assert.equal(runLogged(body, 'es5').log, expected);
  assert.equal(runLogged(body, 'es6').log, expected);
});

test('multiple inheritance: pointers and references to the bases (as g++)', function () {
  var body = 'struct A { int a; A() : a(1) {} int geta() const { return a; } virtual int who() const { return 10; } };\n' +
    'struct B { int b; B() : b(2) {} int getb() const { return b; } virtual int who() const { return 20; } virtual int twice(int x) { return x * 2; } virtual ~B() {} };\n' +
    'struct C : A, B {\n' +
    '  int c;\n' +
    '  C() : c(3) {}\n' +
    '  int who() const { return 30; }\n' +
    '  int twice(int x) { return x * 3; }\n' +
    '  int sum() const { return a + b + c + geta() + getb(); }\n' +
    '};\n' +
    'int viaA(const A *p) { return p->who() + p->geta(); }\n' +
    'int viaB(B *p) { return p->who() + p->getb() * 100 + p->twice(5) * 1000; }\n' +
    'int viaBref(B &r) { return r.b; }\n' +
    'struct D : C { int who() const { return 40; } };\n' +
    'int main() {\n' +
    '  C c;\n' +
    '  c.b = 7;\n' +
    '  A *pa = &c;\n' +
    '  B *pb = &c;\n' +
    '  int r = viaA(pa) + viaB(pb) + viaBref(c) + c.sum();\n' +
    '  C *back = static_cast<C *>(pb);\n' +
    '  r += back == &c ? 100000 : 0;\n' +
    '  r += back->c;\n' +
    '  D d;\n' +
    '  r += viaA(&d) + viaB(&d);\n' +
    '  B *heap = new C;\n' +
    '  delete heap;\n' +
    '  out(r); out(pb == (B*)&c); out((int)(pa == &c)); out(viaB(&c)); out(back->getb());\n' +
    '  return 0;\n' +
    '}\n';
  assert.equal(runLogged(body, 'es5').log, '131071 1 1 15730 7');
  assert.equal(runLogged(body, 'es6').log, '131071 1 1 15730 7');
});

test('virtual bases: one shared subobject, construction order, copies and destruction (as g++)', function () {
  var expected = '10 2 3 4 19 910 20 1 99 1099 1108 10 2 3 4 910 -4 -3 -2 -10 -1 2 199 8 2 8 -2 -8 -2 1 -4 -3 -2 -1099 -4 -3 -2 -99';
  var body = 'struct A { int a; A(int v) : a(v) { out(v); } A(const A &o) : a(o.a + 1000) { out(a); } virtual ~A() { out(-a); } virtual int who() const { return 1; } int geta() const { return a; } };\n' +
    'struct B : virtual A { int b; B() : A(-1), b(2) { out(2); } ~B() { out(-2); } int who() const { return 2; } };\n' +
    'struct C : virtual A { int c; C() : A(-2), c(3) { out(3); } ~C() { out(-3); } };\n' +
    'struct D : B, C {\n' +
    '  int d;\n' +
    '  D() : A(10), d(4) { out(4); }\n' +
    '  ~D() { out(-4); }\n' +
    '  int total() const { return a + b + c + d; }\n' +
    '  int who() const { return 9; }\n' +
    '};\n' +
    'struct E : virtual A { E() : A(7) {} int who() const { return 5; } };\n' +
    'struct F : E, virtual B { F() : A(8) {} int who() const { return 6; } };\n' +
    'int viaA(A *p) { return p->who() * 100 + p->geta(); }\n' +
    'int main() {\n' +
    '  D d;\n' +
    '  out(d.total());\n' +
    '  A *pa = &d;\n' +
    '  out(viaA(pa));\n' +
    '  B *pb = &d;\n' +
    '  C *pc = &d;\n' +
    '  out(pb->geta() + pc->geta());\n' +
    '  out((int)(static_cast<A *>(pb) == static_cast<A *>(pc)));\n' +
    '  d.a = 99;\n' +
    '  out(pc->geta());\n' +
    '  D d2 = d;\n' +
    '  out(d2.total());\n' +
    '  A *heap = new D;\n' +
    '  out(viaA(heap));\n' +
    '  delete heap;\n' +
    '  B b;\n' +
    '  out(viaA(&b));\n' +
    '  F f;\n' +
    '  out(f.geta());\n' +
    '  return 0;\n' +
    '}\n';
  assert.equal(runLogged(body, 'es5').log, expected);
  assert.equal(runLogged(body, 'es6').log, expected);
});

test('pointers to members: data, functions, conversions to derived classes, null and comparison (as g++)', function () {
  var expected = '1 2 3 12 29 20 7 30 30 60 33 6 0 1 0 1 1 6 40 20 3 42 27';
  var body = 'struct A { int a; A() : a(1) {} int geta() const { return a; } virtual int who() { return 10; } };\n' +
    'struct B { int b; double d; B() : b(2), d(1.5) {} int getb(int k) { return b * k; } virtual int who() { return 20; } };\n' +
    'struct C : A, B { int c; C() : c(3) {} int who() { return 30; } int sum() { return a + b + c; } };\n' +
    'typedef int (C::*CFn)();\n' +
    'typedef int A::*AInt;\n' +
    'struct Holder {\n' +
    '  int A::*pm;\n' +
    '  int (B::*pf)(int);\n' +
    '  Holder() : pm(0), pf(0) {}\n' +
    '};\n' +
    'class Priv {\n' +
    '  int secret;\n' +
    'public:\n' +
    '  Priv() : secret(42) {}\n' +
    '  static int Priv::*key() { return &Priv::secret; }\n' +
    '};\n' +
    'int apply(C &c, int C::*m) { return c.*m; }\n' +
    'int callIt(C *c, CFn f) { return (c->*f)(); }\n' +
    'int main() {\n' +
    '  C c;\n' +
    '  AInt pa = &A::a;\n' +
    '  int B::*pb = &B::b;\n' +
    '  int C::*pc = &C::c;\n' +
    '  out(c.*pa); out(c.*pb); out(c.*pc);\n' +
    '  int C::*pcb = pb;               // B::*  ->  C::*  (secondary base)\n' +
    '  int C::*pca = pa;\n' +
    '  out(c.*pcb + c.*pca * 10);\n' +
    '  c.*pcb = 20; c.*pca += 5;\n' +
    '  out(c.sum());\n' +
    '  out(apply(c, pcb));\n' +
    '  int *addr = &(c.*pc);\n' +
    '  *addr = 7;\n' +
    '  out(c.c);\n' +
    '  CFn f = &C::who;\n' +
    '  out(callIt(&c, f));\n' +
    '  int (A::*fa)() = &A::who;       // virtual: dispatches to C::who\n' +
    '  out((c.*fa)());\n' +
    '  int (B::*fb)(int) = &B::getb;\n' +
    '  out((c.*fb)(3));\n' +
    '  CFn g = &C::sum;\n' +
    '  out((c.*g)());\n' +
    '  int (A::*cf)() const = &A::geta;\n' +
    '  out((c.*cf)());\n' +
    '  CFn none = 0;\n' +
    '  out(none ? 1 : 0); out(f ? 1 : 0); out(f == g); out(f == &C::who); out(none == 0);\n' +
    '  Holder h; h.pm = &A::a; h.pf = &B::getb;\n' +
    '  out(c.*h.pm); out((c.*h.pf)(2));\n' +
    '  C *pcc = &c;\n' +
    '  out(pcc->*pcb);\n' +
    '  double B::*pd = &B::d;\n' +
    '  out((int)(c.*pd * 2));\n' +
    '  Priv pr;\n' +
    '  out(pr.*Priv::key());\n' +
    '  int C::*arr[2] = { &C::c, pcb };\n' +
    '  out(c.*arr[0] + c.*arr[1]);\n' +
    '  return 0;\n' +
    '}\n';
  assert.equal(runLogged(body, 'es5').log, expected);
  assert.equal(runLogged(body, 'es6').log, expected);
});

test('pointers to members: diagnostics', function () {
  function errors(text) {
    var result = compile({ inputs: ['main.cpp'], platform: 'node', readFile: function () { return text; } });
    return result.diagnostics._items.filter(function (d) { return d.severity === 'error'; })
      .map(function (d) { return d.message; });
  }
  assert.deepEqual(errors('struct A { int a; }; struct Z { int z; };\nint main() { A a; int Z::*p = &Z::z; return a.*p; }'),
    ['pointer to member of type \'int Z::*\' cannot be applied to an object of type \'A\'']);
  assert.deepEqual(errors('struct A { int a; };\nint main() { A a; int x = 0; return a.*x; }'),
    ['right hand operand to \'.*\' has non-pointer-to-member type \'int\'']);
  assert.deepEqual(errors('struct A { int a; }; struct B : A {};\nint main() { int A::*p = &A::a; int B::*q = p; int A::*r = q; return 0; }'),
    ['cannot initialize a variable of type \'int A::*\' with an lvalue of type \'int B::*\'']);
});

test('objects declared in conditions, for headers and cases are destroyed (as g++)', function () {
  var body =
    'struct D { int id; D(int i) : id(i) { out(id); } ~D() { out(-id); } operator bool() const { return id > 0; } };\n' +
    'int f(int k) {\n' +
    '  switch (D d = D(k)) { default: break; }\n' +
    '  return 0;\n' +
    '}\n' +
    'int g(int k) {\n' +
    '  switch (k) { case 1: { D a(50); out(1); break; } case 2: D b(60); out(2); }\n' +
    '  return 0;\n' +
    '}\n' +
    'int main() {\n' +
    '  if (D d = D(1)) { out(10); } else { out(11); }\n' +
    '  if (D d = D(0)) { out(12); } else { out(13); }\n' +
    '  int n = 0;\n' +
    '  while (D w = D(3 - n)) { out(20); if (++n == 2) break; }\n' +
    '  for (D i(5), j(6); n < 3; n++) { out(30); if (n == 2) continue; }\n' +
    '  for (int q = 0; D c = D(7 - q); q++) { out(40); if (q == 1) break; }\n' +
    '  f(8); g(1); g(2);\n' +
    '  return 0;\n' +
    '}\n' +
    '';
  assert.equal(runLogged(body, 'es5').log, '1 10 -1 0 13 0 3 20 -3 2 20 -2 5 6 30 -6 -5 7 40 -7 6 40 -6 8 -8 50 1 -50 60 2 -60');
  assert.equal(runLogged(body, 'es6').log, '1 10 -1 0 13 0 3 20 -3 2 20 -2 5 6 30 -6 -5 7 40 -7 6 40 -6 8 -8 50 1 -50 60 2 -60');
});

test('temporaries bound to local references and range-for ranges are destroyed with them (as g++)', function () {
  var body =
    'struct D { int id; D(int i) : id(i) { out(id); } ~D() { out(-id); } int get() const { return id; } };\n' +
    'D mk(int i) { return D(i); }\n' +
    'struct R { int d[2]; R() { d[0]=1; d[1]=2; out(9); } ~R() { out(-9); } int* begin() { return d; } int* end() { return d + 2; } };\n' +
    'int main() {\n' +
    '  const D &r = D(5);\n' +
    '  D &&q = mk(6);\n' +
    '  out(r.get() + q.get());\n' +
    '  for (int x : R()) out(x);\n' +
    '  return 0;\n' +
    '}\n' +
    '';
  assert.equal(runLogged(body, 'es5').log, '5 6 11 9 1 2 -9 -6 -5');
  assert.equal(runLogged(body, 'es6').log, '5 6 11 9 1 2 -9 -6 -5');
});

test('temporaries in member initializers are destroyed; member arrays without default constructor (as g++)', function () {
  var body =
    'struct D { int id; D(int i) : id(i) { out(id); } D(const D&o) : id(o.id+10) { out(id); } ~D() { out(-id); } int get() const { return id; } };\n' +
    'struct A { D d; int v; A(int i) : d(D(i).get()), v(D(i + 1).get()) { out(100); } };\n' +
    'struct B { D d[2]; B() : d{D(1), D(2)} { out(300); } };\n' +
    'int f() { B b; out(400); return 0; }\n' +
    '\n' +
    'int main() { f(); A a(1); out(200); return 0; }\n' +
    '';
  assert.equal(runLogged(body, 'es5').log, '1 2 300 400 -2 -1 1 1 -1 2 -2 100 200 -1');
  assert.equal(runLogged(body, 'es6').log, '1 2 300 400 -2 -1 1 1 -1 2 -2 100 200 -1');
});

test('bit-fields keep only the bits of their width, as g++ does', function () {
  var cls = 'enum C { R, G, B, W };\n' +
    'struct F { unsigned a : 3; int b : 4; long long e : 40; C g : 2; F() : a(9), b(9), e(0), g(R) {} };\n' +
    'struct A { unsigned a : 3; int b : 4; };\n';
  ['es5', 'es6'].forEach(function (target) {
    assert.equal(run(cls + 'int main() { F f; return f.a * 100 - f.b; }', target), 107);
    assert.equal(run(cls + 'int main() { F f; f.a = 7; int old = f.a++; return old * 10 + f.a; }', target), 70);
    assert.equal(run(cls + 'int main() { F f; f.b = 7; ++f.b; f.a = 2; f.a -= 3; return f.a * 100 - f.b; }', target), 708);
    assert.equal(run(cls + 'int main() { F f; f.g = W; f.e = 1LL << 39; return f.g * 10 + (f.e < 0); }', target), 31);
    assert.equal(run(cls + 'int main() { A x = { 10, 15 }; return x.a * 10 - x.b; }', target), 21);
  });
});

test('main receives argc and argv', function () {
  var text = 'int main(int argc, char *argv[]) { argv[1][0] = argv[1][1];\n' +
    ' return argc * 100 + argv[1][0] + (argv[argc] == nullptr) * 1000; }';
  ['es5', 'es6'].forEach(function (target) {
    var result = compile({ inputs: ['main.cpp'], target: target, platform: 'node',
      readFile: function () { return text; } });
    var sandbox = { process: { argv: ['node', 'app.js', 'ab'], exitCode: undefined } };
    vm.runInNewContext(result.files[0].contents, sandbox);
    assert.equal(sandbox.process.exitCode, 1200 + 98);
  });
});

test('va_arg reads 64-bit integers', function () {
  var text = '#include <cstdarg>\n' +
    'int f(int n, ...) { va_list a; va_start(a, n); long long x = va_arg(a, long long); va_end(a);\n' +
    ' return x == 5000000000LL; }\n' +
    'int main() { return f(1, 5000000000LL); }';
  ['es5', 'es6'].forEach(function (target) {
    var result = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (file) { return file === 'main.cpp' ? text : fs.readFileSync(file, 'utf8'); } });
    var sandbox = { process: { exitCode: undefined } };
    vm.runInNewContext(result.files[0].contents, sandbox);
    assert.equal(sandbox.process.exitCode, 1);
  });
});

test('main with other parameters is rejected', function () {
  ['int main(int argc) { return 0; }', 'int main(int argc, char *argv) { return 0; }'].forEach(function (text) {
    var result = compile({ inputs: ['main.cpp'], check: true, readFile: function () { return text; } });
    assert.ok(!result.success, text);
  });
});

test('a program whose only pointer is null includes its definition', function () {
  var text = 'struct S { int *p; S() : p(0) {} }; int main() { S s; return 3; }';
  assert.equal(run(text, 'es5'), 3);
  assert.equal(run(text, 'es6'), 3);
});

test('the v... functions of <cstdio> print the arguments that are left, as g++ does', function () {
  var text = '#include <cstdio>\n#include <cstdarg>\n#include <cstring>\n' +
    'int f(const char *expected, const char *fmt, ...) { va_list a; va_start(a, fmt);\n' +
    ' char b[32]; int skipped = va_arg(a, int); va_list c; va_copy(c, a);\n' +
    ' int n = std::vsnprintf(b, sizeof b, fmt, a); char d[32]; std::vsprintf(d, fmt, c);\n' +
    ' va_end(a); va_end(c);\n' +
    ' return skipped == 9 && n == (int)std::strlen(expected) && !std::strcmp(b, expected) && !std::strcmp(d, b); }\n' +
    'int main() { return f("1-x-5000000000", "%d-%s-%lld", 9, 1, "x", 5000000000LL); }';
  ['es5', 'es6'].forEach(function (target) {
    var result = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (file) { return file === 'main.cpp' ? text : fs.readFileSync(file, 'utf8'); } });
    var sandbox = { process: { exitCode: undefined } };
    vm.runInNewContext(result.files[0].contents, sandbox);
    assert.equal(sandbox.process.exitCode, 1);
  });
});

test('local variables of extern "C" functions are ordinary locals', function () {
  var text = 'struct A { int s; A() : s(7) {} };\n' +
    'extern "C" int f() { A a; int x = 1; static int n = 2; int v[2] = { 3, 4 }; return a.s + x + n + v[1]; }\n' +
    'extern "C" { int g() { int y = 5; { struct L { int m(int k) { return k; } int m() { return 1; } } l;\n' +
    ' y += l.m(2) + l.m(); } auto h = [y]() { int z = 1; return y + z; }; return h(); } }\n' +
    'int main() { return f() * 100 + g(); }';
  assert.equal(run(text, 'es5'), 1409);
  assert.equal(run(text, 'es6'), 1409);
});

test('a class defined together with a declarator is generated', function () {
  var text = 'struct S { int m() { return 4; } } s;\n' +
    'typedef struct { int x; } P;\n' +
    'typedef struct Q { int y; } Q2;\n' +
    'struct { int k; } v;\n' +
    'struct C { struct { int k; } a; typedef struct { int z; } T; T t; int f() { a.k = 1; t.z = 3; return a.k + t.z; } };\n' +
    'int f() { struct L { int m() { return 5; } } l; struct { int z; } w = { 6 }; return l.m() + w.z; }\n' +
    'int main() { P p = { 1 }; Q2 q = { 2 }; v.k = 3; C c; return s.m() * 1000 + (p.x + q.y + v.k + c.f()) * 100 + f(); }';
  assert.equal(run(text, 'es5'), 5011);
  assert.equal(run(text, 'es6'), 5011);
});

/** Compiles for Node.js with the embedded library, runs in a sandbox and returns what was written. */
function output(text, target, input) {
  var written = '';
  var result = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
    readFile: function (file) { return file === 'main.cpp' ? text : fs.readFileSync(file, 'utf8'); } });
  assert.ok(result.files.length === 1, 'no output');
  vm.runInNewContext(result.files[0].contents, {
    require: function () { return { readFileSync: function () { return input || ''; } }; },
    process: {
    stdout: { write: function (t) { written += t; } }, stderr: { write: function () {} } } });
  return written;
}

test('friend functions defined in a class are generated (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <iostream>\n' +
    '#include <string>\n' +
    '#include <algorithm>\n' +
    '#include <vector>\n' +
    'namespace n {\n' +
    'class P { int x; public: P(int v) : x(v) {}\n' +
    '  friend int twice(const P &p) { return p.x * 2; }\n' +
    '  friend bool operator<(const P &a, const P &b) { return a.x < b.x; }\n' +
    '  friend std::ostream &operator<<(std::ostream &o, const P &p) { return o << "P(" << p.x << ")"; }\n' +
    '  friend void swap(P &a, P &b) { int t = a.x; a.x = b.x; b.x = t; } };\n' +
    '}\n' +
    'template<class T> class Box { T v; public: Box(T x) : v(x) {}\n' +
    '  friend bool operator==(const Box &a, const Box &b) { return a.v == b.v; }\n' +
    '  friend std::ostream &operator<<(std::ostream &o, const Box &b) { return o << "[" << b.v << "]"; } };\n' +
    'int main() {\n' +
    '  n::P a(3), b(4); std::cout << twice(a) << " " << (a < b) << " " << a << std::endl; swap(a, b); std::cout << a << b << std::endl;\n' +
    '  std::vector<n::P> v; v.push_back(a); v.push_back(b); std::sort(v.begin(), v.end()); std::cout << v[0] << std::endl;\n' +
    '  Box<int> i(1), j(1); Box<std::string> s("q"); std::cout << (i == j) << i << s << std::endl;\n' +
    '}\n';
  var expected = '6 1 P(3)\nP(4)P(3)\nP(3)\n1[1][q]\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('numbers half way are rounded to even in printf, streams and to_string (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <iostream>\n' +
    '#include <iomanip>\n' +
    '#include <string>\n' +
    'int main() {\n' +
    '  const double v[] = { 0.5, 1.5, 2.5, -2.5, 2.25, -2.25, 2.35, 0.125, 0.375, 9.5, 99.5, 1.005, 1e-7, 125.0, 135.0, 12500.0, 1234567.5, 0.0078125, 0.0234375, 100.25, 0.0 };\n' +
    '  for (double x : v) {\n' +
    '    printf("%.0f %.1f %.2f %f %.0e %.1e %.2e %g %.2g %.3g|", x, x, x, x, x, x, x, x, x, x);\n' +
    '    std::cout << x << " " << std::fixed << std::setprecision(1) << x << " " << std::scientific << x << " ";\n' +
    '    std::cout.unsetf(std::ios::floatfield); std::cout << std::setprecision(2) << x << std::setprecision(6) << " " << std::to_string(x) << "\\n";\n' +
    '  }\n' +
    '}\n';
  var expected = '0 0.5 0.50 0.500000 5e-01 5.0e-01 5.00e-01 0.5 0.5 0.5|0.5 0.5 5.0e-01 0.5 0.500000\n2 1.5 1.50 1.500000 2e+00 1.5e+00 1.50e+00 1.5 1.5 1.5|1.5 1.5 1.5e+00 1.5 1.500000\n2 2.5 2.50 2.500000 2e+00 2.5e+00 2.50e+00 2.5 2.5 2.5|2.5 2.5 2.5e+00 2.5 2.500000\n-2 -2.5 -2.50 -2.500000 -2e+00 -2.5e+00 -2.50e+00 -2.5 -2.5 -2.5|-2.5 -2.5 -2.5e+00 -2.5 -2.500000\n2 2.2 2.25 2.250000 2e+00 2.2e+00 2.25e+00 2.25 2.2 2.25|2.25 2.2 2.2e+00 2.2 2.250000\n-2 -2.2 -2.25 -2.250000 -2e+00 -2.2e+00 -2.25e+00 -2.25 -2.2 -2.25|-2.25 -2.2 -2.2e+00 -2.2 -2.250000\n2 2.4 2.35 2.350000 2e+00 2.4e+00 2.35e+00 2.35 2.4 2.35|2.35 2.4 2.4e+00 2.4 2.350000\n0 0.1 0.12 0.125000 1e-01 1.2e-01 1.25e-01 0.125 0.12 0.125|0.125 0.1 1.2e-01 0.12 0.125000\n0 0.4 0.38 0.375000 4e-01 3.8e-01 3.75e-01 0.375 0.38 0.375|0.375 0.4 3.8e-01 0.38 0.375000\n10 9.5 9.50 9.500000 1e+01 9.5e+00 9.50e+00 9.5 9.5 9.5|9.5 9.5 9.5e+00 9.5 9.500000\n100 99.5 99.50 99.500000 1e+02 1.0e+02 9.95e+01 99.5 1e+02 99.5|99.5 99.5 1.0e+02 1e+02 99.500000\n1 1.0 1.00 1.005000 1e+00 1.0e+00 1.00e+00 1.005 1 1|1.005 1.0 1.0e+00 1 1.005000\n0 0.0 0.00 0.000000 1e-07 1.0e-07 1.00e-07 1e-07 1e-07 1e-07|1e-07 0.0 1.0e-07 1e-07 0.000000\n125 125.0 125.00 125.000000 1e+02 1.2e+02 1.25e+02 125 1.2e+02 125|125 125.0 1.2e+02 1.2e+02 125.000000\n135 135.0 135.00 135.000000 1e+02 1.4e+02 1.35e+02 135 1.4e+02 135|135 135.0 1.4e+02 1.4e+02 135.000000\n12500 12500.0 12500.00 12500.000000 1e+04 1.2e+04 1.25e+04 12500 1.2e+04 1.25e+04|12500 12500.0 1.2e+04 1.2e+04 12500.000000\n1234568 1234567.5 1234567.50 1234567.500000 1e+06 1.2e+06 1.23e+06 1.23457e+06 1.2e+06 1.23e+06|1.23457e+06 1234567.5 1.2e+06 1.2e+06 1234567.500000\n0 0.0 0.01 0.007812 8e-03 7.8e-03 7.81e-03 0.0078125 0.0078 0.00781|0.0078125 0.0 7.8e-03 0.0078 0.007812\n0 0.0 0.02 0.023438 2e-02 2.3e-02 2.34e-02 0.0234375 0.023 0.0234|0.0234375 0.0 2.3e-02 0.023 0.023438\n100 100.2 100.25 100.250000 1e+02 1.0e+02 1.00e+02 100.25 1e+02 100|100.25 100.2 1.0e+02 1e+02 100.250000\n0 0.0 0.00 0.000000 0e+00 0.0e+00 0.00e+00 0 0 0|0 0.0 0.0e+00 0 0.000000\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('new with a braced initializer (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <string>\n' +
    '#include <memory>\n' +
    '#include <vector>\n' +
    'struct S { int v; int w; };\n' +
    'struct C { int a; C() : a(1) {} C(int x, int y) : a(x + y) {} };\n' +
    'struct N { S s; std::string n; int k[2]; };\n' +
    'int main() {\n' +
    '  S *p = new S{1, 2}; int *q = new int{3}; int *z = new int{}; int *a = new int[3]{1, 2, 3}; int n = 4; int *b = new int[n]{5, 6};\n' +
    '  C *c = new C{2, 3}; C *d = new C{}; C *e = new C[3]{ {4, 4} }; S *f = new S[2]{ {7, 8} }; N *g = new N{ {1, 1}, "hi", {9} };\n' +
    '  std::string *s = new std::string{"abc"}; std::vector<int> *v = new std::vector<int>{1, 2, 3}; S *h = new S(); S *i = new S(*p);\n' +
    '  std::unique_ptr<S> u(new S{3, 4});\n' +
    '  printf("%d %d %d %d %d%d%d%d %d %d %d%d%d %d%d %d%s%d%d %s %d %d %d %d\\n", p->v + p->w, *q, *z, a[2], b[0], b[1], b[2], b[3], c->a, d->a,\n' +
    '         e[0].a, e[1].a, e[2].a, f[0].w, f[1].v, g->s.v, g->n.c_str(), g->k[0], g->k[1], s->c_str(), (int)v->size(), h->v, i->w, u->w);\n' +
    '  delete p; delete[] a; delete v;\n' +
    '}\n';
  var expected = '3 3 0 3 5600 5 1 811 80 1hi90 abc 3 0 2 4\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('std::tie can be assigned and std::bind takes member functions (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <functional>\n' +
    '#include <tuple>\n' +
    '#include <utility>\n' +
    '#include <string>\n' +
    'struct S { int k; int f(int x) { return x + k; } int g() const { return k; } void h(int a, int b) { printf("h%d%d ", a, b); } };\n' +
    'int add(int a, int b) { return a + b; }\n' +
    'int main() {\n' +
    '  int a = 0; double b = 0; std::string s;\n' +
    '  std::tie(a, b) = std::make_tuple(1, 2.5); printf("%d %.1f ", a, b);\n' +
    '  std::tie(a, s) = std::make_pair(7, std::string("p")); printf("%d %s ", a, s.c_str());\n' +
    '  int x = 1, y = 2; std::tie(x, y) = std::make_tuple(y, x); printf("%d%d ", x, y);\n' +
    '  auto t = std::make_tuple(1, std::string("q")); auto u = t; std::get<0>(u) = 9; t = u; printf("%d %s ", std::get<0>(t), std::get<1>(t).c_str());\n' +
    '  std::tie(x, y) = std::tie(y, x); printf("%d%d ", x, y);\n' +
    '  S obj; obj.k = 10; const S *cp = &obj;\n' +
    '  using std::placeholders::_1; using std::placeholders::_2;\n' +
    '  auto p = std::bind(&S::f, &obj, _1); auto q = std::bind(&S::g, cp); auto r = std::bind(&S::h, &obj, _2, _1); auto c = std::bind(&S::f, obj, 5);\n' +
    '  obj.k = 20; printf("%d %d %d ", p(1), q(), c()); r(1, 2);\n' +
    '  std::function<int(int)> fn = std::bind(&S::f, &obj, std::placeholders::_1); auto z = std::bind(add, _1, 3); printf("%d %d\\n", fn(2), z(4));\n' +
    '}\n';
  var expected = '1 2.5 7 p 21 9 q 11 21 20 15 h21 22 7\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('partial specializations on member pointers; a non-template member beats a template one', function () {
  var text = 'struct S { int k; int f(int) { return 1; } };\n' +
    'template<class F> struct W { static const int v = 0; };\n' +
    'template<class T, class C> struct W<T C::*> { static const int v = 1; };\n' +
    'struct A { int v; A &operator=(const A &o) { v = o.v; return *this; }\n' +
    ' template<class U> A &operator=(const U &) { v = 9; return *this; } };\n' +
    'int main() { A a = { 1 }, b = { 2 }; a = b;\n' +
    ' return W<int>::v * 1000 + W<int S::*>::v * 100 + W<int (S::*)(int)>::v * 10 + a.v; }';
  assert.equal(run(text, 'es5'), 112);
  assert.equal(run(text, 'es6'), 112);
});

test('obj.Base::member and inherited constructors (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <string>\n' +
    '#include <stdexcept>\n' +
    '#include <vector>\n' +
    'struct A { int v; A() : v(1) {} A(int x) : v(x) {} A(int x, const std::string &s) : v(x + (int)s.size()) {} virtual int f() { return 10; } virtual ~A() {} };\n' +
    'struct B : A { using A::A; int v; int extra = 3; int f() { return 20; } void set() { v = 100; } };\n' +
    'struct C : A { using A::A; C(int x) : A(x * 2) {} };\n' +
    'struct Err : std::runtime_error { using std::runtime_error::runtime_error; };\n' +
    'template<class T> struct Base { T t; Base(T x) : t(x) {} };\n' +
    'template<class T> struct D : Base<T> { using Base<T>::Base; T get() { return this->t; } };\n' +
    'struct L { std::vector<int> d; L(std::vector<int> x) : d(x) {} };\n' +
    'struct M : L { using L::L; };\n' +
    'int main() {\n' +
    '  B b0, b1(5), b2(5, "ab"); printf("%d %d %d %d ", b0.A::v, b1.A::v, b2.A::v, b1.extra);\n' +
    '  b1.set(); printf("%d %d %d %d ", b1.v, b1.A::v, b1.f(), b1.A::f());\n' +
    '  B *p = &b1; p->A::v = 8; printf("%d %d %d ", p->A::v, p->A::f(), p->v);\n' +
    '  C c0, c1(4); printf("%d %d ", c0.v, c1.v);\n' +
    '  D<int> d(9); printf("%d ", d.get());\n' +
    '  M m(std::vector<int>(3, 7)); printf("%d ", (int)m.d.size());\n' +
    '  try { throw Err("boom"); } catch (const std::exception &e) { printf("%s\\n", e.what()); }\n' +
    '}\n';
  var expected = '1 5 7 3 100 5 20 10 8 10 100 1 8 9 3 boom\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('malloc, qsort, bsearch and scanf (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <cstdlib>\n' +
    '#include <cstring>\n' +
    '#include <iostream>\n' +
    '#include <string>\n' +
    'struct S { int id; char name[8]; double w; };\n' +
    'int ci(const void *a, const void *b) { return *(const int *)a - *(const int *)b; }\n' +
    'int cs(const void *a, const void *b) { return ((const S *)a)->id - ((const S *)b)->id; }\n' +
    'int cp(const void *a, const void *b) { return std::strcmp(*(const char *const *)a, *(const char *const *)b); }\n' +
    'int main() {\n' +
    '  int n = 5; int *a = (int *)std::malloc(n * sizeof(int)); for (int i = 0; i < n; ++i) a[i] = (i * 7) % 5;\n' +
    '  qsort(a, n, sizeof(int), ci); for (int i = 0; i < n; ++i) printf("%d", a[i]);\n' +
    '  int key = 3; int *f = (int *)bsearch(&key, a, n, sizeof(int), ci); printf(" %d", (int)(f - a));\n' +
    '  a = (int *)realloc(a, 10 * sizeof(int)); a[9] = 1; printf(" %d %d ", a[4], a[9]); free(a);\n' +
    '  double *d = static_cast<double *>(calloc(4, sizeof(double))); d[1] = 2.5; printf("%.1f %.1f ", d[0], d[1]); free(d);\n' +
    '  char *c = (char *)malloc(20); strcpy(c, "hey"); c = (char *)realloc(c, 40); strcat(c, " you"); printf("%s ", c); free(c);\n' +
    '  S *s = (S *)malloc(3 * sizeof(S)); for (int i = 0; i < 3; ++i) { s[i].id = 3 - i; snprintf(s[i].name, 8, "n%d", i); s[i].w = i; }\n' +
    '  qsort(s, 3, sizeof(S), cs); for (int i = 0; i < 3; ++i) printf("%d%s ", s[i].id, s[i].name); free(s);\n' +
    '  S *one = (S *)malloc(sizeof(S)); one->id = 4; printf("%d ", one->id); free(one);\n' +
    '  int **t = (int **)calloc(2, sizeof(int *)); printf("%d%d ", t[0] == nullptr, !t[1]); free(t);\n' +
    '  const char *names[] = { "c", "a", "b" }; qsort(names, 3, sizeof(char *), cp); printf("%s%s%s\\n", names[0], names[1], names[2]);\n' +
    '  int x, y; char w[16]; double z; float g; char ch; long long big; unsigned u; short h;\n' +
    '  int got = scanf("%d %d %15s", &x, &y, w); printf("%d: %d %d %s\\n", got, x, y, w);\n' +
    '  got = scanf("%lf,%f %c %lld %x %hd", &z, &g, &ch, &big, &u, &h); printf("%d: %.3f %.1f %c %lld %u %d\\n", got, z, g, ch, big, u, (int)h);\n' +
    '  int k; std::string word; std::cin >> k >> word; printf("%d %s\\n", k, word.c_str());\n' +
    '  int m, p; sscanf("12:34 rest", "%d:%d %n", &m, &p, &k); printf("%d %d %d\\n", m, p, k);\n' +
    '  char key2[8], val[8]; sscanf("ab=cd;", "%7[^=]=%7[a-z]", key2, val); printf("%s|%s\\n", key2, val);\n' +
    '  int sum = 0, v; while (scanf("%d", &v) == 1) sum += v; printf("%d %d\\n", sum, scanf("%d", &v));\n' +
    '}\n';
  var input = '10 -20 word\n3.25,1.5 Q -9000000000 ff 70000\n42 tail\n1 2 3\n4\n';
  var expected = '01234 3 4 1 0.0 2.5 hey you 1n2 2n1 3n0 4 11 abc\n3: 10 -20 word\n6: 3.250 1.5 Q -9000000000 255 4464\n42 tail\n12 34 6\nab|cd\n10 -1\n';
  assert.equal(output(text, 'es5', input), expected);
  assert.equal(output(text, 'es6', input), expected);
});

test('constexpr calls in constant expressions (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <array>\n' +
    'constexpr int sq(int x) { return x * x; }\n' +
    'constexpr int fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\n' +
    'constexpr unsigned size(unsigned n = 4) { return n + 1; }\n' +
    'constexpr int later(int x);\n' +
    'constexpr int later(int x) { return sq(x) + 1; }\n' +
    'template<class T> constexpr int bytes() { return sizeof(T) * 2; }\n' +
    'template<int N> struct Tag { static const int v = N; };\n' +
    'struct C { static constexpr int twice(int x) { return 2 * x; } static const int k = 3; };\n' +
    'enum E { A = sq(3), B = later(2) };\n' +
    'int g[sq(2)];\n' +
    'int main() {\n' +
    '  int a[fact(4)]; std::array<int, size()> b; constexpr int n = sq(5); int c[n];\n' +
    '  static_assert(fact(5) == 120, "fact");\n' +
    '  printf("%d %d %d %d %d %d %d %d %d", (int)(sizeof a / 4), (int)b.size(), (int)(sizeof c / 4), Tag<sq(6)>::v, Tag<C::twice(C::k)>::v, A, B, (int)(sizeof g / 4), Tag<bytes<int>()>::v);\n' +
    '  switch (9) { case sq(3): printf(" nine"); break; default: break; }\n' +
    '  int r = 7; printf(" %d\\n", sq(r));\n' +
    '}\n';
  var expected = '24 5 25 36 6 9 5 4 8 nine 49\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('dynamic_cast on pointers and references (output of g++)', function () {
  var text = '#include <cstdio>\n' +
    '#include <typeinfo>\n' +
    '#include <vector>\n' +
    'struct A { virtual ~A() {} int a = 1; };\n' +
    'struct B : A { int b = 2; };\n' +
    'struct C : B { int c = 3; };\n' +
    'struct D : A { };\n' +
    'struct I { virtual void i() {} int x = 7; };\n' +
    'struct M : B, I { int m = 4; };\n' +
    'struct V { virtual ~V() {} int v = 5; };\n' +
    'struct L : virtual V { };\n' +
    'struct R : virtual V { };\n' +
    'struct X : L, R { int q = 6; };\n' +
    'template<class T> void show(A *p) { T *t = dynamic_cast<T *>(p); printf("%d", t != nullptr); }\n' +
    'int main() {\n' +
    '  C c; M m; D d; A *ps[] = { new A, new B, &c, &d, &m, nullptr };\n' +
    '  for (A *p : ps) { show<B>(p); show<C>(p); show<D>(p); show<I>(p); show<M>(p); printf(" "); }\n' +
    '  A *p = &c; B *b = dynamic_cast<B *>(p); printf("%d ", b->b);\n' +
    '  I *i = dynamic_cast<I *>((A *)&m); printf("%d %d %d ", i->x, dynamic_cast<M *>(i)->m, dynamic_cast<A *>(i)->a);\n' +
    '  V *v; X x; v = &x; printf("%d %d %d ", dynamic_cast<X *>(v)->q, dynamic_cast<L *>(v) != nullptr, dynamic_cast<R *>(v) != nullptr);\n' +
    '  const A *cp = &c; printf("%d ", dynamic_cast<const C *>(cp)->c);\n' +
    '  printf("%d %d ", dynamic_cast<void *>(i) == static_cast<void *>(&m), dynamic_cast<A *>(b) == p);\n' +
    '  C &cr = dynamic_cast<C &>(*p); printf("%d ", cr.c);\n' +
    '  try { D &dr = dynamic_cast<D &>(*p); printf("no %d", dr.a); } catch (const std::bad_cast &e) { printf("caught"); }\n' +
    '  printf("\\n");\n' +
    '}\n';
  var expected = '00000 10000 11000 00100 10011 00000 2 7 4 1 6 1 1 3 1 1 3 caught\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('a by-value operator= is the copy assignment operator', function () {
  var text = '#include <cstdio>\n' +
    '#include <algorithm>\n' +
    'struct Buf{int*d; Buf():d(new int(1)){} Buf(const Buf&o):d(new int(*o.d)){puts("copy");} Buf(Buf&&o):d(o.d){o.d=new int(0);puts("move");} ~Buf(){delete d;} Buf&operator=(Buf o){std::swap(d,o.d);puts("assign");return *this;}};\n' +
    'struct W{Buf b; int n;}; struct D:Buf{int k;};\n' +
    'struct V{int x; V&operator=(V o){x=o.x+100;return *this;}};\n' +
    'struct H{V v;};\n' +
    'int main(){ W a,b; *a.b.d=5; b=a; *a.b.d=6; printf("%d %d\\n",*b.b.d,*a.b.d); b=std::move(a); printf("%d %d\\n",*b.b.d,*a.b.d);\n' +
    'D x,y; *x.d=9; y=x; printf("%d\\n",*y.d); y=std::move(x); printf("%d %d\\n",*y.d,*x.d);\n' +
    'H h,i; h.v.x=1; i=h; printf("%d %d\\n",i.v.x,h.v.x); }\n';
  var expected = 'copy\nassign\n5 6\nmove\nassign\n6 0\ncopy\nassign\n9\nmove\nassign\n9 0\n101 1\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('non-variadic templates are more specialized than variadic ones', function () {
  var text = '#include <cstdio>\n' +
    'template<class T> void f(T){puts("one");}\n' +
    'template<class...T> void f(T...){puts("pack");}\n' +
    'template<class T,class...R> void g(T,R...){puts("head");}\n' +
    'template<class...R> void g(R...){puts("all");}\n' +
    'template<class T> void h(T*){puts("ptr");}\n' +
    'template<class...T> void h(T...){puts("hpack");}\n' +
    'int main(){int x=0; f(1); f(1,2); f(); g(1); g(1,2); g(); h(&x); h(x); h(&x,&x);}\n';
  var expected = 'one\npack\npack\nhead\nhead\nall\nptr\nhpack\nhpack\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('large fixed values, make_tuple decay and numeric_limits digits10', function () {
  var text = '#include <cstdio>\n' +
    '#include <string>\n' +
    '#include <tuple>\n' +
    '\n' +
    '#include <limits>\n' +
    '#include <iostream>\n' +
    '#include <iomanip>\n' +
    'int main(){ printf("%.3f %.0f %f\\n",1e21,-1.2345678901234567e25,9.9999999999999999e22);\n' +
    'std::cout<<std::fixed<<std::setprecision(2)<<3e30<<std::endl; std::cout<<std::to_string(-4e22)<<std::endl;\n' +
    'auto t=std::make_tuple(1,"s",2.5); std::cout<<std::get<0>(t)<<std::get<1>(t)<<std::get<2>(t)<<std::endl;\n' +
    'printf("%d %d %d %d %d\\n",std::numeric_limits<int>::digits10,std::numeric_limits<double>::digits10,std::numeric_limits<float>::max_digits10,std::numeric_limits<long long>::digits10,std::numeric_limits<char>::digits10);}\n';
  var expected = '1000000000000000000000.000 -12345678901234566097272832 99999999999999991611392.000000\n2999999999999999778178897805312.00\n-40000000000000000000000.000000\n1s2.50\n9 15 9 18 2\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('the array behind an initializer_list is destroyed', function () {
  var text = '#include <cstdio>\n' +
    '#include <vector>\n' +
    '#include <memory>\n' +
    'int main(){ auto p=std::make_shared<int>(1); std::vector<std::shared_ptr<int>> v={p,p}; printf("%d ",(int)p.use_count());\n' +
    ' std::vector<std::shared_ptr<int>> w={std::make_shared<int>(2)}; printf("%d ",(int)w[0].use_count());\n' +
    ' { std::vector<std::shared_ptr<int>> u{p,p,p}; printf("%d ",(int)p.use_count()); } printf("%d\\n",(int)p.use_count()); }\n';
  var expected = '3 1 6 3\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('auto and range-for deduce std::initializer_list from a braced list', function () {
  var text = '#include <cstdio>\n' +
    '#include <string>\n' +
    '#include <vector>\n' +
    'int main(){ auto a={1,2,3}; auto b={2.5}; auto c{7}; int s=0; for(int x:a)s+=x; for(auto x:{4,5})s+=x; for(const auto&n:{std::string("a"),std::string("bc")}) s+=(int)n.size()*100; for(const char*p:{"x","y"}) printf("%s",p); std::vector<int> v(a); printf(" %d %d %.1f %d %d\\n",s,(int)a.size(),*b.begin(),c,(int)v.size()); }\n';
  var expected = 'xy 315 3 2.5 7 3\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('containers of char keep their elements as characters', function () {
  var text = '#include <cstdio>\n' +
    '#include <vector>\n' +
    '#include <stack>\n' +
    '#include <deque>\n' +
    '#include <queue>\n' +
    '#include <cstdlib>\n' +
    '#include <algorithm>\n' +
    'int cmp(const void*a,const void*b){return *(const char*)a-*(const char*)b;}\n' +
    'int main(){ std::vector<char> v; char c=\'b\'; v.push_back(c); v.push_back(\'a\'); v.insert(v.begin(),\'z\'); v.resize(5); v[3]=\'d\'; v[4]=\'c\'; std::vector<char> w(2); std::sort(v.begin(),v.end()); for(char x:v) printf("%c",x); printf(" %d %d",(int)w.size(),w[1]);\n' +
    'std::stack<char> s; s.push(c); s.push(\'q\'); printf(" %c",s.top()); std::deque<char> d; d.push_back(\'1\'); d.push_front(\'0\'); printf(" %c%c",d[0],d[1]); std::queue<char> q; q.push(c); printf(" %c",q.front());\n' +
    'std::vector<const char*> p; p.push_back("hi"); printf(" %s",p[0]); char raw[]="dcab"; qsort(raw,4,1,cmp); printf(" %s\\n",raw); }\n';
  var expected = 'abcdz 2 0 q 01 b hi abcd\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('virtual calls made by constructors and destructors, and the insert iterators', function () {
  var text = '#include <cstdio>\n' +
    '#include <algorithm>\n' +
    '#include <deque>\n' +
    '#include <list>\n' +
    '#include <set>\n' +
    '#include <vector>\n' +
    '#include <string>\n' +
    'struct B{B(){f(); this->f(); g();} virtual ~B(){f();} virtual void f(){puts("B");} void g(){}};\n' +
    'struct D:B{D(){f();} ~D(){f();} void f() override{puts("D");}};\n' +
    'int main(){ {D d; d.f();} int a[]={1,2,3}; std::vector<int> v; std::copy(a,a+3,std::back_inserter(v)); std::deque<int> q; std::copy(a,a+3,std::front_inserter(q)); std::set<int> s; std::copy(a,a+3,std::inserter(s,s.end())); std::list<int> l={9,9}; auto it=l.begin(); ++it; std::copy(a,a+3,std::inserter(l,it));\n' +
    'for(int x:v)printf("%d",x); printf(" "); for(int x:q)printf("%d",x); printf(" "); for(int x:s)printf("%d",x); printf(" "); for(int x:l)printf("%d",x); std::string t="abc"; std::transform(t.begin(),t.end(),t.begin(),::toupper); printf(" %s\\n",t.c_str()); }\n';
  var expected = 'B\nB\nD\nD\nD\nB\n123 321 123 91239 ABC\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('a functional cast followed by a member access is an expression', function () {
  var text = '#include <cstdio>\n' +
    'struct V { int n; V(int n):n(n){} V get(const char*) const { return V(n+1); } };\n' +
    'struct O { int n; O(const V&v):n(v.n){} void show(){ printf("%d\\n",n);} };\n' +
    'V make(){ return V(1); }\n' +
    'namespace p { V make(){ return V(5); } }\n' +
    'int main(){ O(make().get("env")).show(); O(p::make().get("x")).show(); V v(3); O(v.get("a")).show(); }\n';
  var expected = '2\n6\n4\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('nothing but declarations and one call is left outside functions (D-137)', function () {
  var program = '#include <cstdio>\n' +
    'struct L { L() { puts("ctor"); } };\n' +
    'int f() { puts("init"); return 3; }\n' +
    'L g;\nint y = f();\nint table[3] = {1, 2, 3};\n' +
    'extern "C" int twice(int x) { return 2 * x; }\n' +
    'int main() { puts("main"); return y; }\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var code = out.files[0].contents;
    // The lines directly inside the wrapping function: they start with exactly two spaces.
    var top = code.split('\n').filter(function (l) { return /^  [^ }]/.test(l); });
    // Definitions, the constants of the runtime and literal data.
    var runs = top.filter(function (l) {
      return !/^  ('use strict'|function |class |var \S+;$|var \$nil = |var \$imul = |var \S+ = (\d|\[|\{|null|function)|[\w$.]+ = (\{\};|function)|\$def\()/.test(l);
    });
    assert.equal(runs.length, 1, target + ': ' + runs.join('\n'));
    assert.ok(/\$startup\(main\)\(\)/.test(runs[0]), runs[0]);
    assert.equal(output(program, target), 'ctor\ninit\nmain\n');
  });
});

test('only namespaces and types are looked up before ::', function () {
  var text = '#include <cstdio>\n' +
    'namespace path { int f(const char *p) { return p[0]; } }\n' +
    'struct T { static int n; }; int T::n = 3;\n' +
    'int main(){ const char *path = "/a"; int T = 1; printf("%d %d %d\\n", path::f(path), T::n, T); }\n';
  var expected = '47 3 1\n';
  assert.equal(output(text, 'es5'), expected);
  assert.equal(output(text, 'es6'), expected);
});

test('extern "JS": one variable per module, required at start-up; variables are converted (D-138)', function () {
  var program = '#include <cstdio>\n#include <cstring>\n' +
    'namespace a { extern "JS" { namespace [[js::module("path")]] m { const char *basename(const char *p); extern const char *sep; } } }\n' +
    'namespace b { extern "JS" { namespace [[js::module("os")]] m { const char *type(); }\n' +
    '  namespace [[js::module("path")]] again { const char *dirname(const char *p); } } }\n' +
    'extern "JS" { namespace process { extern const char *title; } }\n' +
    'struct G { G() { puts(a::m::basename("/g/lobal")); } } g;\n' +
    'int main() { puts(a::m::basename("/a/b.txt")); puts(b::m::type()); puts(b::again::dirname("/x/y"));\n' +
    '  printf("%d\\n", (int)strlen(a::m::sep)); process::title = "renamed"; puts(process::title); return 0; }\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var code = out.files[0].contents;
    var written = '';
    var host = { exitCode: undefined, title: '', stdout: { write: function (s) { written += s; } } };
    assert.equal(code.split('require(\'path\')').length, 2);
    assert.ok(!/^ {2}var \S+ = require\(/m.test(code), 'require at the top level');
    vm.runInNewContext(code, { require: require, process: host });
    assert.equal(written, 'lobal\nb.txt\n' + require('os').type() + '\n/x\n1\nrenamed\n');
    assert.equal(host.title, 'renamed');
  });
});

test('extern "JS": classes are references to JavaScript objects (D-138)', function () {
  var program = '#include <js>\n#include <cstdio>\n' +
    'extern "JS" {\n' +
    '  class Map { public: Map(); void set(const std::string &k, int v); int get(const std::string &k) const;\n' +
    '    int size; int twice(const std::string &k) const { return get(k) * 2; } };\n' +
    '  class Date { public: Date(double ms); double getTime() const; static double now(); };\n' +
    '  class Object { public: Object(); std::string name; int n; };\n' +
    '  namespace [[js::module("events")]] events {\n' +
    '    class EventEmitter { public: EventEmitter(); void on(const std::string &e, const js::function<void(int)> &l);\n' +
    '      bool emit(const std::string &e, int v); static int defaultMaxListeners; };\n' +
    '  }\n' +
    '  namespace [[js::module("stream")]] stream { class PassThrough : public events::EventEmitter { public: PassThrough(); }; }\n' +
    '}\n' +
    'struct Holder { Map *m; };\n' +
    'Map *make() { Map *m = new Map(); m->set("z", 1); return m; }\n' +
    'void replace(Map *&m) { m = make(); }\n' +
    'int main() {\n' +
    '  Map *m = new Map; m->set("a", 1); m->set("b", 2); Map *copy = m; copy->set("c", 3);\n' +
    '  printf("%d %d %d\\n", m->size, m->get("c"), m->twice("b"));\n' +
    '  Map *other = m; replace(m); printf("%d %d\\n", other->size, m->size);\n' +
    '  Holder h = { new Map() }; h.m->set("q", 9); Map *arr[2] = {0, 0}; arr[1] = new Map; arr[1]->set("a", 1);\n' +
    '  printf("%d %d %d\\n", h.m->get("q"), arr[1]->size, arr[0] == nullptr);\n' +
    '  Date *d = new Date(86400000.0); printf("%.0f %d\\n", d->getTime(), Date::now() > 0);\n' +
    '  Object *o = new Object; o->name = "bob"; o->n = 3; o->n++; std::string s = o->name; o->name = s + "by";\n' +
    '  printf("%s %s %d\\n", s.c_str(), o->name.c_str(), o->n);\n' +
    '  stream::PassThrough *p = new stream::PassThrough; events::EventEmitter *base = p;\n' +
    '  base->on("t", [](int v) { printf("got %d\\n", v); }); p->emit("t", 3);\n' +
    '  printf("%d\\n", events::EventEmitter::defaultMaxListeners);\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext(out.files[0].contents, { require: require,
      process: { exitCode: undefined, stdout: { write: function (s) { written += s; } } } });
    assert.equal(written, '3 3 4\n3 1\n9 1 1\n86400000 1\nbob bobby 4\ngot 3\n10\n');
  });
});

test('extern "JS": objects and js::value, reopened namespaces, references passed by value (D-138)', function () {
  var program = '#include <js>\n#include <cstdio>\n' +
    'extern "JS" {\n' +
    '  class Map { public: Map(); void set(const std::string &k, const int &v); int get(const std::string &k) const;\n' +
    '    int twice(const std::string &k) const { int n = get(k); return n * 2; }\n' +
    '    template<class... A> void load(const A &... values); };\n' +
    '  namespace [[js::module("path")]] path { std::string basename(const std::string &p); }\n' +
    '}\n' +
    'namespace path { std::string last() { return basename("/a/last"); } }\n' +
    'int size(const js::value &v) { return v.get("size").to_int(); }\n' +
    'int main() {\n' +
    '  Map *m = new Map(); int n = 4; m->set("a", n); js::value v = m;\n' +
    '  Map *back = static_cast<Map *>(v); back->set("b", 2);\n' +
    '  printf("%d %d %d %s\\n", size(m), m->get("a"), m->twice("b"), path::last().c_str());\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext(out.files[0].contents, { require: require,
      process: { exitCode: undefined, stdout: { write: function (s) { written += s; } } } });
    assert.equal(written, '2 4 4 last\n');
  });
});

test('extern "JS": classes refer to each other, a null pointer stays null (D-140)', function () {
  var program = '#include <js>\n#include <cstdio>\n' +
    'extern "JS" {\n' +
    '  class Leaf;\n' +
    '  class Node : public js::reference { public: Node *next; int id;\n' +
    '    Node *after() const { return next; } };\n' +
    '  class Holder : public js::reference { public: Leaf *first(); };\n' +
    '  class Leaf : public Node { public: Holder *owner; };\n' +
    '  class Box { public: Box(const js::value &options); int size; };\n' +
    '  [[js::name("root")]] extern Node *__root;\n' +
    '}\n' +
    'int main() {\n' +
    '  Node *a = __root; js::value v = a; Node *b = static_cast<Node *>(v); Node *end = b->after()->after();\n' +
    '  js::value e = end; Box *box = new Box(v);\n' +
    '  printf("%d %d %d %d %d\\n", b->after()->id, !end, e.is_null(), a->is_null(), box->size);\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext(out.files[0].contents, { root: { id: 1, next: { id: 2, next: null } },
      Box: function (options) { this.size = options.id + 6; },
      process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, '2 1 1 0 7\n');
  });
});

test('static and non-static overloads of one name; T(x.f()) in a direct initializer is an expression', function () {
  var program = '#include <cstdio>\n' +
    'struct A { int v; static int diff(const A &a, const A &b) { return a.v - b.v; }\n' +
    '  int diff(const A &b) const { return v - b.v; } };\n' +
    'template<class T> struct V { V(int x) : x(x) {} int x; };\n' +
    'struct S { int get() const { return 3; } S self() const { return *this; } };\n' +
    'struct W { W(int x) : n(x) {} int n; };\n' +
    'int main() { A a = {5}, b = {2}; S s; W w(V<int>(s.self().get()).x);\n' +
    '  printf("%d %d %d\\n", A::diff(a, b), a.diff(b), w.n); return 0; }\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext(out.files[0].contents,
      { process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, '3 3 3\n');
  });
});

test('extern "JS": pointers only; delete runs the destructors the classes declare (D-140)', function () {
  var program = '#include <js>\n#include <cstdio>\n' +
    'extern "JS" {\n' +
    '  class Base : public js::reference { public: ~Base() { __js__("out.push(\'base\');"); } };\n' +
    '  class C : public Base { public: C(); ~C() { __js__("out.push(\'C\' + %0.n);" : : (this)); }\n' +
    '    int n; C *none(); };\n' +
    '  class D { public: int x; };\n' +
    '}\n' +
    'int main() {\n' +
    '  C *c = new C(); c->n = 7; C *z = nullptr; D *d = new D; d->x = 1;\n' +
    '  js::value v = c; Base *b = static_cast<C *>(v);\n' +
    '  printf("%d %d %d %d\\n", c == b, !c->none(), c->none() == nullptr, d->x);\n' +
    '  delete d; delete z; delete c; delete b;\n' +
    '  return 0;\n}\n';
  var rejected = 'extern "JS" { class C { public: C(); }; }\n' +
    'void f(C c);\nvoid g(const C &c);\nstruct S { C m; };\n' +
    'int main() {\n  C x;\n  C *p = new C();\n  C &r = *p;\n  p++;\n  p += 1;\n  p[0];\n  C *a = new C[2];\n' +
    '  return 0;\n}\n';
  function build(text, target) {
    return compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8'); } });
  }
  var lines;
  ['es5', 'es6'].forEach(function (target) {
    var out = build(program, target);
    var written = '';
    var log = [];
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext(out.files[0].contents, { out: log, C: function () { this.none = function () {}; }, D: function () {},
      process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, '1 1 1 1\n');
    // The derived destructor first, then the base; through a base pointer only the base.
    assert.deepEqual(log, ['C7', 'base', 'base']);
  });
  lines = require('../support/bindings').report(build(rejected, 'es5')).split('\n').map(function (l) {
    var m = /^main\.cpp:(\d+):\d+: error/.exec(l);
    return m ? +m[1] : 0;
  });
  [2, 3, 4, 6, 8, 9, 10, 11, 12].forEach(function (line) {
    assert.ok(lines.indexOf(line) >= 0, 'line ' + line + ' is rejected');
  });
});

test('extern "JS": a converted property cannot be modified through its temporary', function () {
  var out = compile({ inputs: ['main.cpp'], target: 'es5', platform: 'node', embedStd: true,
    readFile: function (f) {
      return f === 'main.cpp' ? '#include <string>\nextern "JS" { class O { public: O(); std::string name; }; }\n' +
        'int main() { O *o = new O; o->name += "x"; o->name.clear(); return 0; }\n' : fs.readFileSync(f, 'utf8');
    } });
  assert.ok(!out.success);
  assert.equal(out.diagnostics.getAll().filter(function (d) { return d.severity === 'error'; }).length, 2);
});

test('extern "JS": strings, values and callbacks are converted; [[js::name]] renames (D-138)', function () {
  var program = '#include <js>\n' +
    '#include <cstdio>\n' +
    'extern "JS" {\n' +
    '  namespace [[js::module("path")]] path {\n' +
    '    std::string basename(const std::string &p);\n' +
    '    std::string join(const std::string &a, const std::string &b);\n' +
    '    [[js::name("basename")]] std::string fileName(const std::string &p, const std::string &suffix);\n' +
    '    js::value parse(const std::string &p);\n' +
    '  }\n' +
    '  namespace [[js::module("fs")]] fs {\n' +
    '    js::array<std::string> readdirSync(const std::string &p);\n' +
    '    bool existsSync(const std::string &p);\n' +
    '    void readFile(const std::string &p, const std::string &enc, const js::function<void(js::value, std::string)> &cb);\n' +
    '  }\n' +
    '  namespace [[js::module("events")]] events {}\n' +
    '  namespace process { js::value memoryUsage(); [[js::name("cwd")]] std::string currentDirectory(); }\n' +
    '  namespace Object { js::array<std::string> keys(const js::object &o); }\n' +
    '}\n' +
    'int main(){\n' +
    '  std::string s = path::basename("/a/b.txt");\n' +
    '  printf("%s %d %s %s\\n", s.c_str(), (int)s.size(), path::join(s, "c").c_str(), path::fileName("/x/y.js", ".js").c_str());\n' +
    '  printf("%s %d\\n", path::parse("/a/b.txt").get("ext").to_string().c_str(), (int)process::currentDirectory().size() > 0);\n' +
    '  js::object o; o.set("k", 1); o.set("z", 2);\n' +
    '  printf("%d %s\\n", Object::keys(o).size(), Object::keys(o)[1].c_str());\n' +
    '  fs::readFile("package.json", "utf8", [](js::value err, std::string data) { printf("%d %c\\n", err.is_null(), data[0]); });\n' +
    '  return 0;\n' +
    '}\n';
  ['es5', 'es6'].forEach(function (target) {
    var out = compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true,
      readFile: function (f) { return f === 'main.cpp' ? program : fs.readFileSync(f, 'utf8'); } });
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    var cwd = process.cwd();
    vm.runInNewContext(out.files[0].contents, { require: require, Object: Object,
      process: { exitCode: undefined, cwd: function () { return cwd; }, stdout: { write: function (s) { written += s; } } } });
    assert.ok(written.indexOf('b.txt 5 b.txt/c y\n.txt 1\n2 z\n') === 0, written);
  });
});

test('extern "JS": a C++ class extends a JavaScript class (D-141)', function () {
  var program = '#include <js>\n#include <cstdio>\n#include <string>\n' +
    'extern "JS" {\n' +
    '  class Base {\n  public:\n    Base();\n    explicit Base(const std::string &name);\n' +
    '    std::string hello(int n);\n    std::string run(int n);\n    int size;\n  };\n' +
    '}\n' +
    'struct Tag { ~Tag() { printf("~Tag\\n"); } };\n' +
    'class Mine : public Base {\npublic:\n  int count;\n  Tag tag;\n' +
    '  Mine() : Base("mine"), count(3) { auto f = [this]() { printf("%s\\n", hello(count).c_str()); }; f(); }\n' +
    '  explicit Mine(int c) : Mine() { count = c; }\n' +
    '  virtual ~Mine() { printf("~Mine %d\\n", count); }\n' +
    '  std::string hello(int n) { return "Mine " + Base::hello(n + 1); }\n' +
    'private:\n  int secret = 9;\npublic:\n  int peek() { return secret; }\n};\n' +
    'class Sub : public Mine {\npublic:\n  Sub() : Mine(7) {}\n  ~Sub() { printf("~Sub\\n"); }\n' +
    '  std::string hello(int n) { return "Sub " + Mine::hello(n); }\n};\n' +
    'struct Plain : public Base { int k = 4; };\n' +
    'int main() {\n' +
    '  Mine *m = new Mine();\n  printf("%d %d %d\\n", m->count, m->peek(), m->size);\n' +
    '  printf("%s\\n", m->run(1).c_str());\n' +
    '  Base *b = new Sub;\n  printf("%s\\n", b->hello(5).c_str());\n  printf("%s\\n", b->run(2).c_str());\n' +
    '  printf("%d %d\\n", static_cast<Sub *>(b)->count, (new Plain)->k);\n' +
    '  delete static_cast<Mine *>(b); delete m;\n' +
    '  return 0;\n}\n';
  var expected = 'Mine Base(mine,4)\n3 9 40\nrun Mine Base(mine,2)\nMine Base(mine,4)\n' +
    'Sub Mine Base(mine,6)\nrun Sub Mine Base(mine,3)\n7 4\n~Sub\n~Mine 7\n~Tag\n~Mine 3\n~Tag\n';
  var rejected = 'extern "JS" { class Base { public: void g(int); }; class Other {}; }\n' +
    'class A : public Base, public Other {};\nclass B : public virtual Base {};\n' +
    'class C : public Base { public: void g(int) {} void g(double) {} };\n' +
    'class D : public Base { public: void g(int &r) {} };\nclass E : public Base {};\n' +
    'int main() {\n  E e;\n  return 0;\n}\n';
  function build(text, target, minify) {
    return compile({ inputs: ['main.cpp'], target: target, platform: 'node', embedStd: true, minify: minify,
      readFile: function (f) { return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8'); } });
  }
  var lines;
  [['es5', false], ['es6', false], ['es6', true]].forEach(function (mode) {
    var out = build(program, mode[0], mode[1]);
    var written = '';
    assert.ok(out.success, out.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
    vm.runInNewContext('function Base(name) { this.name = name; this.size = 40; }\n' +
      'Base.prototype.hello = function (n) { return "Base(" + this.name + "," + n + ")"; };\n' +
      'Base.prototype.run = function (n) { return "run " + this.hello(n); };\n' + out.files[0].contents,
    { process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, expected);
  });
  lines = require('../support/bindings').report(build(rejected, 'es5')).split('\n').map(function (l) {
    var m = /^main\.cpp:(\d+):\d+: error/.exec(l);
    return m ? +m[1] : 0;
  });
  [2, 3, 4, 5, 8].forEach(function (line) {
    assert.ok(lines.indexOf(line) >= 0, 'line ' + line + ' is rejected');
  });
});

test('bases named by a template-id in a member initializer', function () {
  var program = '#include <cstdio>\n#include <vector>\n' +
    'namespace ns { template<class T> struct B { T v; B(T x) : v(x) {} }; }\n' +
    'struct D : ns::B<int>, ns::B<char> { D() : ns::B<int>(1), ns::B<char>(\'c\') {} };\n' +
    'template<class T> struct E : ns::B<T> { E(T x) : ns::B<T>(x) {} };\n' +
    'template<class T> struct W : ns::B<std::vector<std::vector<T>>> {\n' +
    '  W() : ns::B<std::vector<std::vector<T>>>{std::vector<std::vector<T>>(2)} {} };\n' +
    'template<class T> struct M : ns::B<T> { M(); };\n' +
    'template<class T> M<T>::M() : ns::B<T>(T(7)) {}\n' +
    'int main() {\n  D d; E<int> e(5); W<int> w; M<int> m;\n' +
    '  printf("%d %c %d %d %d\\n", d.ns::B<int>::v, d.ns::B<char>::v, e.v, (int)w.v.size(), m.v);\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var written = '';
    require('../support/bindings').run(program, { target: target, platform: 'node' },
      { process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, '1 c 5 2 7\n');
  });
});

test('pointers to JavaScript objects are wrappers; distinct objects are distinct keys (D-143)', function () {
  var program = '#include <js>\n#include <cstdio>\n#include <set>\n#include <map>\n' +
    'extern "JS" { class O { public: O(); int n; O *self(); O *nothing();\n' +
    '  void each(const js::function<void(O *)> &f); }; }\n' +
    'struct P {};\n' +
    'int main() {\n' +
    '  O *p = new O, *q = new O; p->n = 1; q->n = 2;\n' +
    '  std::set<O *> s; s.insert(p); s.insert(q); s.insert(p->self());\n' +
    '  std::map<O *, int> m; m[p] = 1; m[q] = 2; m[p->self()] += 10;\n' +
    '  printf("%d %d %d %d\\n", (int)s.size(), m[p], m[q], (p < q) != (q < p));\n' +
    '  printf("%d %d %d %d\\n", p->self() == p, p == q, p->nothing() == nullptr, !p->nothing());\n' +
    '  p->each([p](O *o) { printf("%d %d\\n", o == p, o->n); });\n' +
    '  js::array<O *> a; a.push_back(q); printf("%d %d\\n", a[0] == q, a[0]->n);\n' +
    '  P x, y; std::set<P *> t; t.insert(&x); t.insert(&y); t.insert(&x);\n' +
    '  printf("%d %d\\n", (int)t.size(), (&x < &y) != (&y < &x));\n' +
    '  return 0;\n}\n';
  var rejected = 'extern "JS" { class O { public: O(); }; }\n' +
    'int main() {\n  O *p = new O, *q = new O;\n  int d = p - q;\n  delete[] p;\n  return d;\n}\n';
  var bindings = require('../support/bindings');
  var lines;
  ['es5', 'es6'].forEach(function (target) {
    var written = '';
    bindings.run(program, { target: target, platform: 'node' }, {
      O: (function () {
        function O() {}
        O.prototype.self = function () { return this; };
        O.prototype.nothing = function () {};
        O.prototype.each = function (f) { f(this); };
        return O;
      }()),
      process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, '2 11 2 1\n1 0 1 1\n1 1\n1 2\n2 1\n');
  });
  lines = bindings.report(bindings.build(rejected, { platform: 'node' })).split('\n').map(function (l) {
    var m = /^main\.cpp:(\d+):\d+: error/.exec(l);
    return m ? +m[1] : 0;
  });
  [4, 5].forEach(function (line) { assert.ok(lines.indexOf(line) >= 0, 'line ' + line + ' is rejected'); });
});

test('[[js::requires]]: the bundle stops on a runtime older than a binding it uses (D-144)', function () {
  var program = 'extern "JS" {\n' +
    '  namespace [[js::requires("host", 3)]] a { void ping(); }\n' +
    '  namespace [[js::requires("host", 5)]] b { void pong(); }\n}\n' +
    'int main() { a::ping(); b::pong(); return 0; }\n';
  var rejected = 'namespace [[js::requires("host", 3)]] a {}\n' +
    'extern "JS" { namespace [[js::requires("host")]] b {} }\nint main() { return 0; }\n';
  var bindings = require('../support/bindings');
  var errors;
  ['es5', 'es6'].forEach(function (target) {
    function start(versions) {
      var calls = [];
      var error = null;
      try {
        bindings.run(program, { target: target, platform: 'node' }, {
          a: { ping: function () { calls.push('ping'); } }, b: { pong: function () { calls.push('pong'); } },
          process: { exitCode: undefined, versions: versions } });
      } catch (e) {
        error = e.message;
      }
      return { calls: calls, error: error };
    }
    assert.deepEqual(start({ host: '5.1.0' }), { calls: ['ping', 'pong'], error: null });
    assert.deepEqual(start({ host: '4.9.0' }), { calls: [],
      error: 'cpp2js: this program needs host 5 or later, but runs on host 4.9.0' });
    assert.deepEqual(start({}), { calls: [],
      error: 'cpp2js: this program needs host 5 or later, but host is not available' });
  });
  errors = bindings.report(bindings.build(rejected, { platform: 'node' })).match(/^main\.cpp:\d+:\d+: error/gm);
  assert.equal(errors && errors.length, 2);
});
