'use strict';

/**
 * Checks of the examples of a binding package (D-153). Every example is a
 * folder with its C++ files and a README: the files are compiled with the
 * commands of the README, run, the output compared with the README and the
 * JavaScript shown with what the compiler generates.
 * With the environment variable UPDATE_EXAMPLES set, the JavaScript blocks
 * are rewritten instead of compared.
 */

var assert = require('assert');
var childProcess = require('child_process');
var fs = require('fs');
var os = require('os');
var path = require('path');
var vm = require('vm');
var test = require('../harness').test;
var support = require('./bindings');

/** The fenced blocks of a README, by the `##` section they are in; the first block of each. */
function sections(page) {
  var re = /^(## .*)$|^```(\w+)\n([\s\S]*?)^```$/gm;
  var section = '';
  var out = {};
  var m;
  while ((m = re.exec(page)) !== null) {
    if (m[1]) {
      section = m[1].slice(3);
    } else if (out[section] === undefined) {
      out[section] = m[3];
    }
  }
  return out;
}

/** The `cpp2js` commands of the README, as options of the compiler. */
function commands(text) {
  return text.split('\n').filter(function (line) { return /^cpp2js /.test(line); }).map(function (line) {
    return {
      input: /^cpp2js (\S+)/.exec(line)[1],
      output: /-o (\S+)/.exec(line)[1],
      platform: (/--platform (\w+)/.exec(line) || [null, 'browser'])[1],
      target: /--target es6/.test(line) ? 'es6' : 'es5',
      embed: /--embed-std/.test(line)
    };
  });
}

function compileCommand(dir, command, target) {
  var options = { inputs: [command.input], target: target, platform: command.platform,
    output: command.output, embedStd: command.embed, stdOut: command.embed ? undefined : 'stdlib.js',
    // Relative names, as in the folder of the example: the input paths show up in the generated names.
    readFile: function (f) { return fs.readFileSync(path.resolve(dir, f), 'utf8').replace(/\r\n/g, '\n'); } };
  var result = support.build('', options);
  var files = {};
  assert.ok(result.success, support.report(result));
  result.files.forEach(function (f) { files[f.path] = f.contents; });
  return files;
}

/**
 * Runs a program of Node.js in a directory of its own. `modules` gives the source of a stand-in for each
 * third-party package of the example, which the tests do not install.
 */
function runNode(command, files, modules) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-example-'));
  var run;
  Object.keys(files).forEach(function (f) { fs.writeFileSync(path.join(dir, f), files[f]); });
  Object.keys(modules || {}).forEach(function (name) {
    fs.mkdirSync(path.join(dir, 'node_modules', name), { recursive: true });
    fs.writeFileSync(path.join(dir, 'node_modules', name, 'index.js'), modules[name]);
  });
  run = childProcess.spawnSync(process.execPath, [command.output], { cwd: dir, encoding: 'utf8', timeout: 20000 });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(run.stderr, '');
  return run.stdout;
}

/** Runs a program with a simulated host (a browser, Electron): what it prints goes to `logs`. */
function runHost(command, files, host, logs) {
  var console = { log: function () { logs.push(Array.prototype.join.call(arguments, ' ') + '\n'); } };
  var write = function (text) { logs.push(text); };
  var context = { console: console };
  var globals = host.globals();
  var key;
  if (command.platform !== 'browser') {
    context.process = { versions: { node: process.versions.node, electron: '45.0.0' }, argv: [],
      stdout: { write: write }, stderr: { write: write }, on: function () {} };
  }
  for (key in globals) {
    if (globals.hasOwnProperty(key)) {
      context[key] = globals[key];
    }
  }
  context = vm.createContext(context);
  if (files['stdlib.js']) {
    vm.runInContext(files['stdlib.js'], context);
  }
  vm.runInContext(files[command.output], context);
}

function checkExample(folder, name, host) {
  var dir = path.join(folder, name);
  var readme = path.join(dir, 'README.md');
  var page = fs.readFileSync(readme, 'utf8').replace(/\r\n/g, '\n');
  var list = sections(page);
  var all = commands(list['Build and run']);
  var targets = all[0].target === 'es6' ? ['es6'] : ['es5', 'es6'];
  assert.deepEqual(all.map(function (c) { return c.input; }).sort(),
    fs.readdirSync(dir).filter(function (f) { return /\.cpp$/.test(f); }).sort(), 'a command for every C++ file');
  targets.forEach(function (target) {
    var logs = [];
    var shown;
    all.forEach(function (command) {
      var files = compileCommand(dir, command, target);
      shown = shown || files[command.output].replace(/\n*$/, '\n');
      if (host && host.globals) {
        runHost(command, files, host, logs);
      } else {
        logs.push(runNode(command, files, host && host.modules));
      }
    });
    if (host && host.after) {
      host.after();
    }
    assert.equal(logs.join(''), list.Output, target);
    if (target !== all[0].target) {
      return;
    }
    if (process.env.UPDATE_EXAMPLES) {
      fs.writeFileSync(readme, page.replace('```js\n' + list['Generated JavaScript'] + '```',
        function () { return '```js\n' + shown + '```'; }));
    } else {
      assert.equal(list['Generated JavaScript'], shown, 'outdated JavaScript; run with UPDATE_EXAMPLES=1');
    }
  });
  assert.ok(fs.readFileSync(path.join(folder, 'README.md'), 'utf8').indexOf('(' + name + '/README.md)') >= 0,
    'missing from the index');
}

/**
 * Declares one test for each example folder of `folder`. `hosts[name]` simulates the host of an example that
 * does not run on Node.js alone: `{ globals: function (), after: function () }`, or `{ modules: {} }` for the
 * third-party packages it needs.
 */
module.exports = function (folder, hosts) {
  fs.readdirSync(folder).sort().forEach(function (name) {
    if (!fs.statSync(path.join(folder, name)).isDirectory()) {
      return;
    }
    test('bindings/' + path.basename(path.dirname(folder)) + '/examples/' + name + ' (D-153)', function () {
      checkExample(folder, name, hosts && hosts[name]);
    });
  });
};
