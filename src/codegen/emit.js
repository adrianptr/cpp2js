'use strict';

/**
 * Code generation entry point (D-074): lowers the translation units,
 * wraps the program in a function scope with the runtime helpers it
 * uses, calls `main()` (D-011) and prints the result.
 *
 * The wrapper is the minimal one of Phase 7; Phase 9 (bundler) adds the
 * exports of D-014 and the standard library linking of D-019.
 */

var J = require('./js-ast');
var Lowering = require('./lower').Lowering;
var printer = require('./printer');
var helpers = require('./helpers');
var renameLocals = require('./minify-names').renameLocals;
var shaker = require('./shake');
var coroutines = require('./coroutines');
var threadsRuntime = require('./threads-runtime');
var names = require('./names');

/** Names declared at the top level of a statement (functions, classes, variables). */
function declaredNames(stmt) {
  if (stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') {
    return [stmt.id.name];
  }
  if (stmt.type === 'VariableDeclaration') {
    return stmt.declarations.map(function (d) { return d.id.name; });
  }
  return [];
}

/** Names that the source lines of a runtime helper declare at its top level. */
function helperNames(name) {
  var out = [];
  helpers.helperLines(name).forEach(function (line) {
    var m = /^(?:function|var)\s+([A-Za-z_$][\w$]*)/.exec(line);
    if (m) {
      out.push(m[1]);
    }
  });
  return out;
}

/** The text of a standard library statement: equal text means the same entity. */
function textOf(stmt) {
  return printer.print(J.program([stmt]), {});
}

/** `Class.prototype.name = function (...) {...};` for a member of an ES6 class (a static one: `Class.name`). */
function memberAssignment(classKey, member) {
  var target = null;
  var fn;
  classKey.split('.').forEach(function (part) {
    target = target ? J.member(target, part) : J.id(part);
  });
  if (!member.isStatic) {
    target = J.member(target, 'prototype');
  }
  fn = J.functionExpr(null, member.params.map(function (p) { return p.name; }), member.body);
  fn.std = true;
  return markStd(J.exprStmt(J.assign(J.member(target, member.key), fn)));
}

/** A statement that belongs to the library (the shake may drop it). */
function markStd(stmt) {
  stmt.std = true;
  return stmt;
}

/** The global object, as an expression that works in browsers, workers and Node.js. */
function globalObject() {
  function has(name) {
    return J.binary('!==', J.unary('typeof', J.id(name)), J.literal('undefined'));
  }
  return J.conditional(has('globalThis'), J.id('globalThis'), J.conditional(has('window'),
    J.id('window'), J.conditional(has('self'), J.id('self'), J.id('global'))));
}

/** Where the `extern "C"` symbols go by default, per platform (D-014, D-015). */
var DEFAULT_EXPORTS = { node: 'exports', browser: 'global', mixed: 'both' };

/**
 * Statements that run `main()`: on Node.js its result becomes the exit
 * code of the process.
 */
function entryPoint(main, platform, runExit, guard, startup) {
  if (!main) {
    // A library is only initialized; its exceptions reach whoever loads it.
    return [J.exprStmt(J.call(J.id('$startup'), []))];
  }
  var start = main.params.length ?
    J.call(J.id('$argmain'), [J.id('main'), J.literal(platform !== 'browser')]) : J.id('main');
  if (startup) {
    start = J.call(J.id('$startup'), [start]);
  }
  var call = guard ? J.call(J.id('$run'), [start]) : J.call(start, []);
  var exitCode = J.member(J.id('process'), 'exitCode');
  var exits = runExit ? [J.exprStmt(J.call(J.id('$runExit'), []))] : [];
  if (platform === 'node') {
    if (runExit) {
      return [J.varDecl('var', [{ name: '$status', init: call }])].concat(exits,
        [J.exprStmt(J.assign(exitCode, J.id('$status')))]);
    }
    return [J.exprStmt(J.assign(exitCode, call))];
  }
  if (platform === 'mixed') {
    return [
      J.varDecl('var', [{ name: '$status', init: call }])
    ].concat(exits, [
      J.ifStmt(J.binary('!==', J.unary('typeof', J.id('process')), J.literal('undefined')),
        J.block([J.exprStmt(J.assign(exitCode, J.id('$status')))]))
    ]);
  }
  return [J.exprStmt(call)].concat(exits);
}

