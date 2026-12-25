#include <cassert>
#include <optional>
#include <bitset>
#include <iostream>
#include <string>
#include <map>
std::optional<int> parse(const std::string &s) {
  if (s.empty()) return std::nullopt;
  int v = 0; for (char c : s) { if (c < '0' || c > '9') return std::nullopt; v = v * 10 + (c - '0'); }
  return v;
}
int main() {
  assert(1 + 1 == 2);
  std::optional<int> a = parse("123"), b = parse("x"), c;
  std::cout << a.has_value() << b.has_value() << (bool)c << ' ' << *a << ' ' << b.value_or(-1) << ' ' << a.value_or(0) << '\n';
  c = 5; c.emplace(7); std::cout << *c << (c == 7) << (a == b) << (b == std::nullopt) << (c != a) << '\n';
  std::optional<std::string> s("text"); std::cout << s->size() << *s << '\n';
  s.reset(); try { s.value(); } catch (const std::bad_optional_access &e) { std::cout << "empty " << e.what() << '\n'; }
  std::optional<std::string> t = s; t = std::string("copy"); std::optional<std::string> u = t; u->push_back('!'); std::cout << *t << *u << '\n';
  std::bitset<8> x(0xB5), y(std::string("00001111"));
  std::cout << x << ' ' << y << ' ' << (x & y) << ' ' << (x | y) << ' ' << (x ^ y) << ' ' << ~x << ' ' << (x << 2) << ' ' << (x >> 3) << '\n';
  std::cout << x.count() << x.size() << x.any() << x.none() << x.all() << x[0] << x[1] << x.test(7) << ' ' << x.to_ulong() << ' ' << y.to_string() << '\n';
  x.set(1); x.reset(0); x.flip(7); x[3] = true; x[4] = x[0]; std::cout << x << (x == y) << (x != y) << '\n';
  std::bitset<70> big; big.set(69); big.set(3); big.flip(); std::cout << big.count() << ' ' << big.to_string().substr(0, 5) << (big.test(69) ? "set" : "clear") << '\n';
  std::bitset<40> wide(0x123456789ULL); std::cout << wide.to_ullong() << ' ' << wide << '\n';
  try { x.test(8); } catch (const std::out_of_range &) { std::cout << "range\n"; }
  std::bitset<4> all; all.set(); std::cout << all.all() << all << '\n';
  assert(x.size() == 8);
  return 0;
}
