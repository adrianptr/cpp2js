'use strict';

/**
 * Symbol linking across translation units (Phase 9, D-101).
 *
 * Every unit is analysed on its own, with its own global namespace, so the
 * same entity (a function declared in one unit and defined in another, a
 * class from a shared header) exists as several declaration objects. The
 * linker identifies entities by a link key (qualified name plus signature;
 * the bare name for C linkage) and
 *
 *   - reports the one definition rule violations (two definitions of a
 *     function or variable with external linkage) and the C-linkage
 *     declarations of one name with different types;
 *   - reports the functions and variables that code uses and no unit
 *     defines (`undefined reference`);
 *   - tells the code generator which functions of a name have several
 *     signatures in the program (so they are all named alike in every unit)
 *     and gives entities of internal linkage that several units declare
 *     under one name a per-unit suffix.
 */

var ast = require('../ast/nodes');
var T = require('../semantic/types');
var path = require('path');
var SYSTEM_INCLUDE_DIR = require('../preprocessor/preprocessor').SYSTEM_INCLUDE_DIR;

/**
 * The name of an entity with its enclosing namespaces and classes.
 *
 * @returns {?{name: string, internal: boolean}} Null for a local entity.
 */
function qualify(decl) {
  var parts = [decl.name];
  var current = decl.parent;
  var internal = false;
  while (current && current.parent) {
    if (current.kind === 'FunctionDecl') {
      return null;
    }
    if (current.kind === 'NamespaceDecl' && !current.name) {
      internal = true;
    }
    parts.unshift(current.name || '(anonymous namespace)');
    current = current.parent;
  }
  return { name: parts.join('::'), internal: internal };
}

function isTemplated(decl) {
  var rec = decl.parent && decl.parent.kind === 'RecordDecl' ? decl.parent : null;
  return !!decl.templateOf || !!(rec && (rec.templateOf || rec.isDependent));
}

/**
 * Describes a function or variable declaration for linking, or null when it
 * takes no part (templates, local entities, other languages).
 *
 * @returns {?{key: string, name: string, kind: string, internal: boolean,
 *   isDefinition: boolean, isInline: boolean, c: boolean}}
 */
/** Whether a declaration is in a header shipped with cpp2js. */
function fromLibrary(decl) {
  var source = decl.range && decl.range.source;
  return !!source && !!source.path &&
    path.resolve(source.path).indexOf(path.resolve(SYSTEM_INCLUDE_DIR) + path.sep) === 0;
}

/** A `static const` data member with an initializer in the class: a constant, no definition needed. */
function isConstantMember(decl) {
  return decl.kind === 'VarDecl' && !!decl.init && !!decl.parent && decl.parent.kind === 'RecordDecl' &&
    !!decl.type && !!decl.type.isConst;
}

function describe(decl) {
  var q;
  var isFunction = decl.kind === 'FunctionDecl';
  var isMember = decl.parent && decl.parent.kind === 'RecordDecl';
  var c = decl.linkage === 'C';
  var internal;
  if ((decl.kind !== 'FunctionDecl' && decl.kind !== 'VarDecl') || !decl.parent || decl.linkage === 'JS' || decl.parent.isJs || decl.parent.jsReopening ||
      isTemplated(decl) || decl.isDeleted) {
    return null;
  }
  q = qualify(decl);
  if (!q) {
    return null;
  }
  internal = q.internal || (decl.storage === 'static' && !isMember) ||
    (!isFunction && !isMember && !c && decl.storage !== 'extern' && !!(decl.type && decl.type.isConst));
  return {
    key: c ? 'C:' + decl.name : (isFunction ? 'F:' : 'V:') + q.name +
      (isFunction ? '|' + T.typeToString(decl.type) : ''),
    name: c ? decl.name : q.name,
    kind: isFunction ? 'function' : 'variable',
    internal: !c && internal,
    isDefinition: isFunction ? !!decl.body : (decl.storage !== 'extern' || !!decl.init),
    // Entities of the library headers (`std::cout`) may be defined in every unit: one is emitted.
    isInline: fromLibrary(decl) || (isFunction && (decl.isInline || decl.isConstexpr)),
    c: c
  };
}

/** Declarations of namespace and class level of one unit, in order. */
function collect(decls, out) {
  decls.forEach(function (d) {
    if (d.kind === 'NamespaceDecl' || d.kind === 'LinkageSpecDecl') {
      collect(d.decls || [], out);
    } else if (d.kind === 'RecordDecl') {
      out.push(d);
      (d.members || []).forEach(function (m) {
        if (m.kind === 'FunctionDecl') {
          out.push(m);
        }
      });
    } else if (d.kind === 'FunctionDecl' || d.kind === 'VarDecl') {
      out.push(d);
    }
  });
  return out;
}