/** The runtime helpers (and their dependencies) that the words name. */
function helpersNamed(paths, available) {
  var found = {};
  if (paths.$nil) {
    // The null pointer is defined with the pointer class and may be its only trace.
    found.$Ptr = true;
    helpers.dependencies('$Ptr').forEach(function (dep) {
      found[dep] = true;
    });
  }
  Object.keys(paths).forEach(function (name) {
    if (available[name] && !found[name]) {
      found[name] = true;
      helpers.dependencies(name).forEach(function (dep) {
        found[dep] = true;
      });
    }
  });
  return found;
}

/** Whether evaluating the expression runs no code: it is data. */
function isData(e) {
  if (!e || e.type === 'Literal' || e.type === 'Identifier' && e.name === '$nil') {
    return true;
  }
  if (e.type === 'UnaryExpression') {
    return isData(e.argument);
  }
  return e.type === 'ArrayExpression' && e.elements.every(isData);
}

/**
 * Separates the initialization code of the globals from the declarations: C++ runs it before `main`,
 * so it goes into a function the entry point calls, and nothing but declarations and that call is left
 * at the top level of the output (D-137).
 *
 * @returns {{body: Array.<Object>, run: Array.<Object>}}
 */
function startupCode(statements) {
  var body = [];
  var run = [];
  statements.forEach(function (s) {
    var e = s.type === 'ExpressionStatement' && s.expression;
    if (!s.startup || e && e.type === 'AssignmentExpression' && e.operator === '=' && isData(e.right)) {
      body.push(s);
    } else if (s.type === 'VariableDeclaration') {
      body.push(J.varDecl(s.kind, s.declarations.map(function (d) {
        if (d.init && !isData(d.init)) {
          run.push(J.exprStmt(J.assign(d.id, d.init)));
          return { name: d.id.name };
        }
        return { name: d.id.name, init: d.init };
      })));
    } else {
      run.push(s);
    }
  });
  return { body: body, run: run };
}

/**
 * The end of the program: declarations and one call. When there is code to run first, the call is
 * `$startup(main)()`, where `$startup` initializes the globals, registers the exports and returns `main`.
 *
 * @param {?function(Array.<Object>, Array.<Object>): Array.<Object>} rewrite Rewrites the statements and the
 *   entry point (for threads), one statement for each given.
 */
function assemble(statements, exportStmts, entry, rewrite, main, platform, runExit, guard) {
  var split = startupCode(statements);
  var body = split.body.concat(split.run);
  var code;
  if (main && (split.run.length || exportStmts.length)) {
    entry = entryPoint(main, platform, runExit, guard, true);
  }
  if (rewrite) {
    body = rewrite(body, entry);
  }
  code = body.slice(split.body.length).concat(exportStmts);
  body = body.slice(0, split.body.length);
  if (code.length) {
    body.push(J.functionDecl('$startup', main ? ['$main'] : [],
      J.block(main ? code.concat(J.returnStmt(J.id('$main'))) : code)));
  }
  return body.concat(entry);
}

/**
 * Drops the `require` of the modules nothing names any more: only unused code did. A module that is
 * loaded for nothing may not even exist where the program runs (a sandboxed preload script of Electron
 * can load `electron` and nothing else).
 */
function usedModules(statements, exportStmts) {
  var rest = statements.filter(function (s) { return !s.moduleVariable; });
  var text;
  if (rest.length === statements.length) {
    return statements;
  }
  text = rest.concat(exportStmts).map(textOf).join('\n');
  return statements.filter(function (s) {
    return !s.moduleVariable || new RegExp('\\' + s.moduleVariable + '(?![\\w$])').test(text);
  });
}

/**
 * The statements of the program after the unused standard library code was
 * dropped (D-102): the helpers it needs, the code and the entry point.
 */
