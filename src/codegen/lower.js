'use strict';

/**
 * Lowering: C++ AST (after semantic analysis) -> JavaScript IR (D-074).
 *
 * This module handles translation units, declarations and statements;
 * `lower-expr.js` adds expressions and the numeric semantics of D-016.
 * Constructs that code generation does not support yet are reported as
 * errors (`code generation for ... is not supported yet`) and replaced by
 * placeholders, so that every unsupported construct of a unit is listed.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var I = require('../util/int64');
var names = require('./names');
var helpers = require('./helpers');

/** The class of a type (through references and qualifiers), or null. */
function recordOfType(type) {
  var t = type;
  while (t && T.isReference(t)) {
    t = t.referee;
  }
  t = t && (t.unqualified || t);
  // Objects of `extern "JS"` classes are references to JavaScript objects: values, not classes (D-138).
  return t && T.isRecord(t) && !t.decl.isJs ? names.canonical(t.decl) : null;
}

/** Whether `type` is a pointer to a `extern "JS"` class: the JavaScript reference itself (D-140). */
function isHandle(type) {
  var t = type && (type.unqualified || type);
  while (t && T.isReference(t)) {
    t = t.referee.unqualified || t.referee;
  }
  var p = t && T.isPointer(t) && (t.pointee.unqualified || t.pointee);
  // A C++ class derived from a class of JavaScript is a JavaScript object too (D-141).
  return !!p && T.isRecord(p) && !!(p.decl.isJs || p.decl.extendsJs);
}

/** The `extern "JS"` class of a type (or of what it refers to), or null. */
function jsClassOf(type) {
  var t = type;
  while (t && T.isReference(t)) {
    t = t.referee;
  }
  t = t && (t.unqualified || t);
  return t && T.isRecord(t) && t.decl.isJs ? t.decl : null;
}

/**
 * @constructor
 * @param {Object} options `diagnostics`, `target` ('es5' | 'es6'),
 *   `platform`, `globalNamespace`.
 */
function Lowering(options) {
  this.diagnostics = options.diagnostics;
  // Facts discovered by the first pass (variables whose address is taken...).
  this.shared = options.shared || {};
  this.pass = {};
  this.target = options.target || 'es5';
  this.platform = options.platform || 'browser';
  this.names = new names.NameTable(options.globalNamespace, options.nameSeed, !!options.stableNames);
  this.stableNames = !!options.stableNames;
  this.names.link = options.link || null;
  this.emitted = {};
  this.systemDirs = options.systemIncludePaths || require('../preprocessor/preprocessor').defaultSystemIncludePaths();
  this.exportList = [];
  this.globalNamespace = options.globalNamespace;
  // Runtime helpers used by the generated code (emitted once, D-074).
  this.helpers = {};
  // Top-level JavaScript names, which local names must not hide.
  this.topLevelNames = {};
  this.namespaces = [];
  this.globalTemps = [];
  this.classes = [];
  this.classNodes = [];
  this.methods = [];
  this.pendingMembers = [];
  this.functions = [];
  this.variables = [];
  this.fn = null;
  // Class temporaries of the full-expression being lowered (null outside statements).
  this.pending = null;
  this.conditional = 0;
  this.main = null;
  // Static local variables: their hoisted names, in the order of declaration (D-080).
  this.staticLocals = [];
  this.staticStorage = [];
  // `require` calls of CommonJS modules used through `extern "JS"` (D-082).
  this.requires = [];
  this.runtimeNeeds = Object.create(null);
  this.moduleNames = {};
  this.moduleVariables = {};
}

/** Reports an unsupported construct and gives a placeholder value. */
Lowering.prototype.unsupportedValue = function (what, range) {
  this.unsupported(what, range);
  return J.literal(0);
};

/** Reports a construct that code generation does not support yet. */
Lowering.prototype.unsupported = function (what, range) {
  this.diagnostics.error('code generation for ' + what + ' is not supported yet', range);
};

/**
 * Whether `node` was already marked with `key` in this pass of code
 * generation (marks it otherwise). Code generation runs twice, see emit.js.
 */
Lowering.prototype.seen = function (node, key) {
  var field = 'cg$' + key;
  if (node[field] === this.pass) {
    return true;
  }
  node[field] = this.pass;
  return false;
};

/**
 * Whether `key` is seen for the first time: the same class, function or
 * variable reaches the code generator once per translation unit that has it
 * (a shared header), and is emitted once (D-101).
 */
Lowering.prototype.once = function (key) {
  if (this.emitted[key]) {
    return false;
  }
  this.emitted[key] = true;
  return true;
};

/**
 * The statements that publish the `extern "C"` functions and variables under
 * their C names (D-014): on `exports`, on the global object, or on both.
 *
 * @param {string} mode `exports`, `global` or `both`.
 * @returns {Array.<Object>}
 */
