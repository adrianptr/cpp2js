# Classes and virtual functions

An abstract class, inheritance, `std::unique_ptr`, `std::vector` and `std::sort`.

## C++

```cpp
#include <iostream>
#include <memory>
#include <vector>
#include <algorithm>
#include <iomanip>

class Shape {
  static int live_;
public:
  Shape() { ++live_; }
  virtual ~Shape() { --live_; }
  virtual double area() const = 0;
  virtual const char *kind() const = 0;
  static int live() { return live_; }
};
int Shape::live_ = 0;

class Circle : public Shape {
  double r;
public:
  explicit Circle(double radius) : r(radius) {}
  double area() const override { return 3.14159265358979 * r * r; }
  const char *kind() const override { return "circle"; }
};

class Rectangle : public Shape {
protected:
  double w, h;
public:
  Rectangle(double width, double height) : w(width), h(height) {}
  double area() const override { return w * h; }
  const char *kind() const override { return "rectangle"; }
};

struct Square : Rectangle {
  explicit Square(double side) : Rectangle(side, side) {}
  const char *kind() const override { return "square"; }
};

std::ostream &operator<<(std::ostream &os, const Shape &s) {
  return os << std::left << std::setw(10) << s.kind() << std::right << std::setw(8) << std::fixed
            << std::setprecision(2) << s.area();
}

int main() {
  {
    std::vector<std::unique_ptr<Shape>> shapes;
    shapes.push_back(std::unique_ptr<Shape>(new Circle(1.5)));
    shapes.emplace_back(new Rectangle(3, 4));
    shapes.push_back(std::make_unique<Square>(2.5));
    std::sort(shapes.begin(), shapes.end(),
              [](const std::unique_ptr<Shape> &a, const std::unique_ptr<Shape> &b) { return a->area() < b->area(); });
    double total = 0;
    for (const auto &s : shapes) {
      std::cout << *s << '\n';
      total += s->area();
    }
    std::cout << "total " << total << ", live " << Shape::live() << std::endl;
  }
  std::cout << "live " << Shape::live() << std::endl;
}
```

## Command

```sh
cpp2js shapes.cpp --platform node --target es6 -o shapes.js
```

## Generated JavaScript (excerpt)

```js
  class Circle extends Shape {
    constructor() {
      super();
      $def(this, '$1uyrts', 0);
    }
    $init(radius) {
      Shape.prototype.$init.call(this);
      this.$1uyrts = radius;
      return this;
    }
    area() {
      return 3.14159265358979 * this.$1uyrts * this.$1uyrts;
    }
    kind() {
      return new $Ptr('circle', 0);
    }
  }
```

```js
  class Square extends Rectangle {
    constructor() {
      super();
    }
    $init(side) {
      Rectangle.prototype.$init.call(this, side, side);
      return this;
    }
    kind() {
      return new $Ptr('square', 0);
    }
    $dtor() {
      Rectangle.prototype.$dtor.call(this);
    }
  }
```

```js
  function main() {
    var $t1, $t2, $t3;
    {
      let shapes = new std.vector$$std_unique_ptr_Shape_std_default_delete_Shape().$init$void();
      try {
        shapes.push_back$std_unique_ptr_Shape_std_default_delete_Shape_rref($t1 = new std.unique_ptr$$Shape$std_default_delete_Shape().$init$Shape_ptr(new $Ptr(new Circle().$init(1.5)))), $t1.$dtor();
        shapes.emplace_back$$Rectangle_ptr(new $Ptr([new $Ptr(new Rectangle().$init(3, 4))], 0));
        shapes.push_back$std_unique_ptr_Shape_std_default_delete_Shape_rref($t3 = new std.unique_ptr$$Shape$std_default_delete_Shape().$init$std_unique_ptr_Square_std_default_delete_Square_rref($t2 = std.make_unique$$Square$double(new $Ptr([2.5], 0)))), $t3.$dtor(), $t2.$dtor();
        std.sort$$std_unique_ptr_Shape_std_default_delete_Shape_ptr$lambda_at_shapes_cpp_52_15$std_unique_ptr_Shape_std_default_delete_Shape_ptr$std_unique_ptr_Shape_std_default_delete_Shape_ptr$lambda_at_shapes_cpp_52_15(shapes.begin$void(), shapes.end$void(), (a, b) => {
          return a.operator_arrow().get().area() < b.operator_arrow().get().area();
        });
        let total = 0;
        {
          let __range = shapes;
          let __begin = __range.begin$void();
          let __end = __range.end$void();
          for (; !__begin.eq(__end); __begin = __begin.add(1)) {
            let s = __begin.get();
            {
              operator_shl(std.cout, s.operator_mul()).operator_shl$char(10);
              total = total + s.operator_arrow().get().area();
            }
          }
        }
        std.cout.operator_shl$const_char_ptr(new $Ptr('total ', 0)).operator_shl$double(total).operator_shl$const_char_ptr(new $Ptr(', live ', 0)).operator_shl$int(Shape.live()).operator_shl$fn_std_ostream_ref_of_std_ostream_ref_ptr(new $Ptr(std.endl));
      } finally {
        shapes.$dtor();
      }
    }
    std.cout.operator_shl$const_char_ptr(new $Ptr('live ', 0)).operator_shl$int(Shape.live()).operator_shl$fn_std_ostream_ref_of_std_ostream_ref_ptr(new $Ptr(std.endl));
  }
```

## Output

```text
square        6.25
circle        7.07
rectangle    12.00
total 25.32, live 3
live 0
```

## What changes in translation

- With `--target es6` classes are JavaScript classes and virtual functions are ordinary methods.
- Constructors are `$init` methods; private members get opaque names.
- Destructors are `$dtor` methods, called in `finally` blocks when a variable leaves its scope.
- Class templates such as `std::unique_ptr<Shape>` are instantiated from the headers in `include/`.
