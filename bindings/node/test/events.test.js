'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/process>\n#include <cstdio>\n' +
  'namespace ev = node::events;\n' +
  'namespace pr = node::process;\n' +
  'int main() {\n' +
  '  ev::EventEmitter *e = new ev::EventEmitter();\n' +
  '  int total = 0;\n' +
  '  js::function<void(js::value)> add([&total](js::value n) { total += n.to_int(); });\n' +
  '  e->on("n", add)->once("n", [&total](js::value n) { total += 100 * n.to_int(); });\n' +
  '  e->prependListener("n", [] { printf("first "); });\n' +
  '  e->on("two", [](js::value a, js::value b) { printf("%s-%s ", a.to_string().c_str(), b.to_string().c_str()); });\n' +
  '  e->emit("n", 1); e->emit("n", 2); e->off("n", add); e->emit("n", 3);\n' +
  '  e->emit("two", "a", "b");\n' +
  '  printf("%d %d %d %d\\n", total, e->listenerCount("n"), e->eventNames().size(), e->emit("none"));\n' +
  '  pr::setEnv("CPP2JS_X", "1"); printf("%s %d ", pr::env("CPP2JS_X").c_str(), pr::hasEnv("CPP2JS_X"));\n' +
  '  pr::unsetEnv("CPP2JS_X"); printf("%d\\n", pr::hasEnv("CPP2JS_X"));\n' +
  '  printf("%d %d %d %s\\n", pr::memoryUsage()->rss() > 0, pr::cpuUsage().user() >= 0, (int)pr::hrtime().size(), pr::versions("node").c_str());\n' +
  '  printf("%d %d\\n", pr::hasPermission("fs.read"), pr::report()->compact());\n' +
  '  pr::on("custom", [](js::value v) { printf("process %d\\n", v.to_int()); });\n' +
  '  pr::emitter()->emit("custom", 5);\n' +
  '  pr::nextTick([] { printf("tick\\n"); });\n' +
  '  return 0;\n' +
  '}\n';

test('<node/events>, <node/process>: listeners of different arities, environment and resources', function () {
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var run;
    assert.ok(result.success, support.report(result));
    run = require('child_process').spawnSync(process.execPath, ['-e', result.files[0].contents],
      { encoding: 'utf8' });
    assert.equal(run.stderr, '');
    assert.equal(run.stdout, 'first first first a-b 103 1 2 0\n1 1 0\n1 1 2 ' + process.versions.node +
      '\n1 0\nprocess 5\ntick\n');
  });
});

test('<node/events>, <node/stream>: C++ classes extend the classes of Node.js (D-141)', function () {
  var program = '#include <node/events>\n#include <node/stream>\n#include <cstdio>\n' +
    'class Counter : public node::events::EventEmitter {\n public:\n  int n = 0;\n' +
    '  void add() { n++; emit("add", n); }\n};\n' +
    'class Sink : public node::stream::Writable {\n public:\n  int chunks = 0;\n' +
    '  void _write(const js::value &chunk, const js::value &, const js::function<void()> &done) {\n' +
    '    chunks++; printf("chunk %s\\n", chunk.call("toString").to_string().c_str()); done(); }\n};\n' +
    'int main() {\n  Counter *c = new Counter;\n' +
    '  c->on("add", [](js::value v) { printf("added %d\\n", v.to_int()); });\n  c->add(); c->add();\n' +
    '  Sink *s = new Sink();\n  s->write("hi", "utf8"); s->write("yo", "utf8");\n' +
    '  printf("%d %d\\n", s->chunks, c->listenerCount("add"));\n  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var written = '';
    support.run(program, { target: target, platform: 'node' }, { require: require, Object: Object, Reflect: Reflect,
      process: { exitCode: undefined, stdout: { write: function (t) { written += t; } } } });
    assert.equal(written, 'added 1\nadded 2\nchunk hi\nchunk yo\n2 1\n');
  });
});
