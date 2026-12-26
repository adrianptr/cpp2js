'use strict';

var assert = require('assert');
var childProcess = require('child_process');
var fs = require('fs');
var os = require('os');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/dns>\n#include <node/readline>\n#include <node/zlib>\n#include <node/timers>\n' +
  '#include <node/process>\n#include <cstdio>\n' +
  'namespace dns = node::dns;\n' +
  'namespace rl = node::readline;\n' +
  'namespace z = node::zlib;\n' +
  'namespace t = node::timers;\n' +
  'int main() {\n' +
  '  node::buffer::Buffer *packed = z::gzipSync("hello hello hello");\n' +
  '  printf("%s %u\\n", z::gunzipSync(packed)->toString().c_str(), z::crc32("abc"));\n' +
  '  z::deflate("abc", [](js::value, node::buffer::Buffer *out) {\n' +
  '    z::inflate(out, [](js::value, node::buffer::Buffer *back) { printf("inflated %s\\n", back->toString().c_str()); });\n' +
  '  });\n' +
  '  dns::lookup("127.0.0.1", [](js::value, std::string address, int family) { printf("lookup %s %d\\n", address.c_str(), family); });\n' +
  '  dns::promises::lookup("127.0.0.1").done([](dns::LookupAddress *a) { printf("promised %s %d\\n", a->address().c_str(), a->family()); });\n' +
  '  dns::Resolver *resolver = new dns::Resolver();\n' +
  '  js::array<std::string> servers; servers.push_back("127.0.0.1");\n' +
  '  resolver->setServers(servers);\n' +
  '  printf("%s %s %d\\n", resolver->getServers()[0].c_str(), dns::NOTFOUND().c_str(), dns::ADDRCONFIG() > 0);\n' +
  '  rl::Interface *io = rl::createInterface(node::process::stdinStream(), node::process::stdoutStream());\n' +
  '  io->setPrompt("? ");\n' +
  '  printf("%s\\n", io->getPrompt().c_str());\n' +
  '  io->close();\n' +
  '  t::Timeout *never = t::setTimeout([]() { printf("never\\n"); }, 1);\n' +
  '  t::clearTimeout(never);\n' +
  '  t::setImmediate([]() { printf("immediate\\n"); });\n' +
  '  t::promises::setTimeout(5, "late").done([](js::value v) { printf("%s\\n", v.to_string().c_str()); });\n' +
  '  return 0;\n' +
  '}\n';

/** Compiles `program` and runs it in a Node.js process of its own; returns the lines it writes. */
function execute(program, target) {
  var out = support.build(program, { target: target, platform: 'node' });
  var dir;
  assert.ok(out.success, support.report(out));
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-'));
  try {
    fs.writeFileSync(path.join(dir, 'main.js'), out.files[0].contents);
    return childProcess.execFileSync(process.execPath, [path.join(dir, 'main.js')],
      { input: '', encoding: 'utf8', timeout: 30000 }).split('\n');
  } finally {
    fs.readdirSync(dir).forEach(function (f) { fs.unlinkSync(path.join(dir, f)); });
    fs.rmdirSync(dir);
  }
}

test('<node/dns>, <node/readline>, <node/zlib>, <node/timers>: the modules of Node.js, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var lines = execute(PROGRAM, target);
    ['hello hello hello ' + require('zlib').crc32('abc'), 'inflated abc', 'lookup 127.0.0.1 4', 'promised 127.0.0.1 4',
      '127.0.0.1 ENOTFOUND 1', '? ', 'immediate', 'late'].forEach(function (line) {
      assert.ok(lines.some(function (l) { return l.indexOf(line) >= 0; }), line + ' in ' + lines.join('|'));
    });
    assert.equal(lines.indexOf('never'), -1);
  });
});

