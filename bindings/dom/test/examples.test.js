'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

var HOSTS = {
  greeting: {
    globals: function () {
      var elements = { name: { value: 'Ada' }, greeting: { textContent: '' } };
      return { document: { getElementById: function (id) { return elements[id]; } } };
    }
  }
};

examples(path.join(__dirname, '..', 'examples'), HOSTS);