Lowering.prototype.exportStatements = function (mode, library) {
  var self = this;
  var out = [];
  var targets = [];
  var typeOf = function (name) { return J.unary('typeof', J.id(name)); };
  var chain;
  var own;
  if (!this.exportList.length && !library) {
    return out;
  }
  if (mode !== 'global') {
    out.push(J.varDecl('var', [{ name: '$x', init: J.conditional(
      J.binary('!==', typeOf('exports'), J.literal('undefined')), J.id('exports'),
      J.literal(null)) }]));
    targets.push('$x');
  }
  if (mode !== 'exports') {
    // `globalThis` is not part of ES5: the other global objects follow.
    chain = ['window', 'self', 'global'].reduceRight(function (rest, name) {
      return J.conditional(J.binary('!==', typeOf(name), J.literal('undefined')), J.id(name), rest);
    }, J.literal(null));
    out.push(J.varDecl('var', [{ name: '$g', init: J.conditional(
      J.binary('!==', typeOf('globalThis'), J.literal('undefined')), J.id('globalThis'),
      chain) }]));
    targets.push('$g');
  }
  this.exportList.forEach(function (e) {
    var ref;
    var arg;
    targets.forEach(function (t) {
      if (e.isVariable) {
        ref = self.variableRef(e.decl);
        if (self.isBoxed(e.decl)) {
          ref = J.member(ref, J.literal(0), true);
        }
        arg = J.id('$v');
        out.push(J.exprStmt(J.call(J.id(self.helper('$exportVar')), [J.id(t), J.literal(e.name),
          J.functionExpr(null, [], J.block([J.returnStmt(ref)])),
          J.functionExpr(null, ['$v'], J.block([J.exprStmt(J.assign(ref, arg))]))])));
      } else {
        out.push(J.exprStmt(J.call(J.id(self.helper('$exportValue')), [J.id(t),
          J.literal(e.name), e.ref])));
      }
    });
  });
  if (library) {
    // The destructor of the library: it runs the exit functions once, and the hosts call it when they end.
    out.push(J.varDecl('var', [{ name: '$destroy', init: J.call(J.id(this.helper('$library')),
      [this.helpers.$atexit ? J.id('$runExit') : J.literal(null)]) }]));
    targets.forEach(function (t) {
      own = t === '$x' ? 'destroy' : library + '_destroy';
      if (self.exportList.some(function (e) { return e.name === own; })) {
        self.diagnostics.error('\'' + own + '\' is the name of the destructor of the library: ' +
          'rename the extern "C" symbol');
      }
      out.push(J.exprStmt(J.call(J.id(self.helper('$exportValue')), [J.id(t), J.literal(own),
        J.id('$destroy')])));
    });
  }
  return out;
};

/** The keyword of local declarations. */
Lowering.prototype.declKind = function () {
  return this.target === 'es6' ? 'let' : 'var';
};

/** Marks a runtime helper as used and returns its name. */
Lowering.prototype.helper = function (name) {
  var self = this;
  this.helpers[name] = true;
  helpers.dependencies(name).forEach(function (dep) { self.helper(dep); });
  return name;
};

// ---------------------------------------------------------------------------
// Translation units.

/**
 * Lowers every translation unit into the statements of the program body
 * (the wrapper is added by `emit.js`): namespace objects, then functions,
 * then variables in declaration order, so that functions exist before any
 * initializer runs.
 *
 * @param {Array.<Object>} units TranslationUnit nodes.
 * @returns {Array.<Object>} JavaScript statements.
 */
Lowering.prototype.lowerUnits = function (units) {
  var self = this;
  units.forEach(function (unit) {
    self._collectTopLevelNames(unit.decls);
  });
  units.forEach(function (unit) {
    self._declarations(unit.decls);
    (unit.instantiations || []).forEach(function (decl) {
      if (decl.kind === 'FunctionDecl') {
        self._functionDefinition(decl);
      } else if (decl.kind === 'RecordDecl') {
        self._record(decl);
      }
    });
  });
  this.drainMembers();
  if (this.globalTemps.length) {
    this.variables.unshift(J.varDecl('var', this.globalTemps.map(function (t) {
      return { name: t };
    })));
  }
  // The initialization of the variables of static storage runs when the program starts (D-137).
  this.variables.forEach(function (s) { s.startup = true; });
  return this.requires.concat(this.namespaces, this.classes, this.methods, this.functions, this.staticStorage,
    this.variables);
};

