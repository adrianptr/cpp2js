'use strict';

var path = require('path');
var examples = require('../../../test/support/examples');

/** A WebGL context that accepts every call the example makes. */
function context() {
  var gl = { getShaderParameter: function () { return true; }, getAttribLocation: function () { return 0; } };
  ['createShader', 'shaderSource', 'compileShader', 'createProgram', 'attachShader', 'linkProgram', 'useProgram',
    'createBuffer', 'bindBuffer', 'bufferData', 'enableVertexAttribArray', 'vertexAttribPointer',
    'getUniformLocation', 'clearColor', 'clear', 'uniform1f', 'drawArrays'].forEach(function (name) {
    gl[name] = function () { return {}; };
  });
  return gl;
}

var frames = [];

var HOSTS = {
  webgl: {
    globals: function () {
      return {
        Float32Array: Float32Array,
        window: { requestAnimationFrame: function (f) { frames.push(f); return 1; } },
        document: { getElementById: function () { return { getContext: context }; } }
      };
    },
    after: function () {
      frames.splice(0).forEach(function (f) { f(16); });
    }
  },
  greeting: {
    globals: function () {
      var elements = { name: { value: 'Ada' }, greeting: { textContent: '' } };
      return { document: { getElementById: function (id) { return elements[id]; } } };
    }
  }
};

examples(path.join(__dirname, '..', 'examples'), HOSTS);
