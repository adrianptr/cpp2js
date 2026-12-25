#include <chrono>
#include <iostream>
int main() {
  using namespace std::chrono;
  milliseconds a(1500); seconds s = duration_cast<seconds>(a); microseconds us = a;
  std::cout << a.count() << ' ' << s.count() << ' ' << us.count() << std::endl;
  milliseconds b = a + seconds(2); std::cout << b.count() << (a < b) << (seconds(1) == milliseconds(1000)) << std::endl;
  hours h(2); minutes m = h; std::cout << m.count() << ' ' << duration_cast<seconds>(m).count() << std::endl;
  steady_clock::time_point t0 = steady_clock::now(); steady_clock::time_point t1 = steady_clock::now();
  std::cout << ((t1 - t0).count() >= 0) << (system_clock::now().time_since_epoch().count() > 1000000000000000LL) << std::endl;
  duration<double> d(2.5); std::cout << d.count() << ' ' << duration_cast<milliseconds>(d).count() << std::endl;
  return 0;
}
