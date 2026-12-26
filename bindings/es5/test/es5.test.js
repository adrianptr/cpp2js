'use strict';

var assert = require('assert');
var path = require('path');
var test = require('../../../test/harness').test;
var support = require('../../../test/support/bindings');

var PROGRAM = '#include <es5>\n' +
  'int clicks = 0;\n' +
  'int main() {\n' +
  '  es5::Document *doc = es5::document();\n' +
  '  es5::Element *b = doc->getElementById("btn");\n' +
  '  es5::Element *p = doc->createElement("p");\n' +
  '  p->setInnerHTML("hi"); p->style()->setProperty("color", "red");\n' +
  '  doc->body()->appendChild(p);\n' +
  '  b->addEventListener("click", [](es5::Event *e) { clicks += e->clientX(); es5::console()->log("clicked", e->type()); });\n' +
  '  es5::window()->setTimeout([]() { es5::console()->log("timer", clicks); }, 10);\n' +
  '  es5::console()->log(doc->querySelectorAll("p").size(), p->tagName(), doc->title());\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: the typed DOM works on a browser and is an error on Node.js (D-025, D-118)', function () {
  var bad = support.build(PROGRAM, { platform: 'node' });
  assert.ok(!bad.success);
  assert.ok(/needs --platform browser or mixed/.test(support.report(bad)));
  ['es5', 'es6'].forEach(function (target) {
    ['browser', 'mixed'].forEach(function (platform) {
      var logs = [];
      var handlers = {};
      var timers = [];
      var body = el('body');
      var btn = el('button');
      function el(tag) {
        var o = { tagName: tag.toUpperCase(), children: [], style: { setProperty: function (k, v) { o.style[k] = v; } },
          appendChild: function (c) { o.children.push(c); return c; },
          addEventListener: function (t, h) { handlers[t] = h; } };
        return o;
      }
      support.run(PROGRAM, { target: target, platform: platform }, {
        document: { title: 'T', body: body, getElementById: function () { return btn; }, createElement: el,
          querySelectorAll: function () { return body.children; } },
        window: { setTimeout: function (f) { timers.push(f); return 1; } },
        console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
      handlers.click({ clientX: 7, type: 'click' });
      timers[0]();
      assert.deepEqual(logs, ['1 P T', 'clicked click', 'timer 7']);
      assert.equal(body.children[0].style.color, 'red');
    });
  });
});

test('<es5>: every function and method of the header compiles', function () {
  support.checkDeclarations([
    { file: path.join(__dirname, '../include/dom5/core'), include: 'es5', min: 150 },
    { file: path.join(__dirname, '../include/dom5/html'), include: 'es5', min: 50 },
    { file: path.join(__dirname, '../include/dom5/window'), include: 'es5', min: 60 },
    { file: path.join(__dirname, '../include/dom5/css'), include: 'es5', min: 200 },
    { file: path.join(__dirname, '../include/dom5/graphics'), include: 'es5', min: 70 }
  ], ['es5', 'es6'], 'browser');
});

var OBJECTS = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::XMLHttpRequest *x = new es5::XMLHttpRequest();\n' +
  '  x->open("GET", "/a");\n' +
  '  x->setOnLoad([x]() { es5::console()->log(x->status(), x->responseText()); });\n' +
  '  x->send();\n' +
  '  es5::Storage *s = es5::window()->localStorage();\n' +
  '  s->setItem("k", "v");\n' +
  '  es5::console()->log(s->getItem("k"), s->hasItem("k"), s->hasItem("z"), s->getItem("z").size(), s->length());\n' +
  '  es5::Element *e = es5::document()->getElementById("box");\n' +
  '  js::value any = e;\n' +
  '  es5::Element *same = static_cast<es5::Element *>(any);\n' +
  '  es5::Node *node = same;\n' +
  '  es5::console()->log(static_cast<es5::Element *>(any)->id(), node->parentNode()->is_null(), e->get("extra").to_int(), e->equals(node));\n' +
  '  e->setScrollTop(e->scrollTop() + 1);\n' +
  '  es5::EventHandler h = [](es5::Event *ev) { es5::console()->log(ev->clientX(), ev->target()->nodeName()); };\n' +
  '  e->addEventListener("click", h);\n' +
  '  e->removeEventListener("click", h);\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: objects are references, numbers become int, any value casts back (D-138)', function () {
  ['es5', 'es6'].forEach(function (target) {
    var logs = [];
    var stored = {};
    var added;
    var removed;
    var xhr;
    var box = { id: 'box', parentNode: null, extra: 3, scrollTop: 2.5,
      addEventListener: function (t, h) { added = h; }, removeEventListener: function (t, h) { removed = h; } };
    support.run(OBJECTS, { target: target }, {
      XMLHttpRequest: function () {
        xhr = this;
        this.open = function (m, u, async) { logs.push(m + ' ' + u + ' ' + async); };
        this.send = function () { this.status = 200; this.responseText = 'ok'; this.onload(); };
      },
      window: { localStorage: { setItem: function (k, v) { stored[k] = v; },
        getItem: function (k) { return stored.hasOwnProperty(k) ? stored[k] : null; }, length: 1 } },
      document: { getElementById: function () { return box; } },
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    added({ clientX: 7.8, target: { nodeName: 'DIV' } });
    assert.strictEqual(removed, added);
    assert.strictEqual(box.scrollTop, 3);
    assert.deepEqual(logs, ['GET /a true', '200 ok', 'v true false 0 1', 'box true 3 true', '7 DIV']);
  });
});

var CORE = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::Document *doc = es5::document();\n' +
  '  es5::HTMLElement *box = static_cast<es5::HTMLElement *>(doc->getElementById("box"));\n' +
  '  box->setTitle("t"); box->setTabIndex(2);\n' +
  '  box->setOnClick([](es5::Event *e) {\n' +
  '    es5::MouseEvent *m = static_cast<es5::MouseEvent *>(e);\n' +
  '    es5::console()->log(m->pageX(), m->target()->nodeName(), m->relatedTarget() == nullptr);\n' +
  '  });\n' +
  '  es5::MutationObserver *watch = new es5::MutationObserver([](js::array<es5::MutationRecord *> records) {\n' +
  '    es5::console()->log((int)records.size(), records[0]->type(), records[0]->addedNodes()[0]->nodeName());\n' +
  '  });\n' +
  '  js::object options;\n' +
  '  options.set("childList", true);\n' +
  '  watch->observe(box, options);\n' +
  '  es5::Range *range = doc->createRange();\n' +
  '  range->selectNode(box);\n' +
  '  es5::Node *first = box->firstChild();\n' +
  '  es5::console()->log(range->toString(), box->classList()->contains("a"), box->getBoundingClientRect()->width(), first == nullptr, box->nodeType() == es5::ELEMENT_NODE);\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: the nodes, events, ranges and observers of the DOM work (D-146)', function () {
  ['es5', 'es6'].forEach(function (target) {
    var logs = [];
    var observed;
    var notify;
    var box = { nodeType: 1, nodeName: 'DIV', firstChild: null, classList: { contains: function () { return true; } },
      getBoundingClientRect: function () { return { width: 12.5 }; } };
    support.run(CORE, { target: target }, {
      MutationObserver: function (callback) {
        notify = callback;
        this.observe = function (node, options) { observed = [node, options.childList]; };
      },
      document: { getElementById: function () { return box; }, createRange: function () {
        return { selectNode: function () {}, toString: function () { return 'selected'; } };
      } },
      console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
    assert.strictEqual(box.title, 't');
    assert.strictEqual(box.tabIndex, 2);
    assert.strictEqual(observed[0], box);
    assert.strictEqual(observed[1], true);
    box.onclick({ pageX: 3, target: box, relatedTarget: null });
    notify([{ type: 'childList', addedNodes: [{ nodeName: 'P' }] }]);
    assert.deepEqual(logs, ['selected true 12.5 true true', '3 DIV true', '1 childList P']);
  });
});

var ELEMENTS = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::HTMLInputElement *in = static_cast<es5::HTMLInputElement *>(es5::document()->getElementById("in"));\n' +
  '  in->setValue("7"); in->setMaxLength(4);\n' +
  '  es5::HTMLTableElement *table = static_cast<es5::HTMLTableElement *>(es5::document()->getElementById("t"));\n' +
  '  es5::HTMLTableCellElement *cell = table->insertRow()->insertCell();\n' +
  '  cell->setColSpan(2);\n' +
  '  es5::console()->log(in->value(), in->checkValidity(), in->validity()->valueMissing(), in->form() == nullptr, (int)table->rows().size());\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: the elements of HTML have their own interfaces (D-146)', function () {
  var logs = [];
  var cell = {};
  var input = { checkValidity: function () { return false; }, validity: { valueMissing: true }, form: null };
  var table = { rows: [], insertRow: function (at) {
    var row = { at: at, insertCell: function () { return cell; } };
    this.rows.push(row);
    return row;
  } };
  support.run(ELEMENTS, {}, {
    document: { getElementById: function (id) { return id === 'in' ? input : table; } },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  assert.deepEqual(logs, ['7 false true true 1']);
  assert.strictEqual(input.maxLength, 4);
  assert.strictEqual(cell.colSpan, 2);
  assert.strictEqual(table.rows[0].at, -1);
});

var WINDOW = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::Window *w = es5::window();\n' +
  '  w->history()->pushState(1, "", "/next");\n' +
  '  w->navigator()->geolocation()->getCurrentPosition(\n' +
  '    [](es5::GeolocationPosition *p) { es5::console()->log(p->coords()->latitude(), p->timestamp()); });\n' +
  '  es5::MediaQueryList *wide = w->matchMedia("(min-width: 9px)");\n' +
  '  wide->addListener([](es5::MediaQueryList *m) { es5::console()->log(m->matches()); });\n' +
  '  es5::console()->assertion(false, "no");\n' +
  '  es5::console()->log(w->location()->hostName(), w->location()->pathName(), w->performance()->now(), w->innerWidth());\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: the window and the objects of the browser (D-146)', function () {
  var logs = [];
  var pushed;
  var position;
  var listener;
  var media = { matches: true, addListener: function (f) { listener = f; } };
  support.run(WINDOW, {}, {
    window: { history: { pushState: function (state, title, url) { pushed = [state, title, url].join(); } },
      navigator: { geolocation: { getCurrentPosition: function (f) { position = f; } } },
      matchMedia: function () { return media; }, location: { hostname: 'h', pathname: '/p' },
      performance: { now: function () { return 1.5; } }, innerWidth: 800 },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); },
      assert: function (condition, message) { logs.push(condition + ' ' + message); } } });
  position({ coords: { latitude: 45.5 }, timestamp: 9 });
  listener(media);
  assert.strictEqual(pushed, '1,,/next');
  assert.deepEqual(logs, ['false no', 'h /p 1.5 800', '45.5 9', 'true']);
});

