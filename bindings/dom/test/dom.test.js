'use strict';

var assert = require('assert');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <dom>\n' +
  'int main() {\n' +
  '  dom::Element *e = dom::document()->getElementById("box");\n' +
  '  dom::HTMLInputElement *in = static_cast<dom::HTMLInputElement *>(static_cast<es5::Element *>(e));\n' +
  '  dom::Node *node = e;\n' +
  '#if defined(__CPP2JS_TARGET_ES6__) && !defined(CPP2JS_DOM_ES5)\n' +
  '  dom::console()->log("es6", e->closest("p")->id());\n' +
  '#else\n' +
  '  dom::console()->log("es5", e->parentElement()->id());\n' +
  '#endif\n' +
  '  dom::console()->log(node->nodeType() == dom::ELEMENT_NODE, in->value());\n' +
  '  return 0;\n' +
  '}\n';

test('<dom>: dom:: is es6:: for an ES6 target, es5:: otherwise or when asked (D-148)', function () {
  [['es5', [], 'es5'], ['es6', [], 'es6'], ['es6', [{ kind: 'define', name: 'CPP2JS_DOM_ES5', value: '1' }], 'es5']]
    .forEach(function (row) {
      var logs = [];
      var box = { nodeType: 1, value: 'v', parentElement: { id: 'up' }, closest: function () { return { id: 'near' }; } };
      support.run(PROGRAM, { target: row[0], macros: row[1] }, {
        document: { getElementById: function () { return box; } },
        console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
      assert.deepEqual(logs, [row[2] + (row[2] === 'es6' ? ' near' : ' up'), 'true v']);
    });
});
