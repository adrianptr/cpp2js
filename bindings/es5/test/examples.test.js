'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

var button = {};

function element() {
  return { textContent: '', appendChild: function () {}, addEventListener: function (type, f) { button[type] = f; } };
}

var HOSTS = {
  counter: {
    globals: function () {
      return { document: { body: element(), createElement: element, getElementById: element } };
    },
    after: function () {
      button.click({});
      button.click({});
    }
  }
};

examples(path.join(__dirname, '..', 'examples'), HOSTS);
