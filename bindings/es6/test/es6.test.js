'use strict';

var assert = require('assert');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <es6>\n' +
  'int main() {\n' +
  '  es6::Element *e = es6::document()->getElementById("box");\n' +
  '  e->classList()->add("on");\n' +
  '  es6::console()->log(e->classList()->contains("on"), e->matches(".on"), e->closest("p")->id());\n' +
  '  es6::window()->fetch("/data").then([](es6::Response *r) { return r->text(); })' +
  '.done([](js::value v) { es6::console()->log("got", v.to_string()); })' +
  '.fail([](js::value err) { es6::console()->log("failed"); });\n' +
  '  js::promise<int>::resolve(41).done([](int n) { es6::console()->log("n", n + 1); });\n' +
  '  es6::window()->requestAnimationFrame([](double t) { es6::console()->log("frame"); });\n' +
  '  es6::URL *url = new es6::URL("http://h/p?a=1");\n' +
  '  es6::console()->log(url->pathName(), url->searchParams()->get("a"), url->hostName());\n' +
  '  es6::IntersectionObserver *seen = new es6::IntersectionObserver(\n' +
  '    [](js::array<es6::IntersectionObserverEntry *> all) { es6::console()->log(all[0]->isIntersecting()); });\n' +
  '  seen->observe(e);\n' +
  '  e->setOnTouchStart([](es6::Event *t) { es6::console()->log(static_cast<es6::TouchEvent *>(t)->touches()[0]->clientX()); });\n' +
  '  return 0;\n' +
  '}\n';

/** A synchronous promise, so that the test can check the results without waiting. */
function Sync(value, failed) {
  this.value = value;
  this.failed = !!failed;
}
Sync.resolve = function (v) { return v instanceof Sync ? v : new Sync(v); };
Sync.reject = function (v) { return new Sync(v, true); };
Sync.prototype.then = function (f) { return this.failed ? this : Sync.resolve(f(this.value)); };
Sync.prototype['catch'] = function (f) { return this.failed ? Sync.resolve(f(this.value)) : this; };
Sync.prototype['finally'] = function (f) { f(); return this; };

test('<es6>: promises, fetch, URL, observers and touch; <es6> needs --target es6 and a browser (D-025, D-118)', function () {
  var bad = support.build(PROGRAM, { target: 'es5' });
  var node = support.build(PROGRAM, { target: 'es6', platform: 'node' });
  var logs = [];
  var frames = [];
  var classes = {};
  var notify;
  var box = { classList: { add: function (n) { classes[n] = true; }, contains: function (n) { return !!classes[n]; } },
    matches: function (s) { return s === '.on' && classes.on; }, closest: function () { return { id: 'up' }; } };
  assert.ok(!bad.success);
  assert.ok(/needs --target es6/.test(support.report(bad)));
  assert.ok(!node.success);
  assert.ok(/needs --platform browser or mixed/.test(support.report(node)));
  support.run(PROGRAM, { target: 'es6', platform: 'browser' }, {
    Promise: Sync,
    URL: URL,
    IntersectionObserver: function (f) { notify = f; this.observe = function () {}; },
    document: { getElementById: function () { return box; } },
    window: { fetch: function () { return Sync.resolve({ text: function () { return Sync.resolve('hello'); } }); },
      requestAnimationFrame: function (f) { frames.push(f); return 1; } },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  frames[0](5);
  notify([{ isIntersecting: true }]);
  box.ontouchstart({ touches: [{ clientX: 4 }] });
  assert.deepEqual(logs, ['true true up', 'got hello', 'n 42', '/p 1 h', 'frame', 'true', '4']);
});

test('<es6>: every function and method of the header compiles', function () {
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/dom6/web'), include: 'es6', min: 300 }
  ], ['es6'], 'browser');
});
