'use strict';

/**
 * Cooperative threads (D-126): in a program that uses `<thread>` or `<mutex>`, any function may have to
 * suspend the thread it runs on. This pass rewrites the generated JavaScript so that it can.
 *
 * Every call of the program becomes a delegation, which runs the callee to completion, passing its
 * suspensions on, when the callee returns a coroutine and gives the value back otherwise. A function
 * with delegations is a coroutine: a generator on the ES6 target, a state machine on ES5. The library
 * suspends with `__cpp2js_park(n)`, which becomes a `yield`.
 */

var J = require('./js-ast');

var PARK = '__cpp2js_park';

/** Methods that the runtime calls directly: they never suspend. */
var SYNCHRONOUS = { constructor: true, __cget: true, __cset: true };

/** Native objects whose functions never call the program. */
var NATIVE = { Math: true, String: true, Array: true, Object: true, Number: true };

var FUNCTIONS = { FunctionExpression: true, FunctionDeclaration: true, ArrowFunctionExpression: true,
  MethodDefinition: true };

/** Whether `v` is a node of the JavaScript tree (other objects are annotations of the lowering). */
function isNode(v) {
  return !!v && typeof v === 'object' && typeof v.type === 'string';
}

/** A copy of a tree, without shared nodes (annotations and source locations are shared). */
function copy(n) {
  var out = {};
  Object.keys(n).forEach(function (key) {
    var v = n[key];
    if (isNode(v)) {
      out[key] = copy(v);
    } else if (Array.isArray(v)) {
      out[key] = v.map(function (item) {
        // Object properties, switch cases and declarators have no type of their own.
        return item && typeof item === 'object' ? copy(item) : item;
      });
    } else {
      out[key] = v;
    }
  });
  return out;
}

/** Calls `fn(child, set)` for every node directly under `n`. */
function eachChild(n, fn) {
  Object.keys(n).forEach(function (key) {
    var v = n[key];
    if (!v || typeof v !== 'object' || key === 'loc') {
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(function (item, i) {
        if (item && typeof item === 'object') {
          if (isNode(item)) {
            fn(item, function (x) { v[i] = x; });
          } else {
            // Object properties, switch cases and declarators have no type of their own.
            eachChild(item, fn);
          }
        }
      });
    } else if (isNode(v)) {
      fn(v, function (x) { n[key] = x; });
    }
  });
}

/** Whether `test` holds for a node of `n`, without entering functions. */
function contains(n, test) {
  var found = false;
  if (test(n)) {
    return true;
  }
  if (!FUNCTIONS[n.type]) {
    eachChild(n, function (child) {
      found = found || contains(child, test);
    });
  }
  return found;
}

function isThis(n) { return n.type === 'ThisExpression'; }
function isYield(n) { return n.type === 'YieldExpression'; }
/** A statement that cannot stay as it is inside a state machine. */
function isSuspendingOrJump(n) {
  return n.type === 'YieldExpression' || n.type === 'ReturnStatement' || n.type === 'BreakStatement' ||
    n.type === 'ContinueStatement';
}

/** Whether `fn` is the constructor function of an ES5 class. */
function isConstructor(fn, classes) {
  return !!fn.id && (classes[fn.id.name] === true || fn.type === 'FunctionExpression');
}

/** The names that are used as classes: `new X` and `X.prototype`. */
function classNames(n, out) {
  var target = null;
  if (n.type === 'NewExpression') {
    target = n.callee;
  } else if (n.type === 'MemberExpression' && !n.computed && n.property.name === 'prototype') {
    target = n.object;
  }
  if (target && target.type === 'Identifier') {
    out[target.name] = true;
  }
  eachChild(n, function (child) { classNames(child, out); });
}

/** A `__js__` fragment is wrapped in a function of its own, which stays as it is. */
function isFragment(fn) {
  return fn.body.body.some(function (s) { return s.type === 'RawStatement'; });
}

