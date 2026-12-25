#include <fstream>
#include <iostream>
#include <string>
#include <vector>
int main() {
  const char *path = "/tmp/cpp2js-fstream-test.txt";
  {
    std::ofstream out(path);
    std::cout << out.is_open() << '\n';
    out << "line one\n" << 42 << ' ' << 2.5 << "\nthird line\n";
    out.close();
    std::cout << out.is_open() << '\n';
  }
  std::ifstream in(path);
  std::cout << in.is_open() << '\n';
  std::string line; int n = 0;
  while (std::getline(in, line)) { std::cout << ++n << ": " << line << '\n'; }
  in.close();
  std::ifstream again(path);
  std::string w; int i; double d;
  again >> w >> w >> i >> d;
  std::cout << w << ' ' << i << ' ' << d << '\n';
  again.close();
  { std::ofstream add(path, std::ios::app); add << "appended\n"; }
  std::ifstream last(path); std::vector<std::string> lines;
  while (std::getline(last, line)) lines.push_back(line);
  std::cout << lines.size() << ' ' << lines.back() << '\n';
  std::ifstream missing("/tmp/cpp2js-no-such-file");
  std::cout << missing.is_open() << !missing << '\n';
  {
    std::fstream rw(path, std::ios::in | std::ios::out | std::ios::trunc);
    rw << "42 abc";
    rw.seekg(0); int x; std::string s; rw >> x >> s;
    std::cout << x << s << '\n';
  }
  std::ifstream fin(path); std::string all; std::getline(fin, all); std::cout << all << '\n';
  return 0;
}
