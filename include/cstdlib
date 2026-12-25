// <cstdlib> for cpp2js.
#pragma once
#include <cstddef>
#define EXIT_SUCCESS 0
#define EXIT_FAILURE 1
#define RAND_MAX 2147483647
namespace std {
struct div_t { int quot; int rem; };
struct ldiv_t { long quot; long rem; };
struct lldiv_t { long long quot; long long rem; };
inline int abs(int x) { return x < 0 ? -x : x; }
inline long abs(long x) { return x < 0 ? -x : x; }
inline long long abs(long long x) { return x < 0 ? -x : x; }
inline long labs(long x) { return x < 0 ? -x : x; }
inline long long llabs(long long x) { return x < 0 ? -x : x; }
inline div_t div(int a, int b) { div_t r; r.quot = a / b; r.rem = a % b; return r; }
inline ldiv_t ldiv(long a, long b) { ldiv_t r; r.quot = a / b; r.rem = a % b; return r; }
inline lldiv_t lldiv(long long a, long long b) { lldiv_t r; r.quot = a / b; r.rem = a % b; return r; }

namespace __js {
extern "JS" { namespace Math { double random(); } }
}
// A small linear congruential generator keeps `srand(n)` repeatable.
inline unsigned int &__rand_state() { static unsigned int s = 1; return s; }
inline void srand(unsigned int seed) { __rand_state() = seed; }
inline int rand() {
  unsigned int &s = __rand_state();
  s = s * 1103515245u + 12345u;
  return (int)((s >> 1) & 0x7fffffff);
}

inline double atof(const char *s) { return __js__<double>("parseFloat(%0) || 0" : (s)); }
inline int atoi(const char *s) { return __js__<int>("parseInt(%0, 10) || 0" : (s)); }
inline long atol(const char *s) { return __js__<long>("parseInt(%0, 10) || 0" : (s)); }
inline double strtod(const char *s, char **end) {
  if (end) { *end = const_cast<char *>(s); }
  return atof(s);
}
inline long strtol(const char *s, char **end, int base) {
  if (end) { *end = const_cast<char *>(s); }
  return __js__<long>("parseInt(%0, %1 || 10) || 0" : (s), (base));
}
[[noreturn]] inline void exit(int code) {
  __js__("if (typeof process !== 'undefined' && process.exit) { process.exit(%0); } throw new Error('exit(' + %0 + ')');" : : (code));
}
[[noreturn]] inline void abort() { exit(134); }
}
using std::abs; using std::labs; using std::llabs; using std::div; using std::ldiv; using std::lldiv;
using std::srand; using std::rand; using std::atof; using std::atoi; using std::atol;
using std::strtod; using std::strtol; using std::exit; using std::abort;
using std::div_t; using std::ldiv_t;
