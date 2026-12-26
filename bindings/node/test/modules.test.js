'use strict';

var assert = require('assert');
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

test('<node/dns>, <node/readline>, <node/zlib>, <node/timers>: the modules of Node.js, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var path = require('path');
    var fs = require('fs');
    var os = require('os');
    var out = support.build(PROGRAM, { target: target, platform: 'node' });
    var dir;
    var lines;
    assert.ok(out.success, support.report(out));
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-'));
    try {
      fs.writeFileSync(path.join(dir, 'main.js'), out.files[0].contents);
      lines = require('child_process').execFileSync(process.execPath, [path.join(dir, 'main.js')],
        { input: '', encoding: 'utf8' }).split('\n');
    } finally {
      fs.readdirSync(dir).forEach(function (f) { fs.unlinkSync(path.join(dir, f)); });
      fs.rmdirSync(dir);
    }
    ['hello hello hello ' + require('zlib').crc32('abc'), 'inflated abc', 'lookup 127.0.0.1 4', 'promised 127.0.0.1 4',
      '127.0.0.1 ENOTFOUND 1', '? ', 'immediate', 'late'].forEach(function (line) {
      assert.ok(lines.some(function (l) { return l.indexOf(line) >= 0; }), line + ' in ' + lines.join('|'));
    });
    assert.equal(lines.indexOf('never'), -1);
  });
});
