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
