#include <regex>
#include <string>
#include <iostream>
int main() {
  std::regex date("(\\d{4})-(\\d{2})-(\\d{2})");
  std::string s = "from 2024-03-15 to 2025-01-02.";
  std::smatch m;
  if (std::regex_search(s, m, date)) {
    std::cout << m[0] << ' ' << m[1].str() << ' ' << m.str(2) << ' ' << m.position() << ' ' << m.position(2) << ' ' << m.length() << ' ' << m.size() << '\n';
    std::cout << '[' << m.prefix() << "][" << m.suffix() << "]\n";
  }
  std::cout << std::regex_match(s, date) << std::regex_match(std::string("2000-01-01"), date) << date.mark_count() << '\n';
  std::cout << std::regex_replace(s, date, "$3/$2/$1 ($&) $$") << '\n';
  for (std::sregex_iterator it(s.begin(), s.end(), date), end; it != end; ++it) std::cout << it->str(1) << ';';
  std::cout << '\n';
  std::regex word("[[:alpha:]]+", std::regex::icase), hello("HELLO", std::regex_constants::icase);
  std::cout << std::regex_match("abc", word) << std::regex_search("say hello", hello) << std::regex_replace("a1b22c", std::regex("[0-9]+"), "-") << '\n';
  for (const auto &part : m) std::cout << part.str() << ',';
  std::cout << '\n';
  try { std::regex bad("("); } catch (const std::regex_error &) { std::cout << "error\n"; }
}
