'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/buffer>\n#include <node/stream>\n#include <cstdio>\n' +
  'namespace buf = node::buffer;\n' +
  'namespace st = node::stream;\n' +
  'st::Writable *sink() {\n' +
  '  js::object options;\n' +
  '  options.set("write", js::function<void(js::value, js::value, js::value)>(\n' +
  '    [](js::value chunk, js::value, js::value done) { printf("chunk %s\\n", chunk.call("toString").to_string().c_str()); done(); }));\n' +
  '  return new st::Writable(options);\n' +
  '}\n' +
  'int main() {\n' +
  '  buf::Buffer *b = buf::Buffer::from("hello");\n' +
  '  printf("%d %d %s %s\\n", b->length(), b->at(0), b->toString("hex").c_str(), b->subarray(1, 3)->toString().c_str());\n' +
  '  buf::Buffer *n = buf::Buffer::alloc(8);\n' +
  '  n->writeUInt32LE(4000000000u); n->writeInt16BE(-2, 4); n->setAt(6, 255);\n' +
  '  printf("%u %d %d %d\\n", n->readUInt32LE(), n->readInt16BE(4), n->at(6), n->at(-1));\n' +
  '  js::array<buf::Buffer *> list; list.push_back(buf::Buffer::of(65, 66)); list.push_back(b);\n' +
  '  printf("%s %d %d %d\\n", buf::Buffer::concat(list)->toString().c_str(), buf::Buffer::compare(b, b),\n' +
  '    buf::Buffer::isBuffer(b), b->indexOf("l"));\n' +
  '  printf("%s %d %d\\n", buf::btoa("hi").c_str(), buf::Buffer::poolSize() > 0, buf::constants()->maxStringLength() > 0);\n' +
  '  buf::Blob *blob = new buf::Blob(js::array<js::value>(b->call("toString").call("split", "")));\n' +
  '  printf("%d\\n", blob->size());\n' +
  '  js::object options;\n' +
  '  options.set("transform", js::function<void(js::value, js::value, js::value)>(\n' +
  '    [](js::value chunk, js::value, js::value done) { done(js::value(), chunk.call("toString").call("toUpperCase")); }));\n' +
  '  st::Transform *upper = new st::Transform(options);\n' +
  '  js::array<js::value> words; words.push_back("a"); words.push_back("b");\n' +
  '  st::Readable *source = st::Readable::from(words);\n' +
  '  printf("%d %d\\n", st::isReadable(source), upper->writableLength());\n' +
  '  st::consumers::text(source->pipe(upper)).done([](std::string text) {\n' +
  '    printf("piped %s\\n", text.c_str());\n' +
  '    js::array<js::value> numbers; numbers.push_back(1); numbers.push_back(2); numbers.push_back(3);\n' +
  '    st::Readable::from(numbers)->map([](js::value x) { return js::value(x.to_int() * 10); })->toArray()\n' +
  '      .done([](js::array<js::value> all) { printf("%s\\n", all.join(",").c_str()); });\n' +
  '  });\n' +
  '  st::promises::pipeline(st::Readable::from(words), sink()).done([](js::value) { printf("written\\n"); });\n' +
  '  return 0;\n' +
  '}\n';

test('<node/buffer>, <node/stream>: bytes, a transform and the operators, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var run;
    assert.ok(result.success, support.report(result));
    run = require('child_process').spawnSync(process.execPath, ['-e', result.files[0].contents],
      { encoding: 'utf8' });
    assert.equal(run.stderr, '', target);
    // The two pipelines run at the same time: their lines come in an order Node.js chooses.
    assert.deepEqual(run.stdout.split('\n').sort(), ['', '1 0', '10,20,30', '4000000000 -2 255 0', '5',
      '5 104 68656c6c6f el', 'ABhello 0 1 2', 'aGk= 1 1', 'chunk a', 'chunk b', 'piped AB', 'written']);
  });
});
