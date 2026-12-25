# Templates

A class template with type and value parameters, operator overloading and exceptions.

## C++

```cpp
#include <iostream>
#include <array>
#include <stdexcept>

template<class T, int R, int C>
class Matrix {
  std::array<T, R * C> data{};
public:
  Matrix() = default;
  Matrix(std::initializer_list<T> values) {
    int i = 0;
    for (const T &v : values) data[i++] = v;
  }
  T &operator()(int r, int c) { return data.at(r * C + c); }
  const T &operator()(int r, int c) const { return data.at(r * C + c); }
  template<int K>
  Matrix<T, R, K> operator*(const Matrix<T, C, K> &o) const {
    Matrix<T, R, K> out;
    for (int r = 0; r < R; ++r)
      for (int c = 0; c < K; ++c)
        for (int k = 0; k < C; ++k) out(r, c) += (*this)(r, k) * o(k, c);
    return out;
  }
  Matrix &operator+=(const Matrix &o) {
    for (int i = 0; i < R * C; ++i) data[i] += o.data[i];
    return *this;
  }
};

template<class T, int R, int C>
std::ostream &operator<<(std::ostream &os, const Matrix<T, R, C> &m) {
  for (int r = 0; r < R; ++r) {
    for (int c = 0; c < C; ++c) os << (c ? " " : "") << m(r, c);
    os << '\n';
  }
  return os;
}

int main() {
  Matrix<int, 2, 3> a{1, 2, 3, 4, 5, 6};
  Matrix<int, 3, 2> b{7, 8, 9, 10, 11, 12};
  auto p = a * b;
  std::cout << p;
  p += p;
  std::cout << p;
  Matrix<double, 2, 2> h{0.5, 0.0, 0.0, 2.0};
  std::cout << h * h;
  try {
    a(5, 0) = 1;
  } catch (const std::out_of_range &) {
    std::cout << "out of range\n";
  }
}
```

## Command

```sh
cpp2js matrix.cpp --platform node -o matrix.js
```

## Generated JavaScript (excerpt)

```js
  Matrix$$int$2$3.prototype.$init$std_initializer_list_int = function (values) {
    var $t1;
    this.$184xac = ($t1 = new std.array$$int$6(), $t1.__e = [0, 0, 0, 0, 0, 0], $t1);
    var i = 0;
    {
      var __range = values;
      var __begin = __range.begin();
      var __end = __range.end();
      for (; !__begin.eq(__end); __begin = __begin.add(1)) {
        var v = __begin;
        this.$184xac.operator_index$uint((((i = (i + 1) | 0) - 1) | 0) >>> 0).set(v.get());
      }
    }
    return this;
  };
```

```js
  Matrix$$int$2$3.prototype.operator_call$int$int = function (r, c) {
    return this.$184xac.at$uint((($imul(r, 3) + c) | 0) >>> 0);
  };
```

```js
  function main() {
    var a = new Matrix$$int$2$3().$init$std_initializer_list_int(new std.initializer_list$$int().$init$const_int_ptr$uint(new $Ptr([1, 2, 3, 4, 5, 6], 0), 6));
    var b = new Matrix$$int$3$2().$init$std_initializer_list_int(new std.initializer_list$$int().$init$const_int_ptr$uint(new $Ptr([7, 8, 9, 10, 11, 12], 0), 6));
    var p = a.operator_mul$$2(b);
    operator_shl$$int$2$2(std.cout, p);
    p.operator_add_assign(p);
    operator_shl$$int$2$2(std.cout, p);
    var h = new Matrix$$double$2$2().$init$std_initializer_list_double(new std.initializer_list$$double().$init$const_double_ptr$uint(new $Ptr([0.5, 0, 0, 2], 0), 4));
    operator_shl$$double$2$2(std.cout, h.operator_mul$$2(h));
    try {
      a.operator_call$int$int(5, 0).set(1);
    } catch ($e1) {
      if ($catches($e1, 'std::out_of_range')) {
        {
          std.cout.operator_shl$const_char_ptr(new $Ptr('out of range\n', 0));
        }
      } else {
        throw $e1;
      }
    }
  }
```

## Output

```text
58 64
139 154
116 128
278 308
0.25 0
0 4
out of range
```

## What changes in translation

- Each set of template arguments is a separate class: `Matrix<int, 2, 3>` is `Matrix$$int$2$3`.
- On ES5 (the default) a class is a constructor function with methods on its prototype.
- Overloaded operators and functions get names that include their parameter types.
