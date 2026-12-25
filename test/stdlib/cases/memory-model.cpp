#include <cstdio>
#include <cstring>
#include <cstdlib>
struct P { int x, y; };
struct Q { P p[3]; int n; char name[8]; double d; };
struct Node { int v; Node *next; };
union U { int i; unsigned char b[4]; };
void swap_ref(int &a, int &b) { int t = a; a = b; b = t; }
void inc_ptr(int *p) { ++*p; }
void set_pp(int **pp, int *q) { *pp = q; }
int sum(const int *a, int n) { int s = 0; for (const int *e = a + n; a != e; ++a) s += *a; return s; }
int &pick(int *a, int i) { return a[i]; }
P make(int x) { P p = {x, x * 2}; return p; }
int main() {
  int a[6] = {1, 2, 3, 4, 5, 6};
  int *p = a + 1, *q = &a[4];
  printf("%d %d %d %ld %d %d\n", *p, *q, p[2], (long)(q - p), p < q, p == &a[1]);
  p += 2; q -= 1; --p; ++q; printf("%d %d %d\n", *p, *q, q[-2]);
  swap_ref(a[0], a[5]); inc_ptr(&a[2]); inc_ptr(p); pick(a, 3) = 40; pick(a, 1) += 5;
  printf("%d %d %d %d %d %d sum%d\n", a[0], a[1], a[2], a[3], a[4], a[5], sum(a, 6));
  int x = 10, y = 20, *px = &x, *py = &y, **ppx = &px;
  **ppx = 11; set_pp(ppx, py); *px += 1; printf("%d %d %d\n", x, y, **ppx);
  int &rx = x; int &ry = *py; rx++; ry--; swap_ref(rx, ry); printf("%d %d\n", x, y);
  Q q1; memset(&q1, 0, sizeof q1); q1.p[1].x = 7; q1.p[2] = make(5); q1.n = 3; strcpy(q1.name, "abc"); q1.d = 2.5;
  Q *pq = &q1; P *pp = pq->p; pp[0].y = 9; (pp + 1)->y = 8; P &r2 = pq->p[2]; r2.x++;
  printf("%d %d %d %d %d %d %s %g\n", pp[0].x, pp[0].y, pp[1].x, pp[1].y, pp[2].x, pp[2].y, pq->name, pq->d);
  Q q2 = q1; q2.p[0].x = 100; q2.name[0] = 'z'; printf("%d %d %s %s\n", q1.p[0].x, q2.p[0].x, q1.name, q2.name);
  Node *head = 0; for (int i = 0; i < 5; i++) { Node *n = new Node; n->v = i * i; n->next = head; head = n; }
  int total = 0; for (Node *n = head; n; n = n->next) total = total * 3 + n->v; printf("list %d\n", total);
  Node **link = &head; while (*link && (*link)->v != 4) link = &(*link)->next; Node *dead = *link; *link = dead->next; delete dead;
  total = 0; while (head) { Node *n = head; head = head->next; total = total * 3 + n->v; delete n; } printf("list2 %d\n", total);
  int *dyn = new int[5]; for (int i = 0; i < 5; i++) dyn[i] = i * 3; int *d2 = dyn + 2; printf("%d %d %ld\n", d2[1], *(d2 - 1), (long)(&dyn[4] - d2)); delete[] dyn;
  P *arr = new P[3]; for (int i = 0; i < 3; i++) { arr[i].x = i; arr[i].y = i * 10; } P *e = arr + 2; printf("%d %d %d\n", e->y, (e - 1)->x, (int)(e - arr)); delete[] arr;
  char buf[16]; strcpy(buf, "hello"); char *c = buf; while (*c) { *c = *c - 32; ++c; } printf("%s %d %c\n", buf, (int)strlen(buf), buf[1]);
  const char *s = "pointer"; int cnt = 0; for (; *s; s++) if (*s == 'e') cnt++; printf("%d\n", cnt);
  int m[3][4]; for (int i = 0; i < 3; i++) for (int j = 0; j < 4; j++) m[i][j] = i * 10 + j; int (*row)[4] = m + 1; int *flat = &m[1][0];
  printf("%d %d %d %d\n", row[0][2], (*(row + 1))[3], flat[1], *(flat + 3));
  U u; u.i = 0x01020304; printf("%d %d\n", u.b[0], u.b[3]);
  void *vp = &x; int *back = (int *)vp; *back = 99; printf("%d\n", x);
  P pa[2] = {{1, 2}, {3, 4}}; P *pap = &pa[1]; pap->x += 10; P cp = *pap; cp.y = 0; printf("%d %d %d %d\n", pa[1].x, pa[1].y, cp.x, cp.y);
  int *np = 0; printf("%d %d\n", np == 0, !np); np = &x; printf("%d\n", np != 0);
  int (*fp)(const int *, int) = sum; printf("%d\n", fp(a, 3));
  int *pa2[3] = {&a[0], &a[2], &a[4]}; int **pp2 = pa2 + 1; printf("%d %d %d\n", **pp2, *pp2[1], *pa2[0]);
  return 0;
}
