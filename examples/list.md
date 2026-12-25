# Raw pointers

A sorted linked list with `Node **`, `new`, `delete` and the C string functions.

## C++

```cpp
#include <cstdio>
#include <cstring>
#include <cstdlib>

struct Node {
  char word[16];
  int count;
  Node *next;
};

void add(Node **head, const char *word) {
  Node **link = head;
  while (*link && std::strcmp((*link)->word, word) < 0) link = &(*link)->next;
  if (*link && std::strcmp((*link)->word, word) == 0) {
    ++(*link)->count;
    return;
  }
  Node *n = new Node;
  std::strncpy(n->word, word, sizeof n->word - 1);
  n->word[sizeof n->word - 1] = '\0';
  n->count = 1;
  n->next = *link;
  *link = n;
}

int main() {
  char text[] = "the quick brown fox jumps over the lazy dog the end";
  Node *head = nullptr;
  for (char *tok = std::strtok(text, " "); tok; tok = std::strtok(nullptr, " ")) add(&head, tok);
  for (const Node *n = head; n; n = n->next) std::printf("%-6s %d\n", n->word, n->count);
  while (head) {
    Node *next = head->next;
    delete head;
    head = next;
  }
}
```

## Command

```sh
cpp2js list.cpp --platform node -o list.js
```

## Generated JavaScript

```js
(function () {
  'use strict';
  var cpp2jsStd = (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : global).cpp2jsStd;
  if (!cpp2jsStd) {
    cpp2jsStd = require('./stdlib.js');
  }
  if (cpp2jsStd.p !== 'node/es5') {
    throw new Error('cpp2js: the standard library was built for (platform/target) ' + (cpp2jsStd.p + ', but this program is node/es5'));
  }
  var $Ptr = cpp2jsStd.h.$Ptr, $nil = cpp2jsStd.h.$nil, $exits = cpp2jsStd.h.$exits, $atexit = cpp2jsStd.h.$atexit, $runExit = cpp2jsStd.h.$runExit, $chars = cpp2jsStd.h.$chars, $zeros = cpp2jsStd.h.$zeros, std = cpp2jsStd.g.std;
  function Node() {
    this.word = $zeros(16, 0);
    this.count = 0;
    this.next = $nil;
  }
  Node.prototype.$init = function () {
    return this;
  };
  std.strtok = function (s, delim) {
    var $t1;
    if (s.a === null) {
      s = $s4$next[0];
    }
    if (s.a === null) {
      return $nil;
    }
    s = s.add(std.strspn(s, delim));
    if (s.get() === 0) {
      $s4$next[0] = $nil;
      return $nil;
    }
    var end = s.add(std.strcspn(s, delim));
    if (end.get() !== 0) {
      ($t1 = end, end = $t1.add(1), $t1).set(0 << 24 >> 24);
      $s4$next[0] = end;
    } else {
      $s4$next[0] = $nil;
    }
    return s;
  };
  function add(head, word) {
    var $t1;
    var link = head;
    while (link.get().a !== null && std.strcmp(new $Ptr(link.get().get().word, 0), word) < 0) {
      link = new $Ptr(link.get().get(), 'next');
    }
    if (link.get().a !== null && std.strcmp(new $Ptr(link.get().get().word, 0), word) === 0) {
      $t1 = link.get().get(), $t1.count = ($t1.count + 1) | 0;
      return;
    }
    var n = new $Ptr(new Node().$init());
    std.strncpy(new $Ptr(n.get().word, 0), word, (16 - (1 >>> 0)) >>> 0);
    n.get().word[(16 - (1 >>> 0)) >>> 0] = 0;
    n.get().count = 1;
    n.get().next = link.get();
    link.set(n);
  }
  function main() {
    var text = $chars('the quick brown fox jumps over the lazy dog the end', 52);
    var head = [$nil];
    for (var tok = std.strtok(new $Ptr(text, 0), new $Ptr(' ', 0)); tok.a !== null; tok = std.strtok($nil, new $Ptr(' ', 0))) {
      add(new $Ptr(head, 0), tok);
    }
    for (var n = head[0]; n.a !== null; n = n.get().next) {
      std.printf(new $Ptr('%-6s %d\n', 0), new $Ptr(n.get().word, 0), n.get().count);
    }
    while (head[0].a !== null) {
      var next = head[0].get().next;
      void head[0];
      head[0] = next;
    }
  }
  var $s4$next = [$nil];
  var $s5$s = [1 >>> 0];
  var $status = main();
  $runExit();
  process.exitCode = $status;
})();
```

## Output

```text
brown  1
dog    1
end    1
fox    1
jumps  1
lazy   1
over   1
quick  1
the    3
```

## What changes in translation

- Every data pointer is a `$Ptr` object and `nullptr` is `$nil`.
- A `Node **` designates either a variable or the `next` property of a node.
- `char word[16]` is a JavaScript array of numbers.
- Deleting an object without a destructor has nothing to do: the garbage collector reclaims it.
- `std::strtok` and `std::strncpy` are compiled from `<cstring>`.