function location(to, from) {
  if (from.loc) {
    to.loc = from.loc;
  }
  return to;
}

function yieldNode(argument, delegate) {
  return { type: 'YieldExpression', argument: argument, delegate: delegate };
}

/**
 * Turns the calls in `n` into delegations.
 *
 * @param {Object} context `es6`, and `inside`: whether `n` is in a function that can suspend.
 * @returns {Object} The node that replaces `n`.
 */
function colour(n, context) {
  var inner;
  if (FUNCTIONS[n.type]) {
    return colourFunction(n, context);
  }
  // A function given to a runtime helper (an element factory) is called by it, which cannot suspend.
  if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === '$array') {
    n.arguments.forEach(function (a) {
      if (FUNCTIONS[a.type]) {
        a.synchronous = true;
      }
    });
  }
  eachChild(n, function (child, set) {
    set(colour(child, context));
  });
  if (n.type !== 'CallExpression') {
    return n;
  }
  inner = n.callee;
  if (inner.type === 'Identifier' && inner.name === PARK) {
    return location(yieldNode(n.arguments[0], false), n);
  }
  if (inner.type === 'Super' || (inner.type === 'MemberExpression' && inner.object.type === 'Identifier' &&
      NATIVE[inner.object.name])) {
    return n;
  }
  // The call of a `__js__` fragment, `(function () {...}).call(this, ...)`.
  if (inner.type === 'MemberExpression' && inner.object.type === 'FunctionExpression' &&
      isFragment(inner.object)) {
    return n;
  }
  if (!context.inside) {
    // Outside functions (initializers of static objects) nothing can suspend.
    return location(J.call(J.id('$drain'), [n]), n);
  }
  context.found = true;
  return location(yieldNode(context.es6 ? J.call(J.id('$co'), [n]) : n, true), n);
}

function colourFunction(fn, context) {
  var own;
  var usesThis;
  if (fn.type === 'MethodDefinition' && SYNCHRONOUS[fn.key]) {
    return fn;
  }
  if (isFragment(fn)) {
    return fn;
  }
  if (fn.synchronous || isConstructor(fn, context.classes)) {
    // `new` and helpers need a plain function: what it calls cannot suspend.
    fn.body.body = fn.body.body.map(function (s) {
      return colour(s, { es6: context.es6, classes: context.classes, inside: false });
    });
    return fn;
  }
  own = { es6: context.es6, classes: context.classes, inside: true, found: false };
  fn.body.body = fn.body.body.map(function (s) { return colour(s, own); });
  if (!own.found && !contains(fn.body, isYield)) {
    return fn;
  }
  if (!context.es6) {
    compile(fn);
    return fn;
  }
  fn.generator = true;
  if (fn.type === 'ArrowFunctionExpression') {
    usesThis = contains(fn.body, isThis);
    fn.type = 'FunctionExpression';
    fn.id = null;
    // A generator cannot be an arrow function.
    if (usesThis) {
      return J.call(J.member(fn, 'bind'), [J.thisExpr()]);
    }
  }
  return fn;
}

// ---------------------------------------------------------------------------
// The state machine of the ES5 target.

function Machine() {
  this.cases = [];
  this.current = null;
  this.variables = [];
  this.functions = [];
  this.temporaries = 0;
  this.frames = [];
  this.start(this.label());
}

Machine.prototype.label = function () {
  this.cases.push({ test: null, body: [] });
  return this.cases.length - 1;
};

/** Continues the code of state `state`, which must follow the current one or be reached by a jump. */
Machine.prototype.start = function (state) {
  var c = this.cases[state];
  c.test = J.literal(state);
  c.order = this.order = (this.order || 0) + 1;
  this.current = c.body;
};

Machine.prototype.emit = function (statement) {
  this.current.push(statement);
};

Machine.prototype.evaluate = function (expression) {
  this.emit(J.exprStmt(expression));
};

