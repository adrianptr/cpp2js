'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/https>\n#include <cstdio>\n' +
  'namespace net = node::net;\n' +
  'namespace http = node::http;\n' +
  'http::Server *server = new http::Server();\n' +
  'net::Server *echo = new net::Server();\n' +
  'void runEcho() {\n' +
  '  echo = net::createServer([](net::Socket *s) { s->pipe(s); });\n' +
  '  echo->listen(0, "127.0.0.1", []() {\n' +
  '    net::Socket *c = net::connect(echo->address()->port(), "127.0.0.1");\n' +
  '    c->setEncoding("utf8");\n' +
  '    c->on("data", [c](js::value d) mutable {\n' +
  '      printf("echo %s %s\\n", d.to_string().c_str(), c->remoteAddress().c_str()); c->end(); echo->close(); });\n' +
  '    c->write("ping");\n' +
  '  });\n' +
  '}\n' +
  'int main() {\n' +
  '  net::BlockList *list = new net::BlockList(); list->addSubnet("10.0.0.0", 8);\n' +
  '  printf("%d %d %d\\n", net::isIP("::1"), net::isIPv4("x"), list->check("10.1.2.3"));\n' +
  '  printf("%d %s %d\\n", http::methods().size() > 5, http::statusCodes().get("404").to_string().c_str(), http::globalAgent()->keepAlive());\n' +
  '  server = http::createServer([](http::IncomingMessage *req, http::ServerResponse *res) {\n' +
  '    js::object headers; headers.set("x-test", "yes");\n' +
  '    res->writeHead(201, headers);\n' +
  '    res->end(js::value(req->method() + " " + req->url() + " " + req->headers().get("x-in").to_string()));\n' +
  '  });\n' +
  '  server->listen(0, []() {\n' +
  '    js::object headers; headers.set("x-in", "here");\n' +
  '    js::object options; options.set("port", server->address()->port()); options.set("path", "/a?b=1");\n' +
  '    options.set("headers", headers); options.set("method", "POST");\n' +
  '    http::ClientRequest *r = http::request(options, [](http::IncomingMessage *res) {\n' +
  '      printf("%d %s\\n", res->statusCode(), res->headers().get("x-test").to_string().c_str());\n' +
  '      node::stream::consumers::text(res).done([](std::string body) {\n' +
  '        printf("%s\\n", body.c_str()); server->close(); runEcho();\n' +
  '      });\n' +
  '    });\n' +
  '    printf("%s %d\\n", r->path().c_str(), r->headersSent());\n' +
  '    r->end();\n' +
  '  });\n' +
  '  return 0;\n' +
  '}\n';

test('<node/net>, <node/http>: an HTTP exchange and a TCP echo, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var run;
    assert.ok(result.success, support.report(result));
    run = require('child_process').spawnSync(process.execPath, ['-e', result.files[0].contents],
      { encoding: 'utf8', timeout: 20000 });
    assert.equal(run.stderr, '', target);
    assert.equal(run.stdout, '6 0 1\n1 Not Found 1\n/a?b=1 0\n201 yes\nPOST /a?b=1 here\necho ping 127.0.0.1\n');
  });
});
