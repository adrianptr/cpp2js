#include <cstdio>
#include <cstdint>
#include <climits>
template<class T> void ops(const char *name, T a, T b) {
  T s = (T)(a + b), d = (T)(a - b), m = (T)(a * b);
  printf("%s %lld %lld %lld %lld", name, (long long)a, (long long)s, (long long)d, (long long)m);
  if (b != 0) { printf(" q%lld r%lld", (long long)(a / b), (long long)(a % b)); }
  printf(" and%lld or%lld xor%lld not%lld neg%lld lt%d le%d eq%d", (long long)(a & b), (long long)(a | b), (long long)(a ^ b),
    (long long)(T)~a, (long long)(T)-a, a < b, a <= b, a == b);
  for (int k = 0; k < (int)(sizeof(T) * 8); k += 13) { printf(" sh%d:%lld,%lld", k, (long long)(T)(a << k), (long long)(T)(a >> k)); }
  T c = a; c += b; printf(" c+%lld", (long long)c); c = a; c -= b; printf(" c-%lld", (long long)c);
  c = a; c *= b; printf(" c*%lld", (long long)c); c = a; c <<= 3; printf(" c<<%lld", (long long)c); c = a; c >>= 2; printf(" c>>%lld", (long long)c);
  c = a; ++c; c++; printf(" inc%lld", (long long)c); c = a; --c; c--; printf(" dec%lld", (long long)c);
  printf("\n");
}
int main() {
  int iv[] = {0, 1, -1, -7, 65535, 2147483647, INT_MIN, -987654321};
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) {
    if (iv[j] == 0 && false) continue;
    if (iv[i] == INT_MIN && iv[j] == -1) continue;
    ops<int>("int", iv[i], iv[j]); ops<unsigned>("uint", (unsigned)iv[i], (unsigned)iv[j]);
    ops<short>("short", (short)iv[i], (short)iv[j]); ops<unsigned short>("ushort", (unsigned short)iv[i], (unsigned short)iv[j]);
    ops<signed char>("schar", (signed char)iv[i], (signed char)iv[j]); ops<unsigned char>("uchar", (unsigned char)iv[i], (unsigned char)iv[j]);
    ops<long long>("ll", (long long)iv[i] * 3000000, (long long)iv[j] * 77); ops<unsigned long long>("ull", (unsigned long long)iv[i] * 5000000000ULL, (unsigned long long)iv[j]);
  }
  double dv[] = {0.0, 1.5, -1.5, 2147483647.0, -2147483648.0, 1e9, -1e9, 255.9, -255.9, 65535.5};
  for (int i = 0; i < 10; i++) {
    printf("dbl %g int%d short%d uchar%d uint%u ll%lld\n", dv[i], (int)dv[i], (short)(int)dv[i], (unsigned char)(int)dv[i], (unsigned)(long long)dv[i], (long long)dv[i]);
  }
  int a = -7, b = 2; unsigned ub = 2;
  printf("mix %d %d %u %d %d %d\n", a / b, a % b, a / ub, a < ub, -1 < 1u, (char)200 < 100);
  printf("promo %d %d %d\n", (short)-1 + (unsigned short)1, (unsigned char)255 + 1, (signed char)127 + 1);
  printf("tern %u %lld\n", 1 ? 1u : -1, 1 ? 1LL : 2u);
  uint8_t u8 = 250; u8 += 10; int8_t i8 = 120; i8 += 10; uint16_t u16 = 65530; u16 += 10; uint32_t u32 = 4294967290u; u32 += 10; int64_t i64 = 9223372036854775807LL; i64 += 1;
  printf("fixed %d %d %d %u %lld\n", u8, i8, u16, u32, (long long)i64);
  printf("lim %d %u %lld %llu\n", INT_MAX + 0, UINT_MAX, LLONG_MIN, ULLONG_MAX);
  return 0;
}
