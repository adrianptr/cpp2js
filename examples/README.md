# Examples

Each page shows a C++ program, the JavaScript cpp2js generates for it and what the program prints.
The pages are checked by the test suite against the output of the compiler.

- [Basics](basics.md) — Functions, namespaces, `enum class`, references, pointers and integer arithmetic.
- [Classes and virtual functions](shapes.md) — An abstract class, inheritance, `std::unique_ptr`, `std::vector` and `std::sort`.
- [Containers](inventory.md) — `std::map`, `std::vector`, `std::accumulate`, `std::stable_sort` and `std::optional`.
- [Templates](matrix.md) — A class template with type and value parameters, operator overloading and exceptions.
- [Raw pointers](list.md) — A sorted linked list with `Node **`, `new`, `delete` and the C string functions.
- [Streams and regular expressions](words.md) — Reads standard input, counts words with `std::unordered_map` and finds years with `std::regex`.
- [Variants, exceptions and closures](events.md) — `std::variant` with `std::visit`, a custom exception, `std::queue` and `std::function`.
- [Threads](threads.md) — Two workers take jobs from a queue with `std::thread`, `std::mutex` and `std::condition_variable`.
- [JavaScript interoperability](interop.md) — Calling JavaScript with `extern "JS"` and `__js__`.

After a change to code generation, rewrite the JavaScript blocks with
`UPDATE_EXAMPLES=1 node test/run.js examples`.