Machine.prototype.jump = function (state) {
  return [J.exprStmt(J.assign(J.id('$co_s'), J.literal(state))), J.continueStmt('$co_m')];
};

Machine.prototype.goTo = function (state) {
  var self = this;
  this.jump(state).forEach(function (s) { self.emit(s); });
};

Machine.prototype.branch = function (test, state) {
  this.emit(J.ifStmt(test, J.block(this.jump(state))));
};

/** Falls through to `state`, the next to be written. */
Machine.prototype.enter = function (state) {
  this.goTo(state);
  this.start(state);
};

Machine.prototype.temporary = function () {
  var name = '$co_y' + (++this.temporaries);
  this.variables.push(name);
  return J.id(name);
};

/** Keeps the value of an expression that is evaluated before a suspension. */
Machine.prototype.save = function (expression) {
  var t;
  if (expression.type === 'Literal' || expression.type === 'ThisExpression' || expression.type === 'Super') {
    return expression;
  }
  t = this.temporary();
  this.evaluate(J.assign(t, expression));
  return t;
};

/**
 * Evaluates a list of expressions from left to right; returns expressions without suspensions that give
 * their values.
 */
Machine.prototype.list = function (expressions) {
  var last = -1;
  var i;
  var out = [];
  for (i = 0; i < expressions.length; i++) {
    if (contains(expressions[i], isYield)) {
      last = i;
    }
  }
  for (i = 0; i < expressions.length; i++) {
    out.push(i <= last ? this.save(this.expression(expressions[i])) : expressions[i]);
  }
  return out;
};

/** Writes the suspensions of `e` and returns an expression without any that gives its value. */
Machine.prototype.expression = function (e) {
  var self = this;
  var t;
  var end;
  var other;
  var parts;
  var target;
  var i;
  if (!contains(e, isYield)) {
    return e;
  }
  switch (e.type) {
    case 'YieldExpression':
      return this.suspension(e);
    case 'LogicalExpression':
      t = this.temporary();
      end = this.label();
      this.evaluate(J.assign(t, this.expression(e.left)));
      this.branch(e.operator === '&&' ? J.unary('!', t) : t, end);
      this.evaluate(J.assign(t, this.expression(e.right)));
      this.enter(end);
      return t;
    case 'ConditionalExpression':
      t = this.temporary();
      other = this.label();
      end = this.label();
      this.branch(J.unary('!', this.expression(e.test)), other);
      this.evaluate(J.assign(t, this.expression(e.consequent)));
      this.goTo(end);
      this.start(other);
      this.evaluate(J.assign(t, this.expression(e.alternate)));
      this.enter(end);
      return t;
    case 'SequenceExpression':
      for (i = 0; i < e.expressions.length - 1; i++) {
        this.evaluate(this.expression(e.expressions[i]));
      }
      return this.expression(e.expressions[e.expressions.length - 1]);
    case 'BinaryExpression':
      parts = this.list([e.left, e.right]);
      return location(J.binary(e.operator, parts[0], parts[1]), e);
    case 'UnaryExpression':
      return location(J.unary(e.operator, this.expression(e.argument)), e);
    case 'UpdateExpression':
      return location(J.update(e.operator, this.reference(e.argument, false), e.prefix), e);
    case 'AssignmentExpression':
      if (!contains(e.right, isYield)) {
        return location(J.assign(this.reference(e.left, false), e.right, e.operator), e);
      }
      target = this.reference(e.left, true);
      if (e.operator === '=') {
        return location(J.assign(target, this.expression(e.right)), e);
      }
      // `x += f()` reads `x` before the call.
      t = this.save(target);
      return location(J.assign(target, J.binary(e.operator.slice(0, -1), t, this.expression(e.right))), e);
    case 'MemberExpression':
      parts = this.list(e.computed ? [e.object, e.property] : [e.object]);
      return location(J.member(parts[0], e.computed ? parts[1] : e.property.name, e.computed), e);
    case 'CallExpression':
    case 'NewExpression':
      return this.callExpression(e);
    case 'ArrayExpression':
      return location(J.array(this.list(e.elements)), e);
    case 'ObjectExpression':
      parts = this.list(e.properties.map(function (p) { return p.value; }));
      return location(J.object(e.properties.map(function (p, n) { return J.property(p.key, parts[n]); })), e);
    default:
      // A node the lowering does not build around calls.
      eachChild(e, function (child, set) { set(self.expression(child)); });
      return e;
  }
};

