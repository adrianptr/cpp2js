'use strict';

/**
 * Deterministic JavaScript names for C++ entities (D-073, D-074).
 *
 *   - names of the global namespace stay as written; namespaces are
 *     nested objects (`geo.dot`);
 *   - an overloaded function gets a suffix built from its parameter types
 *     (`f$int$double`, `f$void`); a function that is not overloaded in its
 *     scope keeps its name;
 *   - a function template specialization adds its template arguments
 *     after `$$` (`max$$int`);
 *   - C++ names that are reserved in JavaScript, or that would hide the
 *     globals the generated code uses, get a trailing `$`.
 *
 * `$` never appears in C++ identifiers, so generated names cannot clash
 * with user names.
 */

var T = require('../semantic/types');
var I = require('../util/int64');

var RESERVED = {};
['arguments', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'enum', 'eval', 'export', 'extends', 'false', 'finally',
  'for', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let',
  'new', 'null', 'package', 'private', 'protected', 'public', 'return', 'static', 'super',
  'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield',
  'undefined', 'NaN', 'Infinity',
  // Globals the generated code and the runtime rely on.
  'Math', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Function', 'Error', 'TypeError',
  'RangeError', 'JSON', 'Date', 'RegExp', 'Symbol', 'Map', 'Set', 'Promise', 'console',
  'process', 'require', 'module', 'exports', 'window', 'self', 'globalThis', 'document'
].forEach(function (w) { RESERVED[w] = true; });

/** A C++ identifier usable as a JavaScript name. */
function escapeName(name) {
  return RESERVED[name] ? name + '$' : name;
}

var OPERATOR_NAMES = {
  '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '^': 'xor', '&': 'and',
  '|': 'or', '~': 'compl', '!': 'not', '=': 'assign', '<': 'lt', '>': 'gt', '+=': 'add_assign',
  '-=': 'sub_assign', '*=': 'mul_assign', '/=': 'div_assign', '%=': 'mod_assign',
  '^=': 'xor_assign', '&=': 'and_assign', '|=': 'or_assign', '<<': 'shl', '>>': 'shr',
  '<<=': 'shl_assign', '>>=': 'shr_assign', '==': 'eq', '!=': 'ne', '<=': 'le', '>=': 'ge',
  '&&': 'land', '||': 'lor', '++': 'inc', '--': 'dec', ',': 'comma', '->*': 'arrow_star',
  '->': 'arrow', '()': 'call', '[]': 'index', 'new': 'new', 'delete': 'delete',
  'new[]': 'new_array', 'delete[]': 'delete_array'
};

/** JavaScript base name of a function name (`operator+` -> `operator_add`). */
function functionBaseName(name) {
  var m = /^operator\s*(.*)$/.exec(name);
  if (m && OPERATOR_NAMES[m[1]]) {
    return 'operator_' + OPERATOR_NAMES[m[1]];
  }
  if (m && m[1]) {
    // Conversion function: `operator int` -> `operator_int`.
    return 'operator_' + sanitize(m[1]);
  }
  return escapeName(name);
}

/** Properties of objects and functions that a C++ member must not hide. */
var MEMBER_RESERVED = {};
['constructor', 'prototype', '__proto__', 'toString', 'valueOf', 'hasOwnProperty',
  'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString', 'name', 'length', 'caller',
  'arguments', 'apply', 'call', 'bind'
].forEach(function (w) { MEMBER_RESERVED[w] = true; });

/** A C++ member name usable as a JavaScript property name. */
function memberName(name) {
  return MEMBER_RESERVED[name] ? name + '$' : name;
}

/** Replaces the characters a JavaScript name cannot hold with `_`. */
function sanitize(text) {
  return text.replace(/::/g, '_').replace(/[^A-Za-z0-9_]+/g, '_').replace(/_+$/, '')
    .replace(/^_+/, '');
}

var BUILTIN_CODES = {
  'unsigned int': 'uint', 'unsigned char': 'uchar', 'signed char': 'schar',
  'unsigned short': 'ushort', 'unsigned long': 'ulong', 'long long': 'llong',
  'unsigned long long': 'ullong', 'long double': 'ldouble', 'std::nullptr_t': 'nullptr'
};

/** Short names of the positions of lambdas, by full position. Filled while one bundle is generated. */
var lambdaPositions = {};
var shortPositions = {};

