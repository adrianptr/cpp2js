'use strict';

/**
 * Helpers for the tests of the binding packages (`bindings/<name>/test`), which compile a C++ program against the
 * headers of a package and run it in a `vm` context with a fake host (D-118). A package living in its own
 * repository can require this file from the `cpp2js` dev dependency.
 */

var fs = require('fs');
var vm = require('vm');
var compile = require('../../src/index').compile;
var format = require('../../src/diagnostics/format');

/** Diagnostics of a compile result as text. */
function report(result) {
  return result.diagnostics.getAll().map(format.formatDiagnostic).join('');
}

/**
 * Compiles `text` as main.cpp.
 *
 * @param {string} text C++ source.
 * @param {Object} options `target`, `platform` and any other compile option (`embedStd` is on by default).
 * @returns {Object} The compile result.
 */
function build(text, options) {
  var opts = { inputs: ['main.cpp'], target: 'es5', platform: 'browser', embedStd: true,
    readFile: function (f) { return f === 'main.cpp' ? text : fs.readFileSync(f, 'utf8'); } };
  var key;
  for (key in options) {
    if (options.hasOwnProperty(key)) {
      opts[key] = options[key];
    }
  }
  return compile(opts);
}

/**
 * Compiles and runs `text` with the host objects in `globals`.
 *
 * @returns {{code: number, context: Object}} The exit code and the context.
 */
function run(text, options, globals) {
  var result = build(text, options);
  var context;
  var key;
  if (!result.success) {
    throw new Error(report(result));
  }
  context = { process: { exitCode: undefined }, Math: Math, parseInt: parseInt, parseFloat: parseFloat };
  for (key in globals) {
    if (globals.hasOwnProperty(key)) {
      context[key] = globals[key];
    }
  }
  context = vm.createContext(context);
  vm.runInContext(result.files[0].contents, context);
  return { code: context.process.exitCode, context: context };
}

module.exports = { build: build, run: run, report: report };