function display(decl, info) {
  return decl.kind === 'FunctionDecl' && !info.c ?
    info.name + T.typeToString(decl.type).replace(/^[^(]*/, '') : info.name;
}

/**
 * Links the units.
 *
 * @param {Array.<Object>} units TranslationUnit nodes.
 * @param {DiagnosticBag} diagnostics
 * @returns {{overloaded: Object, suffixOf: function(Object): string}}
 */
function link(units, diagnostics) {
  var definitions = {};
  var cDecls = {};
  var signatures = {};
  var perName = {};
  var result = { overloaded: {} };

  units.forEach(function (unit, index) {
    collect(unit.decls || [], []).forEach(function (decl) {
      var info;
      var inClass;
      var first;
      var diag;
      if (decl.kind === 'RecordDecl') {
        return;
      }
      info = describe(decl);
      if (!info) {
        return;
      }
      inClass = decl.parent && decl.parent.kind === 'RecordDecl' && decl.kind === 'FunctionDecl' &&
        decl.body && decl.previous === null;
      if (info.kind === 'function' && !info.c) {
        signatures[info.name] = signatures[info.name] || {};
        signatures[info.name][info.key] = true;
      }
      if (info.internal) {
        perName[info.key] = perName[info.key] || {};
        perName[info.key][index] = true;
        decl.linkUnit = index;
        decl.linkInternal = info.key;
        return;
      }
      if (info.c) {
        first = cDecls[info.key];
        if (first && first.kind !== decl.kind) {
          diag = diagnostics.error('\'' + info.name + '\' is declared with C linkage as a ' +
            (decl.kind === 'FunctionDecl' ? 'function' : 'variable') + ' and as a ' +
            (first.kind === 'FunctionDecl' ? 'function' : 'variable') + ' in different files',
            decl.range);
          diag.addNote('previous declaration is here', first.range);
        } else if (first && first.type !== decl.type &&
            T.typeToString(first.type) !== T.typeToString(decl.type)) {
          diag = diagnostics.error('conflicting types for \'' + info.name +
            '\' with C linkage: \'' + T.typeToString(decl.type) + '\' vs \'' +
            T.typeToString(first.type) + '\'', decl.range);
          diag.addNote('previous declaration is here', first.range);
        } else if (!first) {
          cDecls[info.key] = decl;
        }
      }
      if (!info.isDefinition) {
        return;
      }
      first = definitions[info.key];
      if (!first) {
        definitions[info.key] = decl;
      } else if (first !== decl && !info.isInline && !inClass && !decl.isInline &&
          !first.isInline) {
        diag = diagnostics.error('multiple definition of \'' + display(decl, info) + '\'',
          decl.range);
        diag.addNote('previous definition is here', first.range);
      }
    });
  });

  Object.keys(signatures).forEach(function (name) {
    if (Object.keys(signatures[name]).length > 1) {
      result.overloaded[name] = true;
    }
  });

  // Entities of internal linkage that several units declare under one name.
  units.forEach(function (unit) {
    collect(unit.decls || [], []).forEach(function (decl) {
      var key = decl.linkInternal;
      if (key && Object.keys(perName[key]).length > 1) {
        decl.linkSuffix = '$u' + decl.linkUnit;
      }
    });
  });

  // Uses of declared but undefined entities.
  units.forEach(function (unit, index) {
    ast.walk(unit, function (node) {
      var target = node.kind === 'DeclRefExpr' ? node.decl : node.kind === 'MemberExpr' ?
        node.member : (node.kind === 'ConstructExpr' || node.kind === 'NewExpr') ?
          node.constructorDecl : null;
      var info;
      var diag;
      var defined;
      if (!target || (target.kind !== 'FunctionDecl' && target.kind !== 'VarDecl') ||
          target.isVirtual || target.isDefaulted || target.isPure ||
          target.body || (target.isInline && target.kind === 'FunctionDecl') ||
          isConstantMember(target)) {
        return;
      }
      info = describe(target);
      if (!info) {
        return;
      }
      defined = info.internal ? isDefinedInUnit(unit, info) : definitions[info.key];
      if (!defined && !isReported(result, info.key + '@' + index)) {
        markReported(result, info.key + '@' + index);
        diag = diagnostics.error('undefined reference to \'' + display(target, info) + '\'',
          node.range);
        if (diag && target.range) {
          diag.addNote('declared here', target.range);
        }
      }
    });
  });
  return result;
}

function isReported(result, key) {
  return !!(result.reported && result.reported[key]);
}

function markReported(result, key) {
  result.reported = result.reported || {};
  result.reported[key] = true;
}

/** Whether a function or variable of internal linkage is defined in `unit`. */
function isDefinedInUnit(unit, info) {
  return collect(unit.decls || [], []).some(function (d) {
    var i = d.kind === 'RecordDecl' ? null : describe(d);
    return i && i.key === info.key && i.isDefinition;
  });
}

module.exports = {
  link: link,
  qualify: qualify,
  describe: describe
};
