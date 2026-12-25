#include <variant>
#include <string>
#include <iostream>
#include <vector>
struct Print {
  void operator()(int i) const { std::cout << "int " << i << '\n'; }
  void operator()(double d) const { std::cout << "double " << d << '\n'; }
  void operator()(const std::string &s) const { std::cout << "string " << s << '\n'; }
};
struct Len { int operator()(int i) const { return i; } int operator()(double d) const { return (int)d * 2; } int operator()(const std::string &s) const { return s.size(); } };
int main() {
  typedef std::variant<int, double, std::string> V;
  V a, b = 2.5, c = "text", d = std::string("s");
  std::cout << a.index() << b.index() << c.index() << d.index() << '\n';
  std::visit(Print(), a); std::visit(Print(), b); std::visit(Print(), c);
  a = 7; std::cout << std::get<int>(a) << std::get<0>(a) << std::holds_alternative<int>(a) << std::holds_alternative<double>(a) << '\n';
  a = "now"; std::cout << std::get<std::string>(a) << a.index() << '\n';
  a.emplace<1>(1.5); std::cout << std::get<1>(a) << ' ';
  a.emplace<std::string>(3, 'x'); std::cout << std::get<2>(a) << '\n';
  try { std::get<int>(a); } catch (const std::bad_variant_access &e) { std::cout << "bad " << e.what() << '\n'; }
  std::cout << (std::get_if<int>(&a) == nullptr) << *std::get_if<std::string>(&a) << '\n';
  V e = c; std::cout << (e == c) << (e != c) << (e == a) << (b < c) << '\n';
  std::vector<V> all; all.push_back(1); all.push_back(2.0); all.push_back("abc");
  int sum = 0; for (const V &v : all) sum += std::visit(Len(), v);
  std::cout << sum << ' ' << std::variant_size<V>::value << '\n';
  std::variant<std::monostate, int> m; std::cout << m.index() << std::holds_alternative<std::monostate>(m) << '\n';
}
