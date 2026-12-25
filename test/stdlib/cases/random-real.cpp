#include <random>
#include <iostream>
#include <iomanip>
int main() {
  std::mt19937 g(5);
  std::uniform_real_distribution<double> u(0.0, 10.0);
  for (int i = 0; i < 4; ++i) std::cout << std::setprecision(15) << u(g) << ' ';
  std::cout << std::endl;
  return 0;
}
