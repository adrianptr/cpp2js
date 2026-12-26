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
  '  es6::console()->log(url->pathname(), url->searchParams()->get("a"), url->hostname());\n' +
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
    { file: path.join(__dirname, '../include/dom6/web'), include: 'es6', min: 300 },
    { file: path.join(__dirname, '../include/dom6/webgl'), include: 'es6', min: 200 },
    { file: path.join(__dirname, '../include/dom6/audio'), include: 'es6', min: 60 },
    { file: path.join(__dirname, '../include/dom6/media'), include: 'es6', min: 60 }
  ], ['es6'], 'browser');
});

var WEBGL = '#include <es6>\n' +
  'int main() {\n' +
  '  es6::HTMLCanvasElement *canvas = static_cast<es6::HTMLCanvasElement *>(static_cast<es5::Element *>(es6::document()->getElementById("c")));\n' +
  '  es6::WebGLRenderingContext *g = canvas->getWebGL();\n' +
  '  es6::WebGLBuffer *buffer = g->createBuffer();\n' +
  '  g->bindBuffer(es6::gl::ARRAY_BUFFER, buffer);\n' +
  '  js::array<double> points;\n' +
  '  points.push_back(1.5);\n' +
  '  g->bufferData(es6::gl::ARRAY_BUFFER, new es6::Float32Array(points), es6::gl::STATIC_DRAW);\n' +
  '  g->clearColor(0, 0, 0, 1);\n' +
  '  g->clear(es6::gl::COLOR_BUFFER_BIT);\n' +
  '  es6::WebGL2RenderingContext *two = canvas->getWebGL2();\n' +
  '  two->drawArraysInstanced(es6::gl::TRIANGLES, 0, 3, 2);\n' +
  '  two->bufferData(es6::gl::ARRAY_BUFFER, 16, es6::gl::STATIC_DRAW);\n' +
  '  es6::console()->log(g->drawingBufferWidth());\n' +
  '  return 0;\n' +
  '}\n';

test('<es6>: WebGL 1 and 2 (D-147)', function () {
  var calls = [];
  var buffer = {};
  var record = function (name) {
    return function () { calls.push(name + ' ' + Array.prototype.join.call(arguments, ',')); };
  };
  var one = { createBuffer: function () { return buffer; }, bindBuffer: record('bind'), bufferData: record('data'),
    clearColor: record('color'), clear: record('clear'), drawingBufferWidth: 300 };
  var two = { drawArraysInstanced: record('instanced'), bufferData: record('data2') };
  support.run(WEBGL, { target: 'es6' }, {
    Float32Array: Float32Array,
    document: { getElementById: function () {
      return { getContext: function (type) { return type === 'webgl2' ? two : one; } };
    } },
    console: { log: record('log') } });
  assert.deepEqual(calls, ['bind 34962,[object Object]', 'data 34962,1.5,35044', 'color 0,0,0,1', 'clear 16384',
    'instanced 4,0,3,2', 'data2 34962,16,35044', 'log 300']);
});

var MEDIA = '#include <es6>\n' +
  'int main() {\n' +
  '  es6::AudioContext *audio = new es6::AudioContext();\n' +
  '  es6::OscillatorNode *tone = audio->createOscillator();\n' +
  '  tone->frequency()->setValue(440);\n' +
  '  tone->connect(audio->destination());\n' +
  '  tone->start();\n' +
  '  es6::console()->log(audio->sampleRate(), tone->frequency()->value());\n' +
  '  es6::RTCPeerConnection *peer = new es6::RTCPeerConnection();\n' +
  '  es6::RTCDataChannel *chat = peer->createDataChannel("chat");\n' +
  '  chat->setOnMessage([](es5::MessageEvent *e) { es6::console()->log(e->data().to_string()); });\n' +
  '  js::object constraints;\n' +
  '  constraints.set("audio", true);\n' +
  '  es6::window()->navigator()->mediaDevices()->getUserMedia(constraints).done([](es6::MediaStream *stream) {\n' +
  '    es6::console()->log((int)stream->getTracks().size(), stream->getTracks()[0]->kind());\n' +
  '  });\n' +
  '  return 0;\n' +
  '}\n';

test('<es6>: WebAudio, WebRTC and media capture (D-147)', function () {
  var logs = [];
  var channel = {};
  var wired;
  var destination = {};
  support.run(MEDIA, { target: 'es6' }, {
    AudioContext: function () {
      this.sampleRate = 48000;
      this.destination = destination;
      this.createOscillator = function () {
        return { frequency: { value: 0 }, connect: function (to) { wired = to; }, start: function () {} };
      };
    },
    RTCPeerConnection: function () { this.createDataChannel = function () { return channel; }; },
    window: { navigator: { mediaDevices: { getUserMedia: function () {
      return Sync.resolve({ getTracks: function () { return [{ kind: 'audio' }]; } });
    } } } },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  channel.onmessage({ data: 'hi' });
  assert.strictEqual(wired, destination);
  assert.deepEqual(logs, ['48000 440', '1 audio', 'hi']);
});