/**
 * A closure class is named after the position of its lambda. Only the name of the file goes into the
 * output: the folders are of the machine that compiles. Files of the same name in different folders
 * are told apart by a number.
 */
function withoutFolders(name) {
  return name.replace(/\(lambda at (.*?):(\d+:\d+)\)/g, function (all, file, position) {
    var short, count;
    if (!lambdaPositions[all]) {
      short = file.replace(/^.*[\/\\]/, '') + ':' + position;
      count = shortPositions[short] = (shortPositions[short] || 0) + 1;
      lambdaPositions[all] = '(lambda at ' + short + (count > 1 ? ':' + count : '') + ')';
    }
    return lambdaPositions[all];
  });
}

/** Forgets the positions of the previous bundle. */
function resetPositions() {
  lambdaPositions = {};
  shortPositions = {};
}

/**
 * Encodes a type as part of an identifier: `const char *` ->
 * `const_char_ptr`, `geo::Vec &` -> `geo_Vec_ref`.
 */
function encodeType(type) {
  var prefix = (type.isConst ? 'const_' : '') + (type.isVolatile ? 'volatile_' : '');
  var t = type.unqualified || type;
  switch (t.kind) {
    case T.TypeKind.BUILTIN:
      return prefix + (BUILTIN_CODES[t.name] || t.name);
    case T.TypeKind.POINTER:
      return encodeType(t.pointee) + '_ptr' + (prefix ? '_' + prefix.slice(0, -1) : '');
    case T.TypeKind.LVALUE_REF:
      return encodeType(t.referee) + '_ref';
    case T.TypeKind.RVALUE_REF:
      return encodeType(t.referee) + '_rref';
    case T.TypeKind.ARRAY:
      return prefix + encodeType(t.element) + '_arr' + (t.size === null ? '' : t.size);
    case T.TypeKind.FUNCTION:
      return 'fn_' + encodeType(t.returnType) + '_of' + (t.params.length ? '_' +
        t.params.map(encodeType).join('_') : '_void') + (t.variadic ? '_etc' : '');
    case T.TypeKind.MEMBER_POINTER:
      return prefix + 'mp_' + encodeType(t.cls) + '_' + encodeType(t.pointee);
    default:
      return prefix + sanitize(withoutFolders(t.decl.qualifiedName || t.decl.name || 'anon'));
  }
}

/** `$int$double`, `$void` for no parameters, `$etc` for `...`. */
function signatureSuffix(fnType) {
  var parts = fnType.params.map(encodeType);
  if (fnType.variadic) {
    parts.push('etc');
  }
  if (!parts.length) {
    parts.push('void');
  }
  if (fnType.methodConst) {
    parts.push('const');
  }
  return '$' + parts.join('$');
}

/** `$$int$3` for the template arguments `<int, 3>`. */
function templateSuffix(args) {
  var parts = [];
  (function add(list) {
    list.forEach(function (a) {
      if (a.kind === 'pack') {
        add(a.elements);
      } else if (a.kind === 'type') {
        parts.push(encodeType(a.type));
      } else {
        parts.push(I.toString(a.value, !T.isUnsigned(a.type)).replace('-', 'm'));
      }
    });
  }(args));
  return '$$' + (parts.length ? parts.join('$') : 'none');
}

/** First declaration of a redeclaration chain. */
function canonical(decl) {
  while (decl && decl.previous) {
    decl = decl.previous;
  }
  return decl;
}

/**
 * @constructor
 * @param {Object} globalNamespace NamespaceDecl of the global namespace.
 */
function NameTable(globalNamespace, seed, stable) {
  this.globalNamespace = globalNamespace;
  // Stable opaque names depend on the member, not on the order of use (a program and its separate
  // standard library must agree on them, D-113).
  this._stable = !!stable;
  this._seed = (seed === undefined || seed === null ? Math.floor(Math.random() * 4294967296) :
    seed) >>> 0 || 1;
  this._seedStart = this._seed;
  this._opaque = {};
  this._names = [];
  this._values = [];
  this._anonymous = 0;
}

NameTable.prototype._cached = function (decl) {
  var i = this._names.indexOf(decl);
  return i === -1 ? null : this._values[i];
};

NameTable.prototype._store = function (decl, value) {
  this._names.push(decl);
  this._values.push(value);
  return value;
};

/** Whether a declaration context is the global namespace. */
NameTable.prototype.isGlobal = function (context) {
  // The global namespace of every translation unit has no parent.
  return !context || (context.kind === 'NamespaceDecl' && !context.parent);
};