/** Names declared in the global namespace, reserved for the whole bundle. */
Lowering.prototype._collectTopLevelNames = function (decls) {
  var self = this;
  decls.forEach(function (d) {
    if (d.kind === 'LinkageSpecDecl') {
      self._collectTopLevelNames(d.decls);
    } else if (d.kind === 'NamespaceDecl' && d.isJs) {
      self.topLevelNames[d.name] = true;
    } else if (d.kind === 'NamespaceDecl') {
      self.topLevelNames[self.names.namespaceName(d)] = true;
    } else if ((d.kind === 'FunctionDecl' || d.kind === 'VarDecl') && d.linkage === 'JS') {
      self.topLevelNames[d.name] = true;
    } else if (d.kind === 'RecordDecl' && d.name) {
      self.topLevelNames[self.names.recordName(d)] = true;
      (d.friends || []).forEach(function (f) {
        if (f.kind === 'FunctionDecl' && f.body) {
          self.topLevelNames[self.names.functionName(f)] = true;
        }
      });
    } else if (d.kind === 'FunctionDecl' && !d.isMethod) {
      self.topLevelNames[self.names.functionName(d)] = true;
    } else if (d.kind === 'VarDecl') {
      self.topLevelNames[self.names.variableName(d)] = true;
    }
  });
};

Lowering.prototype._declarations = function (decls) {
  var self = this;
  decls.forEach(function (d) { self._declaration(d); });
};

Lowering.prototype._declaration = function (d) {
  switch (d.kind) {
    case 'NamespaceDecl':
      this._namespace(d);
      this._declarations(d.decls || []);
      return;
    case 'LinkageSpecDecl':
      this._declarations(d.decls || []);
      return;
    case 'FunctionDecl':
      if (d.body && !d.isDeleted) {
        this._functionDefinition(d);
      }
      return;
    case 'VarDecl':
      if (d.parent && d.parent.kind === 'RecordDecl') {
        this._staticDefinition(d);
      } else {
        this._globalVariable(d);
      }
      return;
    case 'RecordDecl':
      this._record(d);
      return;
    case 'TypedefDecl':
    case 'EnumDecl':
    case 'StaticAssertDecl':
    case 'UsingDecl':
    case 'UsingDirectiveDecl':
    case 'NamespaceAliasDecl':
    case 'TemplateDecl':
    case 'EmptyDecl':
    case 'FriendDecl':
      return;
    default:
      this.unsupported('declarations of kind ' + d.kind, d.range);
  }
};

// ---------------------------------------------------------------------------
// Namespaces.

/** Expression naming a namespace object (`a.b`), or null for the global one. */
Lowering.prototype.namespaceObject = function (context) {
  var path = this.names.namespacePath(context);
  var expr = null;
  var self = this;
  path.forEach(function (ns) {
    var name = self.names.namespaceName(ns);
    expr = expr ? J.member(expr, name) : J.id(name);
  });
  return expr;
};

/** Creates the object of a namespace the first time it is seen. */
Lowering.prototype._namespace = function (ns) {
  var path;
  var self = this;
  if (ns.isJs && !ns.hasCpp) {
    return;
  }
  path = this.names.namespacePath(ns);
  path.forEach(function (n, i) {
    var name;
    var parent;
    if (self._created(n)) {
      return;
    }
    name = self.names.namespaceName(n);
    parent = i ? self.namespaceObject(path[i - 1]) : null;
    self.namespaces.push(parent ? J.exprStmt(J.assign(J.member(parent, name), J.object([]))) :
      J.varDecl('var', [{ name: name, init: J.object([]) }]));
  });
};

Lowering.prototype._created = function (ns) {
  var key = this.names.namespacePath(ns).map(function (n) { return n.name; }).join('::');
  var original = ns;
  while (original.previous) {
    original = original.previous;
  }
  this._namespacesSeen = this._namespacesSeen || {};
  if (this._namespacesSeen[key]) {
    return true;
  }
  this._namespacesSeen[key] = true;
  return false;
};

/**
 * Expression referring to a namespace-scope entity: `name` in the global
 * namespace, `ns.inner.name` otherwise.
 */
Lowering.prototype.qualifiedRef = function (context, name) {
  var object = this.namespaceObject(context);
  return object ? J.member(object, name) : J.id(name);
};

/** Reference to a function. */
Lowering.prototype.functionRef = function (decl) {
  if (decl.linkage === 'JS') {
    return this.jsRef(decl);
  }
  var root = decl.templateOf ? decl : names.canonical(decl);
  return this.qualifiedRef(root.parent, this.names.functionName(root));
};

// ---------------------------------------------------------------------------
// Functions.

/**
 * Per-function state: JavaScript names of locals (unique in the whole
 * function, since `var` is function-scoped) and temporaries.
 *
 * @constructor
 */
function FunctionContext(decl, reserved, parent) {
  this.decl = decl;
  // The context of the function a lambda body is nested in (D-081).
  this.parent = parent || null;
  this.used = Object.create(parent ? parent.used : reserved);
  this.localDecls = [];
  this.localNames = [];
  this.temps = [];
}

/** Gives a local declaration a JavaScript name not used in the function. */
FunctionContext.prototype.declare = function (decl) {
  var base = names.escapeName(decl.name || '$unnamed');
  var name = base;
  var n = 1;
  while (this.used[name]) {
    name = base + '$' + n++;
  }
  this.used[name] = true;
  this.localDecls.push(decl);
  this.localNames.push(name);
  return name;
};

