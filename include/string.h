// <cstring> for cpp2js: written with plain pointer loops.
#pragma once
#include <cstddef>
namespace std {
inline size_t strlen(const char *s) { size_t n = 0; while (s[n]) { ++n; } return n; }
inline int strcmp(const char *a, const char *b) {
  while (*a && *a == *b) { ++a; ++b; }
  return (int)(unsigned char)*a - (int)(unsigned char)*b;
}
inline int strncmp(const char *a, const char *b, size_t n) {
  while (n && *a && *a == *b) { ++a; ++b; --n; }
  return n ? (int)(unsigned char)*a - (int)(unsigned char)*b : 0;
}
inline char *strcpy(char *d, const char *s) { char *r = d; while ((*d++ = *s++)) {} return r; }
inline char *strncpy(char *d, const char *s, size_t n) {
  size_t i = 0;
  for (; i < n && s[i]; ++i) { d[i] = s[i]; }
  for (; i < n; ++i) { d[i] = 0; }
  return d;
}
inline char *strcat(char *d, const char *s) { strcpy(d + strlen(d), s); return d; }
inline char *strncat(char *d, const char *s, size_t n) {
  char *e = d + strlen(d);
  while (n-- && *s) { *e++ = *s++; }
  *e = 0;
  return d;
}
inline const char *strchr(const char *s, int c) {
  for (;; ++s) {
    if (*s == (char)c) { return s; }
    if (!*s) { return 0; }
  }
}
inline const char *strrchr(const char *s, int c) {
  const char *r = 0;
  for (;; ++s) {
    if (*s == (char)c) { r = s; }
    if (!*s) { return r; }
  }
}
inline const char *strstr(const char *h, const char *n) {
  size_t m = strlen(n);
  for (; *h; ++h) {
    if (strncmp(h, n, m) == 0) { return h; }
  }
  return m ? 0 : h;
}
inline void *memcpy(void *d, const void *s, size_t n) {
  char *dd = (char *)d; const char *ss = (const char *)s;
  for (size_t i = 0; i < n; ++i) { dd[i] = ss[i]; }
  return d;
}
inline void *memmove(void *d, const void *s, size_t n) {
  char *dd = (char *)d; const char *ss = (const char *)s;
  if (dd < ss) { for (size_t i = 0; i < n; ++i) { dd[i] = ss[i]; } }
  else { for (size_t i = n; i > 0; --i) { dd[i - 1] = ss[i - 1]; } }
  return d;
}
inline void *memset(void *d, int c, size_t n) {
  char *dd = (char *)d;
  for (size_t i = 0; i < n; ++i) { dd[i] = (char)c; }
  return d;
}
inline int memcmp(const void *a, const void *b, size_t n) {
  const unsigned char *x = (const unsigned char *)a, *y = (const unsigned char *)b;
  for (size_t i = 0; i < n; ++i) {
    if (x[i] != y[i]) { return x[i] < y[i] ? -1 : 1; }
  }
  return 0;
}
}
using std::strlen; using std::strcmp; using std::strncmp; using std::strcpy; using std::strncpy;
using std::strcat; using std::strncat; using std::strchr; using std::strrchr; using std::strstr;
using std::memcpy; using std::memmove; using std::memset; using std::memcmp;