/** JavaScript name of a namespace object (one property of its parent). */
NameTable.prototype.namespaceName = function (ns) {
  var cached = this._cached(ns);
  if (cached) {
    return cached;
  }
  return this._store(ns, ns.name ? escapeName(ns.name) : '$anon' + (++this._anonymous));
};

/** Namespaces from the outermost to `context` (excluding the global one). */
NameTable.prototype.namespacePath = function (context) {
  var path = [];
  while (context && context.kind === 'NamespaceDecl' && !this.isGlobal(context)) {
    path.unshift(context);
    context = context.parent;
  }
  return path;
};

/**
 * Name of a function (its own name, without the namespace path): the
 * overload suffix is added when another function of the same name is
 * declared in the same scope.
 */
NameTable.prototype.functionName = function (decl) {
  var root = decl.templateOf ? decl : canonical(decl);
  var cached = this._cached(root);
  var base;
  var name;
  if (cached) {
    return cached;
  }
  base = functionBaseName(root.name);
  if (root.templateOf) {
    name = base + templateSuffix(root.templateArgs);
    if (overloadedTemplate(root.templateOf)) {
      name += signatureSuffix(root.type);
    }
  } else {
    name = isOverloaded(root) || this._overloadedInProgram(root) ?
      base + signatureSuffix(root.type) : base;
    name += root.linkSuffix || '';
  }
  return this._store(root, name);
};

/** The function a virtual function overrides first, transitively (its dispatch name). */
function overrideRoot(decl) {
  var root = canonical(decl);
  while (root.overrides && root.overrides.length) {
    root = canonical(root.overrides[0]);
  }
  return root;
}

/** Next pseudo-random 32-bit value (xorshift32), seeded per build (D-012). */
NameTable.prototype._next = function () {
  var x = this._seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  this._seed = x >>> 0 || 1;
  return this._seed;
};

/**
 * Opaque name of a private or protected member (D-012): unique in the
 * build and unrelated to the C++ name.
 */
/** Text that identifies a member independently of the order in which names are asked for. */
NameTable.prototype._memberKey = function (decl) {
  var owner = decl.parent && decl.parent.kind === 'RecordDecl' ? this.recordName(decl.parent) : '';
  return owner + '.' + (decl.name || '') + (decl.kind === 'FunctionDecl' && decl.type ?
    signatureSuffix(decl.type) : '');
};

