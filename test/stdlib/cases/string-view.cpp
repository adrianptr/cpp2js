#include <iostream>
#include <string>
#include <string_view>
#include <map>
#include <unordered_map>
#include <stdexcept>
using std::string_view;
size_t count_words(string_view text) {
  size_t n = 0, i = 0;
  while (i < text.size()) {
    while (i < text.size() && text[i] == ' ') ++i;
    if (i < text.size()) { ++n; while (i < text.size() && text[i] != ' ') ++i; }
  }
  return n;
}
int main() {
  std::string owner = "the quick brown fox";
  string_view v = owner;
  std::cout << v.size() << ' ' << v.empty() << ' ' << v.front() << v.back() << ' ' << v[4] << ' ' << count_words(v) << '\n';
  string_view w = v.substr(4, 5);
  std::cout << w << '|' << w.size() << '|' << v.find("brown") << '|' << (v.find('z') == string_view::npos) << '|' << (v.find("quick") == 4) << '\n';
  w.remove_prefix(1); w.remove_suffix(1);
  std::cout << w << '|' << w.compare("uic") << '|' << (w == "uic") << '|' << (w < string_view("v")) << '\n';
  string_view lit = "literal view";
  std::cout << lit << ' ' << lit.starts_with("lit") << lit.ends_with("view") << lit.starts_with('x') << ' ' << lit.rfind('i') << ' ' << lit.find_first_of("aeiou") << ' ' << lit.find_first_not_of("lit") << '\n';
  std::string copy = std::string(v.substr(0, 3)) + "!" ;
  copy += v.substr(16);
  std::cout << copy << '\n';
  std::map<std::string, int> m; m[std::string(lit.substr(0, 7))] = 3;
  std::cout << m.begin()->first << m.begin()->second << '\n';
  std::hash<string_view> h; std::cout << (h(v) == h(string_view(owner))) << '\n';
  char buf[8]; size_t n = lit.copy(buf, 3, 2); buf[n] = 0; std::cout << buf << '\n';
  try { v.at(99); } catch (const std::out_of_range &) { std::cout << "range\n"; }
  try { v.substr(99); } catch (const std::out_of_range &) { std::cout << "range2\n"; }
  string_view e; std::cout << e.size() << e.empty() << (e == string_view("")) << '\n';
  return 0;
}