/** An assignable expression whose object and key are already evaluated. */
Machine.prototype.reference = function (e, saved) {
  var parts;
  if (e.type !== 'MemberExpression') {
    return e;
  }
  parts = this.list(e.computed ? [e.object, e.property] : [e.object]);
  if (saved) {
    parts = parts.map(this.save, this);
  }
  return J.member(parts[0], e.computed ? parts[1] : e.property.name, e.computed);
};

Machine.prototype.callExpression = function (e) {
  var build = e.type === 'CallExpression' ? J.call : J.newExpr;
  var args = e.arguments;
  var callee = e.callee;
  var object;
  var suspends = args.some(function (a) { return contains(a, isYield); });
  if (callee.type === 'MemberExpression') {
    object = this.expression(callee.object);
    if (suspends) {
      object = this.save(object);
    }
    callee = J.member(object, callee.computed ? this.expression(callee.property) : callee.property.name,
      callee.computed);
  } else {
    callee = this.expression(callee);
    if (suspends) {
      callee = this.save(callee);
    }
  }
  return location(build(callee, this.list(args)), e);
};

/** A `yield`: a suspension of this function, or the delegation to what a call returned. */
Machine.prototype.suspension = function (e) {
  var argument = this.expression(e.argument);
  var t = this.temporary();
  var resume = this.label();
  if (e.delegate) {
    this.evaluate(J.assign(J.id('$co_d'), argument));
    this.enter(resume);
    this.emit(location(J.exprStmt(J.assign(J.id('$co_r'), J.call(J.id('$step'), [J.id('$co_d'), J.id('$co_in')]))), e));
    this.emit(J.ifStmt(J.unary('!', J.member(J.id('$co_r'), 'done')), J.block([J.returnStmt(J.id('$co_r'))])));
    this.evaluate(J.assign(t, J.member(J.id('$co_r'), 'value')));
    return t;
  }
  this.evaluate(J.assign(J.id('$co_s'), J.literal(resume)));
  this.emit(J.returnStmt(J.object([J.property('done', J.literal(false)), J.property('value', argument)])));
  this.start(resume);
  return J.literal(0);
};

Machine.prototype.statements = function (list) {
  var self = this;
  list.forEach(function (s) { self.statement(s, []); });
};

/** Where the `finally` block number `k` finds how to go on: a state, or `{e: exception}`. */
function completionOf(k) {
  return J.member(J.id('$co_c'), J.literal(k), true);
}

/** Runs the `finally` blocks of the `try` statements left by a jump to the frame at `depth`. */
Machine.prototype.leave = function (depth) {
  var i;
  var frame;
  var back;
  var saved = this.frames;
  for (i = saved.length - 1; i >= depth; i--) {
    frame = saved[i];
    if (!frame.handler) {
      continue;
    }
    this.evaluate(J.call(J.member(J.id('$co_t'), 'pop'), []));
    if (frame.finalizer !== null) {
      back = this.label();
      this.evaluate(J.assign(completionOf(frame.completion), J.literal(back)));
      this.goTo(frame.finalizer);
      this.start(back);
    }
  }
};