var STYLE = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::CSSStyleDeclaration *style = es5::document()->body()->style();\n' +
  '  style->setBackgroundColor("red"); style->setCssFloat("left");\n' +
  '  es5::CSSStyleSheet *sheet = es5::document()->styleSheets()[0];\n' +
  '  es5::CSSStyleRule *rule = static_cast<es5::CSSStyleRule *>(sheet->cssRules()[0]);\n' +
  '  es5::console()->log(style->backgroundColor(), sheet->insertRule("p {}"), rule->selectorText(), rule->type() == es5::STYLE_RULE);\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: style properties, style sheets and rules (D-146)', function () {
  var logs = [];
  var style = {};
  var sheet = { cssRules: [{ selectorText: 'a', type: 1 }], insertRule: function (rule, at) { return at; } };
  support.run(STYLE, {}, { document: { body: { style: style }, styleSheets: [sheet] },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  assert.strictEqual(style.cssFloat, 'left');
  assert.deepEqual(logs, ['red 0 a true']);
});

var CANVAS = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::HTMLCanvasElement *canvas = static_cast<es5::HTMLCanvasElement *>(es5::document()->getElementById("c"));\n' +
  '  canvas->setWidth(20);\n' +
  '  es5::CanvasRenderingContext2D *g = canvas->getContext("2d");\n' +
  '  g->setFillStyle("red"); g->setLineWidth(1.5); g->fillRect(0, 0, 4, 4);\n' +
  '  es5::ImageData *pixels = g->getImageData(0, 0, 1, 1);\n' +
  '  js::array<int> data = pixels->data();\n' +
  '  data.set(0, data[0] + 1);\n' +
  '  g->putImageData(pixels, 0, 0);\n' +
  '  es5::Image *image = new es5::Image();\n' +
  '  image->setSrc("a.png");\n' +
  '  g->drawImage(image, 1, 2);\n' +
  '  (new es5::Audio("a.mp3"))->play();\n' +
  '  es5::console()->log(g->measureText("ab")->width(), data[0]);\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: canvas 2D, images and audio (D-146)', function () {
  var logs = [];
  var drawn = [];
  var pixels = { data: [9, 0, 0, 0] };
  var context = { fillRect: function () {}, getImageData: function () { return pixels; },
    putImageData: function (d) { drawn.push(d === pixels); },
    drawImage: function (image, x, y) { drawn.push(image.src + ' ' + x + ' ' + y); },
    measureText: function (text) { return { width: text.length * 2.5 }; } };
  var canvas = { getContext: function () { return context; } };
  support.run(CANVAS, {}, {
    document: { getElementById: function () { return canvas; } },
    Image: function () {},
    Audio: function (url) { this.play = function () { drawn.push('play ' + url); }; },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  assert.strictEqual(canvas.width, 20);
  assert.strictEqual(context.fillStyle, 'red');
  assert.strictEqual(context.lineWidth, 1.5);
  assert.deepEqual(drawn, [true, 'a.png 1 2', 'play a.mp3']);
  assert.deepEqual(logs, ['5 10']);
});

var IO = '#include <es5>\n' +
  'int main() {\n' +
  '  es5::FileReader *reader = new es5::FileReader();\n' +
  '  es5::HTMLInputElement *input = static_cast<es5::HTMLInputElement *>(es5::document()->getElementById("f"));\n' +
  '  es5::File *file = input->files()[0];\n' +
  '  reader->setOnLoad([reader]() { es5::console()->log(reader->result().to_string()); });\n' +
  '  reader->readAsText(file);\n' +
  '  es5::console()->log(file->name(), file->size(), es5::URL::createObjectURL(file));\n' +
  '  es5::Worker *worker = new es5::Worker("w.js");\n' +
  '  worker->setOnMessage([](es5::MessageEvent *e) { es5::console()->log(e->data().to_int()); });\n' +
  '  worker->postMessage(2);\n' +
  '  es5::IDBOpenDBRequest *open = es5::window()->indexedDB()->open("db", 1);\n' +
  '  open->setOnUpgradeNeeded([](es5::IDBVersionChangeEvent *e) { es5::console()->log(e->newVersion()); });\n' +
  '  es5::keyRange()->only(3);\n' +
  '  es5::workerScope()->postMessage("up");\n' +
  '  return 0;\n' +
  '}\n';

test('<es5>: files, workers and IndexedDB (D-146)', function () {
  var logs = [];
  var sent = [];
  var worker;
  var request = {};
  var file = { name: 'a.txt', size: 3 };
  support.run(IO, {}, {
    FileReader: function () {
      this.readAsText = function (blob) { this.result = blob.name + ' text'; this.onload(); };
    },
    Worker: function (url) { worker = this; this.postMessage = function (m) { sent.push(url + ' ' + m); }; },
    URL: { createObjectURL: function () { return 'blob:1'; } },
    IDBKeyRange: { only: function (v) { sent.push('only ' + v); return {}; } },
    self: { postMessage: function (m) { sent.push(m); } },
    window: { indexedDB: { open: function (name, version) { sent.push(name + version); return request; } } },
    document: { getElementById: function () { return { files: [file] }; } },
    console: { log: function () { logs.push(Array.prototype.join.call(arguments, ' ')); } } });
  worker.onmessage({ data: 7 });
  request.onupgradeneeded({ newVersion: 1 });
  assert.deepEqual(sent, ['w.js 2', 'db1', 'only 3', 'up']);
  assert.deepEqual(logs, ['a.txt text', 'a.txt 3 blob:1', '7', '1']);
});