function program(lowering, body, exportStmts, options) {
  var std = options.std && options.std.mode === 'program' ? options.std : null;
  var runExit = !!lowering.helpers.$atexit || !!std;
  var guard = !!lowering.helpers.$throw && !options.library;
  var result;
  var needed;
  var entry;
  var rewrite = null;
  var out = [];
  var settled = function (paths) {
    var words = [];
    Object.keys(helpersNamed(paths, helpers.HELPERS)).forEach(function (name) {
      words = words.concat(shaker.wordsOf(helpers.helperLines(name).join('\n')));
    });
    return words;
  };
  for (;;) {
    entry = entryPoint(lowering.main, options.platform, runExit, guard);
    result = shaker.shake(body, exportStmts.concat(entry), settled, std && std.provided);
    needed = helpersNamed(result.paths, helpers.HELPERS);
    if (std) {
      needed.$atexit = true;
    }
    if (runExit && !needed.$atexit) {
      runExit = false;
    } else if (guard && !needed.$throw) {
      guard = false;
    } else {
      break;
    }
  }
  result.commit();
  result.body = usedModules(result.body, exportStmts);
  if (std) {
    if (coroutines.needsCoroutines(result.body)) {
      lowering.diagnostics.error('threads need the embedded standard library (--embed-std)');
    }
    out = linkedPrelude(std, needed, result, exportStmts, entry, options);
    return out.concat(assemble(result.body, exportStmts, entry, null, lowering.main, options.platform, runExit,
      guard));
  }
  Object.keys(needed).sort().forEach(function (name) {
    out.push(J.rawStmt(helpers.helperLines(name)));
  });
  if (coroutines.needsCoroutines(result.body)) {
    if (options.library) {
      lowering.diagnostics.error('a library cannot use threads');
    }
    rewrite = function (body, calls) { return coroutines.transform(body, calls, options.target); };
    out.push(threadsRuntime.statement(needed, options.target));
  }
  return out.concat(assemble(result.body, exportStmts, entry, rewrite, lowering.main, options.platform, runExit,
    guard));
}

/**
 * The start of a program that uses the separate standard library (D-019, D-113): it finds
 * `cpp2jsStd`, binds the runtime helpers and the library names the program refers to.
 */
function linkedPrelude(std, needed, result, exportStmts, entry, options) {
  var out = [];
  var declared = {};
  var used = {};
  var bound = [];
  var lib = J.id('cpp2jsStd');
  function bind(group, name) {
    bound.push({ name: name, init: J.member(J.member(lib, group), name) });
  }
  out.push(J.varDecl('var', [{ name: 'cpp2jsStd', init: J.member(globalObject(), 'cpp2jsStd') }]));
  if (std.requirePath && options.platform !== 'browser') {
    out.push(J.ifStmt(J.unary('!', lib), J.block([J.exprStmt(J.assign(lib, J.call(J.id('require'),
      [J.literal(std.requirePath)])))])));
  }
  // The library was built for one platform and target (D-120): a program must use the same ones.
  out.push(J.ifStmt(J.binary('!==', J.member(lib, 'p'), J.literal(options.platform + '/' + options.target)),
    J.block([J.throwStmt(J.newExpr(J.id('Error'), [J.binary('+', J.literal('cpp2js: the standard library was built for ' +
      '(platform/target) '), J.binary('+', J.member(lib, 'p'), J.literal(', but this program is ' +
      options.platform + '/' + options.target)))]))])));
  result.body.forEach(function (stmt) {
    declaredNames(stmt).forEach(function (n) { declared[n] = true; });
  });
  Object.keys(result.paths).forEach(function (p) { used[p.split('.')[0]] = true; });
  shaker.wordsOf(exportStmts.concat(entry).map(function (st) {
    return printer.print(J.program([st]), {});
  }).join('\n')).forEach(function (w) { used[w] = true; });
  Object.keys(needed).sort().forEach(function (name) {
    helperNames(name).forEach(function (n) { bind('h', n); });
  });
  std.globals.forEach(function (n) {
    if (used[n] && !declared[n]) {
      bind('g', n);
    }
  });
  if (bound.length) {
    out.push(J.varDecl('var', bound));
  }
  return out;
}

/**
 * The separate standard library: every runtime helper and every statement of the headers, with
 * the names that programs link to, registered on the global object as `cpp2jsStd`.
 */
