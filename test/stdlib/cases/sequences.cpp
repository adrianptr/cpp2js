#include <array>
#include <deque>
#include <list>
#include <stack>
#include <queue>
#include <vector>
#include <iostream>
#include <algorithm>
#include <functional>
int main() {
  std::array<int, 5> a = {{5, 3, 1, 4, 2}};
  std::sort(a.begin(), a.end());
  for (size_t i = 0; i < a.size(); ++i) std::cout << a[i];
  std::cout << ' ' << a.front() << a.back() << std::endl;
  std::deque<int> d; d.push_back(2); d.push_back(3); d.push_front(1); d.push_front(0); d.pop_back();
  for (std::deque<int>::iterator it = d.begin(); it != d.end(); ++it) std::cout << *it;
  std::cout << ' ' << d.size() << d.front() << d.back() << std::endl;
  std::list<int> l; for (int i = 0; i < 6; ++i) l.push_back(i * 3 % 5);
  l.push_front(9); l.sort(); l.unique(); l.reverse();
  for (std::list<int>::iterator it = l.begin(); it != l.end(); ++it) std::cout << *it << ',';
  l.remove(3);
  std::cout << l.size() << l.front() << l.back() << std::endl;
  for (std::list<int>::reverse_iterator it = l.rbegin(); it != l.rend(); ++it) std::cout << *it;
  std::cout << std::endl;
  std::stack<int> s; s.push(1); s.push(2); s.push(3); std::cout << s.top(); s.pop(); std::cout << s.top() << s.size() << std::endl;
  std::queue<int> q; q.push(1); q.push(2); q.push(3); q.pop(); std::cout << q.front() << q.back() << q.size() << std::endl;
  std::priority_queue<int> pq; int vals[] = {5, 1, 8, 3, 9, 2};
  for (int i = 0; i < 6; ++i) pq.push(vals[i]);
  while (!pq.empty()) { std::cout << pq.top(); pq.pop(); }
  std::cout << std::endl;
  std::priority_queue<int, std::vector<int>, std::greater<int> > mn; for (int i = 0; i < 6; ++i) mn.push(vals[i]);
  while (!mn.empty()) { std::cout << mn.top(); mn.pop(); }
  std::cout << std::endl;
  return 0;
}
