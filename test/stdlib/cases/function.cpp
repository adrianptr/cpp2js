#include <functional>
#include <vector>
#include <iostream>
int twice(int x) { return 2 * x; }
struct Add { int k; int operator()(int x) const { return x + k; } };
int main() {
  std::function<int(int)> f = twice;
  std::cout << f(4);
  f = Add{10}; std::cout << ' ' << f(4);
  int base = 100; f = [base](int x) { return x + base; }; std::cout << ' ' << f(4);
  std::function<int(int)> g = f; std::cout << ' ' << g(1) << (bool)g;
  std::function<void()> e; std::cout << (bool)e;
  std::vector<std::function<int(int)> > v; v.push_back(twice); v.push_back(Add{1}); v.push_back([](int x) { return x * x; });
  int s = 0; for (size_t i = 0; i < v.size(); ++i) s += v[i](5);
  std::cout << ' ' << s << std::endl;
  std::function<int(int)> fact = [&fact](int n) { return n <= 1 ? 1 : n * fact(n - 1); };
  std::cout << fact(6) << std::endl;
  return 0;
}
