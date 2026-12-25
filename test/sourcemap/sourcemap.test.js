'use strict';

var assert = require('assert');
var test = require('../harness').test;
var vlq = require('../../src/sourcemap/vlq');
var SourceMapBuilder = require('../../src/sourcemap/source-map').SourceMapBuilder;
var compile = require('../../src/index').compile;

/** Decodes `mappings` into `{line, column, source, sourceLine, sourceColumn}` (0-based). */
function decodeMappings(text) {
  var out = [];
  var source = 0;
  var sourceLine = 0;
  var sourceColumn = 0;
  text.split(';').forEach(function (group, line) {
    var column = 0;
    if (!group) {
      return;
    }
    group.split(',').forEach(function (seg) {
      var v = vlq.decode(seg);
      column += v[0];
      source += v[1];
      sourceLine += v[2];
      sourceColumn += v[3];
      out.push({ line: line, column: column, source: source, sourceLine: sourceLine,
        sourceColumn: sourceColumn });
    });
  });
  return out;
}

test('VLQ encodes the values of the specification', function () {
  assert.equal(vlq.encode(0), 'A');
  assert.equal(vlq.encode(1), 'C');
  assert.equal(vlq.encode(-1), 'D');
  assert.equal(vlq.encode(16), 'gB');
  assert.equal(vlq.encode(-16), 'hB');
  assert.equal(vlq.encode(123), '2H');
});

test('VLQ decodes what it encodes', function () {
  var values = [0, 1, -1, 15, 16, -16, 31, 32, 12345, -12345, 1000000, -1000000];
  assert.deepEqual(vlq.decode(values.map(vlq.encode).join('')), values);
});

test('base64 of UTF-8 text', function () {
  assert.equal(vlq.base64OfText('abc'), 'YWJj');
  assert.equal(vlq.base64OfText('ab'), 'YWI=');
  assert.equal(vlq.base64OfText('a'), 'YQ==');
  assert.equal(vlq.base64OfText('\u00e8\u20ac'), 'w6jigqw=');
  assert.equal(vlq.base64OfText('\ud83d\ude00'), '8J+YgA==');
});

test('builder emits version 3 with segments relative to the previous ones', function () {
  var b = new SourceMapBuilder();
  var a = b.sourceIndex('a.cpp', 'xx');
  b.add(0, 0, a, 0, 0);
  b.add(0, 4, a, 0, 2);
  b.add(2, 2, a, 3, 1);
  var map = b.toObject({ file: 'out.js' });
  assert.equal(map.version, 3);
  assert.equal(map.file, 'out.js');
  assert.deepEqual(map.sources, ['a.cpp']);
  assert.deepEqual(map.sourcesContent, ['xx']);
  assert.equal(map.mappings, 'AAAA,IAAE;;EAGD');
  assert.deepEqual(decodeMappings(map.mappings).map(function (m) {
    return [m.line, m.column, m.sourceLine, m.sourceColumn];
  }), [[0, 0, 0, 0], [0, 4, 0, 2], [2, 2, 3, 1]]);
  assert.equal(b.toObject({ content: false }).sourcesContent, undefined);
});

function build(options, text) {
  return compile({
    inputs: ['prog.cpp'],
    target: options.target || 'es5',
    platform: 'node',
    output: options.output === undefined ? 'out.js' : options.output,
    sourceMap: options.sourceMap,
    readFile: function () { return text; }
  });
}

var PROGRAM = 'int f(int a) {\n  int b = a * 2;\n  return b + 1;\n}\nint main() {\n  int x = f(3);\n  return x;\n}\n';

/** The generated line (0-based) that contains `needle`. */
function lineOf(code, needle) {
  var lines = code.split('\n');
  var i;
  for (i = 0; i < lines.length; i++) {
    if (lines[i].indexOf(needle) >= 0) {
      return i;
    }
  }
  return -1;
}

