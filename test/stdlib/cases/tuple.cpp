#include <tuple>
#include <string>
#include <iostream>
int main() {
  std::tuple<int, double, std::string> t(1, 2.5, "x");
  std::cout << std::get<0>(t) << ' ' << std::get<1>(t) << ' ' << std::get<2>(t) << std::endl;
  std::get<0>(t) = 7;
  std::tuple<int, double, std::string> u = std::make_tuple(7, 2.5, std::string("x"));
  std::cout << (t == u) << (t < u) << std::tuple_size<std::tuple<int, char> >::value << std::endl;
  int a = 1; double b = 2; std::tuple<int &, double &> r = std::tie(a, b); std::get<0>(r) = 40; std::get<1>(r) = 1.5;
  std::cout << a << b << std::endl;
  return 0;
}
