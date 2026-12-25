struct E { int code; E(int c) : code(c) {} };
struct D : E { D(int c) : E(c) {} };
struct L { static int live; L() { ++live; } ~L() { --live; } };
int L::live = 0;
int thrower(int x) { L l; if (x > 2) throw D(x); if (x == 2) throw 7; return x; }
int main() {
  int r = 0;
  try { r += thrower(1); r += thrower(3); r += 100; } catch (const E &e) { r += e.code * 10; }
  try { thrower(2); } catch (int v) { r += v; } catch (...) { r += 1000; }
  try { try { thrower(5); } catch (int) { r += 5000; } } catch (E e) { r += e.code; }
  try { try { thrower(4); } catch (D &d) { throw; } } catch (...) { r += 3; }
  return r * 10 + L::live;
}
