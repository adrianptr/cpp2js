'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/querystring>\n#include <node/url>\n#include <node/util>\n#include <node/process>\n' +
  'namespace qs = node::querystring;\n' +
  'namespace url = node::url;\n' +
  'namespace util = node::util;\n' +
  'std::string out;\n' +
  'void add(const std::string &s) { out += s + "|"; }\n' +
  'int main() {\n' +
  '  js::object q = qs::parse("a=1&b=x%20y&a=2");\n' +
  '  add(qs::stringify(q)); add(qs::escape("a b&")); add(qs::encode(q, ";", ":"));\n' +
  '  url::URL *u = new url::URL("/p/q?x=1#top", "http://user@host:81");\n' +
  '  add(u->href()); add(u->pathName() + " " + u->port() + " " + u->origin() + " " + u->searchParams()->get("x"));\n' +
  '  u->setPathName("/z"); u->searchParams()->append("y", "2"); u->searchParams()->remove("x");\n' +
  '  add(u->toString()); add(std::to_string(u->searchParams()->size()) + std::to_string(url::URL::canParse("nope")));\n' +
  '  add(std::to_string(url::URL::parse("nope")->is_null()));\n' +
  '  u->searchParams()->forEach([](std::string v, std::string k) { add(k + "=" + v); });\n' +
  '  url::Url *old = url::parse("http://h.com/a/b?c=1");\n' +
  '  add(old->pathName() + old->search() + old->hash()); add(url::resolve("/a/b", "c")); add(url::format(old));\n' +
  '  add(url::fileURLToPath(url::pathToFileURL("/tmp/f")));\n' +
  '  url::URLPattern *pattern = new url::URLPattern("http://h.com/:id");\n' +
  '  add(std::to_string(pattern->test("http://h.com/7")) + pattern->pathName());\n' +
  '  add(util::format("%s-%d", "n", 4)); add(util::inspect(q.get("a")));\n' +
  '  add(std::to_string(util::types::isDate(q)) + std::to_string(util::isArray(q.get("a"))));\n' +
  '  util::TextEncoder *encoder = new util::TextEncoder(); util::TextDecoder *decoder = new util::TextDecoder();\n' +
  '  add(decoder->decode(encoder->encode("hi")) + " " + decoder->encoding());\n' +
  '  util::MIMEType *mime = new util::MIMEType("text/html;charset=utf-8");\n' +
  '  add(mime->essence() + " " + mime->params()->get("charset")); mime->setSubType("css"); add(mime->toString());\n' +
  '  add(util::getSystemErrorName(-2));'+
  '  util::EncodeResult *written = encoder->encodeInto("ab", js::value::global("Uint8Array").construct(8));'+
  '  url::HttpOptions *http = url::urlToHttpOptions(u);'+
  '  add(std::to_string(written->written()) + " " + http->hostName() + " " + std::to_string(http->port()) + " " + std::to_string(util::getCallSites().size() > 0));'+
  ' add(util::stripVTControlCharacters(util::styleText("red", "r")));\n' +
  '  node::process::write(out.c_str());\n' +
  '  return 0;\n' +
  '}\n';

test('<node/querystring>, <node/url>, <node/util>: the values are those of Node.js, es5 and es6', function () {
  var expected = ['a=1&a=2&b=x%20y', 'a%20b%26', 'a:1;a:2;b:x%20y', 'http://user@host:81/p/q?x=1#top',
    '/p/q 81 http://host:81 1', 'http://user@host:81/z?y=2#top', '10', '1', 'y=2', '/a/b?c=1', '/a/c',
    'http://h.com/a/b?c=1', '/tmp/f', '1/:id', 'n-4', "[ '1', '2' ]", '01', 'hi utf-8', 'text/html utf-8',
    'text/css;charset=utf-8', 'ENOENT', '2 host 81 1', 'r', ''].join('|');
  ['es5', 'es6'].forEach(function (target) {
    var out = [];
    support.run(PROGRAM, { target: target, platform: 'node' }, { require: require,
      process: { exitCode: undefined, stdout: { write: function (s) { out.push(s); } } } });
    assert.equal(out.join(''), expected);
  });
});