function libraryProgram(body, std, options) {
  var out = [];
  var g = [];
  var h = [];
  var lib;
  // A library embeds its own helpers: the one that ends it is not shared.
  Object.keys(helpers.HELPERS).sort().filter(function (name) { return name !== '$library'; }).forEach(function (name) {
    out.push(J.rawStmt(helpers.helperLines(name)));
    helperNames(name).forEach(function (n) { h.push(J.property(n, J.id(n))); });
  });
  std.defined = {};
  std.globals = [];
  std.classes = {};
  body.forEach(function (stmt) {
    var info = shaker.classify(Object.create(stmt, { std: { value: true } }));
    std.defined[textOf(stmt)] = true;
    if (info.classNode && info.key) {
      std.classes[info.key] = {};
      info.classNode.members.forEach(function (m) { std.classes[info.key][m.key] = true; });
    }
    declaredNames(stmt).forEach(function (n) {
      std.globals.push(n);
      g.push(J.property(n, J.id(n)));
    });
  });
  lib = J.object([J.property('p', J.literal(options.platform + '/' + options.target)),
    J.property('g', J.object(g)), J.property('h', J.object(h))]);
  return out.concat(body, [
    J.varDecl('var', [{ name: '$global', init: globalObject() }]),
    J.exprStmt(J.assign(J.member(J.id('$global'), 'cpp2jsStd'), lib)),
    J.ifStmt(J.binary('&&', J.binary('!==', J.unary('typeof', J.id('module')), J.literal('undefined')),
      J.member(J.id('module'), 'exports')), J.block([J.exprStmt(J.assign(J.member(J.id('module'),
      'exports'), J.member(J.id('$global'), 'cpp2jsStd')))]))
  ]);
}

/**
 * Generates the program.
 *
 * @param {Array.<Object>} units TranslationUnit nodes.
 * @param {Object} options `target`, `platform`, `minify`, `sourceMap` (a SourceMapBuilder that
 *   receives the mappings, or absent).
 * @param {DiagnosticBag} diagnostics
 * @returns {?string} The JavaScript text, or null after errors.
 */
function generate(units, options, diagnostics) {
  var shared = {};
  helpers.setPlatform(options.platform);
  names.resetPositions();
  var lowering;
  var exportStmts;
  // The first pass only discovers which variables have their address taken
  // and whether pointers to class objects may be cells; its output is dropped.
  new Lowering({
    diagnostics: { errorCount: 0, error: function () {} },
    target: options.target,
    platform: options.platform,
    link: options.link,
    shared: shared
  }).lowerUnits(units);
  lowering = new Lowering({
    diagnostics: diagnostics,
    target: options.target,
    platform: options.platform,
    nameSeed: options.nameSeed,
    systemIncludePaths: options.systemIncludePaths,
    stableNames: !!options.std,
    link: options.link,
    shared: shared
  });
  var errors = diagnostics.errorCount;
  var body = lowering.lowerUnits(units);
  var inner = [J.exprStmt(J.literal('use strict'))];
  var std = options.std || null;
  var extra;
  if (std && std.mode === 'lib') {
    inner = inner.concat(libraryProgram(body, std, options));
    return finish(J.program([J.exprStmt(J.call(J.functionExpr(null, [], J.block(inner)), []))]),
      options);
  }
  if (std && std.mode === 'program') {
    std.provided = {};
    extra = [];
    body = body.filter(function (stmt) {
      var info;
      if (stmt.std && std.defined[textOf(stmt)]) {
        info = shaker.classify(stmt);
        if (info.key) {
          std.provided[info.key] = true;
        }
        return false;
      }
      info = stmt.std ? shaker.classify(stmt) : null;
      if (info && info.classNode && info.key && std.classes[info.key]) {
        // An ES6 class of the library that the program extends with the members it uses: the class
        // stays the library's and the new members are added to its prototype.
        std.provided[info.key] = true;
        info.classNode.members.forEach(function (m) {
          if (m.key !== 'constructor' && !std.classes[info.key][m.key]) {
            extra.push(memberAssignment(info.key, m));
          }
        });
        return false;
      }
      return true;
    });
    body = body.concat(extra);
  }
  if (options.library) {
    // A library may define `main`, but nothing starts it: it is a function like the others.
    lowering.main = null;
  } else if (!lowering.main) {
    diagnostics.error('undefined reference to \'main\'');
  } else if (lowering.main.params.length) {
    lowering.helper('$argmain');
  }
  if (diagnostics.errorCount > errors) {
    return null;
  }
  // Only a library exports: a program is closed, it starts from `main`.
  exportStmts = options.library ? lowering.exportStatements(options.exports ||
    DEFAULT_EXPORTS[options.platform] || 'global', options.library) : [];
  inner = inner.concat(program(lowering, body, exportStmts, options));
  if (diagnostics.errorCount > errors) {
    return null;
  }
  return finish(J.program([J.exprStmt(J.call(J.functionExpr(null, [], J.block(inner)), []))]),
    options);
}

/** Minifies the names if asked, and prints. */
function finish(tree, options) {
  if (options.minify) {
    renameLocals(tree);
  }
  return options.sourceMap ? printer.printWithMap(tree, options.sourceMap, options) :
    printer.print(tree, options);
}

module.exports = {
  generate: generate
};