FunctionContext.prototype.nameOf = function (decl) {
  var i = this.localDecls.indexOf(decl);
  if (i === -1) {
    return this.parent ? this.parent.nameOf(decl) : null;
  }
  return this.localNames[i];
};

/** A new temporary variable, declared at the top of the function. */
FunctionContext.prototype.temp = function () {
  var name = '$t';
  var n = 1;
  while (this.used[name + n]) {
    n++;
  }
  this.used[name + n] = true;
  this.temps.push(name + n);
  return name + n;
};

/**
 * Records on a JavaScript statement the C++ position it comes from (the
 * printer turns it into a source map entry); an existing `loc` is kept.
 */
Lowering.prototype.located = function (node, range) {
  if (node && !node.loc && range && range.source && typeof range.start === 'number') {
    node.loc = { source: range.source, start: range.start };
  }
  return node;
};

Lowering.prototype._functionDefinition = function (decl) {
  var name = this.names.functionName(decl);
  var fn;
  if (decl.isMethod) {
    this._method(decl);
    return;
  }
  fn = this._functionBody(decl);
  if (!this.once('F:' + (require('../bundler/link').qualify(decl) || { name: '' }).name + '|' +
      name)) {
    return;
  }
  if (this.names.isGlobal(decl.parent) && !decl.templateOf || (decl.templateOf &&
      this.names.isGlobal(decl.parent))) {
    this.functions.push(this.located(J.functionDecl(name, fn.params, fn.body), decl.range));
  } else {
    this.functions.push(this.located(J.exprStmt(J.assign(this.qualifiedRef(decl.parent, name),
      J.functionExpr(null, fn.params, fn.body))), decl.range));
  }
  if (decl.name === 'main' && this.names.isGlobal(decl.parent) && !decl.templateOf) {
    this.main = decl;
  }
  if (decl.linkage === 'C') {
    this.exportList.push({ name: decl.name, ref: this.qualifiedRef(decl.parent, name) });
  }
};

/** Parameters and body of a function. */
Lowering.prototype._functionBody = function (decl, extra) {
  var saved = this.fn;
  var ctx = new FunctionContext(decl, this.topLevelNames, decl.lambda ? saved : null);
  var params;
  var body;
  var tail;
  var boxes = [];
  var self = this;
  var savedPending = this.pending;
  var savedConditional = this.conditional;
  this.fn = ctx;
  this.pending = null;
  this.conditional = 0;
  try {
    ctx.isConstructor = !!(extra && extra.isConstructor);
    params = decl.params.map(function (p) {
      return ctx.declare(p);
    });
    decl.params.forEach(function (p, i) {
      if (!T.isReference(p.type) && self.isBoxed(p)) {
        boxes.push(J.exprStmt(J.assign(J.id(params[i]), J.array([J.id(params[i])]))));
      }
    });
    ctx.goto = this.analyzeGotos(decl.body);
    body = boxes.concat(extra && extra.prologue ? extra.prologue() : []).concat(this.compound(decl.body));
    if (extra && extra.isConstructor) {
      body.push(J.returnStmt(J.thisExpr()));
    }
    if (ctx.jsCreation) {
      body = boxes.concat([this.onCreated(body.slice(boxes.length), ctx.jsCreation)]);
    }
    tail = (extra && extra.epilogueFinally ? extra.epilogueFinally() : [])
      .concat(this.parameterDestructors(decl));
    if (tail.length) {
      body = [J.tryFinally(J.block(body), J.block(tail))];
    }
    if (ctx.temps.length) {
      body.unshift(J.varDecl('var', ctx.temps.map(function (t) { return { name: t }; })));
    }
    if (decl.type && decl.type.variadic && !decl.lambda) {
      // The arguments after the named ones, for `va_start` of <cstdarg>.
      body.unshift(J.varDecl('var', [{ name: '__va', init: J.call(J.member(J.member(J.member(
        J.id('Array'), 'prototype'), 'slice'), 'call'), [J.id('arguments'),
        J.literal(decl.params.length)]) }]));
    }
  } finally {
    this.fn = saved;
    this.pending = savedPending;
    this.conditional = savedConditional;
  }
  return { params: params, body: J.block(body) };
};

// ---------------------------------------------------------------------------
// Variables.

/** The JavaScript value a C++ object of `type` starts with (zero, D-074). */
Lowering.prototype.zeroValue = function (type, range) {
  var t = type.unqualified || type;
  if (T.isBool(t)) {
    return J.literal(false);
  }
  if (T.isArithmetic(t) || T.isEnum(t)) {
    if (this.isWide(t)) {
      return this.wideConst('ZERO');
    }
    return J.literal(0);
  }
  if (this.isDataPointer(t)) {
    return this.nil();
  }
  if (T.isPointer(t) || T.isReference(type) || T.isMemberPointer(t)) {
    return J.literal(null);
  }
  if (recordOfType(t) || jsClassOf(t)) {
    return J.literal(null);
  }
  if (T.isArray(t)) {
    return this.arrayValue(t, null, null, range);
  }
  this.unsupported('objects of type ' + T.typeToString(type), range);
  return J.literal(null);
};