/** A 32-bit hash of a text mixed with the seed of the build. */
NameTable.prototype._hash = function (text) {
  var h = (this._seedStart ^ 2166136261) >>> 0;
  var i;
  for (i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
};

NameTable.prototype.opaqueName = function (decl) {
  var root = decl.kind === 'FunctionDecl' ? overrideRoot(decl) : canonical(decl);
  var cached = this._cached(root);
  var name;
  if (cached) {
    return cached;
  }
  var salt = 0;
  do {
    name = '$' + ((this._stable ? this._hash(this._memberKey(root) + '#' + salt++) :
      this._next()) % 60466176 + 60466176).toString(36);
  } while (this._opaque[name]);
  this._opaque[name] = true;
  return this._store(root, name);
};

/** Whether a member is renamed to an opaque name. */
NameTable.prototype.isHidden = function (decl) {
  var root = decl.kind === 'FunctionDecl' ? overrideRoot(decl) : canonical(decl);
  return root.access === 'private' || root.access === 'protected';
};

/** JavaScript name of a class. */
NameTable.prototype.recordName = function (rec) {
  var root = rec.templateArgs ? rec : canonical(rec);
  var cached = this._cached(root);
  var name;
  if (cached) {
    return cached;
  }
  // An instantiation of a class template is named after its arguments (`Box$$int`).
  name = (root.name || '$anon' + (++this._anonymous)) +
    (root.templateArgs && !root.isDependent ? templateSuffix(root.templateArgs) : '');
  // A class declared in a function is lowered at program level: a unique name (`Acc$L1`).
  if (root.parent && root.parent.kind === 'FunctionDecl') {
    name += '$L' + (this._locals = (this._locals || 0) + 1);
  }
  return this._store(root, escapeName(name));
};

/** Property name of a data member (field or static). */
NameTable.prototype.dataMemberName = function (decl) {
  var root = canonical(decl);
  return this.isHidden(root) ? this.opaqueName(root) : memberName(root.name) +
    this._hiding(root) + ownSuffix(root, '$f');
};

/**
 * The members of a class derived from a JavaScript class are suffixed, so that they never replace a
 * property of the JavaScript object by chance (D-141).
 */
function ownSuffix(root, suffix) {
  return root.parent && root.parent.extendsJs && !root.isStatic ? suffix : '';
}

/** Name of a constructor method (`$init`, `$init$int`, `$copy`, `$move`). */
NameTable.prototype.constructorName = function (decl) {
  var ctors;
  if (decl.isImplicit) {
    return { 'default': '$init', copy: '$copy', move: '$move' }[decl.special] || '$init';
  }
  ctors = (decl.parent.constructors || []).filter(function (c) { return !c.isImplicit; });
  // Specializations of constructor templates share the class with the other constructors.
  return ctors.length > 1 || (decl.parent.constructorTemplates || []).length ?
    '$init' + signatureSuffix(decl.type) : '$init';
};

/**
 * Property name of a member function. Overriding functions share the name
 * of the function they override, so that JavaScript dispatches them.
 */
NameTable.prototype.methodName = function (decl) {
  var root;
  if (decl.methodKind === 'constructor') {
    return this.constructorName(decl);
  }
  if (decl.methodKind === 'destructor') {
    return '$dtor';
  }
  if (decl.isImplicit && decl.special === 'copy-assign') {
    return '$assign';
  }
  if (decl.isImplicit && decl.special === 'move-assign') {
    return '$moveAssign';
  }
  root = overrideRoot(decl);
  if (this.isHidden(root)) {
    return this.opaqueName(root);
  }
  return memberName(this.functionName(root)) + (root.overrides && root.overrides.length ? '' :
    this._hiding(root)) + ownSuffix(root, '$m');
};

/** Class declarations of the direct bases of a class. */
function baseRecords(rec) {
  return (canonical(rec).bases || []).map(function (b) {
    return canonical((b.type.unqualified || b.type).decl);
  }).filter(function (b) {
    // A JavaScript base has no C++ subobject: nothing to initialize, copy or destroy (D-141).
    return !b.isJs;
  });
}

/** Whether some ancestor of the class declares a member called `name`. */
function ancestorDeclares(rec, name) {
  return baseRecords(rec).some(function (base) {
    return base.members.some(function (m) {
      return m.name === name && (m.kind === 'FieldDecl' || m.kind === 'VarDecl' ||
        (m.kind === 'FunctionDecl' && !m.methodKind));
    }) || ancestorDeclares(base, name);
  });
}

/**
 * Suffix that keeps a member from replacing a member of a base class with
 * the same name that it hides (C++ keeps both; JavaScript properties would
 * collapse into one).
 */
NameTable.prototype._hiding = function (decl) {
  return decl.parent && ancestorDeclares(decl.parent, decl.name) ?
    '$$' + this.recordName(decl.parent) : '';
};

/** Name of a variable of namespace scope. */
NameTable.prototype.variableName = function (decl) {
  return escapeName(canonical(decl).name) + (canonical(decl).linkSuffix || '');
};

/** Whether the program (all the units) has several functions of this name (D-101). */
NameTable.prototype._overloadedInProgram = function (decl) {
  var q;
  if (!this.link || decl.isMethod || decl.linkage === 'C') {
    return false;
  }
  q = require('../bundler/link').qualify(decl);
  return !!q && !!this.link.overloaded[q.name];
};

/** Whether other functions share the name of `decl` in its scope. */
function isOverloaded(decl) {
  var scope = decl.parent && decl.parent.scope;
  var found;
  if (!scope) {
    return false;
  }
  found = scope.lookupLocal(decl.name).filter(function (d) {
    return d.kind === 'FunctionDecl' && canonical(d) !== decl;
  });
  return found.length > 0 || scope.lookupLocal(decl.name).some(function (d) {
    return d.kind === 'TemplateDecl';
  });
}

function overloadedTemplate(tmpl) {
  var scope = tmpl.scope;
  return !!scope && scope.lookupLocal(tmpl.name).filter(function (d) {
    return d !== tmpl;
  }).length > 0;
}

module.exports = {
  NameTable: NameTable,
  escapeName: escapeName,
  overrideRoot: overrideRoot,
  baseRecords: baseRecords,
  encodeType: encodeType,
  resetPositions: resetPositions,
  signatureSuffix: signatureSuffix,
  canonical: canonical,
  RESERVED: RESERVED
};