Machine.prototype.jumpStatement = function (s) {
  var isBreak = s.type === 'BreakStatement';
  var i;
  var frame;
  for (i = this.frames.length - 1; i >= 0; i--) {
    frame = this.frames[i];
    if (frame.handler || (!isBreak && frame.continueState === undefined)) {
      continue;
    }
    if (s.label ? frame.labels.indexOf(s.label.name) !== -1 : (!isBreak || frame.unlabeled)) {
      this.leave(i + 1);
      this.goTo(isBreak ? frame.breakState : frame.continueState);
      return;
    }
  }
  throw new Error('cpp2js: jump without a target in a coroutine');
};

Machine.prototype.loop = function (s, labels) {
  var head = this.label();
  var next = this.label();
  var end = this.label();
  if (s.type === 'ForStatement' && s.init) {
    if (s.init.type === 'VariableDeclaration') {
      this.statement(s.init, []);
    } else {
      this.evaluate(this.expression(s.init));
    }
  }
  this.enter(head);
  if (s.type !== 'DoWhileStatement' && s.test) {
    this.branch(J.unary('!', this.expression(s.test)), end);
  }
  this.frames.push({ labels: labels, unlabeled: true, breakState: end, continueState: next });
  this.statement(s.body, []);
  this.frames.pop();
  this.enter(next);
  if (s.type === 'DoWhileStatement') {
    this.branch(this.expression(s.test), head);
    this.goTo(end);
  } else {
    if (s.update) {
      this.evaluate(this.expression(s.update));
    }
    this.goTo(head);
  }
  this.start(end);
};

Machine.prototype.switchStatement = function (s, labels) {
  var discriminant = this.save(this.expression(s.discriminant));
  var end = this.label();
  var states = s.cases.map(this.label, this);
  var fallback = end;
  var self = this;
  s.cases.forEach(function (c, i) {
    if (!c.test) {
      fallback = states[i];
    } else {
      self.branch(J.binary('===', discriminant, c.test), states[i]);
    }
  });
  this.goTo(fallback);
  this.frames.push({ labels: labels, unlabeled: true, breakState: end });
  s.cases.forEach(function (c, i) {
    if (i) {
      self.goTo(states[i]);
    }
    self.start(states[i]);
    self.statements(c.consequent);
  });
  this.frames.pop();
  this.enter(end);
};

Machine.prototype.tryStatement = function (s) {
  var end = this.label();
  var handler = s.handler ? this.label() : null;
  var finalizer = s.finalizer ? this.label() : null;
  var completion = ++this.temporaries;
  var frame = { handler: true, finalizer: finalizer, completion: completion };
  var self = this;
  function push(catchState, finallyState) {
    self.evaluate(J.call(J.member(J.id('$co_t'), 'push'), [J.array([J.literal(catchState),
      J.literal(finallyState), J.literal(completion)])]));
  }
  function finish() {
    if (finalizer === null) {
      self.goTo(end);
    } else {
      self.evaluate(J.assign(completionOf(completion), J.literal(end)));
      self.goTo(finalizer);
    }
  }
  push(handler, finalizer);
  this.frames.push(frame);
  this.statement(s.block, []);
  this.evaluate(J.call(J.member(J.id('$co_t'), 'pop'), []));
  this.frames.pop();
  finish();
  if (handler !== null) {
    this.start(handler);
    this.variables.push(s.param.name);
    this.evaluate(J.assign(J.id(s.param.name), J.id('$co_e')));
    if (finalizer !== null) {
      // Exceptions of the handler still run the `finally` block.
      push(null, finalizer);
      this.frames.push(frame);
    }
    this.statement(s.handler, []);
    if (finalizer !== null) {
      this.evaluate(J.call(J.member(J.id('$co_t'), 'pop'), []));
      this.frames.pop();
    }
    finish();
  }
  if (finalizer !== null) {
    this.start(finalizer);
    this.statement(s.finalizer, []);
    // The completion is the state to continue with, or the exception on its way out.
    this.emit(J.ifStmt(J.binary('!==', J.unary('typeof', completionOf(completion)), J.literal('number')),
      J.block([J.throwStmt(J.member(completionOf(completion), 'e'))])));
    this.evaluate(J.assign(J.id('$co_s'), completionOf(completion)));
    this.emit(J.continueStmt('$co_m'));
  }
  this.start(end);
};

