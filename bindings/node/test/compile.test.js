'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var HEADERS = ['path', 'os', 'events', 'process', 'fs', 'child_process'];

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
function callsOf(name) {
  var text = fs.readFileSync(path.join(__dirname, '../include/node', name), 'utf8')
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
          m[4].trim() !== 'explicit') {
        calls.push({ spaces: scopes.filter(function (s) { return s.kind === 'namespace'; }),
          text: (scope.kind === 'namespace' ? '' : '(*(' + scope.name + ' *)0).') + m[5] + '(' +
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

test('<node/...>: every function and method of every header compiles, es5 and es6', function () {
  var calls = [];
  var program;
  HEADERS.forEach(function (name) {
    var found = callsOf(name);
    assert.ok(found.length > 10, name + ': ' + found.length);
    calls = calls.concat(found);
  });
  // Each call sits in a function of its own namespace, where the names of its types are found.
  program = HEADERS.map(function (h) { return '#include <node/' + h + '>\n'; }).join('') +
    calls.map(function (c, i) {
      return c.spaces.map(function (s) { return 'namespace ' + s.name + ' { '; }).join('') + 'void call' + i + '() { ' +
        c.text + ' }' + c.spaces.map(function () { return ' }'; }).join('');
    }).join('\n') + '\nint main(int argc, char **) {\n  if (argc > 99) {\n' +
    calls.map(function (c, i) {
      return '    ' + c.spaces.map(function (s) { return s.name + '::'; }).join('') + 'call' + i + '();\n';
    }).join('') + '  }\n  return 0;\n}\n';
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(program, { target: target, platform: 'node' });
    assert.ok(result.success, support.report(result).slice(0, 4000));
  });
});
