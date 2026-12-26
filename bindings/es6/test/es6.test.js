'use strict';

var assert = require('assert');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <es6>\n' +
  'int main() {\n' +
  '  dom::Element *e = dom::document()->getElementById("box");\n' +
  '  dom::classList(e)->add("on");\n' +
  '  dom::console()->log(dom::classList(e)->contains("on"), dom::matches(e, ".on"));\n' +
  '  dom::fetch("/data").then([](dom::Response *r) { return r->text(); })' +
  '.done([](js::value v) { dom::console()->log("got", v.to_string()); })' +
  '.fail([](js::value err) { dom::console()->log("failed"); });\n' +
  '  js::promise<int>::resolve(41).done([](int n) { dom::console()->log("n", n + 1); });\n' +
  '  dom::requestAnimationFrame([](double t) { dom::console()->log("frame"); });\n' +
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

test('<es6>: promises, fetch and classList; <es6> needs --target es6 and a browser (D-025, D-118)', function () {
  var bad = support.build(PROGRAM, { target: 'es5' });
  var node = support.build(PROGRAM, { target: 'es6', platform: 'node' });
  var logs = [];
  var frames = [];
  var classes = {};
  var box = { classList: { add: function (n) { classes[n] = true; }, contains: function (n) { return !!classes[n]; } },
    matches: function (s) { return s === '.on' && classes.on; } };
  assert.ok(!bad.success);
  assert.ok(/needs --target es6/.test(support.report(bad)));
  assert.ok(!node.success);
  assert.ok(/needs --platform browser or mixed/.test(support.report(node)));
  support.run(PROGRAM, { target: 'es6', platform: 'browser' }, {
    Promise: Sync,
    document: { getElementById: function () { return box; } },
    fetch: function () { return Sync.resolve({ text: function () { return Sync.resolve('hello'); } }); },
    requestAnimationFrame: function (f) { frames.push(f); return 1; },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  frames[0](5);
  assert.deepEqual(logs, ['true true', 'got hello', 'n 42', 'frame']);
});

test('<es6>: every function and method of the header compiles', function () {
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/es6'), include: 'es6', min: 15 }
  ], ['es6'], 'browser');
});
