# Threads

Two workers take jobs from a queue with `std::thread`, `std::mutex` and `std::condition_variable`.

## C++

```cpp
#include <condition_variable>
#include <cstdio>
#include <mutex>
#include <queue>
#include <thread>
#include <vector>

std::mutex lock;
std::condition_variable ready;
std::queue<int> jobs;
bool done = false;

void worker(int id, int &sum) {
  for (;;) {
    std::unique_lock<std::mutex> held(lock);
    ready.wait(held, [] { return !jobs.empty() || done; });
    if (jobs.empty()) return;
    int job = jobs.front();
    jobs.pop();
    held.unlock();
    sum += job * job;
    std::printf("worker %d took job %d\n", id, job);
    std::this_thread::yield();
  }
}

int main() {
  int sums[2] = {0, 0};
  std::vector<std::thread> pool;
  for (int i = 0; i < 2; ++i) pool.emplace_back(worker, i, std::ref(sums[i]));
  for (int job = 1; job <= 6; ++job) {
    std::lock_guard<std::mutex> held(lock);
    jobs.push(job);
    ready.notify_one();
  }
  {
    std::lock_guard<std::mutex> held(lock);
    done = true;
  }
  ready.notify_all();
  for (auto &t : pool) t.join();
  std::printf("total %d\n", sums[0] + sums[1]);
}
```

## Command

```sh
cpp2js threads.cpp --platform node --target es6 --embed-std -o threads.js
```

## Generated JavaScript (excerpt)

```js
  function* worker(id, sum) {
    for (;;) {
      let held = yield* $co(new std.unique_lock$$std_mutex().$init$std_mutex_ref(lock));
      try {
        yield* $co(ready.wait$$std_unique_lock_std_mutex$lambda_at_threads_cpp_16_22$std_unique_lock_std_mutex_ref$lambda_at_threads_cpp_16_22(held, function* () {
          return !(yield* $co(jobs.empty())) || done;
        }));
        if (yield* $co(jobs.empty())) {
          return;
        }
        let job = yield* $co((yield* $co(jobs.front$void())).get());
        yield* $co(jobs.pop());
        yield* $co(held.unlock());
        yield* $co(sum.set(((yield* $co(sum.get())) + Math.imul(job, job)) | 0));
        yield* $co(std.printf(new $Ptr('worker %d took job %d\n', 0), id, job));
        yield* $co(std.this_thread.yield$());
      } finally {
        yield* $co(held.$dtor());
      }
    }
  }
```

```js
  function* main() {
    let sums = [0, 0];
    let pool = yield* $co(new std.vector$$std_thread().$init$void());
    try {
      for (let i = [0]; i[0] < 2; i[0] = (i[0] + 1) | 0) {
        yield* $co(pool.emplace_back$$fn_void_of_int_int_ref_ref$int_ref$std_reference_wrapper_int(worker, new $Ptr(i, 0), yield* $co(std.ref$$int(new $Ptr(sums, i[0])))));
      }
      for (let job = [1]; job[0] <= 6; job[0] = (job[0] + 1) | 0) {
        let held = yield* $co(new std.lock_guard$$std_mutex().$init$std_mutex_ref(lock));
        try {
          yield* $co(jobs.push(new $Ptr(job, 0)));
          yield* $co(ready.notify_one());
        } finally {
          yield* $co(held.$dtor());
        }
      }
      {
        let held$1 = yield* $co(new std.lock_guard$$std_mutex().$init$std_mutex_ref(lock));
        try {
          done = true;
        } finally {
          yield* $co(held$1.$dtor());
        }
      }
      yield* $co(ready.notify_all());
      {
        let __range = pool;
        let __begin = yield* $co(__range.begin$void());
        let __end = yield* $co(__range.end$void());
        for (; !(yield* $co(__begin.eq(__end))); __begin = yield* $co(__begin.add(1))) {
          let t = yield* $co(__begin.get());
          yield* $co(t.join());
        }
      }
      yield* $co(std.printf(new $Ptr('total %d\n', 0), (sums[0] + sums[1]) | 0));
    } finally {
      yield* $co(pool.$dtor());
    }
  }
```

## Output

```text
worker 0 took job 1
worker 1 took job 2
worker 0 took job 3
worker 1 took job 4
worker 0 took job 5
worker 1 took job 6
total 91
```

## What changes in translation

- Threads are cooperative: they run on the single JavaScript flow and give it up only when they block (`join`, a mutex, a condition variable, `yield`, a sleep).
- In a program that starts threads, the functions become generators (state machines on ES5) and calls go through `yield* $co(...)`.
- Threads need `--embed-std`.
- The turns are deterministic, so every run prints the same lines; a native build may assign the jobs differently.
