'use strict';

/**
 * Programmatic API of cpp2js.
 *
 * Pipeline status: inputs are loaded, preprocessed (Phase 3), lexed
 * (Phase 4) and parsed with semantic analysis (Phases 5-6, in progress);
 * code generation is not implemented yet, so a successful run ends with
 * an error saying so. The signature and result shape are the
 * ones the phases will fill in.
 */

var fs = require('fs');
var SourceFile = require('./source/source-file');
var DiagnosticBag = require('./diagnostics/diagnostic-bag');
var Preprocessor = require('./preprocessor/preprocessor').Preprocessor;
var Lexer = require('./lexer/lexer').Lexer;
var Parser = require('./parser/parser').Parser;
var emit = require('./codegen/emit');
var linker = require('./bundler/link');
var SourceMapBuilder = require('./sourcemap/source-map').SourceMapBuilder;
var path = require('path');
var SYSTEM_INCLUDE_DIR = require('./preprocessor/preprocessor').SYSTEM_INCLUDE_DIR;
var resolveLibraries = require('./libraries').resolveLibraries;
var defaultSystemIncludePaths = require('./preprocessor/preprocessor').defaultSystemIncludePaths;

/**
 * Reads a file as UTF-8 text (default `readFile` of `compile`).
 *
 * @param {string} file
 * @returns {string}
 */
function readFileUtf8(file) {
  return fs.readFileSync(file, 'utf8');
}

/**
 * Compiles C++ translation units.
 *
 * @param {Object} options Options in the shape produced by the CLI parser
 *   (`src/cli/parse-args.js`): `inputs`, `target`, `platform`, `check`,
 *   `warningsAsErrors`, `ignoreWarnings`, ...
 * @param {function(string): string} [options.readFile] Reads a file;
 *   defaults to `fs.readFileSync` in UTF-8. Lets callers and tests supply
 *   sources without touching the disk.
 * @param {Array.<string>} [options.systemIncludePaths] Overrides the
 *   directory of the headers shipped with cpp2js (tests only).
 * @returns {{success: boolean, diagnostics: DiagnosticBag,
 *   sources: Array.<SourceFile>, units: Array.<{source: SourceFile,
 *   tokens: Array.<Object>}>, files: Array.<{path: ?string, contents: string}>}}
 *   `units` holds the tokens and the AST of each translation unit.
 *   `files` lists the outputs to write (none with `check`); a null path
 *   means standard output.
 */
function compile(options) {
  var diagnostics = new DiagnosticBag({
    warningsAsErrors: options.warningsAsErrors,
    ignoreWarnings: options.ignoreWarnings,
    errorLimit: typeof options.errorLimit === 'number' ? options.errorLimit : 0
  });
  var readFile = options.readFile || readFileUtf8;
  var libraryDirs = resolveLibraries(options, diagnostics);
  var sources = [];
  var units = [];
  var files = [];
  var code;
  var map;
  var program;
  var stdOptions;

  if (libraryDirs.length) {
    // `-l <name>`: the include directories of the libraries become system include paths.
    options = Object.create(options);
    options.isystem = (options.isystem || []).concat(libraryDirs);
  }
  try {
    compileUnits(options, diagnostics, readFile, sources, units);
  } catch (err) {
    // The error limit stops the compilation; the fatal error is recorded.
    if (!(err instanceof DiagnosticBag.ErrorLimitReached)) {
      throw err;
    }
  }

  // `--check` stops after semantic analysis (D-021).
  if (!diagnostics.hasErrors() && !options.check) {
    map = options.sourceMap ? new SourceMapBuilder() : null;
    stdOptions = separateLibrary(options, diagnostics, readFile, files);
    program = linkSafely(units, diagnostics);
    code = program && !diagnostics.hasErrors() ? generateSafely(units, options, diagnostics, map,
      program, stdOptions) : null;
    if (code !== null) {
      addOutputs(files, code, map, options);
    }
  }

  return {
    success: !diagnostics.hasErrors(),
    diagnostics: diagnostics,
    sources: sources,
    units: units,
    files: files
  };
}

/**
 * Adds the bundle to the output files, with its source map: a `.map` file
 * next to it (`external`) or a data URL comment at its end (`inline`).
 */
function addOutputs(files, code, map, options) {
  var mapPath;
  if (map && options.sourceMap === 'inline') {
    code += map.inlineComment() + '\n';
  } else if (map && options.output) {
    mapPath = options.output + '.map';
    code += '//# sourceMappingURL=' + path.basename(mapPath) + '\n';
    files.push({ path: options.output, contents: code });
    files.push({ path: mapPath, contents: map.toString({ file: path.basename(options.output) }) });
    return;
  }
  files.push({ path: options.output || null, contents: code });
}

/** Name seed shared by a program and its separate standard library: they must agree on member names. */
var STD_NAME_SEED = 0x5eed1b;

/**
 * With a separate standard library (`stdOut` without `embedStd`, D-019/D-113): compiles all the
 * headers into the library file, added to `files`, and returns the options that make the program
 * link to it. Returns null when the library is embedded.
 */
