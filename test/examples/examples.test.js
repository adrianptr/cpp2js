'use strict';

/**
 * End-to-end tests over the pages of `examples/` (D-072): the C++ program of
 * each page is compiled and run on both targets, its output compared with the
 * page, and the JavaScript shown compared with what the compiler generates.
 * With the environment variable UPDATE_EXAMPLES set, the JavaScript blocks
 * are rewritten instead of compared.
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var test = require('../harness').test;
var compile = require('../../src/index').compile;

var DIR = path.join(__dirname, '..', '..', 'examples');

/** The fenced blocks of a page: `{ lang, section, body }`. */
function blocks(page) {
  var re = /^(## .*)$|^```(\w+)\n([\s\S]*?)^```$/gm;
  var section = '';
  var out = [];
  var m;
  while ((m = re.exec(page)) !== null) {
    if (m[1]) {
      section = m[1].slice(3);
    } else {
      out.push({ lang: m[2], section: section, body: m[3] });
    }
  }
  return out;
}

function find(list, section) {
  var found = list.filter(function (b) { return b.section === section; })[0];
  return found && found.body;
}

/** Compiles the program as the command of the page does, for `target`. */
function build(name, source, target, embed) {
  var opts = { inputs: [name + '.cpp'], target: target, platform: 'node', output: name + '.js',
    readFile: function (f) {
      return f === name + '.cpp' ? source : fs.readFileSync(f, 'utf8');
    } };
  var result;
  var files = {};
  if (embed) {
    opts.embedStd = true;
  } else {
    opts.stdOut = 'stdlib.js';
  }
  result = compile(opts);
  assert.ok(result.success, result.diagnostics.getAll().map(function (d) { return d.message; }).join('\n'));
  result.files.forEach(function (f) { files[f.path] = f.contents; });
  return files;
}

/** Runs the generated files in one sandbox and returns what they print. */
function run(name, files, input) {
  var out = [];
  var timers = [];
  function write(s) { out.push(s); }
  function log(s) { out.push(s + '\n'); }
  var context = vm.createContext({
    process: { hrtime: process.hrtime, stdout: { write: write }, stderr: { write: write } },
    console: { log: log, error: log },
    setTimeout: function (f) { timers.push(f); },
    require: function () { return { readFileSync: function () { return input; } }; }
  });
  if (files['stdlib.js']) {
    vm.runInContext(files['stdlib.js'], context);
  }
  vm.runInContext(files[name + '.js'], context);
  while (timers.length) {
    timers.shift()();
  }
  return out.join('');
}

/** The block of `js` that starts with the line `first` and ends at the matching indentation. */
function extract(js, first) {
  var lines = js.split('\n');
  var indent = /^ */.exec(first)[0];
  var start = lines.indexOf(first);
  var end;
  assert.ok(start >= 0, 'not in the generated code: ' + first);
  for (end = start + 1; lines[end].indexOf(indent + '}') !== 0; end++) {
    assert.ok(end < lines.length - 1, 'unterminated block: ' + first);
  }
  return lines.slice(start, end + 1).join('\n') + '\n';
}

fs.readdirSync(DIR).sort().forEach(function (file) {
  var name = file.replace(/\.md$/, '');
  if (file === 'README.md' || name === file) {
    return;
  }
  test('examples/' + file + ' compiles, runs and shows the generated code (D-072)', function () {
    var pagePath = path.join(DIR, file);
    var page = fs.readFileSync(pagePath, 'utf8').replace(/\r\n/g, '\n');
    var list = blocks(page);
    var command = find(list, 'Command');
    var shown = /--target es6/.test(command) ? 'es6' : 'es5';
    var embed = /--embed-std/.test(command);
    var updated = page;
    // The examples of the compiler need no binding package: those have their own (D-153).
    assert.ok(!/#include\s*<(es5|es6|dom|dom5\/|dom6\/|node\/|electron\/)/.test(find(list, 'C++')), 'uses a binding package');
    ['es5', 'es6'].forEach(function (target) {
      var files = build(name, find(list, 'C++'), target, embed);
      assert.equal(run(name, files, find(list, 'Input') || ''), find(list, 'Output'), target);
      if (target !== shown) {
        return;
      }
      list.filter(function (b) { return b.lang === 'js'; }).forEach(function (b) {
        var whole = b.section === 'Generated JavaScript';
        var expected = whole ? files[name + '.js'].replace(/\n*$/, '\n') :
          extract(files[name + '.js'], b.body.split('\n')[0]);
        if (process.env.UPDATE_EXAMPLES) {
          updated = updated.split(b.body).join(expected);
        } else {
          assert.equal(b.body, expected, 'outdated JavaScript; run with UPDATE_EXAMPLES=1');
        }
      });
    });
    if (updated !== page) {
      fs.writeFileSync(pagePath, updated);
    }
    assert.ok(fs.readFileSync(path.join(DIR, 'README.md'), 'utf8').indexOf('(' + file + ')') >= 0,
      'missing from the index');
  });
});