test('<node/string_decoder>, <node/tty>, <node/dgram>, <node/tls>: the modules of Node.js, es5 and es6', function () {
  var program = '#include <node/string_decoder>\n#include <node/tty>\n#include <node/dgram>\n#include <node/tls>\n' +
    '#include <cstdio>\n' +
    'namespace sd = node::string_decoder;\nnamespace dg = node::dgram;\n' +
    'int main() {\n' +
    '  sd::StringDecoder *d = new sd::StringDecoder("utf8");\n' +
    '  printf("[%s][%s] %d %d\\n", d->write(node::buffer::Buffer::of(0xe2, 0x82)).c_str(), d->write(node::buffer::Buffer::of(0xac)).c_str(), d->lastTotal(), node::tty::isatty(0));\n' +
    '  dg::Socket *server = dg::createSocket("udp4", [](node::buffer::Buffer *m, dg::RemoteInfo *from) {\n' +
    '    printf("got %s %s %d\\n", m->toString().c_str(), from->address().c_str(), from->size());\n' +
    '    __js__("process.exit(0)");\n  });\n' +
    '  static dg::Socket *s;\n  s = server;\n' +
    '  server->bind(0, "127.0.0.1", []() { dg::createSocket("udp4")->send("ping", s->address()->port(), "127.0.0.1"); });\n' +
    '  printf("%d %s\\n", node::tls::getCiphers().size() > 0, node::tls::DEFAULT_ECDH_CURVE().c_str());\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var lines = execute(program, target);
    ['[][€] 0 0', '1 auto', 'got ping 127.0.0.1 4'].forEach(function (line) {
      assert.ok(lines.indexOf(line) >= 0, line + ' in ' + lines.join('|'));
    });
  });
});

test('<node/http2>, <node/worker_threads>, <node/cluster>, <node/vm>: the modules of Node.js, es5 and es6', function () {
  var vm = '#include <node/vm>\n#include <cstdio>\n' +
    'int main() {\n' +
    '  js::object context; context.set("a", 2);\n' +
    '  node::vm::Script *script = new node::vm::Script("a * 21");\n' +
    '  printf("%d %d %d\\n", node::vm::runInNewContext("a + 1", context).to_int(), script->runInNewContext(context).to_int(), node::vm::isContext(context));\n' +
    '  return 0;\n}\n';
  var threads = '#include <node/worker_threads>\n#include <node/process>\n#include <cstdio>\n' +
    'namespace wt = node::worker_threads;\n' +
    'int main() {\n' +
    '  if (!wt::isMainThread()) { wt::parentPort()->postMessage(wt::workerData().to_int() * 2); return 0; }\n' +
    '  js::object options; options.set("workerData", 21);\n' +
    '  wt::Worker *worker = new wt::Worker(node::process::argv()[1], options);\n' +
    '  worker->on("message", [](js::value v) { printf("worker said %d\\n", v.to_int()); });\n' +
    '  wt::MessageChannel *channel = new wt::MessageChannel();\n' +
    '  channel->port1()->postMessage("queued");\n' +
    '  printf("%s %d\\n", wt::receiveMessageOnPort(channel->port2())->message().to_string().c_str(), wt::parentPort() == nullptr);\n' +
    '  channel->port1()->close();\n' +
    '  return 0;\n}\n';
  var cluster = '#include <node/cluster>\n#include <cstdio>\n' +
    'namespace cl = node::cluster;\n' +
    'int main() {\n' +
    '  if (cl::isWorker()) {\n' +
    '    cl::worker()->send("ready", [](js::value) { cl::worker()->kill(); });\n' +
    '    return 0;\n  }\n' +
    '  cl::emitter()->on("exit", [](js::value) { printf("exited\\n"); });\n' +
    '  cl::Worker *worker = cl::fork();\n' +
    '  worker->on("message", [](js::value m) { printf("message %s\\n", m.to_string().c_str()); });\n' +
    '  printf("primary %d %d\\n", cl::isPrimary(), cl::worker() == nullptr);\n' +
    '  return 0;\n}\n';
  var http2 = '#include <node/http2>\n#include <cstdio>\n' +
    'namespace h2 = node::http2;\n' +
    'static h2::Http2Server *server;\nstatic h2::ClientHttp2Session *session;\n' +
    'int main() {\n' +
    '  server = h2::createServer([](h2::Http2ServerRequest *request, h2::Http2ServerResponse *response) {\n' +
    '    response->setStatusCode(201); response->end(js::value(request->url().c_str()));\n  });\n' +
    '  server->listen(0, []() {\n' +
    '    session = h2::connect("http://127.0.0.1:" + std::to_string(server->address()->port()));\n' +
    '    js::object headers; headers.set(":path", "/hello");\n' +
    '    h2::ClientHttp2Stream *stream = session->request(headers);\n' +
    '    stream->setEncoding("utf8");\n' +
    '    stream->on("response", [](js::value h) { printf("status %d\\n", h.get(":status").to_int()); });\n' +
    '    stream->on("data", [](js::value body) { printf("body %s\\n", body.to_string().c_str()); });\n' +
    '    stream->on("end", []() { session->close(); server->close(); });\n' +
    '  });\n' +
    '  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    [[vm, ['3 42 1']], [threads, ['queued 1', 'worker said 42']], [cluster, ['primary 1 1', 'message ready', 'exited']],
      [http2, ['status 201', 'body /hello']]].forEach(function (module) {
      var lines = execute(module[0], target);
      module[1].forEach(function (line) {
        assert.ok(lines.indexOf(line) >= 0, line + ' in ' + lines.join('|'));
      });
    });
  });
});