function separateLibrary(options, diagnostics, readFile, files) {
  var stdFile = '<cpp2js-std-library>.cpp';
  var std = { mode: 'lib' };
  var libDiagnostics = new DiagnosticBag({});
  var libUnits = [];
  var libSources = [];
  var text = '';
  var code;
  var program;
  var rel;
  if (options.library || options.embedStd || !options.stdOut) {
    return null;
  }
  fs.readdirSync(SYSTEM_INCLUDE_DIR).sort().forEach(function (name) {
    // <fstream> needs a file system, so a browser library leaves it out (D-017). The base binding header <js> belongs to the host bindings (D-118) and stays in the program.
    if (name.charAt(0) !== '_' && name !== 'js' && !/^(thread|mutex|condition_variable)$/.test(name) && !(name === 'fstream' && options.platform === 'browser')) {
      text += '#include <' + name + '>\n';
    }
  });
  compileUnits({ inputs: [stdFile], target: options.target, platform: options.platform },
    libDiagnostics, function (file) { return file === stdFile ? text : readFile(file); },
    libSources, libUnits);
  program = libDiagnostics.hasErrors() ? null : linkSafely(libUnits, libDiagnostics);
  code = program && !libDiagnostics.hasErrors() ? emit.generate(libUnits.map(function (u) {
    return u.ast;
  }), { target: options.target || 'es5', platform: options.platform || 'browser',
    nameSeed: STD_NAME_SEED, minify: !!options.minify, link: program, std: std },
  libDiagnostics) : null;
  if (code === null || libDiagnostics.hasErrors()) {
    diagnostics.error('the standard library failed to compile: ' + libDiagnostics.getAll().map(
      function (d) { return d.message; }).slice(0, 3).join('; '));
    return null;
  }
  files.push({ path: options.stdOut, contents: code });
  if (options.output) {
    rel = path.relative(path.dirname(path.resolve(options.output)), path.resolve(options.stdOut))
      .split(path.sep).join('/');
    std.requirePath = rel.charAt(0) === '.' ? rel : './' + rel;
  }
  std.mode = 'program';
  return std;
}

/** Links the units; null when the error limit stops the compilation. */
function linkSafely(units, diagnostics) {
  try {
    return linker.link(units.map(function (u) { return u.ast; }), diagnostics);
  } catch (err) {
    if (err instanceof DiagnosticBag.ErrorLimitReached) {
      return null;
    }
    throw err;
  }
}

/** Code generation, stopped by the error limit like the other phases. */
/** The name of a library, from the name of its file: it prefixes its global `destroy` function. */
function libraryName(output) {
  var name = output ? path.basename(output).replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_]/g, '_') : '';
  return /^[0-9]/.test(name) ? '_' + name : name || 'library';
}

/** The system include directories: the defaults plus `--isystem` (D-118). */
function systemPaths(options) {
  return options.systemIncludePaths || defaultSystemIncludePaths(options.isystem);
}

function generateSafely(units, options, diagnostics, map, program, std) {
  try {
    return emit.generate(units.map(function (u) { return u.ast; }), {
      target: options.target || 'es5',
      platform: options.platform || 'browser',
      nameSeed: std ? STD_NAME_SEED : options.nameSeed,
      std: std,
      systemIncludePaths: systemPaths(options),
      minify: !!options.minify,
      exports: options.exports,
      library: options.library ? libraryName(options.output) : null,
      link: program,
      sourceMap: map
    }, diagnostics);
  } catch (err) {
    if (err instanceof DiagnosticBag.ErrorLimitReached) {
      return null;
    }
    throw err;
  }
}

/** Reads, preprocesses, lexes and parses every input. */
function compileUnits(options, diagnostics, readFile, sources, units) {
  var result;
  var tokens;
  var i;
  for (i = 0; i < options.inputs.length; i++) {
    try {
      sources.push(new SourceFile(options.inputs[i], readFile(options.inputs[i])));
    } catch (err) {
      diagnostics.error('cannot read \'' + options.inputs[i] + '\': ' +
        (err && err.code === 'ENOENT' ? 'no such file or directory' : String(err.message)));
    }
  }

  // Each translation unit is preprocessed with a fresh macro table.
  for (i = 0; i < sources.length; i++) {
    result = new Preprocessor({
      diagnostics: diagnostics,
      readFile: readFile,
      includePaths: options.includePaths,
      systemIncludePaths: systemPaths(options),
      macros: options.macros,
      target: options.target,
      platform: options.platform
    }).run(sources[i]);
    tokens = new Lexer(diagnostics).lex(result.tokens, sources[i]);
    units.push({
      source: sources[i],
      tokens: tokens,
      ast: new Parser(tokens, diagnostics, sources[i], {
        platform: options.platform || 'browser',
        target: options.target || 'es5'
      }).parseTranslationUnit()
    });
  }
}

module.exports = {
  compile: compile
};
