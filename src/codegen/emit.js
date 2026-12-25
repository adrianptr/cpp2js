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

/** Where the `extern "C"` symbols go by default, per platform (D-014, D-015). */
var DEFAULT_EXPORTS = { node: 'exports', browser: 'global', mixed: 'both' };

/**
 * Statements that run `main()`: on Node.js its result becomes the exit
 * code of the process.
 */
function entryPoint(main, platform, runExit, guard) {
  var call = guard ? J.call(J.id('$run'), [J.id('main')]) : J.call(J.id('main'), []);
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

/**
 * The statements of the program after the unused standard library code was
 * dropped (D-102): the helpers it needs, the code and the entry point.
 */
function program(lowering, body, exportStmts, options) {
  var runExit = !!lowering.helpers.$atexit;
  var guard = !!lowering.helpers.$throw;
  var result;
  var needed;
  var entry;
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
    result = shaker.shake(body, exportStmts.concat(entry), settled);
    needed = helpersNamed(result.paths, helpers.HELPERS);
    if (runExit && !needed.$atexit) {
      runExit = false;
    } else if (guard && !needed.$throw) {
      guard = false;
    } else {
      break;
    }
  }
  result.commit();
  Object.keys(needed).sort().forEach(function (name) {
    out.push(J.rawStmt(helpers.helperLines(name)));
  });
  return out.concat(result.body, exportStmts, entry);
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
    link: options.link,
    shared: shared
  });
  var errors = diagnostics.errorCount;
  var body = lowering.lowerUnits(units);
  var inner = [J.exprStmt(J.literal('use strict'))];
  if (!lowering.main) {
    diagnostics.error('undefined reference to \'main\'');
  } else if (lowering.main.params.length) {
    lowering.unsupported('the parameters of \'main\'', lowering.main.range);
  }
  if (diagnostics.errorCount > errors) {
    return null;
  }
  exportStmts = lowering.exportStatements(options.exports || DEFAULT_EXPORTS[options.platform] ||
    'global');
  inner = inner.concat(program(lowering, body, exportStmts, options));
  inner = J.program([J.exprStmt(J.call(J.functionExpr(null, [], J.block(inner)), []))]);
  if (options.minify) {
    renameLocals(inner);
  }
  return options.sourceMap ? printer.printWithMap(inner, options.sourceMap, options) :
    printer.print(inner, options);
}

module.exports = {
  generate: generate
};
