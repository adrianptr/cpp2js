'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <es5>\n' +
  'int clicks = 0;\n' +
  'int main() {\n' +
  '  dom::Document doc = dom::document();\n' +
  '  dom::Element b = doc.getElementById("btn");\n' +
  '  dom::Element p = doc.createElement("p");\n' +
  '  p.innerHTML("hi"); p.style().setProperty("color", "red");\n' +
  '  doc.body().appendChild(p);\n' +
  '  b.addEventListener("click", [](dom::Event e) { clicks += e.clientX(); dom::console().log("clicked", e.type()); });\n' +
  '  dom::window().setTimeout([]() { dom::console().log("timer", clicks); }, 10);\n' +
  '  dom::console().log(doc.querySelectorAll("p").size(), p.tagName(), doc.title());\n' +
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
