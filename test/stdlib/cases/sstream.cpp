#include <iostream>
#include <sstream>
#include <string>
#include <vector>
int main() {
  std::istringstream in("12 3.5 word x\nsecond line here\n7 8");
  int a; double d; std::string w; char c;
  in >> a >> d >> w >> c;
  std::cout << a << ' ' << d << ' ' << w << ' ' << c << std::endl;
  std::string rest; std::getline(in, rest); std::getline(in, rest);
  std::cout << '[' << rest << ']' << std::endl;
  int x, y; in >> x >> y; std::cout << x + y << ' ' << in.eof() << ' ' << (bool)in << std::endl;
  in >> x; std::cout << (in.fail() ? "fail" : "ok") << std::endl;
  std::ostringstream out; out << "n=" << 42 << ',' << 1.5 << std::hex << ' ' << 255;
  std::cout << out.str() << std::endl;
  std::stringstream ss; ss << 10 << ' ' << 20; int p, q; ss >> p >> q; std::cout << p * q << std::endl;
  std::vector<std::string> words; std::istringstream lines("alpha beta  gamma"); std::string t;
  while (lines >> t) words.push_back(t);
  std::cout << words.size() << words[2] << std::endl;
  return 0;
}
