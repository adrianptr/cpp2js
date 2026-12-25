// <cmath> for cpp2js: thin layer over the JavaScript Math object.
#pragma once
#include <type_traits>
#define M_PI 3.14159265358979323846
#define M_E 2.7182818284590452354
#define M_SQRT2 1.41421356237309504880
#define M_LN2 0.693147180559945309417
#define M_LN10 2.30258509299404568402
#define HUGE_VAL (1.0 / 0.0)
#define INFINITY (1.0f / 0.0f)
#define NAN (0.0f / 0.0f)

namespace std {
namespace __js {
extern "JS" {
namespace Math {
double abs(double x); double sqrt(double x); double cbrt(double x); double pow(double x, double y);
double exp(double x); double log(double x); double log2(double x); double log10(double x);
double sin(double x); double cos(double x); double tan(double x);
double asin(double x); double acos(double x); double atan(double x); double atan2(double y, double x);
double sinh(double x); double cosh(double x); double tanh(double x);
double asinh(double x); double acosh(double x); double atanh(double x);
double floor(double x); double ceil(double x); double trunc(double x); double sign(double x);
double hypot(double x, double y); double expm1(double x); double log1p(double x);
double fround(double x);
double min(double x, double y); double max(double x, double y);
}
}
}

inline double __round_half_away(double x) {
  return x < 0 ? -__js::Math::floor(-x + 0.5) : __js::Math::floor(x + 0.5);
}

#define CPP2JS_MATH1(name, impl) \
  inline double name(double x) { return impl; } \
  inline float name(float x) { return (float)(double)name((double)x); } \
  template<class T> typename enable_if<is_integral<T>::value, double>::type name(T x) { return name((double)x); }

CPP2JS_MATH1(sqrt, __js::Math::sqrt(x))
CPP2JS_MATH1(cbrt, __js::Math::cbrt(x))
CPP2JS_MATH1(exp, __js::Math::exp(x))
CPP2JS_MATH1(log, __js::Math::log(x))
CPP2JS_MATH1(log2, __js::Math::log2(x))
CPP2JS_MATH1(log10, __js::Math::log10(x))
CPP2JS_MATH1(sin, __js::Math::sin(x))
CPP2JS_MATH1(cos, __js::Math::cos(x))
CPP2JS_MATH1(tan, __js::Math::tan(x))
CPP2JS_MATH1(asin, __js::Math::asin(x))
CPP2JS_MATH1(acos, __js::Math::acos(x))
CPP2JS_MATH1(atan, __js::Math::atan(x))
CPP2JS_MATH1(sinh, __js::Math::sinh(x))
CPP2JS_MATH1(cosh, __js::Math::cosh(x))
CPP2JS_MATH1(tanh, __js::Math::tanh(x))
CPP2JS_MATH1(asinh, __js::Math::asinh(x))
CPP2JS_MATH1(acosh, __js::Math::acosh(x))
CPP2JS_MATH1(atanh, __js::Math::atanh(x))
CPP2JS_MATH1(floor, __js::Math::floor(x))
CPP2JS_MATH1(ceil, __js::Math::ceil(x))
CPP2JS_MATH1(trunc, __js::Math::trunc(x))
CPP2JS_MATH1(round, __round_half_away(x))
CPP2JS_MATH1(fabs, __js::Math::abs(x))
CPP2JS_MATH1(expm1, __js::Math::expm1(x))
CPP2JS_MATH1(log1p, __js::Math::log1p(x))
#undef CPP2JS_MATH1

inline double abs(double x) { return __js::Math::abs(x); }
inline float abs(float x) { return (float)__js::Math::abs(x); }

#define CPP2JS_MATH2(name, impl) \
  inline double name(double x, double y) { return impl; } \
  inline float name(float x, float y) { return (float)name((double)x, (double)y); } \
  template<class A, class B> typename enable_if<is_arithmetic<A>::value && is_arithmetic<B>::value && \
    !(is_same<A, double>::value && is_same<B, double>::value) && !(is_same<A, float>::value && is_same<B, float>::value), double>::type \
    name(A x, B y) { return name((double)x, (double)y); }

CPP2JS_MATH2(pow, __js::Math::pow(x, y))
CPP2JS_MATH2(atan2, __js::Math::atan2(x, y))
CPP2JS_MATH2(hypot, __js::Math::hypot(x, y))
CPP2JS_MATH2(fmin, (x != x ? y : (y != y ? x : __js::Math::min(x, y))))
CPP2JS_MATH2(fmax, (x != x ? y : (y != y ? x : __js::Math::max(x, y))))
CPP2JS_MATH2(copysign, ((y < 0 || (y == 0 && 1 / y < 0)) ? -__js::Math::abs(x) : __js::Math::abs(x)))
#undef CPP2JS_MATH2

inline double fmod(double x, double y) {
  double r;
  __js__("%0 = %1 % %2;" : "=" (r) : (x), (y));
  return r;
}
inline float fmod(float x, float y) { return (float)fmod((double)x, (double)y); }
inline double ldexp(double x, int e) { return x * __js::Math::pow(2, e); }

inline bool isnan(double x) { return x != x; }
inline bool isinf(double x) { return x == 1.0 / 0.0 || x == -1.0 / 0.0; }
inline bool isfinite(double x) { return x == x && !isinf(x); }
inline bool signbit(double x) { return x < 0 || (x == 0 && 1 / x < 0); }
}
using std::sqrt; using std::cbrt; using std::pow; using std::exp; using std::log; using std::log2; using std::log10;
using std::sin; using std::cos; using std::tan; using std::asin; using std::acos; using std::atan; using std::atan2;
using std::sinh; using std::cosh; using std::tanh; using std::floor; using std::ceil; using std::trunc; using std::round;
using std::fabs; using std::fmod; using std::hypot; using std::fmin; using std::fmax; using std::copysign;
