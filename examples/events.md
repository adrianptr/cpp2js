# Variants, exceptions and closures

`std::variant` with `std::visit`, a custom exception, `std::queue` and `std::function`.

## C++

```cpp
#include <iostream>
#include <variant>
#include <queue>
#include <string>
#include <vector>
#include <functional>

struct Deposit { int cents; };
struct Withdraw { int cents; };
struct Rename { std::string owner; };
using Event = std::variant<Deposit, Withdraw, Rename>;

class Insufficient : public std::exception {
public:
  const char *what() const noexcept override { return "insufficient funds"; }
};

struct Account {
  std::string owner = "nobody";
  int balance = 0;
};

struct Apply {
  Account &a;
  void operator()(const Deposit &d) const { a.balance += d.cents; }
  void operator()(const Withdraw &w) const {
    if (w.cents > a.balance) throw Insufficient();
    a.balance -= w.cents;
  }
  void operator()(const Rename &r) const { a.owner = r.owner; }
};

int main() {
  std::queue<Event> events;
  events.push(Rename{"Ada"});
  events.push(Deposit{500});
  events.push(Withdraw{700});
  events.push(Withdraw{200});
  Account account;
  std::vector<std::function<void()>> log;
  int step = 0;
  while (!events.empty()) {
    Event e = events.front();
    events.pop();
    ++step;
    try {
      std::visit(Apply{account}, e);
      int balance = account.balance;
      log.push_back([step, balance] { std::cout << step << ": ok, balance " << balance << '\n'; });
    } catch (const std::exception &x) {
      std::string why = x.what();
      log.push_back([=] { std::cout << step << ": " << why << '\n'; });
    }
  }
  for (const auto &entry : log) entry();
  std::cout << account.owner << ' ' << account.balance << '\n';
}
```

## Command

```sh
cpp2js events.cpp --platform node --target es6 -o events.js
```

## Generated JavaScript (excerpt)

```js
  class Apply {
    constructor() {
      this.a = null;
    }
    operator_call$const_Deposit_ref$const(d) {
      this.a.balance = (this.a.balance + d.cents) | 0;
    }
    operator_call$const_Withdraw_ref$const(w) {
      if (w.cents > this.a.balance) {
        $throw(new Insufficient().$init(), ['Insufficient', 'std::exception']);
      }
      this.a.balance = (this.a.balance - w.cents) | 0;
    }
    operator_call$const_Rename_ref$const(r) {
      this.a.owner.operator_assign$const_std_basic_string_char_ref(r.owner);
    }
  }
```

```js
  function main() {
    var $t1, $t2, $t3, $t4, $t5, $t6, $t7, $t8, $t9, $t10, $t11;
    let events = new std.queue$$std_variant_Deposit_Withdraw_Rename$std_deque_std_variant_Deposit_Withdraw_Rename().$init$void();
    try {
      events.push($t2 = new std.variant$$Deposit$Withdraw$Rename().$init$Rename_rref(($t1 = new Rename(), $t1.owner = new std.basic_string$$char().$init$const_char_ptr(new $Ptr('Ada', 0)), $t1))), $t2.$dtor();
      events.push($t4 = new std.variant$$Deposit$Withdraw$Rename().$init$Deposit_rref(($t3 = new Deposit(), $t3.cents = 500, $t3))), $t4.$dtor();
      events.push($t6 = new std.variant$$Deposit$Withdraw$Rename().$init$Withdraw_rref(($t5 = new Withdraw(), $t5.cents = 700, $t5))), $t6.$dtor();
      events.push($t8 = new std.variant$$Deposit$Withdraw$Rename().$init$Withdraw_rref(($t7 = new Withdraw(), $t7.cents = 200, $t7))), $t8.$dtor();
      let account = new Account().$init();
      try {
        let log = new std.vector$$std_function_void().$init$void();
        try {
          let step = 0;
          while (!events.empty()) {
            let e = new std.variant$$Deposit$Withdraw$Rename().$init$const_std_variant_Deposit_Withdraw_Rename_ref(events.front$void());
            try {
              events.pop();
              step = (step + 1) | 0;
              try {
                std.visit$$Apply$std_variant_Deposit_Withdraw_Rename_ref(($t9 = new Apply(), $t9.a = account, $t9), e);
                let balance = account.balance;
                log.push_back$std_function_void_rref($t10 = new std.function$$fn_void_of_void().$init$lambda_at_events_cpp_49_21(((step, balance) => {
                  return () => {
                    std.cout.operator_shl$int(step).operator_shl$const_char_ptr(new $Ptr(': ok, balance ', 0)).operator_shl$int(balance).operator_shl$char(10);
                  };
                })(step, balance))), $t10.$dtor();
              } catch ($e1) {
                if ($catches($e1, 'std::exception')) {
                  let x = $e1.v;
                  {
                    let why = new std.basic_string$$char().$init$const_char_ptr(x.what());
                    try {
                      log.push_back$std_function_void_rref($t11 = new std.function$$fn_void_of_void().$init$lambda_at_events_cpp_52_21(((step, why) => {
                        return () => {
                          std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout.operator_shl$int(step).operator_shl$const_char_ptr(new $Ptr(': ', 0)), why).operator_shl$char(10);
                        };
                      })(step, new std.basic_string$$char().$init$const_std_basic_string_char_ref(why)))), $t11.$dtor();
                    } finally {
                      why.$dtor();
                    }
                  }
                } else {
                  throw $e1;
                }
              }
            } finally {
              e.$dtor();
            }
          }
          {
            let __range = log;
            let __begin = __range.begin$void();
            let __end = __range.end$void();
            for (; !__begin.eq(__end); __begin = __begin.add(1)) {
              let entry = __begin.get();
              entry.operator_call();
            }
          }
          std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout, account.owner).operator_shl$char(32).operator_shl$int(account.balance).operator_shl$char(10);
        } finally {
          log.$dtor();
        }
      } finally {
        account.$dtor();
      }
    } finally {
      events.$dtor();
    }
  }
```

## Output

```text
1: ok, balance 0
2: ok, balance 500
3: insufficient funds
4: ok, balance 300
Ada 300
```

## What changes in translation

- An exception is thrown together with the names of its class and bases, which `$catches` matches against the handler.
- A lambda that captures by value keeps copies, made when the closure is created.
- `std::visit` is instantiated for the visitor and the variant.
