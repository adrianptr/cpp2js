#include <ctime>
#include <cstdio>
#include <iostream>
int main() {
  std::time_t t = 1700000000;
  std::tm g = *std::gmtime(&t);
  char b[128];
  std::strftime(b, sizeof b, "%Y-%m-%d %H:%M:%S %a %A %b %B %j %y %e %I %p %F %T %D %%", &g);
  std::cout << b << '\n' << std::asctime(&g);
  std::tm l = *localtime(&t); std::time_t back = mktime(&l);
  std::cout << (back == t) << g.tm_wday << ' ' << g.tm_yday << '\n';
  std::tm n = {0}; n.tm_year = 124; n.tm_mon = 1; n.tm_mday = 31; n.tm_hour = 12; mktime(&n);
  std::printf("%d-%d %d %d\n", n.tm_mon + 1, n.tm_mday, n.tm_wday, n.tm_yday);
  std::cout << (time(NULL) > 1700000000) << (std::clock() >= 0) << std::difftime(t + 5, t) << std::strftime(b, 3, "%Y", &g) << '\n';
}
