#include <node/os>
#include <node/v8>
#include <node/http2>
#include <cstdio>

namespace v8 = node::v8;
namespace http2 = node::http2;

int main() {
  v8::HeapInfo *heap = v8::getHeapStatistics();
  printf("heap in use: %s\n", heap->usedHeapSize() < heap->heapSizeLimit() ? "below the limit" : "full");

  js::array<v8::HeapSpaceInfo *> spaces = v8::getHeapSpaceStatistics();
  printf("spaces: %s\n", spaces.size() > 0 ? spaces[0]->spaceName().c_str() : "none");

  node::os::UserInfo *user = node::os::userInfo();
  printf("has a home directory: %d\n", !user->homedir().empty());

  http2::Settings *settings = http2::getDefaultSettings();
  settings->setMaxFrameSize(32768);
  http2::Settings *copy = http2::getUnpackedSettings(http2::getPackedSettings(settings));
  printf("frame size: %d\n", (int)copy->maxFrameSize());
}
