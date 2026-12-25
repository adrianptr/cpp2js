#include <stdexcept>
#include <iostream>
#include <string>
void f(int x) { if (x < 0) throw std::invalid_argument("negative"); if (x == 0) throw std::runtime_error(std::string("zero")); }
int main() {
  try { f(-1); } catch (const std::logic_error &e) { std::cout << "logic " << e.what() << std::endl; }
  try { f(0); } catch (const std::exception &e) { std::cout << "std " << e.what() << std::endl; }
  try { throw "text"; } catch (const char *s) { std::cout << s << std::endl; }
  try { throw std::out_of_range("oops"); } catch (const std::runtime_error &) { std::cout << "no" << std::endl; } catch (std::exception &e) { std::cout << e.what() << std::endl; }
  f(1);
  throw std::runtime_error("boom");
}
