'use strict';

/**
 * The runtime of cooperative threads (D-126): the scheduler and what coroutines need. Emitted only in programs that
 * suspend, after the other helpers.
 */

var J = require('./js-ast');

var SCHEDULER = [
  'var $threads = [];',
  'var $current = null;',
  'var $lastId = 0;',
  '// Counts what may unblock a thread: a round of the scheduler without any is a deadlock.',
  'var $epoch = 0;',
  'function __cpp2js_wake() {',
  '  $epoch++;',
  '}',
  'function __cpp2js_spawn(f, arg) {',
  '  var t = { id: ++$lastId, f: f.get ? f.get() : f, arg: arg, co: null, done: false, wake: 0, deadline: 0 };',
  '  $threads.push(t);',
  '  $epoch++;',
  '  return t.id;',
  '}',
  'function __cpp2js_current() {',
  '  return $current === null ? 0 : $current.id;',
  '}',
  'function __cpp2js_done(id) {',
  '  var i;',
  '  for (i = 0; i < $threads.length; i++) {',
  '    if ($threads[i].id === id) {',
  '      return $threads[i].done;',
  '    }',
  '  }',
  '  return true;',
  '}',
  '// The current thread waits for something that may also happen at time `ms` (0: no time limit).',
  'function __cpp2js_deadline(ms) {',
  '  if ($current !== null) {',
  '    $current.deadline = ms;',
  '  }',
  '}',
  'function $sched(main) {',
  '  var seen, now, next, i, t, r;',
  '  var first = { id: ++$lastId, f: main, arg: undefined, co: null, done: false, wake: 0, deadline: 0 };',
  '  $threads.push(first);',
  '  for (;;) {',
  '    seen = $epoch;',
  '    now = Date.now();',
  '    next = Infinity;',
  '    for (i = 0; i < $threads.length; i++) {',
  '      t = $threads[i];',
  '      if (t.done) {',
  '        continue;',
  '      }',
  '      if (t.wake > now) {',
  '        next = Math.min(next, t.wake);',
  '        continue;',
  '      }',
  '      $current = t;',
  '      if (t.co === null) {',
  '        t.co = t.f(t.arg);',
  '      }',
  '      r = $isCo(t.co) ? t.co.next() : { done: true, value: t.co };',
  '      if (r.done) {',
  '        t.done = true;',
  '        $epoch++;',
  '        if (t === first) {',
  '          return r.value;',
  '        }',
  '      } else if (r.value > 0) {',
  '        t.wake = now + r.value;',
  '        next = Math.min(next, t.wake);',
  '      } else if (r.value < 0) {',
  '        $epoch++;',
  '      } else if (t.deadline > 0) {',
  '        next = Math.min(next, t.deadline);',
  '      }',
  '    }',
  '    $threads = $threads.filter(function (x) { return !x.done; });',
  '    if ($epoch === seen) {',
  '      if (next === Infinity) {',
  '        // As a program that aborts: the message and status 134.',
  '        t = \'cpp2js: deadlock: every thread is blocked\\n\';',
  '        if (typeof process !== \'undefined\' && process.stderr) {',
  '          process.stderr.write(t);',
  '        } else {',
  '          console.error(t);',
  '        }',
  '        return 134;',
  '      }',
  '      while (Date.now() < next) {',
  '        // JavaScript cannot sleep synchronously.',
  '      }',
  '    }',
  '  }',
  '}',
  '// Runs a coroutine where nothing can suspend it.',
  'function $drain(v) {',
  '  var r;',
  '  if (!$isCo(v)) {',
  '    return v;',
  '  }',
  '  r = v.next();',
  '  if (!r.done) {',
  '    throw new Error(\'cpp2js: a thread cannot block in a static initializer, an array destructor or a JavaScript callback\');',
  '  }',
  '  return r.value;',
  '}'
];

var ES6 = [
  'function $isCo(v) {',
  '  return v !== null && typeof v === \'object\' && typeof v.next === \'function\' && typeof v.throw === \'function\';',
  '}',
  'function* $co(v) {',
  '  return $isCo(v) ? yield* v : v;',
  '}'
];

var ES5 = [
  'function $isCo(v) {',
  '  return v !== null && typeof v === \'object\' && v.$co === true;',
  '}',
  'function $coroutine(step) {',
  '  return { $co: true, next: step };',
  '}',
  'function $step(d, v) {',
  '  return $isCo(d) ? d.next(v) : { done: true, value: d };',
  '}'
];

/** The other helpers that call the program, in their version for coroutines. */
var REPLACEMENTS = {
  // A destructor may block (it joins threads): `delete` delegates to it.
  $del: [
    '$del = function (p) {',
    '  return p.a !== null ? p.get().$dtor() : undefined;',
    '};'
  ],
  $delArr: [
    '$delArr = function (p) {',
    '  var i;',
    '  if (p.a !== null && p.i !== undefined) {',
    '    for (i = p.a.length - 1; i >= p.i; i--) {',
    '      $drain(p.a[i].$dtor());',
    '    }',
    '  }',
    '};'
  ],
  $destroyRange: [
    '$destroyRange = function (a, from, to) {',
    '  var i;',
    '  for (i = from; i < to; i++) {',
    '    if (a[i] && a[i].$dtor) {',
    '      $drain(a[i].$dtor());',
    '    }',
    '  }',
    '};'
  ],
  $dtorArray: [
    '$dtorArray = function (a) {',
    '  var i;',
    '  for (i = a.length - 1; i >= 0; i--) {',
    '    if (Array.isArray(a[i])) {',
    '      $dtorArray(a[i]);',
    '    } else {',
    '      $drain(a[i].$dtor());',
    '    }',
    '  }',
    '};'
  ],
  $atexit: [
    '$runExit = function () {',
    '  while ($exits.length) {',
    '    $drain($exits.pop()());',
    '  }',
    '};'
  ],
  $jsFn: [
    '$jsFn = function (p) {',
    '  var f = p.a === null ? null : p.get();',
    '  return f === null ? null : function () {',
    '    return $drain(f.apply(this, arguments));',
    '  };',
    '};'
  ]
};

/**
 * @param {Object} needed The names of the helpers in the program.
 * @param {string} target 'es5' or 'es6'.
 * @returns {Object} The statement that declares the runtime.
 */
function statement(needed, target) {
  var lines = (target === 'es6' ? ES6 : ES5).concat(SCHEDULER);
  Object.keys(REPLACEMENTS).sort().forEach(function (name) {
    if (needed[name]) {
      lines = lines.concat(REPLACEMENTS[name]);
    }
  });
  return J.rawStmt(lines);
}

module.exports = {
  statement: statement
};