Machine.prototype.statement = function (s, labels) {
  var self = this;
  var other;
  var end;
  var value;
  if (s.type === 'VariableDeclaration') {
    s.declarations.forEach(function (d) {
      self.variables.push(d.id.name);
      if (d.init) {
        self.evaluate(location(J.assign(d.id, self.expression(d.init)), s));
      }
    });
    return;
  }
  if (s.type === 'FunctionDeclaration') {
    this.functions.push(s);
    return;
  }
  // A statement without suspensions, jumps or declarations to hoist stays as it is.
  if (!contains(s, isSuspendingOrJump) && !contains(s, function (n) {
    return n.type === 'VariableDeclaration';
  })) {
    this.emit(s);
    return;
  }
  switch (s.type) {
    case 'BlockStatement':
      this.statements(s.body);
      return;
    case 'ExpressionStatement':
      value = this.expression(s.expression);
      if (value.type !== 'Identifier' && value.type !== 'Literal') {
        this.emit(location(J.exprStmt(value), s));
      }
      return;
    case 'ReturnStatement':
      value = s.argument ? this.save(this.expression(s.argument)) : null;
      this.leave(0);
      this.emit(location(J.returnStmt(J.object([J.property('done', J.literal(true)),
        J.property('value', value || J.unary('void', J.literal(0)))])), s));
      return;
    case 'ThrowStatement':
      this.emit(location(J.throwStmt(this.expression(s.argument)), s));
      return;
    case 'IfStatement':
      other = this.label();
      end = this.label();
      this.branch(J.unary('!', this.expression(s.test)), other);
      this.statement(s.consequent, []);
      this.goTo(end);
      this.start(other);
      if (s.alternate) {
        this.statement(s.alternate, []);
      }
      this.enter(end);
      return;
    case 'WhileStatement':
    case 'DoWhileStatement':
    case 'ForStatement':
      this.loop(s, labels);
      return;
    case 'SwitchStatement':
      this.switchStatement(s, labels);
      return;
    case 'LabeledStatement':
      if (/^(While|DoWhile|For|Switch|Labeled)Statement$/.test(s.body.type)) {
        this.statement(s.body, labels.concat(s.label.name));
        return;
      }
      end = this.label();
      this.frames.push({ labels: labels.concat(s.label.name), unlabeled: false, breakState: end });
      this.statement(s.body, []);
      this.frames.pop();
      this.enter(end);
      return;
    case 'BreakStatement':
    case 'ContinueStatement':
      this.jumpStatement(s);
      return;
    case 'TryStatement':
      this.tryStatement(s);
      return;
    default:
      this.emit(s);
  }
};

/**
 * `this` and `arguments` of the function, not of the fragments inside it: the state machine runs in a function
 * of its own.
 */
function replaceThis(n) {
  if (n.type === 'ThisExpression') {
    return J.id('$co_this');
  }
  if (n.type === 'Identifier' && n.name === 'arguments') {
    return J.id('$co_args');
  }
  if (!FUNCTIONS[n.type]) {
    eachChild(n, function (child, set) { set(replaceThis(child)); });
  }
  return n;
}

