#include <memory>
#include <vector>
#include <iostream>
struct T { int v; static int live; T(int x) : v(x) { ++live; } ~T() { --live; } };
int T::live = 0;
struct Node { std::shared_ptr<Node> next; std::weak_ptr<Node> back; int id; Node(int i) : id(i) { ++T::live; } ~Node() { --T::live; } };
std::unique_ptr<T> make(int x) { return std::unique_ptr<T>(new T(x)); }
int main() {
  {
    std::unique_ptr<T> a = make(5);
    std::unique_ptr<T> b = std::move(a);
    std::cout << (a ? 1 : 0) << (b ? 1 : 0) << b->v << T::live << std::endl;
    std::vector<std::unique_ptr<T> > v; v.push_back(make(1)); v.push_back(std::make_unique<T>(2));
    std::cout << v[0]->v + v[1]->v << T::live << std::endl;
    b.reset(); std::cout << T::live << std::endl;
  }
  std::cout << T::live << std::endl;
  {
    std::shared_ptr<T> s = std::make_shared<T>(7);
    std::shared_ptr<T> s2 = s;
    std::cout << s.use_count() << s2->v << T::live;
    s.reset(); std::cout << s2.use_count() << T::live;
    std::weak_ptr<T> w = s2; std::cout << w.expired() << w.lock()->v;
    s2.reset(); std::cout << w.expired() << T::live << std::endl;
  }
  {
    std::shared_ptr<Node> n1 = std::make_shared<Node>(1), n2 = std::make_shared<Node>(2);
    n1->next = n2; n2->back = n1;
    std::cout << n2.use_count() << n1.use_count() << n2->back.lock()->id << T::live << std::endl;
  }
  std::cout << T::live << std::endl;
  return 0;
}
