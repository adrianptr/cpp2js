// The part of Express this example uses, declared for cpp2js. A third-party library needs no more than
// this: the names of JavaScript, with C++ types.
#pragma once
#include <node/http>
#include <js>

extern "JS" {

class Request : public js::reference {
 public:
  js::object params;
  js::object query;
  js::value body;
};

class Response : public js::reference {
 public:
  Response *status(int code);
  void send(const std::string &text);
  void json(const js::value &value);
};

class Application : public js::reference {
 public:
  void use(const js::value &middleware);
  void get(const std::string &path, const js::function<void(Request *, Response *)> &handler);
  void post(const std::string &path, const js::function<void(Request *, Response *)> &handler);
  node::http::Server *listen(int port, const js::function<void()> &ready);
};

// `require("express")` is itself a function, which creates an application.
[[js::module("express")]] Application *express();

// The other exports of the module.
namespace [[js::module("express")]] middleware {
  js::value json();
}

}
