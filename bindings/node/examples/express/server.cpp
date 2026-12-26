#include "express.hpp"
#include <cstdio>
#include <string>

namespace http = node::http;

/** Asks the server for `path` and prints the answer, then calls `next`. */
void ask(int port, const std::string &path, const js::function<void()> &next) {
  std::string url = "http://127.0.0.1:" + std::to_string(port) + path;
  http::get(url, [next](http::IncomingMessage *response) {
    response->setEncoding("utf8");
    response->on("data", [response](js::value body) {
      printf("%d %s\n", response->statusCode(), body.to_string().c_str());
    });
    response->on("end", next);
  });
}

int main() {
  Application *app = express();
  app->use(middleware::json());

  app->get("/hello/:name", [](Request *request, Response *response) {
    response->send("hello " + request->params.get("name").to_string());
  });
  app->get("/sum", [](Request *request, Response *response) {
    js::object result;
    result.set("sum", request->query.get("a").to_int() + request->query.get("b").to_int());
    response->json(result);
  });

  static http::Server *server;
  server = app->listen(0, []() {
    int port = server->address()->port();
    ask(port, "/hello/Ada", [port]() {
      ask(port, "/sum?a=2&b=3", []() { server->close(); });
    });
  });
}