/** Initial value of a variable: its initializer or zero. */
Lowering.prototype.initialValue = function (decl) {
  var ptr = require('./lower-ptr');
  if (!this.isSupportedObjectType(decl.type)) {
    this.unsupported('objects of type ' + T.typeToString(decl.type), decl.range);
    return J.literal(null);
  }
  if (T.isReference(decl.type) && ptr.isScalarType(ptr.referent(decl.type))) {
    return decl.init ? this.bindReference(decl.init) : J.literal(null);
  }
  if (T.isArray(decl.type.unqualified || decl.type)) {
    return this.arrayValue(decl.type, decl.init, null, decl.range);
  }
  if (decl.init && decl.init.kind === 'InitListExpr') {
    return this.initListValue(decl.init);
  }
  return decl.init ? this.expr(decl.init) : this.zeroValue(decl.type, decl.range);
};

/** Scalar types handled by this step of code generation. */
Lowering.prototype.isSupportedObjectType = function (type) {
  var t = type.unqualified || type;
  if (T.isReference(type)) {
    return !!recordOfType(type) || !!jsClassOf(type) || T.isScalar(type.referee.unqualified || type.referee) ||
      T.isArray(type.referee.unqualified || type.referee);
  }
  if (recordOfType(t) || jsClassOf(t)) {
    return true;
  }
  if (T.isArray(t)) {
    return this.isSupportedObjectType(t.element);
  }
  if (T.isIntegral(t) || T.isEnum(t)) {
    return true;
  }
  return T.isFloating(t) || T.isPointer(t) || T.isMemberPointer(t);
};

Lowering.prototype._globalVariable = function (decl) {
  var name;
  var value;
  var exit;
  if (decl.storage === 'extern' && !decl.init) {
    return;
  }
  if (decl.linkage === 'JS') {
    return;
  }
  name = this.names.variableName(decl);
  if (!this.once('V:' + (require('../bundler/link').qualify(decl) || { name: '' }).name + '|' +
      name)) {
    return;
  }
  value = this.initialValue(decl);
  if (this.isBoxed(decl)) {
    value = J.array([value]);
  }
  if (decl.linkage === 'C') {
    this.exportList.push({ name: decl.name, decl: decl, isVariable: true });
  }
  if (this.names.isGlobal(decl.parent)) {
    this.variables.push(J.varDecl('var', [{ name: name, init: value }]));
  } else {
    this.variables.push(J.exprStmt(J.assign(this.qualifiedRef(decl.parent, name), value)));
  }
  exit = this.exitRegistration(decl, this.variableRef(decl));
  if (exit) {
    this.variables.push(exit);
  }
};

/** Reference to a variable (local or of namespace scope). */
Lowering.prototype.variableRef = function (decl) {
  var local = this.fn && this.fn.nameOf(decl);
  var root;
  if (local) {
    return J.id(local);
  }
  if (decl.kind === 'ParamDecl' || (decl.ownerFunction && decl.storage !== 'extern' &&
      decl.storage !== 'static')) {
    this.unsupported('this use of a local variable', decl.range);
    return J.id(names.escapeName(decl.name));
  }
  if (decl.storage === 'static' && this.hasStaticLocal(decl)) {
    return J.id(this.staticLocalName(decl));
  }
  root = names.canonical(decl);
  if (root.linkage === 'JS') {
    return this.jsRef(root);
  }
  if (root.parent && root.parent.kind === 'RecordDecl') {
    return this.staticMemberRef(root);
  }
  return this.qualifiedRef(root.parent, this.names.variableName(root));
};

// ---------------------------------------------------------------------------
// Statements.

/** Statements of a compound statement. */
Lowering.prototype.compound = function (stmt) {
  return this.stmtList(this.gotoRewrite(stmt));
};

/**
 * Lowers a sequence of statements; the statements after a local object whose
 * class has a destructor run inside `try`/`finally`, so that the destructor
 * runs when the scope is left in any way.
 */
Lowering.prototype.stmtList = function (stmts) {
  var out = [];
  var i;
  var dtors;
  for (i = 0; i < stmts.length; i++) {
    this.stmt(stmts[i], out);
    dtors = this.localDestructors(stmts[i]);
    if (dtors.length) {
      out.push(J.tryFinally(J.block(this.stmtList(stmts.slice(i + 1))), J.block(dtors)));
      break;
    }
  }
  return out;
};

