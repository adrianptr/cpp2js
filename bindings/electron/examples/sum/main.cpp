#include <electron/main>
#include <node/path>
#include <cstdio>

int main() {
  electron::app()->whenReady().done([](js::value) {
    electron::ipcMain()->handle("sum", [](electron::IpcMainInvokeEvent *event, js::value terms) {
      return js::value(terms.get("a").to_int() + terms.get("b").to_int());
    });
    electron::ipcMain()->on("report", [](electron::IpcMainEvent *event, js::value sum) {
      printf("the sum is %d\n", sum.to_int());
      electron::app()->quit();
    });

    js::object preferences;
    preferences.set("preload", node::path::join(electron::app()->getAppPath(), "preload.js"));
    js::object options;
    options.set("width", 800);
    options.set("height", 600);
    options.set("webPreferences", preferences);
    electron::BrowserWindow *window = new electron::BrowserWindow(options);

    electron::Rectangle *bounds = window->getBounds();
    printf("window %d x %d\n", bounds->width(), bounds->height());
    window->loadFile("index.html");
  });
}
