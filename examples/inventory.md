# Containers

`std::map`, `std::vector`, `std::accumulate`, `std::stable_sort` and `std::optional`.

## C++

```cpp
#include <iostream>
#include <map>
#include <string>
#include <vector>
#include <algorithm>
#include <numeric>
#include <optional>

struct Item {
  std::string name;
  int quantity;
  double price;
};

class Inventory {
  std::map<std::string, Item> items;
public:
  void add(const std::string &name, int quantity, double price) {
    auto it = items.find(name);
    if (it == items.end()) items.insert({name, Item{name, quantity, price}});
    else it->second.quantity += quantity;
  }
  std::optional<Item> find(const std::string &name) const {
    auto it = items.find(name);
    if (it == items.end()) return std::nullopt;
    return it->second;
  }
  double value() const {
    return std::accumulate(items.begin(), items.end(), 0.0,
        [](double sum, const std::pair<const std::string, Item> &p) { return sum + p.second.quantity * p.second.price; });
  }
  std::vector<Item> byQuantity() const {
    std::vector<Item> out;
    for (const auto &entry : items) out.push_back(entry.second);
    std::stable_sort(out.begin(), out.end(), [](const Item &a, const Item &b) { return a.quantity > b.quantity; });
    return out;
  }
};

int main() {
  Inventory inv;
  inv.add("bolt", 100, 0.05);
  inv.add("nut", 250, 0.02);
  inv.add("gear", 12, 3.5);
  inv.add("bolt", 50, 0.05);
  for (const Item &i : inv.byQuantity()) std::cout << i.name << ": " << i.quantity << '\n';
  std::cout << "value " << inv.value() << '\n';
  if (auto gear = inv.find("gear")) std::cout << "found " << gear->name << " x" << gear->quantity << '\n';
  std::cout << (inv.find("spring") ? "spring" : "no spring") << '\n';
}
```

## Command

```sh
cpp2js inventory.cpp --platform node --target es6 -o inventory.js
```

## Generated JavaScript (excerpt)

```js
  class Inventory {
    constructor() {
      $def(this, '$1v0xe8', null);
    }
    add(name, quantity, price) {
      var $t1, $t2, $t3;
      let it = this.$1v0xe8.find$const_std_basic_string_char_ref(name);
      if (it.operator_eq(this.$1v0xe8.end$void())) {
        this.$1v0xe8.insert$const_std_pair_const_std_basic_string_char_Item_ref($t2 = new std.pair$$const_std_basic_string_char$Item().$init$const_std_basic_string_char_ref$const_Item_ref(name, ($t1 = new Item(), $t1.name$ = new std.basic_string$$char().$init$const_std_basic_string_char_ref(name), $t1.quantity = quantity, $t1.price = price, $t1))), $t2.$dtor();
      } else {
        $t3 = it.operator_arrow().get().second, $t3.quantity = ($t3.quantity + quantity) | 0;
      }
    }
    find(name) {
      let it = this.$1v0xe8.find$const_std_basic_string_char_ref$const(name);
      if (it.operator_eq(this.$1v0xe8.end$void$const())) {
        return new std.optional$$Item().$init$std_nullopt_t(new std.nullopt_t().$copy(std.nullopt));
      }
      return new std.optional$$Item().$init$const_Item_ref(it.operator_arrow().get().second);
    }
    value() {
      return std.accumulate$$std___tree_iterator_const_std_pair_const_std_basic_string_char_Item_std___tree_std_basic_string_char_std_pair_const_std_basic_string_char_Item_std_map_KeyOf_std_less_std_basic_string_char$double$lambda_at_inventory_cpp_30_9$std___tree_iterator_const_std_pair_const_std_basic_string_char_Item_std___tree_std_basic_string_char_std_pair_const_std_basic_string_char_Item_std_map_KeyOf_std_less_std_basic_string_char$std___tree_iterator_const_std_pair_const_std_basic_string_char_Item_std___tree_std_basic_string_char_std_pair_const_std_basic_string_char_Item_std_map_KeyOf_std_less_std_basic_string_char$double$lambda_at_inventory_cpp_30_9(this.$1v0xe8.begin$void$const(), this.$1v0xe8.end$void$const(), 0, (sum, p) => {
        return sum + p.second.quantity * p.second.price;
      });
    }
    byQuantity() {
      let out = new std.vector$$Item().$init$void();
      try {
        {
          let __range = this.$1v0xe8;
          let __begin = __range.begin$void$const();
          let __end = __range.end$void$const();
          for (; __begin.operator_ne(__end); __begin.operator_inc$void()) {
            let entry = __begin.operator_mul();
            out.push_back$const_Item_ref(entry.second);
          }
        }
        std.stable_sort$$Item_ptr$lambda_at_inventory_cpp_35_46$Item_ptr$Item_ptr$lambda_at_inventory_cpp_35_46(out.begin$void(), out.end$void(), (a, b) => {
          return a.quantity > b.quantity;
        });
        return new std.vector$$Item().$init$std_vector_Item_rref(out);
      } finally {
        out.$dtor();
      }
    }
    $init() {
      this.$1v0xe8 = new std.map$$std_basic_string_char$Item$std_less_std_basic_string_char().$init$void();
      return this;
    }
    $dtor() {
      this.$1v0xe8.$dtor();
    }
  }
```

