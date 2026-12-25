'use strict';

/**
 * External libraries (binding packages) selected with `-l <name>` and searched in the directories given with
 * `-L <dir>`, like the libraries of a C or C++ linker (D-118, D-119).
 */

var fs = require('fs');
var path = require('path');

var BINDINGS_DIR = path.join(__dirname, '..', 'bindings');

/** Directories searched for library `name`, in order, as `{dir, names}` pairs. */
function searchPlaces(options) {
  var places = [];
  var fromEnv = process.env.CPP2JS_LIBRARY_PATH;
  (options.libraryPaths || []).forEach(function (dir) {
    places.push({ dir: dir, scoped: false });
  });
  if (fromEnv) {
    fromEnv.split(path.delimiter).forEach(function (dir) {
      if (dir) {
        places.push({ dir: dir, scoped: false });
      }
    });
  }
  places.push({ dir: path.join(process.cwd(), 'node_modules'), scoped: true });
  places.push({ dir: BINDINGS_DIR, scoped: false });
  return places;
}

/** The directory names a library may have inside a search directory. */
function candidates(name, scoped) {
  var list = [name, 'cpp2js-' + name];
  if (scoped) {
    list.push('@cpp2js/' + name);
  }
  return list;
}

/**
 * Finds the `include` directory of every library in `options.libraries`.
 *
 * @param {Object} options Compile options (`libraries`, `libraryPaths`).
 * @param {Object} diagnostics Receives `cannot find library` errors.
 * @returns {Array.<string>} The include directories, in the order of the libraries.
 */
function resolveLibraries(options, diagnostics) {
  var found = [];
  var places = searchPlaces(options);
  (options.libraries || []).forEach(function (name) {
    var i;
    var j;
    var names;
    var include;
    var result = null;
    for (i = 0; i < places.length && !result; i++) {
      names = candidates(name, places[i].scoped);
      for (j = 0; j < names.length && !result; j++) {
        include = path.join(places[i].dir, names[j], 'include');
        if (fs.existsSync(include) && fs.statSync(include).isDirectory()) {
          result = include;
        }
      }
    }
    if (!result) {
      diagnostics.error('cannot find library \'' + name + '\' (searched ' + places.map(function (p) {
        return p.dir;
      }).join(', ') + ')');
    } else if (found.indexOf(result) === -1) {
      found.push(result);
    }
  });
  return found;
}

module.exports = { resolveLibraries: resolveLibraries };
