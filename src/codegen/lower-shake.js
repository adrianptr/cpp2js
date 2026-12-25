'use strict';

/**
 * Marks the statements generated for the headers shipped with cpp2js, so that
 * `shake.js` can drop the ones a program does not use (D-102).
 */

var path = require('path');
var Lowering = require('./lower').Lowering;
var SYSTEM_INCLUDE_DIR = require('../preprocessor/preprocessor').SYSTEM_INCLUDE_DIR;

var LISTS = ['namespaces', 'classes', 'methods', 'functions', 'staticStorage', 'variables'];

/** Whether a declaration comes from a header of the standard library. */
Lowering.prototype.isSystemDecl = function (decl) {
  var source = decl && decl.range && decl.range.source;
  var dirs = this.systemDirs;
  var file;
  var i;
  if (!source || !source.path) {
    return false;
  }
  file = path.resolve(source.path);
  for (i = 0; i < dirs.length; i++) {
    if (file.indexOf(path.resolve(dirs[i]) + path.sep) === 0) {
      return true;
    }
  }
  return false;
};

/** Runs `lower`, then marks the statements it added that nobody marked yet. */
Lowering.prototype.markOrigin = function (decl, lower) {
  var self = this;
  var marks = LISTS.map(function (name) { return self[name].length; });
  var system = this.isSystemDecl(decl);
  var result = lower();
  LISTS.forEach(function (name, i) {
    var list = self[name];
    var j;
    for (j = marks[i]; j < list.length; j++) {
      if (list[j].std === undefined) {
        list[j].std = system;
      }
    }
  });
  return result;
};

['_record', '_functionDefinition', '_addMethod', '_staticDefinition', '_globalVariable',
  '_namespace'].forEach(function (name) {
  var original = Lowering.prototype[name];
  Lowering.prototype[name] = function (decl) {
    var self = this;
    var args = arguments;
    return this.markOrigin(decl, function () { return original.apply(self, args); });
  };
});
