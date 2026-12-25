#include <random>
#include <iostream>
int main() {
  std::mt19937 g(42);
  std::cout << g() << ' ' << g() << ' ' << g() << std::endl;
  std::uniform_int_distribution<int> d(1, 6);
  for (int i = 0; i < 10; ++i) std::cout << d(g) << ' ';
  std::cout << std::endl;
  std::mt19937 h; h.discard(9999); std::cout << h() << std::endl;
  std::minstd_rand m(7); std::cout << m() << ' ' << m() << std::endl;
  std::uniform_int_distribution<int> big(0, 1000000); std::cout << big(g) << ' ' << big(g) << std::endl;
  std::uniform_real_distribution<double> u(0.0, 1.0); double x = u(g); std::cout << (x >= 0 && x < 1) << std::endl;
  std::random_device rd; std::cout << (rd() >= 0) << std::endl;
  return 0;
}