/** A statement as a single JavaScript statement (a block if needed). */
Lowering.prototype.single = function (stmt) {
  var out = [];
  this.stmt(stmt, out);
  return out.length === 1 ? out[0] : J.block(out);
};

/** Lowers a statement, appending the JavaScript statements to `out`. */
Lowering.prototype.plainStmt = function (s, out) {
  var self = this;
  switch (s.kind) {
    case 'CompoundStmt':
      out.push(J.block(this.compound(s)));
      return;
    case 'NullStmt':
      return;
    case 'ExprStmt':
      out.push(J.exprStmt(this.fullExpression(function () {
        return self.exprForEffect(s.expr);
      }, false)));
      return;
    case 'DeclStmt':
      s.decls.forEach(function (d) { self._localDeclaration(d, out); });
      return;
    case 'ReturnStmt':
      out.push(J.returnStmt(s.value ? this.fullExpression(function () {
        return self._returnValue(s.value);
      }, true) : (this.fn && this.fn.isConstructor ? J.thisExpr() : null)));
      return;
    case 'IfStmt':
      this._if(s, out);
      return;
    case 'WhileStmt':
      this._while(s, out);
      return;
    case 'DoStmt':
      out.push(J.doWhile(J.block(this._loopBody(s.body)), this.condition(s.condition)));
      return;
    case 'ForStmt':
      this._for(s, out);
      return;
    case 'SwitchStmt':
      this._switch(s, out);
      return;
    case 'BreakStmt':
    case 'ContinueStmt':
      this.breakOrContinue(s, out);
      return;
    case 'CaseStmt':
    case 'DefaultStmt':
      this.unsupported('case labels nested in statements', s.range);
      return;
    case 'GotoStmt':
      this.gotoStmt(s, out);
      return;
    case 'LabelStmt':
      this.labelStmt(s, out);
      return;
    case '$GotoFwd':
    case '$GotoBack':
    case '$GotoMachine':
      this.gotoRegion(s, out);
      return;
    case 'RangeForStmt':
      this._rangeFor(s, out);
      return;
    case 'TryStmt':
      this._try(s, out);
      return;
    case 'JsStmt':
      this.jsStatement(s, out);
      return;
    default:
      this.unsupported('statements of kind ' + s.kind, s.range);
  }
};

/** The value of a `return`: a cell when the function returns a reference to a scalar. */
Lowering.prototype._returnValue = function (value) {
  var type = this.fn && this.fn.decl.type && this.fn.decl.type.returnType;
  var ptr = require('./lower-ptr');
  if (type && T.isReference(type) && ptr.isScalarType(ptr.referent(type))) {
    return this.bindReference(value);
  }
  return this.expr(value);
};

/** Body of a loop or branch as a list of statements. */
Lowering.prototype._loopBody = function (body) {
  var out = [];
  if (body.kind === 'CompoundStmt') {
    return this.compound(body);
  }
  this.stmt(body, out);
  return out;
};

Lowering.prototype._localDeclaration = function (d, out) {
  var self = this;
  var name;
  var value;
  if (d.kind !== 'VarDecl') {
    if (d.kind === 'RecordDecl' && (d.isDefined || (d.members && d.members.length))) {
      // A local class cannot capture the function's variables: it is lowered at program level.
      this._record(d);
    }
    return;
  }
  if (d.storage === 'static') {
    this._staticLocal(d, out);
    return;
  }
  if (d.storage === 'extern') {
    return;
  }
  name = this.fn.declare(d);
  // A reference bound to a temporary extends its lifetime to the scope (not tracked yet).
  value = T.isReference(d.type) ? this.initialValue(d) :
    this.fullExpression(function () { return self.initialValue(d); }, true);
  out.push(J.varDecl(this.declKind(), [{ name: name, init: this.isBoxed(d) ?
    J.array([value]) : value }]));
};

/** Whether `decl` is a static local variable whose declaration was lowered. */
Lowering.prototype.hasStaticLocal = function (decl) {
  return this.staticLocals.some(function (entry) { return entry.decl === decl; });
};

/** The program-level name of a static local variable (named on first use). */
Lowering.prototype.staticLocalName = function (decl) {
  var i;
  var name;
  for (i = 0; i < this.staticLocals.length; i++) {
    if (this.staticLocals[i].decl === decl) {
      return this.staticLocals[i].name;
    }
  }
  name = '$s' + (this.staticLocals.length + 1) + '$' + names.escapeName(decl.name);
  this.staticLocals.push({ decl: decl, name: name });
  return name;
};

