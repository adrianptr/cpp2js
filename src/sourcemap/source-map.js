'use strict';

var vlq = require('./vlq');

/**
 * Builds a Source Map Revision 3 (D-004): mappings from positions of the
 * generated file to positions of the C++ sources.
 *
 * @constructor
 */
function SourceMapBuilder() {
  this.sources = [];
  this.contents = [];
  this.mappings = [];
}

/**
 * Registers a source file.
 *
 * @param {string} path
 * @param {?string} content Text of the file, kept in `sourcesContent`.
 * @returns {number} Index in `sources`.
 */
SourceMapBuilder.prototype.sourceIndex = function (path, content) {
  var i = this.sources.indexOf(path);
  if (i < 0) {
    i = this.sources.length;
    this.sources.push(path);
    this.contents.push(content === undefined ? null : content);
  }
  return i;
};

/**
 * Adds a mapping; positions are 0-based. Mappings must be added in
 * generated order.
 *
 * @param {number} line Generated line.
 * @param {number} column Generated column.
 * @param {number} source Index from `sourceIndex`.
 * @param {number} sourceLine
 * @param {number} sourceColumn
 */
SourceMapBuilder.prototype.add = function (line, column, source, sourceLine, sourceColumn) {
  this.mappings.push([line, column, source, sourceLine, sourceColumn]);
};

/** The `mappings` string: lines separated by `;`, segments by `,`. */
SourceMapBuilder.prototype.encodeMappings = function () {
  var out = '';
  var line = 0;
  var prevColumn = 0;
  var prevSource = 0;
  var prevLine = 0;
  var prevSrcColumn = 0;
  var first = true;
  this.mappings.forEach(function (m) {
    while (line < m[0]) {
      out += ';';
      line++;
      prevColumn = 0;
      first = true;
    }
    if (!first) {
      out += ',';
    }
    first = false;
    out += vlq.encode(m[1] - prevColumn) + vlq.encode(m[2] - prevSource) +
      vlq.encode(m[3] - prevLine) + vlq.encode(m[4] - prevSrcColumn);
    prevColumn = m[1];
    prevSource = m[2];
    prevLine = m[3];
    prevSrcColumn = m[4];
  });
  return out;
};

/**
 * The map as an object.
 *
 * @param {Object} [options] `file`: name of the generated file;
 *   `content` (default true): include `sourcesContent`.
 * @returns {Object}
 */
SourceMapBuilder.prototype.toObject = function (options) {
  var map = { version: 3 };
  var withContent = !options || options.content !== false;
  if (options && options.file) {
    map.file = options.file;
  }
  map.sources = this.sources.slice();
  if (withContent && this.contents.some(function (c) { return c !== null; })) {
    map.sourcesContent = this.contents.slice();
  }
  map.names = [];
  map.mappings = this.encodeMappings();
  return map;
};

/** The map as JSON text. */
SourceMapBuilder.prototype.toString = function (options) {
  return JSON.stringify(this.toObject(options));
};

/**
 * The `//# sourceMappingURL=` comment that embeds the map as a data URL.
 *
 * @returns {string}
 */
SourceMapBuilder.prototype.inlineComment = function (options) {
  return '//# sourceMappingURL=data:application/json;charset=utf-8;base64,' +
    vlq.base64OfText(this.toString(options));
};

module.exports = {
  SourceMapBuilder: SourceMapBuilder
};
