#include <thread>
#include <mutex>
#include <condition_variable>
#include <chrono>
#include <iostream>
#include <vector>
#include <queue>
#include <functional>
#include <stdexcept>
std::mutex m;
std::condition_variable cv;
std::queue<int> q;
bool finished = false;
int total = 0;
void producer(int n) {
  for (int i = 1; i <= n; i++) {
    { std::lock_guard<std::mutex> g(m); q.push(i); }
    cv.notify_one();
    std::this_thread::sleep_for(std::chrono::milliseconds(1));
  }
  { std::lock_guard<std::mutex> g(m); finished = true; }
  cv.notify_all();
}
void consumer() {
  for (;;) {
    std::unique_lock<std::mutex> lock(m);
    cv.wait(lock, [] { return !q.empty() || finished; });
    if (q.empty()) return;
    total += q.front(); q.pop();
  }
}
struct Counter {
  int value = 0;
  std::mutex lock;
  void add(int n) { for (int i = 0; i < n; i++) { std::lock_guard<std::mutex> g(lock); ++value; if (i % 7 == 0) std::this_thread::yield(); } }
};
struct Joiner { std::thread t; Joiner(std::thread x) : t(std::move(x)) {} ~Joiner() { t.join(); std::cout << "joined\n"; } };
struct Base { virtual int run(int v) { std::this_thread::yield(); return v + 1; } virtual ~Base() {} };
struct Derived : Base { int run(int v) override { std::this_thread::sleep_for(std::chrono::milliseconds(1)); return v * 3; } };
int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
int deep(int n) { if (n == 0) { std::this_thread::yield(); throw std::runtime_error("deep"); } return deep(n - 1) + 1; }
void flow() {
  int acc = 0;
  for (int i = 0; i < 10; i++) {
    if (i == 3) continue;
    if (i == 8) break;
    switch (i % 3) {
      case 0: acc += fib(i); break;
      case 1: acc += i > 0 && fib(i) > 2 ? 100 : fib(2); std::this_thread::yield();
      default: acc += 1000;
    }
    int j = 0;
    while (j < i) { j++; if (j == 2) continue; acc += fib(1) + (j > 1 ? fib(3) : fib(4)); }
    do { acc += fib(2), acc += fib(3); } while (acc % 2 == 0 && fib(1) == 0);
  }
  try { deep(3); } catch (const std::exception &e) { std::cout << "caught " << e.what() << '\n'; }
  struct Guard { ~Guard() { std::this_thread::yield(); std::cout << "guard\n"; } };
  for (int i = 0; i < 3; i++) { Guard g; if (i == 1) break; }
  try { Guard g; throw 5; } catch (int v) { std::cout << "int " << v << '\n'; }
  std::cout << "acc " << acc << '\n';
}
int main() {
  std::thread c(consumer), p(producer, 20);
  p.join(); c.join();
  std::cout << "total " << total << '\n';
  Counter counter;
  std::vector<std::thread> workers;
  for (int i = 0; i < 4; i++) workers.push_back(std::thread(&Counter::add, &counter, 50));
  for (auto &w : workers) w.join();
  std::cout << "counter " << counter.value << '\n';
  int result = 0;
  { Joiner j(std::thread([&result] { std::this_thread::sleep_for(std::chrono::milliseconds(2)); result = 42; })); }
  std::cout << result << '\n';
  Base *b = new Derived; int out = 0;
  std::thread t([&] { out = b->run(5); }); t.join(); delete b;
  std::cout << out << '\n';
  std::function<int(int)> f = [](int v) { std::this_thread::yield(); return v * v; };
  std::cout << f(7) << '\n';
  flow();
  std::thread ft(flow); ft.join();
  std::once_flag once; for (int i = 0; i < 3; i++) std::call_once(once, [] { std::cout << "once\n"; });
  { std::unique_lock<std::mutex> lock(m); std::cout << (cv.wait_for(lock, std::chrono::milliseconds(5)) == std::cv_status::timeout) << '\n'; }
  std::cout << t.joinable() << (std::this_thread::get_id() == t.get_id()) << '\n';
  return 0;
}