/** Rewrites the body of an ES5 function with suspensions as a state machine. */
function compile(fn) {
  var machine = new Machine();
  var cases;
  var names = [];
  var step;
  var head = [];
  fn.body.body = fn.body.body.map(replaceThis);
  machine.statements(fn.body.body);
  machine.emit(J.returnStmt(J.object([J.property('done', J.literal(true)),
    J.property('value', J.unary('void', J.literal(0)))])));
  // The cases are written in the order they were started: falling through follows it.
  cases = machine.cases.filter(function (c) { return c.test; }).sort(function (a, b) {
    return a.order - b.order;
  }).map(function (c) { return J.switchCase(c.test, c.body); });
  machine.variables.forEach(function (name) {
    if (names.indexOf(name) === -1) {
      names.push(name);
    }
  });
  head.push(J.varDecl('var', [{ name: '$co_this', init: J.thisExpr() },
    { name: '$co_args', init: J.id('arguments') }, { name: '$co_s', init: J.literal(0) },
    { name: '$co_t', init: J.array([]) }, { name: '$co_c', init: J.array([]) }, { name: '$co_d' }, { name: '$co_r' }, { name: '$co_e' }].concat(
    names.map(function (name) { return { name: name }; }))));
  step = J.functionExpr(null, ['$co_in'], J.block([J.labeled('$co_m', J.forStmt(null, null, null, J.block([
    J.tryCatch(J.block([J.switchStmt(J.id('$co_s'), cases)]), '$co_x', J.block([
      J.varDecl('var', [{ name: '$co_h', init: J.call(J.member(J.id('$co_t'), 'pop'), []) }]),
      J.ifStmt(J.unary('!', J.id('$co_h')), J.block([J.throwStmt(J.id('$co_x'))])),
      // A handler catches; without one the exception goes to the `finally` block.
      J.ifStmt(J.binary('!==', J.member(J.id('$co_h'), J.literal(0), true), J.literal(null)), J.block([
        J.exprStmt(J.assign(J.id('$co_e'), J.id('$co_x'))),
        J.exprStmt(J.assign(J.id('$co_s'), J.member(J.id('$co_h'), J.literal(0), true)))
      ]), J.block([
        J.exprStmt(J.assign(J.member(J.id('$co_c'), J.member(J.id('$co_h'), J.literal(2), true), true),
          J.object([J.property('e', J.id('$co_x'))]))),
        J.exprStmt(J.assign(J.id('$co_s'), J.member(J.id('$co_h'), J.literal(1), true)))
      ]))
    ]))
  ])))]));
  fn.body = J.block(head.concat(machine.functions, [J.returnStmt(J.call(J.id('$coroutine'), [step]))]));
}

/**
 * The calls of `main` (or of the function `$argmain` makes of it) in the entry statements run
 * under the scheduler.
 */
function schedule(n) {
  eachChild(n, function (child, set) {
    var callee = child.type === 'CallExpression' && child.callee;
    if (callee && (callee.type === 'Identifier' && callee.name === 'main' ||
        callee.type === 'CallExpression' && (callee.callee.name === '$argmain' || callee.callee.name === '$startup'))) {
      set(J.call(J.id('$sched'), [callee]));
    } else if (callee && callee.type === 'Identifier' && callee.name === '$run') {
      set(J.call(J.id('$run'), [J.functionExpr(null, [], J.block([J.returnStmt(
        J.call(J.id('$sched'), child.arguments))]))]));
    } else {
      schedule(child);
    }
  });
}

/** Whether the program can suspend: it calls `__cpp2js_park`. */
function needsCoroutines(statements) {
  function search(n) {
    var found = n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === PARK;
    if (!found) {
      eachChild(n, function (child) { found = found || search(child); });
    }
    return found;
  }
  return statements.some(search);
}

/**
 * @param {Array.<Object>} body The statements of the program.
 * @param {Array.<Object>} entry The statements that call `main`.
 * @param {string} target 'es5' or 'es6'.
 * @returns {Array.<Object>} The statements of the program, rewritten.
 */
function transform(body, entry, target) {
  var context = { es6: target === 'es6', classes: {}, inside: false };
  body.forEach(function (s) { classNames(s, context.classes); });
  entry.forEach(schedule);
  // The lowering shares nodes between statements: the rewrite works on a copy of each use.
  return body.map(function (s) { return colour(copy(s), context); });
}

module.exports = {
  needsCoroutines: needsCoroutines,
  transform: transform
};
