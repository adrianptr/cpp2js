// <cctype> for cpp2js (the "C" locale).
#pragma once
namespace std {
inline int isdigit(int c) { return c >= '0' && c <= '9'; }
inline int isupper(int c) { return c >= 'A' && c <= 'Z'; }
inline int islower(int c) { return c >= 'a' && c <= 'z'; }
inline int isalpha(int c) { return isupper(c) || islower(c); }
inline int isalnum(int c) { return isalpha(c) || isdigit(c); }
inline int isspace(int c) { return c == ' ' || (c >= 9 && c <= 13); }
inline int isxdigit(int c) { return isdigit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }
inline int ispunct(int c) { return c > 32 && c < 127 && !isalnum(c); }
inline int isprint(int c) { return c >= 32 && c < 127; }
inline int isgraph(int c) { return c > 32 && c < 127; }
inline int iscntrl(int c) { return (c >= 0 && c < 32) || c == 127; }
inline int toupper(int c) { return islower(c) ? c - 32 : c; }
inline int tolower(int c) { return isupper(c) ? c + 32 : c; }
}
using std::isdigit; using std::isupper; using std::islower; using std::isalpha; using std::isalnum;
using std::isspace; using std::isxdigit; using std::ispunct; using std::isprint; using std::isgraph;
using std::iscntrl; using std::toupper; using std::tolower;
