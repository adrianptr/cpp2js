#include <functional>
#include <iostream>
int sub(int a, int b) { return a - b; }
int three(int a, int b, int c) { return a * 100 + b * 10 + c; }
struct Mul { int operator()(int a, int b) const { return a * b; } };
int main() {
  using namespace std::placeholders;
  std::cout << std::bind(sub, _1, 3)(10) << ' ' << std::bind(sub, 3, _1)(10) << ' ' << std::bind(sub, _2, _1)(1, 10);
  std::function<int(int)> f = std::bind(Mul(), _1, 7);
  std::cout << ' ' << f(6) << ' ' << std::bind(three, 1, _1, 3)(2) << ' ' << std::bind(three, _3, _2, _1)(1, 2, 3) << std::endl;
  return 0;
}