test('external source map: a .map file next to the output, referenced by a comment', function () {
  var result = build({ sourceMap: 'external' }, PROGRAM);
  var code;
  var map;
  assert.ok(result.success);
  assert.equal(result.files.length, 2);
  assert.equal(result.files[1].path, 'out.js.map');
  code = result.files[0].contents;
  map = JSON.parse(result.files[1].contents);
  assert.ok(/\/\/# sourceMappingURL=out\.js\.map\n$/.test(code));
  assert.deepEqual(map.sources, ['prog.cpp']);
  assert.equal(map.sourcesContent[0], PROGRAM);
  assert.equal(map.file, 'out.js');
});

test('source map maps statements to their C++ lines', function () {
  var result = build({ sourceMap: 'external' }, PROGRAM);
  var code = result.files[0].contents;
  var mappings = decodeMappings(JSON.parse(result.files[1].contents).mappings);
  function sourceLineAt(needle) {
    var line = lineOf(code, needle);
    var found = mappings.filter(function (m) { return m.line === line; })[0];
    return found ? found.sourceLine : -1;
  }
  assert.equal(sourceLineAt('var b = '), 1);
  assert.equal(sourceLineAt('return (b + 1)'), 2);
  assert.equal(sourceLineAt('var x = f(3)'), 5);
  assert.equal(sourceLineAt('return x;'), 6);
  // The column is the one of the statement in the generated line.
  assert.equal(mappings.filter(function (m) { return m.line === lineOf(code, 'var b = '); })[0].column, 4);
});

test('source map of the ES6 target maps methods', function () {
  var text = 'struct S {\n  int v;\n  S() : v(1) {}\n  int get() const {\n    return v;\n  }\n};\nint main() { S s; return s.get(); }\n';
  var result = build({ sourceMap: 'external', target: 'es6' }, text);
  var code = result.files[0].contents;
  var mappings = decodeMappings(JSON.parse(result.files[1].contents).mappings);
  var line = lineOf(code, 'get()');
  assert.ok(mappings.some(function (m) { return m.line === line && m.sourceLine === 3; }));
});

test('inline source map: a data URL comment, no .map file', function () {
  var result = build({ sourceMap: 'inline', output: null }, PROGRAM);
  var code = result.files[0].contents;
  var match = /\/\/# sourceMappingURL=data:application\/json;charset=utf-8;base64,([A-Za-z0-9+\/=]+)\n$/.exec(code);
  var map;
  assert.equal(result.files.length, 1);
  assert.ok(match);
  map = JSON.parse(new Buffer(match[1], 'base64').toString('utf8'));
  assert.equal(map.version, 3);
  assert.deepEqual(map.sources, ['prog.cpp']);
});

test('no source map option: no mapping comment and a single file', function () {
  var result = build({ sourceMap: null }, PROGRAM);
  assert.equal(result.files.length, 1);
  assert.ok(result.files[0].contents.indexOf('sourceMappingURL') < 0);
});

function buildMin(text, extra) {
  var vm = require('vm');
  var result = compile({ inputs: ['prog.cpp'], target: (extra && extra.target) || 'es5', platform: 'node',
    output: 'out.js', minify: true, sourceMap: extra && extra.sourceMap, readFile: function () { return text; } });
  var sandbox = { process: { exitCode: undefined }, console: { log: function () {} } };
  assert.ok(result.success);
  vm.runInNewContext(result.files[0].contents, sandbox);
  return { result: result, exitCode: sandbox.process.exitCode };
}

test('minified output is one line without optional spaces and runs the same', function () {
  ['es5', 'es6'].forEach(function (target) {
    var built = buildMin(PROGRAM, { target: target });
    var code = built.result.files[0].contents;
    assert.equal(built.exitCode, 7);
    assert.equal(code.replace(/\n$/, '').indexOf('\n'), -1);
    assert.ok(/function \w+\(\w\)\{(var|let|const) \w=(\$imul|Math\.imul)\(\w,2\);return \w\+1\|0;\}/.test(code));
    assert.ok(!/  |\/\//.test(code));
  });
});

test('minified code keeps the spaces that separate tokens', function () {
  var text = 'int pick(int x) { return x; }\n' +
    'int main() { int a = 3, b = 2; int c = a - -b; int d = a - --b; return c == 5 && d == 2 ? pick(a) : 0; }\n';
  var built = buildMin(text);
  var code = built.result.files[0].contents;
  assert.equal(built.exitCode, 3);
  assert.ok(/return \w===5&&\w===2\?\w\(\w\):0;/.test(code));
});

test('source map of minified output maps statements by column', function () {
  var built = buildMin(PROGRAM, { sourceMap: 'external' });
  var code = built.result.files[0].contents;
  var mappings = decodeMappings(JSON.parse(built.result.files[1].contents).mappings);
  var column = code.search(/var \w=\w\(3\);/);
  var m = mappings.filter(function (x) { return x.column === column; })[0];
  assert.ok(m && m.line === 0 && m.sourceLine === 5);
  column = code.search(/return \w;\}/);
  m = mappings.filter(function (x) { return x.column === column; })[0];
  assert.ok(m && m.sourceLine === 6);
});

test('the printer keeps a space between sign operators and words in minified text', function () {
  var J = require('../../src/codegen/js-ast');
  var printer = require('../../src/codegen/printer');
  function min(program) { return printer.print(program, { minify: true }).replace(/\n$/, ''); }
  function stmt(e) { return J.program([J.exprStmt(e)]); }
  assert.equal(min(stmt(J.binary('-', J.id('a'), J.unary('-', J.id('b'))))), 'a- -b;');
  assert.equal(min(stmt(J.binary('+', J.id('a'), J.unary('+', J.id('b'))))), 'a+ +b;');
  assert.equal(min(stmt(J.binary('instanceof', J.id('a'), J.id('B')))), 'a instanceof B;');
  assert.equal(min(stmt(J.unary('typeof', J.id('a')))), 'typeof a;');
  assert.equal(min(J.program([J.returnStmt(J.id('a'))])), 'return a;');
});

test('compactJs removes comments and spaces and keeps strings', function () {
  var printer = require('../../src/codegen/printer');
  assert.equal(printer.compactJs('var a = 1; // note\n/* x */ var  b = "a  b" + \'c//d\';\nreturn a + +b;'),
    'var a=1;var b="a  b"+\'c//d\';return a+ +b;');
});