/** Whether an initializer is a constant the program can store before it runs. */
function isConstantInit(init) {
  var e = init;
  var i;
  while (e && (e.kind === 'ParenExpr' || (e.kind === 'CastExpr' && e.conversion !== 'LValueToRValue' &&
      e.conversion !== 'ArrayToPointerDecay' && e.conversion !== 'MaterializeTemporary'))) {
    e = e.kind === 'ParenExpr' ? e.expr : e.operand;
  }
  if (!e) {
    return true;
  }
  switch (e.kind) {
    case 'IntegerLiteral':
    case 'CharLiteral':
    case 'FloatLiteral':
    case 'BoolLiteral':
    case 'NullptrLiteral':
    case 'EnumeratorDecl':
      return true;
    case 'UnaryExpr':
      return (e.operator === '-' || e.operator === '+') && !e['function'] && isConstantInit(e.operand);
    case 'InitListExpr':
      for (i = 0; i < e.inits.length; i++) {
        if (!isConstantInit(e.inits[i])) {
          return false;
        }
      }
      return true;
    default:
      return false;
  }
}

/**
 * A `static` local variable lives at program level (`$s1$count`). With a
 * constant initializer (or none) it simply starts with its value; otherwise it
 * is initialized the first time the declaration is reached, guarded by a flag.
 */
Lowering.prototype._staticLocal = function (d, out) {
  var name;
  var flag;
  var boxed;
  var target;
  var value;
  var constant;
  var guarded;
  var exit;
  if (this.seen(d, 'static')) {
    return;
  }
  name = this.staticLocalName(d);
  boxed = this.isBoxed(d);
  constant = T.isReference(d.type) ? false : (!d.init || isConstantInit(d.init)) &&
    !recordOfType(d.type);
  value = constant ? this.initialValue(d) : J.literal(null);
  this.staticStorage.push(J.varDecl('var', [{ name: name, init: boxed ? J.array([value]) : value }]));
  if (constant) {
    return;
  }
  flag = name + '$done';
  this.staticStorage.push(J.varDecl('var', [{ name: flag, init: J.literal(false) }]));
  target = boxed ? J.member(J.id(name), J.literal(0), true) : J.id(name);
  guarded = [
    J.exprStmt(J.assign(J.id(flag), J.literal(true))),
    J.exprStmt(J.assign(target, this.initialValue(d)))];
  exit = this.exitRegistration(d, J.id(name));
  if (exit) {
    guarded.push(exit);
  }
  out.push(J.ifStmt(J.unary('!', J.id(flag)), J.block(guarded)));
};

/**
 * Wraps `stmts` in `try`/`finally` when the declarations `decls` (already
 * emitted before) hold objects with destructors.
 */
Lowering.prototype._guard = function (decls, stmts) {
  var dtors = this.localDestructors({ kind: 'DeclStmt', decls: decls });
  return dtors.length ? [J.tryFinally(J.block(stmts), J.block(dtors))] : stmts;
};

/** A variable declared in a condition, as a declaration statement. */
Lowering.prototype._conditionVariable = function (decl) {
  var out = [];
  this._localDeclaration(decl, out);
  return out;
};

Lowering.prototype._if = function (s, out) {
  var test;
  var stmt;
  var pre = s.conditionVar ? this._conditionVariable(s.conditionVar) : [];
  test = this.condition(s.condition);
  stmt = J.ifStmt(test, J.block(this._loopBody(s.then)),
    s.otherwise ? this._else(s.otherwise) : null);
  if (pre.length) {
    out.push(J.block(pre.concat(this._guard([s.conditionVar], [stmt]))));
  } else {
    out.push(stmt);
  }
};

/** `else if` chains stay flat. */
Lowering.prototype._else = function (otherwise) {
  var out;
  if (otherwise.kind === 'IfStmt' && !otherwise.conditionVar) {
    out = [];
    this._if(otherwise, out);
    return out[0];
  }
  return J.block(this._loopBody(otherwise));
};

/** `while (T x = e) body` becomes `for (;;) { var x = e; if (!c) break; body }`. */
Lowering.prototype._while = function (s, out) {
  var body;
  if (!s.conditionVar) {
    out.push(J.whileStmt(this.condition(s.condition), J.block(this._loopBody(s.body))));
    return;
  }
  body = this._conditionVariable(s.conditionVar);
  out.push(J.forStmt(null, null, null, J.block(body.concat(this._guard([s.conditionVar],
    [J.ifStmt(this.not(this.condition(s.condition)), J.breakStmt())]
      .concat(this._loopBody(s.body)))))));
};

Lowering.prototype._for = function (s, out) {
  var init = null;
  var pre = [];
  var body;
  var test;
  var guarded = null;
  var self = this;
  if (s.init && s.init.kind === 'DeclStmt') {
    s.init.decls.forEach(function (d) { self._localDeclaration(d, pre); });
    if (this.localDestructors(s.init).length) {
      guarded = s.init.decls;
    } else if (pre.length === 1) {
      init = pre[0];
      pre = [];
    } else if (pre.length > 1) {
      init = J.varDecl(this.declKind(), [].concat.apply([], pre.map(function (v) {
        return v.declarations.map(function (d) { return { name: d.id.name, init: d.init }; });
      })));
      pre = [];
    }
  } else if (s.init && s.init.kind === 'ExprStmt') {
    init = this.exprForEffect(s.init.expr);
  }
  body = this._loopBody(s.body);
  if (s.conditionVar) {
    body = this._conditionVariable(s.conditionVar).concat(this._guard([s.conditionVar], [
      J.ifStmt(this.not(this.expr(s.condition)), J.breakStmt())].concat(body)));
    test = null;
  } else {
    test = s.condition ? this.expr(s.condition) : null;
  }
  init = J.forStmt(init, test, s.increment ? this.exprForEffect(s.increment) : null,
    J.block(body));
  out.push(guarded ? J.block(pre.concat(this._guard(guarded, [init]))) : init);
};

