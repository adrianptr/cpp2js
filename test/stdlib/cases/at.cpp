#include <vector>
#include <string>
#include <map>
#include <array>
#include <iostream>
#include <stdexcept>
int main() {
  std::vector<int> v(3, 1);
  try { v.at(5) = 1; } catch (const std::out_of_range &e) { std::cout << e.what() << std::endl; }
  std::string s("abc");
  try { s.at(9); } catch (const std::exception &e) { std::cout << e.what() << std::endl; }
  std::map<int, int> m; m[1] = 2;
  try { m.at(7); } catch (const std::out_of_range &e) { std::cout << e.what() << ' ' << m.at(1) << std::endl; }
  std::array<int, 2> a = {{1, 2}};
  try { a.at(2); } catch (std::out_of_range &) { std::cout << "arr" << a.at(1) << std::endl; }
  return v.at(1) + s.at(0);
}