```js
  function main() {
    var $t1, $t2, $t3, $t4, $t5, $t6, $t7, $t8;
    let inv = new Inventory().$init();
    try {
      inv.add($t1 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('bolt', 0)), 100, 0.05), $t1.$dtor();
      inv.add($t2 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('nut', 0)), 250, 0.02), $t2.$dtor();
      inv.add($t3 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('gear', 0)), 12, 3.5), $t3.$dtor();
      inv.add($t4 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('bolt', 0)), 50, 0.05), $t4.$dtor();
      {
        let __range = inv.byQuantity();
        let __begin = __range.begin$void();
        let __end = __range.end$void();
        try {
          for (; !__begin.eq(__end); __begin = __begin.add(1)) {
            let i = __begin.get();
            std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout, i.name$).operator_shl$const_char_ptr(new $Ptr(': ', 0)).operator_shl$int(i.quantity).operator_shl$char(10);
          }
        } finally {
          __range.$dtor();
        }
      }
      std.cout.operator_shl$const_char_ptr(new $Ptr('value ', 0)).operator_shl$double(inv.value()).operator_shl$char(10);
      {
        let gear = ($t6 = inv.find($t5 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('gear', 0))), $t5.$dtor(), $t6);
        try {
          if (gear.operator_bool()) {
            std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout.operator_shl$const_char_ptr(new $Ptr('found ', 0)), gear.operator_arrow$void().get().name$).operator_shl$const_char_ptr(new $Ptr(' x', 0)).operator_shl$int(gear.operator_arrow$void().get().quantity).operator_shl$char(10);
          }
        } finally {
          gear.$dtor();
        }
      }
      std.cout.operator_shl$const_char_ptr(($t8 = inv.find($t7 = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('spring', 0)))).operator_bool() ? new $Ptr('spring', 0) : new $Ptr('no spring', 0)).operator_shl$char(10), $t8 && ($t8.$dtor(), $t8 = null), $t7 && ($t7.$dtor(), $t7 = null);
    } finally {
      inv.$dtor();
    }
  }
```

## Output

```text
nut: 250
bolt: 150
gear: 12
value 54.5
found gear x12
no spring
```

## What changes in translation

- The containers are C++ templates compiled with the program, so ordering, copies and destruction follow C++.
- An aggregate such as `Item{...}` is a new object whose fields are filled one by one.
- Temporaries (the `std::string` built from a literal) are destroyed at the end of the full expression.
- Lambdas are arrow functions.
