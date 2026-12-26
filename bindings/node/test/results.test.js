'use strict';

var assert = require('assert');
var childProcess = require('child_process');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

// The results with a fixed shape are classes with getters and setters (D-152), checked on the real Node.js.
var PROGRAM = '#include <node/v8>\n#include <node/http2>\n#include <node/module>\n#include <node/url>\n' +
  '#include <node/worker_threads>\n#include <cstdio>\n' +
  'using namespace node;\n' +
  'int main() {\n' +
  '  v8::HeapInfo *heap = v8::getHeapStatistics();\n' +
  '  js::array<v8::HeapSpaceInfo *> spaces = v8::getHeapSpaceStatistics();\n' +
  '  printf("%d %d %d\\n", heap->totalHeapSize() > 0, spaces.size() > 0, !spaces[0]->spaceName().empty());\n' +
  '  heap->setTotalHeapSize(1);\n' +
  '  printf("%d\\n", (int)heap->get("total_heap_size").to_int());\n' +
  '  http2::Settings *settings = http2::getDefaultSettings();\n' +
  '  settings->setMaxFrameSize(20000);\n' +
  '  printf("%d\\n", (int)http2::getUnpackedSettings(http2::getPackedSettings(settings))->maxFrameSize());\n' +
  '  printf("%d\\n", module::getSourceMapsSupport()->enabled());\n' +
  '  url::URLPattern *pattern = new url::URLPattern("https://example.com/:id");\n' +
  '  url::URLPatternResult *match = pattern->exec("https://example.com/7");\n' +
  '  printf("%s %s\\n", match->pathname()->input().c_str(), match->pathname()->groups().get("id").to_string().c_str());\n' +
  '  js::object options; options.set("eval", true);\n' +
  '  worker_threads::Worker *w = new worker_threads::Worker("setInterval(function () {}, 100)", options);\n' +
  '  w->once("online", [w]() {\n' +
  '    w->getHeapStatistics().done([w](v8::HeapInfo *h) {\n' +
  '      w->cpuUsage().done([w, h](process::CpuUsage u) {\n' +
  '        printf("worker %d %d\\n", h->usedHeapSize() > 0, u.user() >= 0);\n' +
  '        w->terminate();\n' +
  '      });\n' +
  '    });\n' +
  '  });\n' +
  '  return 0;\n' +
  '}\n';

test('result classes of the Node.js bindings: statistics, settings and promises, es5 and es6', function () {
  ['es5', 'es6'].forEach(function (target) {
    var result = support.build(PROGRAM, { target: target, platform: 'node' });
    var run;
    assert.ok(result.success, support.report(result));
    run = childProcess.spawnSync(process.execPath, [], { input: result.files[0].contents, encoding: 'utf8', timeout: 20000 });
    assert.equal(run.stderr, '', target);
    assert.equal(run.stdout, '1 1 1\n1\n20000\n0\n/7 7\nworker 1 1\n', target);
  });
});
