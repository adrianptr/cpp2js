#include <node/fs>
#include <node/path>
#include <node/os>
#include <cstdio>

namespace fs = node::fs;
namespace path = node::path;

int main() {
  std::string dir = fs::mkdtempSync(path::join(node::os::tmpdir(), "demo-"));
  std::string file = path::join(dir, "notes.txt");
  fs::writeFileSync(file, "first line\n");
  fs::appendFileSync(file, "second line\n");

  printf("%s", fs::readFileSync(file).c_str());
  printf("%s, %d bytes\n", path::basename(file).c_str(), (int)fs::statSync(file)->size());

  fs::promises::readFile(file).done([dir](std::string text) {
    printf("read again: %d characters\n", (int)text.size());
    js::object options;
    options.set("recursive", true);
    fs::rmSync(dir, options);
  });
  printf("waiting\n");
}
