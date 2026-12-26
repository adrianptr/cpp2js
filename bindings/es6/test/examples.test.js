'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

/** A promise that is fulfilled at once, so that the page runs without waiting. */
function Now(value) {
  this.value = value;
}
Now.prototype.then = function (f) {
  var result = f(this.value);
  return result instanceof Now ? result : new Now(result);
};

var HOSTS = {
  loading: {
    globals: function () {
      var status = { textContent: '', classList: { add: function () {}, remove: function () {} } };
      return {
        URL: URL,
        document: { getElementById: function () { return status; } },
        window: { fetch: function () { return new Now({ text: function () { return new Now('Welcome'); } }); } }
      };
    }
  }
};

examples(path.join(__dirname, '..', 'examples'), HOSTS);
