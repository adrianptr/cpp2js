'use strict';

var assert = require('assert');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <es5>\n' +
  'int clicks = 0;\n' +
  'int main() {\n' +
  '  dom::Document *doc = dom::document();\n' +
  '  dom::Element *b = doc->getElementById("btn");\n' +
  '  dom::Element *p = doc->createElement("p");\n' +
  '  p->setInnerHTML("hi"); p->style()->setProperty("color", "red");\n' +
  '  doc->body()->appendChild(p);\n' +
  '  b->addEventListener("click", [](dom::Event *e) { clicks += e->clientX(); dom::console()->log("clicked", e->type()); });\n' +
  '  dom::window()->setTimeout([]() { dom::console()->log("timer", clicks); }, 10);\n' +
  '  dom::console()->log(doc->querySelectorAll("p").size(), p->tagName(), doc->title());\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: the typed DOM works on a browser and is an error on Node.js (D-025, D-118)', function () {
  var bad = support.build(PROGRAM, { platform: 'node' });
  assert.ok(!bad.success);
  assert.ok(/needs --platform browser or mixed/.test(support.report(bad)));
  ['es5', 'es6'].forEach(function (target) {
    ['browser', 'mixed'].forEach(function (platform) {
      var logs = [];
      var handlers = {};
      var timers = [];
      var body = el('body');
      var btn = el('button');
      function el(tag) {
        var o = { tagName: tag.toUpperCase(), children: [], style: { setProperty: function (k, v) { o.style[k] = v; } },
          appendChild: function (c) { o.children.push(c); return c; },
          addEventListener: function (t, h) { handlers[t] = h; } };
        return o;
      }
      support.run(PROGRAM, { target: target, platform: platform }, {
        document: { title: 'T', body: body, getElementById: function () { return btn; }, createElement: el,
          querySelectorAll: function () { return body.children; } },
        window: { setTimeout: function (f) { timers.push(f); return 1; } },
        console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
      handlers.click({ clientX: 7, type: 'click' });
      timers[0]();
      assert.deepEqual(logs, ['1 P T', 'clicked click', 'timer 7']);
      assert.equal(body.children[0].style.color, 'red');
    });
  });
});

test('<es5>: every function and method of the header compiles', function () {
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/es5'), include: 'es5', min: 60 }
  ], ['es5', 'es6'], 'browser');
});

var OBJECTS = '#include <es5>\n' +
  'int main() {\n' +
  '  dom::XMLHttpRequest *x = new dom::XMLHttpRequest();\n' +
  '  x->open("GET", "/a");\n' +
  '  x->setOnLoad([x]() { dom::console()->log(x->status(), x->responseText()); });\n' +
  '  x->send();\n' +
  '  dom::Storage *s = dom::window()->localStorage();\n' +
  '  s->setItem("k", "v");\n' +
  '  dom::console()->log(s->getItem("k"), s->hasItem("k"), s->hasItem("z"), s->getItem("z").size(), s->length());\n' +
  '  dom::Element *e = dom::document()->getElementById("box");\n' +
  '  js::value any = e;\n' +
  '  dom::Element *same = static_cast<dom::Element *>(any);\n' +
  '  dom::Node *node = same;\n' +
  '  dom::console()->log(static_cast<dom::Element *>(any)->id(), node->parentNode()->is_null(), e->get("extra").to_int(), e->equals(node));\n' +
  '  e->setScrollTop(e->scrollTop() + 1);\n' +
  '  dom::EventHandler h = [](dom::Event *ev) { dom::console()->log(ev->clientX(), ev->target()->nodeName()); };\n' +
  '  e->addEventListener("click", h);\n' +
  '  e->removeEventListener("click", h);\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: objects are references, numbers become int, any value casts back (D-138)', function () {
  ['es5', 'es6'].forEach(function (target) {
    var logs = [];
    var stored = {};
    var added;
    var removed;
    var xhr;
    var box = { id: 'box', parentNode: null, extra: 3, scrollTop: 2.5,
      addEventListener: function (t, h) { added = h; }, removeEventListener: function (t, h) { removed = h; } };
    support.run(OBJECTS, { target: target }, {
      XMLHttpRequest: function () {
        xhr = this;
        this.open = function (m, u, async) { logs.push(m + ' ' + u + ' ' + async); };
        this.send = function () { this.status = 200; this.responseText = 'ok'; this.onload(); };
      },
      window: { localStorage: { setItem: function (k, v) { stored[k] = v; },
        getItem: function (k) { return stored.hasOwnProperty(k) ? stored[k] : null; }, length: 1 } },
      document: { getElementById: function () { return box; } },
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    added({ clientX: 7.8, target: { nodeName: 'DIV' } });
    assert.strictEqual(removed, added);
    assert.strictEqual(box.scrollTop, 3);
    assert.deepEqual(logs, ['GET /a true', '200 ok', 'v true false 0 1', 'box true 3 true', '7 DIV']);
  });
});
