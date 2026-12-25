# Streams and regular expressions

Reads standard input, counts words with `std::unordered_map` and finds years with `std::regex`.

## C++

```cpp
#include <iostream>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>
#include <algorithm>
#include <cctype>
#include <regex>

int main() {
  std::string line, all;
  int lines = 0;
  while (std::getline(std::cin, line)) {
    all += line;
    all += ' ';
    ++lines;
  }
  std::transform(all.begin(), all.end(), all.begin(), [](unsigned char c) { return std::tolower(c); });
  std::istringstream in(all);
  std::unordered_map<std::string, int> freq;
  std::string word;
  int words = 0;
  while (in >> word) {
    word.erase(std::remove_if(word.begin(), word.end(), [](char c) { return std::ispunct((unsigned char)c); }), word.end());
    if (word.empty()) continue;
    ++freq[word];
    ++words;
  }
  std::vector<std::pair<std::string, int>> top(freq.begin(), freq.end());
  std::sort(top.begin(), top.end(), [](const std::pair<std::string, int> &a, const std::pair<std::string, int> &b) {
    return a.second != b.second ? a.second > b.second : a.first < b.first;
  });
  std::cout << lines << " lines, " << words << " words\n";
  for (std::size_t i = 0; i < top.size() && i < 3; ++i) std::cout << top[i].first << '=' << top[i].second << '\n';
  std::regex year("\\b(19|20)\\d{2}\\b");
  for (std::sregex_iterator it(all.begin(), all.end(), year), end; it != end; ++it) std::cout << "year " << it->str() << '\n';
}
```

## Input

```text
The cat sat on the mat.
The dog, in 1998, sat too!
By 2024 the cat was gone.
```

## Command

```sh
cpp2js words.cpp --platform node -o words.js
```

## Generated JavaScript (excerpt)

```js
  function main() {
    var $t1, $t2;
    var line = new std.basic_string$$char().$init$void();
    var all = new std.basic_string$$char().$init$void();
    try {
      var lines = 0;
      while (std.getline(std.cin, line, 10).$vb$ios_base.operator_bool()) {
        all.operator_add_assign$const_std_basic_string_char_ref(line);
        all.operator_add_assign$char(32);
        lines = (lines + 1) | 0;
      }
      std.transform$$char_ptr$char_ptr$lambda_at_words_cpp_18_55$char_ptr$char_ptr$char_ptr$lambda_at_words_cpp_18_55(all.begin$void(), all.end$void(), all.begin$void(), function (c) {
        return std.tolower(c);
      });
      var in$ = new std.istringstream().$init$const_std_basic_string_char_ref(all);
      var freq = new std.unordered_map$$std_basic_string_char$int$std_hash_std_basic_string_char$std_equal_to_std_basic_string_char().$init$void();
      try {
        var word = new std.basic_string$$char().$init$void();
        try {
          var words = 0;
          while (in$.operator_shr$std_basic_string_char_ref(word).$vb$ios_base.operator_bool()) {
            word.erase$const_char_ptr$const_char_ptr(std.remove_if$$char_ptr$lambda_at_words_cpp_24_57(word.begin$void(), word.end$void(), function (c) {
              return std.ispunct(c & 255);
            }), word.end$void());
            if (word.empty()) {
              continue;
            }
            $t1 = freq.operator_index(word), $t1.set(($t1.get() + 1) | 0);
            words = (words + 1) | 0;
          }
          var top = new std.vector$$std_pair_std_basic_string_char_int().$init$std___hash_iterator_std_pair_const_std_basic_string_char_int_std_pair_const_std_basic_string_char_int_std_pair_const_std_basic_string_char_int$std___hash_iterator_std_pair_const_std_basic_string_char_int_std_pair_const_std_basic_string_char_int_std_pair_const_std_basic_string_char_int$int(freq.begin$void(), freq.end$void(), 0);
          try {
            std.sort$$std_pair_std_basic_string_char_int_ptr$lambda_at_words_cpp_30_37$std_pair_std_basic_string_char_int_ptr$std_pair_std_basic_string_char_int_ptr$lambda_at_words_cpp_30_37(top.begin$void(), top.end$void(), function (a, b) {
              return a.second !== b.second ? a.second > b.second : std.operator_lt$$char$const_std_basic_string_char_ref$const_std_basic_string_char_ref(a.first, b.first);
            });
            std.cout.operator_shl$int(lines).operator_shl$const_char_ptr(new $Ptr(' lines, ', 0)).operator_shl$int(words).operator_shl$const_char_ptr(new $Ptr(' words\n', 0));
            for (var i = 0 >>> 0; i < top.size() && i < 3 >>> 0; i = (i + 1) >>> 0) {
              std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout, top.operator_index$uint(i).first).operator_shl$char(61).operator_shl$int(top.operator_index$uint(i).second).operator_shl$char(10);
            }
            var year = new std.regex().$init$const_char_ptr$int(new $Ptr('\\b(19|20)\\d{2}\\b', 0), std.regex.ECMAScript[0]);
            try {
              {
                var it = new std.sregex_iterator().$init$char_ptr$char_ptr$const_std_regex_ref(all.begin$void(), all.end$void(), year);
                var end = new std.sregex_iterator().$init$void();
                try {
                  for (; it.operator_ne(end); it.operator_inc$void()) {
                    std.operator_shl$std_ostream_ref$const_std_basic_string_char_ref(std.cout.operator_shl$const_char_ptr(new $Ptr('year ', 0)), $t2 = it.operator_arrow().get().str(0 >>> 0)).operator_shl$char(10), $t2.$dtor();
                  }
                } finally {
                  end.$dtor();
                  it.$dtor();
                }
              }
            } finally {
              year.$dtor();
            }
          } finally {
            top.$dtor();
          }
        } finally {
          word.$dtor();
        }
      } finally {
        freq.$dtor();
      }
    } finally {
      all.$dtor();
      line.$dtor();
    }
  }
```

## Output

```text
3 lines, 18 words
the=4
cat=2
sat=2
year 1998
year 2024
```

## What changes in translation

- On Node.js `std::cin` reads the standard input of the process.
- Stream operators are methods and functions of the standard library.
- `std::regex` uses the regular expressions of JavaScript.
