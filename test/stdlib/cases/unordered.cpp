#include <unordered_map>
#include <unordered_set>
#include <string>
#include <iostream>
int main() {
  std::unordered_map<std::string, int> m;
  m["a"] = 1; m["bb"] = 2; m["ccc"] = 3; m["a"] += 10;
  std::cout << m.size() << ' ' << m["a"] << ' ' << m.count("bb") << ' ' << (m.find("zz") == m.end()) << std::endl;
  m.erase("bb");
  int sum = 0; for (std::unordered_map<std::string, int>::iterator it = m.begin(); it != m.end(); ++it) sum += it->second * it->first.size();
  std::cout << sum << std::endl;
  std::unordered_map<int, int> big;
  for (int i = 0; i < 1000; ++i) big[i * 7] = i;
  for (int i = 0; i < 1000; i += 2) big.erase(i * 7);
  long t = 0; for (auto &kv : big) t += kv.first + kv.second;
  std::cout << big.size() << ' ' << t << ' ' << big.at(7) << std::endl;
  std::unordered_set<int> s; for (int i = 0; i < 100; ++i) s.insert(i % 10);
  std::cout << s.size() << s.count(3) << s.count(11) << std::endl;
  std::unordered_set<std::string> ss = {"x", "y", "x"}; std::cout << ss.size() << std::endl;
  return 0;
}
