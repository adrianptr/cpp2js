'use strict';

/**
 * Helpers for the tests of the binding packages (`bindings/<name>/test`), which compile a C++ program against the
 * headers of a package and run it in a `vm` context with a fake host (D-118). A package living in its own
 * repository can require this file from the `cpp2js` dev dependency.
 */

var assert = require('assert');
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
  // The bindings check the version of their runtime (D-144): the fake hosts are of a supported one.
  if (context.process && !context.process.versions) {
    context.process.versions = { node: process.versions.node, electron: '45.0.0' };
  }
  context = vm.createContext(context);
  vm.runInContext(result.files[0].contents, context);
  return { code: context.process.exitCode, context: context };
}

/** Splits a parameter list at the commas outside `<>` and `()`. */
function split(list) {
  var out = [];
  var depth = 0;
  var last = 0;
  var i;
  for (i = 0; i < list.length; i++) {
    if ('<('.indexOf(list[i]) >= 0) {
      depth++;
    } else if ('>)'.indexOf(list[i]) >= 0) {
      depth--;
    } else if (list[i] === ',' && !depth) {
      out.push(list.slice(last, i));
      last = i + 1;
    }
  }
  out.push(list.slice(last));
  return out.map(function (p) { return p.trim(); }).filter(Boolean);
}

/**
 * One call for every public function and method a header declares, with arguments taken from null
 * pointers: the calls are compiled, never run.
 */
function callsOf(header) {
  var text = fs.readFileSync(header, 'utf8')
    // `extern "JS"` blocks open no scope of their own.
    .replace(/^extern "JS" \{$/gm, '').replace(/^\}  \/\/ extern "JS"$/gm, '')
    .replace(/\/\/.*$/gm, '').replace(/^#define[^]*?[^\\]$/gm, '');
  var scopes = [];
  var calls = [];
  var token = /(template<[^\n]*)|\b(namespace|class|struct) (?:\[\[[^\]]*\]\]\s*)?(\w+)[^;{(]*\{|^[ \t]*(?:inline |explicit )?((?:static )?[\w:]+(?:<[^;{}=]*>)?[ &*]+)(\w+)\(([^;{}]*?(?:js::object\(\))?)\)\s*(?:const )?([{;])|(private:)|([{}])/gm;
  var hidden = false;
  var m;
  var scope;
  while ((m = token.exec(text))) {
    if (m[1]) {
      // Variadic templates are left to the tests that run them.
      if (/\{\s*$/.test(m[1]) && scopes.length) {
        scopes[scopes.length - 1].depth++;
      }
    } else if (m[2]) {
      scopes.push({ kind: m[2], name: m[3], depth: 1 });
    } else if (m[8]) {
      hidden = true;
    } else if (m[9] && scopes.length) {
      scope = scopes[scopes.length - 1];
      scope.depth += m[9] === '{' ? 1 : -1;
      if (!scope.depth) {
        scopes.pop();
        hidden = false;
      }
    } else if (m[5]) {
      scope = scopes[scopes.length - 1];
      // Constructors are not called by name.
      if (!hidden && m[5].indexOf('__') !== 0 && scope && scope.depth === 1 && m[5] !== scope.name &&
          m[4].trim() !== 'explicit' && m[4].indexOf('template<') < 0) {
        calls.push({ spaces: scopes.filter(function (s) { return s.kind === 'namespace'; }),
          text: (scope.kind === 'namespace' ? '' : '((' + scope.name + ' *)0)->') + m[5] + '(' +
            split(m[6]).map(function (p) {
              var type = p.replace(/\s*=.*$/, '').replace(/^const /, '').replace(/\s*&?\s*\b\w+$/, '')
                .replace(/\s*&$/, '');
              return '*(' + type + ' *)0';
            }).join(', ') + ');' });
      }
      // The body of the function has just opened.
      if (scope && m[7] === '{') {
        scope.depth++;
      }
    }
  }
  return calls;
}

/**
 * Compiles a program that calls every function and method that `headers` declare, since code that no
 * program calls is never translated.
 *
 * @param {Array<{file: string, include: string, min: number}>} headers Header file, how to include it and
 *   the least number of declarations that must be found in it.
 * @param {string[]} targets
 * @param {string} platform
 */
function checkDeclarations(headers, targets, platform) {
  var calls = [];
  var program;
  headers.forEach(function (h) {
    var found = callsOf(h.file);
    assert.ok(found.length >= h.min, h.include + ': ' + found.length);
    calls = calls.concat(found);
  });
  // Each call sits in a function of its own namespace, where the names of its types are found.
  program = headers.map(function (h) { return '#include <' + h.include + '>\n'; }).join('') +
    calls.map(function (c, i) {
      return c.spaces.map(function (s) { return 'namespace ' + s.name + ' { '; }).join('') + 'void call' + i + '() { ' +
        c.text + ' }' + c.spaces.map(function () { return ' }'; }).join('');
    }).join('\n') + '\nint main(int argc, char **) {\n  if (argc > 99) {\n' +
    calls.map(function (c, i) {
      return '    ' + c.spaces.map(function (s) { return s.name + '::'; }).join('') + 'call' + i + '();\n';
    }).join('') + '  }\n  return 0;\n}\n';
  targets.forEach(function (target) {
    var result = build(program, { target: target, platform: platform });
    assert.ok(result.success, report(result).slice(0, 4000));
  });
}

module.exports = { build: build, run: run, report: report, checkDeclarations: checkDeclarations };
