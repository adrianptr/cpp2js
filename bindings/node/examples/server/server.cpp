#include <node/http>
#include <cstdio>
#include <string>

namespace http = node::http;

int main() {
  http::Server *server = http::createServer([](http::IncomingMessage *request, http::ServerResponse *response) {
    response->setHeader("Content-Type", "text/plain");
    response->end("you asked for " + request->url());
  });

  server->listen(0, [server]() {
    int port = server->address()->port();
    std::string url = "http://127.0.0.1:" + std::to_string(port) + "/hello";
    http::get(url, [server](http::IncomingMessage *response) {
      printf("status %d\n", response->statusCode());
      response->setEncoding("utf8");
      response->on("data", [](js::value chunk) { printf("%s\n", chunk.to_string().c_str()); });
      response->on("end", [server]() { server->close(); });
    });
  });
}
