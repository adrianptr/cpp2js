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
