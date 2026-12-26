#include <electron/renderer>

int main() {
  js::value terms = js::value::object();
  terms.set("a", 2);
  terms.set("b", 3);
  electron::ipcRenderer()->invoke("sum", terms).done([](js::value sum) {
    electron::ipcRenderer()->send("report", sum);
  });
}
