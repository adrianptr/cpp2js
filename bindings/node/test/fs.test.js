'use strict';

var assert = require('assert');
var childProcess = require('child_process');
var fs = require('fs');
var os = require('os');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <node/fs>\n#include <node/child_process>\n#include <node/process>\n#include <cstdio>\n' +
  'namespace fs = node::fs;\n' +
  'namespace cp = node::child_process;\n' +
  'int main() {\n' +
  '  std::string dir = fs::mkdtempSync(node::process::argv()[1] + "/t-");\n' +
  '  std::string file = dir + "/a.txt";\n' +
  '  fs::writeFileSync(file, "one");\n' +
  '  fs::appendFileSync(file, " two");\n' +
  '  fs::mkdirSync(dir + "/sub");\n' +
  '  printf("%s %d %d %d\\n", fs::readFileSync(file).c_str(), (int)fs::statSync(file).size(), fs::statSync(dir).isDirectory(), fs::existsSync(file + "x"));\n' +
  '  js::array<fs::Dirent> entries = fs::readdirWithTypesSync(dir);\n' +
  '  for (int i = 0; i < entries.size(); i++) { printf("%s:%d ", entries[i].name().c_str(), entries[i].isDirectory()); }\n' +
  '  int fd = fs::openSync(file, "r+");\n' +
  '  fs::writeSync(fd, "ONE"); fs::closeSync(fd);\n' +
  '  fs::Dir d = fs::opendirSync(dir); fs::Dirent e; int n = 0; while (d.readSync(e)) { n++; } d.closeSync();\n' +
  '  std::vector<unsigned char> bytes = fs::readFileBytesSync(file);\n' +
  '  printf("%s %d %d %d\\n", fs::readFileSync(file).c_str(), n, (int)bytes.size(), bytes[0]);\n' +
  '  printf("%s", cp::execSync("echo shell").c_str());\n' +
  '  js::array<std::string> args; args.push_back("-e"); args.push_back("process.stdout.write(\'spawned\'); process.exit(3)");\n' +
  '  cp::SpawnResult r = cp::spawnSync(node::process::execPath(), args);\n' +
  '  printf("%s %d\\n", r.out().c_str(), r.status());\n' +
  '  fs::readFile(file, [file, dir](js::value err, std::string text) {\n' +
  '    printf("callback %d %s\\n", err.is_null(), text.c_str());\n' +
  '    fs::stat(file, [](js::value err, fs::Stats s) { printf("stat %d\\n", s.isFile()); });\n' +
  '  });\n' +
  '  fs::promises::writeFile(dir + "/p.txt", "promised").then([dir](js::value) {\n' +
  '    fs::promises::readFile(dir + "/p.txt").done([dir](std::string s) {\n' +
  '      printf("%s\\n", s.c_str());\n' +
  '      js::object o; o.set("recursive", true); o.set("force", true); fs::rmSync(dir, o);\n' +
  '      printf("%d\\n", fs::existsSync(dir));\n' +
  '    });\n' +
  '    return js::value();\n' +
  '  });\n' +
  '  return 0;\n' +
  '}\n';

test('<node/fs>, <node/child_process>: files, directories, callbacks and promises, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var root = fs.mkdtempSync(path.join(os.tmpdir(), 'cpp2js-fs-'));
    var script = path.join(root, 'main.js');
    var run;
    var lines;
    assert.ok(result.success, support.report(result));
    fs.writeFileSync(script, result.files[0].contents);
    // argv[1] is the script itself: the program makes its directory next to it.
    run = childProcess.spawnSync(process.execPath, ['-e', 'process.argv = ["node", ' + JSON.stringify(root) +
      ']; require(' + JSON.stringify(script) + ')'], { encoding: 'utf8' });
    fs.rmSync(root, { recursive: true, force: true });
    assert.equal(run.stderr, '', target);
    lines = run.stdout.split('\n');
    assert.deepEqual(lines.slice(0, 4), ['one two 7 1 0', 'a.txt:0 sub:1 ONE two 2 7 79', 'shell', 'spawned 3']);
    // Callbacks and promises settle in an order Node.js chooses.
    assert.deepEqual(lines.slice(4).sort(), ['', '0', 'callback 1 ONE two', 'promised', 'stat 1']);
  });
});
