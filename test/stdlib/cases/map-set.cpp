#include <map>
#include <set>
#include <string>
#include <iostream>
struct D { int id; static int live; D(int i) : id(i) { ++live; } D(const D &o) : id(o.id) { ++live; } ~D() { --live; } bool operator<(const D &o) const { return id < o.id; } };
int D::live = 0;
int main() {
  std::map<std::string, int> m;
  m["one"] = 1; m["two"] = 2; m["three"] = 3; m["four"] = 4; m["one"] += 10;
  for (std::map<std::string, int>::iterator it = m.begin(); it != m.end(); ++it) std::cout << it->first << '=' << it->second << ' ';
  std::cout << m.size() << ' ' << m.count("two") << ' ' << (m.find("zzz") == m.end()) << std::endl;
  m.erase("two"); m.insert(std::make_pair(std::string("zero"), 0));
  for (auto &kv : m) std::cout << kv.first << kv.second << ' ';
  std::cout << std::endl;
  std::set<int> s;
  for (int i = 0; i < 200; ++i) s.insert((i * 7919) % 211);
  int prev = -1; bool sorted = true; for (std::set<int>::iterator it = s.begin(); it != s.end(); ++it) { if (*it <= prev) sorted = false; prev = *it; }
  std::cout << s.size() << ' ' << sorted << ' ' << *s.begin() << ' ' << *s.rbegin() << ' ' << *s.lower_bound(100) << ' ' << *s.upper_bound(100) << std::endl;
  for (int i = 0; i < 200; i += 2) s.erase((i * 7919) % 211);
  prev = -1; sorted = true; for (std::set<int>::iterator it = s.begin(); it != s.end(); ++it) { if (*it <= prev) sorted = false; prev = *it; }
  std::cout << s.size() << ' ' << sorted << std::endl;
  std::multiset<int> ms; ms.insert(3); ms.insert(1); ms.insert(3); std::cout << ms.count(3) << ms.size() << std::endl;
  std::map<int, std::string> g = {{3, "c"}, {1, "a"}, {2, "b"}};
  std::cout << g[1] << g[2] << g[3] << g.begin()->second << std::endl;
  { std::set<D> ds; for (int i = 0; i < 5; ++i) ds.insert(D(i)); ds.erase(D(2)); std::cout << ds.size() << D::live << std::endl; }
  std::cout << D::live << std::endl;
  return 0;
}