/**
 * `for (T x : range) body` as the standard defines it: the hidden `__range`,
 * `__begin` and `__end` variables, then a `for` whose body declares `x`
 * from `*__begin` (so that its destructor runs at the end of each pass).
 */
Lowering.prototype._rangeFor = function (s, out) {
  var self = this;
  var pre = [];
  var loop;
  var body;
  [s.rangeVar, s.beginVar, s.endVar].forEach(function (d) {
    self._localDeclaration(d, pre);
  });
  body = this.stmtList([{ kind: 'DeclStmt', decls: [s.variable] }, s.body]);
  loop = [J.forStmt(null, this.expr(s.condition), this.exprForEffect(s.increment),
    J.block(body))];
  out.push(J.block(pre.concat(this._guard([s.rangeVar], loop))));
};

/**
 * `try { ... } catch (T e) { ... }`: one JavaScript `catch` that tests the type names of the
 * exception in turn and rethrows it when no handler matches.
 */
Lowering.prototype._try = function (s, out) {
  var self = this;
  var name = '$e' + (this._exceptionCount = (this._exceptionCount || 0) + 1);
  var body = J.block(this.compound(s.body));
  var chain = J.throwStmt(J.id(name));
  var i;
  var handler;
  var inner;
  this._handlerNames = this._handlerNames || [];
  for (i = s.handlers.length - 1; i >= 0; i--) {
    handler = s.handlers[i];
    handler.jsName = name;
    this._handlerNames.push(name);
    try {
      inner = this.stmtList((handler.variable ? [{ kind: 'DeclStmt', decls: [handler.variable] }] :
        []).concat([handler.body]));
    } finally {
      this._handlerNames.pop();
    }
    chain = handler.isAll ? J.block(inner) : J.ifStmt(J.call(J.id(self.helper('$catches')),
      [J.id(name), J.literal(handler.key)]), J.block(inner), chain);
  }
  out.push(J.tryCatch(body, name, J.block([chain])));
};

/**
 * `switch`: the labels must be statements of the switch body itself
 * (labels inside nested statements, as in Duff's device, come with goto).
 */
Lowering.prototype._switch = function (s, out) {
  var cases = [];
  var current = null;
  var self = this;
  var pre = s.conditionVar ? this._conditionVariable(s.conditionVar) : [];
  var discriminant = this.isWide(s.condition.type) ? this.unsupportedValue('switch on a 64-bit integer', s.range) : this.expr(s.condition);
  var body = s.body && s.body.kind === 'CompoundStmt' ? s.body.stmts : [s.body];
  var signed = !T.isUnsigned(s.condition.type);
  var stmt;

  function label(stmt) {
    while (stmt && (stmt.kind === 'CaseStmt' || stmt.kind === 'DefaultStmt')) {
      current = J.switchCase(stmt.kind === 'CaseStmt' ? J.literal(stmt.constant === null ?
        0 : I.toNumber(stmt.constant, signed)) : null, []);
      cases.push(current);
      stmt = stmt.body;
    }
    return stmt;
  }

  body.forEach(function (stmt) {
    stmt = label(stmt);
    if (!stmt) {
      return;
    }
    if (!current) {
      // Statements before the first label are never executed, except
      // declarations, whose names the cases may use.
      if (stmt.kind === 'DeclStmt') {
        self.stmt(stmt, pre);
      }
      return;
    }
    if (!current.raw) {
      current.raw = [];
    }
    current.raw.push(stmt);
  });
  // A case that declares objects with destructors destroys them at its end.
  cases.forEach(function (c) {
    c.consequent = c.raw ? self.stmtList(c.raw) : [];
  });
  stmt = J.switchStmt(discriminant, cases);
  if (pre.length) {
    out.push(J.block(pre.concat(this._guard(s.conditionVar ? [s.conditionVar] : [], [stmt]))));
  } else {
    out.push(stmt);
  }
};

module.exports = {
  Lowering: Lowering,
  jsClassOf: jsClassOf,
  isHandle: isHandle,
  recordOfType: recordOfType
};

require('./lower-class');
require('./lower-goto');
require('./lower-ptr');
require('./lower-lambda');
require('./lower-js');
require('./lower-wide');
require('./lower-shake');
require('./lower-expr');