test('<node/assert>, <node/console>, <node/sqlite> and the other tools of Node.js run, es5 and es6', function () {
  var tools = '#include <node/assert>\n#include <node/console>\n#include <node/v8>\n#include <node/perf_hooks>\n' +
    '#include <node/async_hooks>\n#include <node/diagnostics_channel>\n#include <node/module>\n#include <node/sea>\n' +
    '#include <cstdio>\n' +
    'int main() {\n' +
    '  node::assert::strictEqual(2, 2);\n' +
    '  node::assert::throws([]() { node::assert::fail("boom"); });\n' +
    '  node::console::log("log", 1, "two");\n' +
    '  node::console::assertion(true, "never");\n' +
    '  printf("v8 %d\\n", node::v8::deserialize(node::v8::serialize(7)).to_int());\n' +
    '  node::perf_hooks::Histogram *h = node::perf_hooks::createHistogram();\n  h->record(5);\n' +
    '  printf("perf %d %d\\n", (int)h->count(), node::perf_hooks::performance()->now() > 0);\n' +
    '  node::async_hooks::AsyncLocalStorage *store = new node::async_hooks::AsyncLocalStorage();\n' +
    '  store->run(42, [store]() { printf("store %d\\n", store->getStore().to_int()); });\n' +
    '  node::diagnostics_channel::Channel *c = node::diagnostics_channel::channel("c");\n' +
    '  c->subscribe([](js::value m, js::value) { printf("published %d\\n", m.to_int()); });\n  c->publish(3);\n' +
    '  printf("module %d %d\\n", node::module::isBuiltin("fs"), node::sea::isSea());\n' +
    '  return 0;\n}\n';
  var database = '#include <node/sqlite>\n#include <cstdio>\n' +
    'int main() {\n' +
    '  node::sqlite::DatabaseSync *db = new node::sqlite::DatabaseSync(":memory:");\n' +
    '  db->exec("create table t (n integer)");\n' +
    '  node::sqlite::StatementSync *insert = db->prepare("insert into t values (?)");\n' +
    '  insert->run(4);\n  node::sqlite::RunResult *r = insert->run(5);\n' +
    '  js::value row = db->prepare("select sum(n) as total from t")->get();\n' +
    '  printf("sqlite %d %d\\n", row.get("total").to_int(), (int)r->changes());\n' +
    '  db->close();\n  return 0;\n}\n';
  var tests = '#include <node/test>\n#include <node/assert>\n#include <cstdio>\n' +
    'int main() {\n  node::test::test("adds", []() { node::assert::equal(1 + 1, 2); printf("ran\\n"); });\n  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    [[tools, ['log 1 two', 'v8 7', 'perf 1 1', 'store 42', 'published 3', 'module 1 0']], [database, ['sqlite 9 1']],
      [tests, ['ran']]].forEach(function (module) {
      var lines = execute(module[0], target);
      module[1].forEach(function (line) {
        assert.ok(lines.indexOf(line) >= 0, line + ' in ' + lines.join('|'));
      });
    });
  });
});
