'use strict';

/**
 * Semantic analysis of classes (C++11 clause 9, 11), extends
 * Sema.prototype, D-050.
 *
 * Covers class definitions, data members, member functions, `this`,
 * member access, access control, out-of-line member definitions, layout
 * and aggregate initialization. Constructors, inheritance, operators,
 * friends and static members come in the next sub-steps.
 */

var ast = require('../ast/nodes');
var T = require('./types');
var scopes = require('./scope');
var conv = require('./conversions');
var Sema = require('./sema').Sema;

var Scope = scopes.Scope;
var ScopeKind = scopes.ScopeKind;

// ---------------------------------------------------------------------------
// Class heads.

/**
 * `class|struct|union name` followed by `{` (definition), `;` (forward
 * declaration) or a declarator (elaborated reference).
 *
 * @param {string} tag 'class', 'struct' or 'union'.
 * @param {?string} name
 * @param {string} form 'definition', 'declaration' or 'reference'.
 * @returns {?Object} The RecordDecl.
 */
Sema.prototype.actOnClassHead = function (tag, name, form, range) {
  var target = this._classInstantiationTarget;
  var previous;
  if (target && form === 'definition' && name === target.template.name) {
    // The head of a class template being instantiated (D-059).
    this._classInstantiationTarget = null;
    return this.startClassInstantiation(target, tag, range);
  }
  previous = name ? this._lookupTag(name, form !== 'reference') : null;
  var diag;
  var scope;
  if (previous && previous.kind !== 'RecordDecl') {
    this._tagMismatch(name, previous, range);
    return null;
  }
  if (previous && (previous.tag === 'union') !== (tag === 'union')) {
    this._tagMismatch(name, previous, range);
    return null;
  }
  if (previous) {
    if (form === 'definition' && previous.isDefined) {
      diag = this.error('redefinition of \'' + name + '\'', range);
      this.note(diag, 'previous definition is here', previous.range);
      return this._newRecord(tag, name, range, null);
    }
    if (form === 'definition') {
      previous.range = range;
      previous.tag = tag;
    }
    return previous;
  }
  scope = this.scope;
  if (form === 'reference') {
    // `struct S *p;` declares S in the nearest namespace or block scope
    // (C++11 3.3.2/7).
    while (scope.kind === ScopeKind.CLASS || scope.kind === ScopeKind.PROTOTYPE ||
        scope.kind === ScopeKind.ENUM) {
      scope = scope.parent;
    }
  }
  return this._newRecord(tag, name, range, scope);
};

Sema.prototype._newRecord = function (tag, name, range, declareIn) {
  var decl = this.createDecl('RecordDecl', range, {
    tag: tag,
    name: name || '',
    complete: false,
    parent: declareIn ? (declareIn.entity || this.currentContext()) : this.currentContext(),
    bases: [],
    members: []
  });
  decl.isDefined = false;
  decl.scope = new Scope(ScopeKind.CLASS, declareIn || this.scope, decl);
  this._nameTag(decl);
  if (declareIn && name) {
    declareIn.declare(name, decl);
  }
  return decl;
};

/**
 * `union { ... };` or `struct { ... };` inside a class: the members of the
 * anonymous class are members of the enclosing class. The class is stored
 * in a hidden field (`$anonN`); name lookup finds the inner members through
 * `anonHolders` and `_buildMemberExpr` reaches them through the hidden field.
 *
 * @param {Object} record The enclosing RecordDecl.
 * @param {Object} anon The anonymous RecordDecl.
 */
Sema.prototype.actOnAnonymousMember = function (record, anon) {
  var holder;
  var i;
  var prev;
  var diag;
  if (!anon.isDefined) {
    return;
  }
  for (i = 0; i < anon.members.length; i++) {
    if (anon.members[i].kind !== 'FieldDecl') {
      this.error('anonymous ' + anon.tag + 's can only have non-static data members',
        anon.members[i].range || anon.range);
      return;
    }
    prev = scopes.lookupMember(record, anon.members[i].name).decls;
    if (prev.length) {
      diag = this.error('duplicate member \'' + anon.members[i].name + '\'',
        anon.members[i].range);
      this.note(diag, 'previous declaration is here', prev[0].range);
      return;
    }
  }
  record.anonHolders = record.anonHolders || [];
  holder = this.createDecl('FieldDecl', anon.range, {
    name: '$anon' + record.anonHolders.length,
    type: this.types.record(anon),
    access: 'public',
    isMutable: false,
    parent: record,
    index: null
  });
  holder.bitWidth = null;
  holder.width = null;
  anon.anonHolder = holder;
  record.anonHolders.push(holder);
  record.members.push(anon);
  record.members.push(holder);
};

function baseDecl(b) {
  return b.type && (b.type.unqualified || b.type).decl;
}

/**
 * A C++ class whose base is a class of JavaScript, or one that has such a base (D-141): its objects are
 * JavaScript objects. Its public methods are visible to JavaScript under their names, with their
 * parameters and results converted.
 */
Sema.prototype._checkExtendsJs = function (decl) {
  var self = this;
  var bases = decl.bases || [];
  var base = bases.map(baseDecl).filter(function (c) { return c && (c.isJs || c.extendsJs); })[0];
  var inherited = {};
  var count = {};
  var methods;
  if (!base) {
    return;
  }
  if (bases.length > 1 || bases[0].isVirtual) {
    this.error('a class derived from a class of JavaScript has exactly one base, which is not virtual',
      decl.range);
    return;
  }
  decl.extendsJs = base.isJs ? base : base.extendsJs;
  (function collect(c) {
    (c.members || []).forEach(function (m) {
      if (m.kind === 'FunctionDecl' && !m.methodKind && !m.isStatic ||
          m.kind === 'TemplateDecl' && m.templateKind === 'function') {
        inherited[m.jsName || m.name] = true;
      }
    });
    (c.bases || []).forEach(function (b) { collect(baseDecl(b)); });
  }(decl.extendsJs));
  methods = (decl.members || []).filter(function (m) {
    return m.kind === 'FunctionDecl' && !m.methodKind && !m.isStatic && !m.isImplicit && !m.isDeleted &&
      m.access === 'public' && /^[A-Za-z_]\w*$/.test(m.name);
  });
  methods.forEach(function (m) {
    var name = '$' + (m.jsName || m.name);
    count[name] = (count[name] || 0) + 1;
  });
  methods.forEach(function (m) {
    var name = m.jsName || m.name;
    var params = m.type.params;
    var scalarReference = params.some(function (t) {
      return T.isReference(t) && !T.isRecord(t.referee.unqualified || t.referee);
    });
    var replaces = m.jsName || Object.prototype.hasOwnProperty.call(inherited, name);
    if (count['$' + name] > 1 || scalarReference || m.type.variadic) {
      // JavaScript cannot choose an overload, nor pass a reference to a number.
      if (replaces) {
        self.error('\'' + name + '\' replaces a method of a JavaScript class: it cannot be overloaded, ' +
          'variadic or take a reference to a number', m.range);
      }
      return;
    }
    m.jsExport = name;
    m.jsParams = params.map(function (t) { return self.jsConversion(t, '__fromjs'); });
    m.jsReturn = T.isReference(m.type.returnType) ? null : self.jsConversion(m.type.returnType, '__tojs');
  });
};

/** Opens a class body. */
Sema.prototype.actOnStartClassBody = function (decl) {
  decl.isDefined = true;
  // A class declared in `extern "JS"` describes a JavaScript object: its values are references to one (D-138).
  decl.isJs = !!this.parser && this.parser._linkage === 'JS';
  decl.members = [];
  decl.access = decl.tag === 'class' ? 'private' : 'public';
  this.scope = decl.scope;
};

/** `public:` / `protected:` / `private:` */
Sema.prototype.actOnAccessSpecifier = function (record, access) {
  record.access = access;
};

/**
 * Closes a class body: lays the class out and marks it complete.
 */
Sema.prototype.actOnFinishClassBody = function (decl) {
  this.scope = decl.scope.parent;
  this._layout(decl);
  decl.complete = true;
  if (decl.isJs) {
    var self = this;
    (decl.members || []).forEach(function (m) {
      var t = m.kind === 'VarDecl' && m.type.unqualified;
      if (t && T.isRecord(t) && !t.decl.isJs) {
        self.error('a static data member of a JavaScript class cannot have a class type; use a ' +
          'static method', m.range);
      }
    });
  }
  if (decl.isJs) {
    if ((decl.bases || []).some(function (b) { var c = baseDecl(b); return !!c && !c.isJs; })) {
      this.error('a class of JavaScript can only derive from another one', decl.range);
    }
  } else {
    this._checkExtendsJs(decl);
  }
  decl.isAbstract = this.pureFunctions(decl).length > 0;
  delete decl.access;
  this._declareInheritedConstructors(decl);
  this.declareImplicitMembers(decl);
};

/**
 * One constructor for each constructor of the bases named by `using Base::Base;`, which passes its
 * parameters on. Copy and move constructors are not inherited, and a declared constructor with the
 * same parameters wins.
 */
Sema.prototype._declareInheritedConstructors = function (record) {
  var self = this;
  (record.inheritedFrom || []).forEach(function (from) {
    var baseType = self.types.record(from.base);
    (from.base.constructors || []).forEach(function (ctor) {
      var params = ctor.type.params;
      var first = params.length === 1 && T.isReference(params[0]) && params[0].referee.unqualified;
      var decl;
      var args;
      if (first === baseType || ctor.isDeleted || (ctor.isImplicit && params.length) ||
          (record.constructors || []).some(function (c) { return c.type === ctor.type; })) {
        return;
      }
      decl = self.createDecl('FunctionDecl', from.range, {
        name: record.name, type: ctor.type, storage: '', isInline: true, parent: record,
        isMethod: true, isStatic: false, isVirtual: false, isExplicit: ctor.isExplicit,
        isConstexpr: ctor.isConstexpr, access: ctor.access, methodKind: 'constructor',
        params: [], ctorInits: []
      });
      decl.params = params.map(function (type, index) {
        return self.createDecl('ParamDecl', from.range, { name: '$a' + index, type: type, index: index });
      });
      record.constructors = (record.constructors || []).concat([decl]);
      record.members.push(decl);
      self.actOnStartFunctionBody(decl);
      args = decl.params.map(function (p) {
        var type = T.removeReference(p.type);
        var moved = p.type.kind === T.TypeKind.RVALUE_REF || (!T.isReference(p.type) && T.isRecord(p.type));
        return self._expr('DeclRefExpr', from.range, { decl: p }, type, moved ? 'xvalue' : 'lvalue');
      });
      self.actOnMemberInitializer(decl, from.base.name, args, 'direct', from.range);
      self.actOnFinishMemberInitializers(decl);
      self.actOnFinishFunctionBody(decl, ast.createNode('CompoundStmt', from.range, { stmts: [] }));
    });
  });
};

// ---------------------------------------------------------------------------
// Members.

/** Innermost class being defined, or null. */
Sema.prototype.currentClass = function () {
  return this.scope.kind === ScopeKind.CLASS ? this.scope.entity : null;
};

/**
 * Declares a data member or member function from a member declarator.
 *
 * @param {Object} spec decl-specifiers.
 * @param {Object} declarator
 * @param {?Object} bitWidth Bit-field width expression.
 * @returns {?Object} FieldDecl or FunctionDecl.
 */
Sema.prototype.actOnMemberDeclarator = function (spec, declarator, bitWidth, virt) {
  var record = this.currentClass();
  var base = this.typeFromSpecifiers(spec);
  var type = this.typeFromDeclarator(base, declarator);
  var decl;
  if (!declarator.name) {
    this.error('declaration does not declare anything', declarator.range || spec.range);
    return null;
  }
  if (spec.isExplicit && !declarator.conversionType) {
    this.error('\'explicit\' can only be applied to a constructor or conversion function',
      declarator.range);
  }
  if (declarator.name === record.name && !T.isFunction(type)) {
    this.error('member \'' + declarator.name + '\' has the same name as its class',
      declarator.range);
    return null;
  }
  if (spec.isTypedef) {
    decl = this.declareTypedef(declarator.name, type, declarator.range, false);
    decl.access = record.access;
    record.members.push(decl);
    return decl;
  }
  if (T.isFunction(type)) {
    if (bitWidth) {
      this.error('bit-field \'' + declarator.name + '\' has non-integral type ' +
        this.quote(type), declarator.range);
    }
    decl = this.declareFunction(spec, declarator, type);
    decl.isMethod = true;
    decl.isStatic = spec.storage === 'static';
    decl.storage = '';
    decl.access = record.access;
    decl.parent = record;
    decl.isVirtual = !!spec.isVirtual;
    if (decl.isVirtual && decl.isStatic) {
      this.error('\'virtual\' can only appear on non-static member functions',
        declarator.range);
      decl.isVirtual = false;
    }
    this.checkOverrides(decl, record, virt || {});
    if (declarator.operatorName) {
      this.checkOperatorDeclaration(decl, declarator.operatorName, true);
    }
    if (declarator.conversionType) {
      this.checkConversionFunction(decl, declarator.conversionType);
    }
    if (decl.isStatic && (type.methodConst || type.methodVolatile)) {
      this.error('static member function cannot have \'const\' qualifier', declarator.range);
    }
    record.members.push(decl);
    return decl;
  }
  if (virt && (virt.override || virt['final'] || virt.pure)) {
    this.error(virt.pure ? 'initializer on function does not look like a pure-specifier' :
      'only virtual member functions can be marked \'' + (virt.override ? 'override' :
        'final') + '\'', declarator.range);
  }
  return this._declareField(spec, declarator, type, bitWidth, record);
};

Sema.prototype._declareField = function (spec, declarator, type, bitWidth, record) {
  var name = declarator.name;
  var previous = this.scope.lookupLocal(name);
  var decl;
  var diag;
  var width = null;
  if (this.containsAuto(type)) {
    this.error('\'auto\' not allowed in non-static class member', declarator.range);
    type = this.types.builtin('int');
  }
  if (spec.storage === 'static') {
    return this.actOnStaticDataMember(record, spec, declarator, type);
  }
  if (spec.storage && spec.storage !== 'mutable') {
    this.error('storage class specified for a member declaration', declarator.range);
  }
  if (spec.storage === 'mutable' && (type.isConst || T.isReference(type))) {
    this.error('\'mutable\' cannot be applied to ' + (T.isReference(type) ? 'references' :
      'const members'), declarator.range);
  }
  if (T.isRecord(type) && type.decl.complete && this.pureFunctions(type.decl).length) {
    this.checkNotAbstract(type, declarator.range, 'field');
  }
  // A member of a JavaScript class that is an object of a JavaScript class is a reference: the class
  // may still be incomplete (the class itself, or one declared further on).
  if (!T.isComplete(type) && !T.isReference(type) && !(T.isArray(type) &&
      type.size === null) && !(record.isJs && T.isRecord(type) && type.decl.isJs)) {
    this.error('field has incomplete type ' + this.quote(type), declarator.range);
    type = this.types.builtin('int');
  } else if (T.isArray(type) && type.size === null) {
    this.error('flexible array members are not supported in C++', declarator.range);
    type = this.types.builtin('int');
  }
  if (bitWidth) {
    width = this._bitFieldWidth(name, type, bitWidth);
  }
  decl = this.createDecl('FieldDecl', declarator.range, {
    name: name,
    type: type,
    access: record.access,
    isMutable: spec.storage === 'mutable',
    parent: record,
    index: null
  });
  decl.bitWidth = bitWidth;
  decl.width = width;
  if (previous.length && !scopes.isTag(previous[0])) {
    diag = this.error('duplicate member \'' + name + '\'', declarator.range);
    this.note(diag, 'previous declaration is here', previous[0].range);
    return decl;
  }
  this.scope.declare(name, decl);
  record.members.push(decl);
  return decl;
};

Sema.prototype._bitFieldWidth = function (name, type, expr) {
  var value;
  if (!(T.isIntegral(type) || T.isEnum(type))) {
    this.error('bit-field \'' + name + '\' has non-integral type ' + this.quote(type),
      expr.range);
    return null;
  }
  value = this.evaluateConstant(expr);
  if (value === null) {
    this.error('bit-field \'' + name + '\' width is not an integral constant expression',
      expr.range);
    return null;
  }
  if (value < 0) {
    this.error('bit-field \'' + name + '\' has negative width (' + value + ')', expr.range);
    return null;
  }
  if (value > T.sizeOf(type) * 8) {
    this.error('width of bit-field \'' + name + '\' (' + value + ' bits) exceeds the width ' +
      'of its type (' + T.sizeOf(type) * 8 + ' bits)', expr.range);
    return null;
  }
  return value;
};

/** Non-static data member initializer (`int x = 1;` in a class). */
Sema.prototype.actOnFieldInit = function (field, init, style) {
  var result;
  if (!field || field.kind !== 'FieldDecl' || !init) {
    return;
  }
  if (field.width !== null && field.width !== undefined) {
    this.error('default member initializer for bit-field is a C++20 extension', init.range);
    return;
  }
  result = this.initialize(field.type, init, style, 'variable');
  field.init = result ? result.init : null;
};

// ---------------------------------------------------------------------------
// Layout (ILP32, D-036): natural alignment, like wasm32 and Windows 32.

Sema.prototype._layout = function (record) {
  var prefix = this.layoutPrefix(record);
  var offset = prefix.offset;
  var align = prefix.align;
  var bitOffset = 0;
  var unitSize = 0;
  var unitStart = 0;
  var fields = record.members.filter(function (m) { return m.kind === 'FieldDecl'; });
  var i;
  var f;
  var size;
  var fieldAlign;
  var index = 0;
  for (i = 0; i < fields.length; i++) {
    f = fields[i];
    f.index = index++;
    size = T.isReference(f.type) ? T.POINTER_SIZE : T.sizeOf(f.type);
    fieldAlign = T.isReference(f.type) ? T.POINTER_SIZE : this.alignOf(f.type);
    if (record.tag === 'union') {
      f.offset = 0;
      offset = Math.max(offset, f.width !== null && f.width !== undefined ?
        Math.ceil(f.width / 8) : size);
      align = Math.max(align, fieldAlign);
      continue;
    }
    if (f.width !== null && f.width !== undefined) {
      // Bit-fields share an allocation unit of their type while they fit.
      if (f.width === 0 || unitSize !== size || bitOffset + f.width > size * 8) {
        offset = alignUp(unitSize ? unitStart + unitSize : offset, fieldAlign);
        unitStart = offset;
        unitSize = size;
        bitOffset = 0;
      }
      f.offset = unitStart;
      f.bitOffset = bitOffset;
      bitOffset += f.width;
      align = Math.max(align, fieldAlign);
      if (f.width === 0) {
        unitSize = 0;
      }
      continue;
    }
    if (unitSize) {
      offset = unitStart + unitSize;
      unitSize = 0;
    }
    offset = alignUp(offset, fieldAlign);
    f.offset = offset;
    offset += size;
    align = Math.max(align, fieldAlign);
  }
  if (unitSize) {
    offset = unitStart + unitSize;
  }
  record.align = align;
  // An empty class still occupies one byte (C++11 9/4).
  record.size = Math.max(alignUp(offset, align), 1);
};

function alignUp(value, align) {
  return Math.ceil(value / align) * align;
}

// ---------------------------------------------------------------------------
// this and member access.

/**
 * The member function whose body is being parsed, or null.
 */
Sema.prototype.currentMethod = function () {
  var fn = this.currentFunction();
  return fn && fn.isMethod ? fn : null;
};

/** `this` (explicit or implicit). */
Sema.prototype.actOnThis = function (range, implicit) {
  var method = this.currentMethod();
  var record;
  var type;
  if (method && method.lambda) {
    // Inside a lambda, `this` is the enclosing member function's object.
    return this.lambdaThis(range, implicit);
  }
  if (!method || method.isStatic) {
    if (!implicit) {
      this.error('invalid use of \'this\' outside of a non-static member function', range);
    }
    return null;
  }
  record = method.parent;
  type = this.types.pointer(this.types.qualified(this.types.record(record),
    method.type.methodConst, method.type.methodVolatile));
  return this._expr('ThisExpr', range, { isImplicit: !!implicit }, type, 'prvalue');
};

/**
 * Builds `object.member` (or `object->member` when `isArrow`).
 *
 * @param {Object} object Object expression (a pointer for `->`).
 * @param {string} name Member name.
 * @param {boolean} isArrow
 * @param {Object} range
 * @param {Object} nameRange
 * @returns {?Object} MemberExpr.
 */
Sema.prototype.actOnMemberAccess = function (object, name, isArrow, range, nameRange, qualifier) {
  var objType;
  var record;
  var result;
  if (!object) {
    return null;
  }
  if (isArrow && T.isRecord(T.removeReference(object.type))) {
    // `p->m` on a class calls `operator->()` until it yields a pointer.
    object = this._overloadedArrow(object, range);
    if (!object) {
      return null;
    }
  }
  if (isArrow) {
    object = this.rvalue(object);
    if (!object) {
      return null;
    }
    if (!T.isPointer(object.type) || !T.isRecord(object.type.pointee)) {
      this.error('member reference type ' + this.quote(object.type) + ' is not a pointer' +
        (T.isPointer(object.type) ? ' to a structure or union' : ''), object.range);
      return null;
    }
    objType = object.type.pointee;
  } else {
    objType = object.type;
    if (!T.isRecord(objType)) {
      this.error('member reference base type ' + this.quote(objType) + ' is not a ' +
        'structure or union', object.range);
      return null;
    }
  }
  record = objType.decl;
  if (!record.complete && !this._isBeingDefined(record)) {
    this.error('member access into incomplete type ' + this.quote(objType), object.range);
    return null;
  }
  if (qualifier) {
    if (qualifier.kind !== 'RecordDecl' || (qualifier !== record && !this.isDerivedFrom(record, qualifier))) {
      this.error(this.describeQualifier(qualifier) + ' is not a base of ' +
        this.describeQualifier(record), nameRange);
      return null;
    }
  }
  result = scopes.lookupMember(qualifier || record, name);
  if (!result.decls.length) {
    this.error('no member named \'' + name + '\' in ' + this.describeQualifier(qualifier || record),
      nameRange);
    return null;
  }
  if (result.ambiguous) {
    this.error('member \'' + name + '\' found in multiple base classes of different types',
      nameRange);
    return null;
  }
  result = this._buildMemberExpr(object, objType, isArrow, result.decls, range, nameRange,
    qualifier || record);
  if (result && qualifier) {
    // Exactly the named function, without virtual dispatch.
    result.isQualified = true;
  }
  return result;
};

/** The object of a member of a base must be convertible to that base. */
Sema.prototype._convertObjectToBase = function (object, isArrow, base, range) {
  var type = isArrow ? object.type.pointee : object.type;
  if (!T.isRecord(type) || type.decl === base || !this.isDerivedFrom(type.decl, base)) {
    return true;
  }
  if (!this.isAccessibleBase(type.decl, base) && !this._accessContexts().some(function (c) {
    return c === type.decl;
  })) {
    this.error('cannot cast ' + this.quote(type.unqualified) + ' to its ' +
      this.basePath(type.decl, base)[0].access + ' base class ' +
      this.quote(this.types.record(base)), range);
    return false;
  }
  return true;
};

Sema.prototype._overloadedArrow = function (object, range) {
  var depth = 0;
  var result = object;
  while (T.isRecord(T.removeReference(result.type)) && depth < 32) {
    result = this.tryOverloadedOperator('->', [result], range);
    if (result === undefined) {
      this.error('member reference type ' + this.quote(object.type) + ' is not a pointer',
        object.range);
      return null;
    }
    if (!result) {
      return null;
    }
    depth++;
  }
  return result;
};

Sema.prototype._isBeingDefined = function (record) {
  var scope = this.scope;
  while (scope) {
    if (scope.entity === record) {
      return true;
    }
    scope = scope.parent;
  }
  return false;
};

/**
 * Builds a MemberExpr for a data member or a (possibly overloaded) member
 * function, checking access.
 */
Sema.prototype._buildMemberExpr = function (object, objType, isArrow, decls, range,
    nameRange, namingClass) {
  var member = decls[0];
  var objectCategory;
  var type;
  var node;
  var methods;
  if (member.kind === 'FieldDecl' && member.parent.anonHolder && object) {
    // A member of an anonymous union or struct: `o.m` is `o.$anonN.m`.
    object = this._buildMemberExpr(object, objType, isArrow, [member.parent.anonHolder], range,
      nameRange, namingClass);
    if (!object) {
      return null;
    }
    objType = object.type;
    isArrow = false;
    namingClass = member.parent;
  }
  objectCategory = isArrow || !object ? 'lvalue' : object.valueCategory;
  if (member.kind === 'FieldDecl') {
    if (!this.checkAccess(member, namingClass, nameRange, null, objType.decl)) {
      return null;
    }
    if (object && namingClass !== member.parent && !this._convertObjectToBase(object, isArrow,
        member.parent, nameRange)) {
      return null;
    }
    if (T.isReference(member.type)) {
      type = member.type.referee;
      objectCategory = 'lvalue';
    } else {
      type = member.isMutable ? this.types.qualified(member.type, member.type.isConst,
        member.type.isVolatile || objType.isVolatile) :
        this.types.addQualifiers(member.type, objType.isConst, objType.isVolatile);
    }
    if (member.parent.isJs && this._isConvertedProperty(member.type)) {
      return this._jsPropertyRead(this._expr('MemberExpr', range, { object: object, member: member,
        isArrow: isArrow }, this._rawPropertyType(), 'lvalue'), object, member.type, isArrow, range);
    }
    node = this._expr('MemberExpr', range, { object: object, member: member,
      isArrow: isArrow }, type, objectCategory === 'lvalue' ? 'lvalue' : 'xvalue');
    node.namingClass = namingClass;
    return node;
  }
  if (member.kind === 'FunctionDecl' || (member.kind === 'TemplateDecl' &&
      member.templateKind === 'function')) {
    methods = require('./sema-expr').uniqueFunctions(decls.filter(function (d) {
      return d.kind === 'FunctionDecl';
    }));
    node = this._expr('MemberExpr', range, { object: object, member: methods[0] || member,
      isArrow: isArrow }, methods.length ? methods[0].type : this.types.builtin('void'),
      'prvalue');
    node.candidates = methods;
    // Member function templates: specializations are added at the call.
    node.templateCandidates = decls.filter(function (d) {
      return d.kind === 'TemplateDecl' && d.templateKind === 'function';
    });
    node.namingClass = namingClass;
    node.nameRange = nameRange;
    return node;
  }
  if (member.kind === 'EnumeratorDecl') {
    return this._expr('DeclRefExpr', range, { decl: member }, member.type, 'prvalue');
  }
  if (member.kind === 'VarDecl' && member.isStaticMember) {
    // `obj.s` names the static member itself.
    if (!this.checkAccess(member, namingClass, nameRange)) {
      return null;
    }
    return this._expr('DeclRefExpr', range, { decl: member }, T.removeReference(member.type),
      'lvalue');
  }
  this.error('\'' + member.name + '\' does not refer to a value', nameRange);
  return null;
};

/**
 * A data member or member function named without an object inside a
 * member function: an implicit `this->member` (C++11 9.3.1/3).
 */
Sema.prototype.implicitMemberAccess = function (decls, range, qualifier) {
  var member = decls[0];
  var errors = this.diagnostics.errorCount;
  var self = this.actOnThis(range, true);
  var thisRecord;
  var result;
  if (!self && this.diagnostics.errorCount > errors) {
    // `this` could not be captured; already reported.
    return null;
  }
  if (!self) {
    if (member.kind === 'FieldDecl') {
      this.error('invalid use of non-static data member \'' + member.name + '\'', range);
      return null;
    }
    // Calls to non-static methods without an object are checked at the call.
    return this._buildMemberExpr(null, this.types.record(member.parent), false, decls, range,
      range, qualifier || member.parent);
  }
  thisRecord = self.type.pointee;
  result = this._buildMemberExpr(self, thisRecord, true, decls, range, range,
    qualifier || thisRecord.decl);
  if (result && qualifier) {
    // `Base::f()` calls exactly that function (no virtual dispatch).
    result.isQualified = true;
  }
  return result;
};

// ---------------------------------------------------------------------------
// Access control (C++11 clause 11).

/**
 * The class whose members (or friends) the current code belongs to.
 */
Sema.prototype._accessContexts = function () {
  var out = [];
  var scope = this.scope;
  var fn;
  while (scope) {
    if (scope.kind === ScopeKind.CLASS && scope.entity) {
      out.push(scope.entity);
    }
    if (scope.kind === ScopeKind.FUNCTION && scope.entity && scope.entity.isMethod) {
      fn = scope.entity;
      out.push(fn.parent);
    }
    scope = scope.parent;
  }
  return out;
};

/**
 * Checks that `member` is accessible from the current context.
 *
 * @param {string} [message] Replaces the default error message.
 * @returns {boolean}
 */
Sema.prototype.checkAccess = function (member, namingClass, range, message, objectClass) {
  // `namingClass` matters for access through derived classes (step 5d).
  if (namingClass && namingClass !== member.parent && namingClass.bases &&
      namingClass.bases.length) {
    return this._baseAccessible(namingClass, member, range, objectClass);
  }
  var contexts;
  var owner = member.parent;
  var diag;
  var i;
  if (!member.access || member.access === 'public') {
    return true;
  }
  contexts = this._accessContexts();
  for (i = 0; i < contexts.length; i++) {
    // Members of the class, and of classes nested in it, have access.
    if (contexts[i] === owner || this._isNestedIn(contexts[i], owner)) {
      return true;
    }
    if (owner.friends && owner.friends.indexOf(contexts[i]) !== -1) {
      return true;
    }
    if (member.access === 'protected' && this.isDerivedFrom(contexts[i], owner)) {
      return this._checkProtectedObject(member, contexts[i], objectClass, range);
    }
  }
  if (owner.friends && this.currentFunction() &&
      this._isFriendFunction(owner, this.currentFunction())) {
    return true;
  }
  diag = this.error(message || '\'' + member.name + '\' is a ' + member.access +
    ' member of ' + this.quote(this.types.record(owner)), range);
  this.note(diag, 'declared ' + member.access + ' here', member.range);
  return false;
};

/**
 * A protected non-static member reached because the context derives from
 * its class may only be used on objects of the context's class (or of
 * classes derived from it), C++11 11.4/1.
 */
Sema.prototype._checkProtectedObject = function (member, context, objectClass, range) {
  var diag;
  if (!objectClass || member.isStatic || member.isStaticMember ||
      member.kind === 'TypedefDecl' || member.kind === 'RecordDecl' ||
      member.kind === 'EnumDecl' || member.kind === 'EnumeratorDecl' ||
      member.methodKind === 'constructor' || objectClass === context ||
      this.isDerivedFrom(objectClass, context)) {
    return true;
  }
  diag = this.error('\'' + member.name + '\' is a protected member of ' +
    this.quote(this.types.record(member.parent)), range);
  this.note(diag, 'can only access this member on an object of type ' +
    this.quote(this.types.record(context)), member.range);
  return false;
};

Sema.prototype._isNestedIn = function (inner, outer) {
  var current = inner.parent;
  while (current) {
    if (current === outer) {
      return true;
    }
    current = current.parent;
  }
  return false;
};

/** Access to a member through the bases of a naming class (step 5d). */
Sema.prototype._baseAccessible = function () {
  return true;
};

/** Whether `derived` has `base` among its (direct or indirect) bases. */
Sema.prototype.isDerivedFrom = function (derived, base) {
  var i;
  var bases = derived.bases || [];
  for (i = 0; i < bases.length; i++) {
    if (bases[i].type && bases[i].type.decl &&
        (bases[i].type.decl === base || this.isDerivedFrom(bases[i].type.decl, base))) {
      return true;
    }
  }
  return false;
};

Sema.prototype._isFriendFunction = function (owner, fn) {
  var root = fn;
  while (root.previous) {
    root = root.previous;
  }
  return owner.friends.some(function (f) {
    var r = f;
    while (r.previous) {
      r = r.previous;
    }
    return r === root;
  });
};

// ---------------------------------------------------------------------------
// Member function calls.

/**
 * Conversion of the implicit object argument to the implicit object
 * parameter of a method (C++11 13.3.1/4-5): binding to `cv C&`, where cv
 * comes from the method. Dropping qualifiers is not possible.
 *
 * @returns {?Object} A conversion sequence (rank exact), or null.
 */
Sema.prototype._objectConversion = function (method, objType) {
  var fnType = method.type;
  if ((objType.isConst && !fnType.methodConst) || (objType.isVolatile &&
      !fnType.methodVolatile)) {
    return null;
  }
  return { kind: 'standard', rank: conv.RANK_EXACT, steps: [], isBoolean: false, target: null,
    reference: { lvalueRef: true, rvalueBinding: false, temporary: false,
      referee: this.types.qualified(objType.unqualified, fnType.methodConst,
        fnType.methodVolatile) } };
};

/** Whether a property of this type is converted like the values of the foreign functions. */
Sema.prototype._isConvertedProperty = function (type) {
  var t = type && !T.isReference(type) && type.unqualified;
  return !!t && T.isRecord(t) && !t.decl.isJs && !!this.jsConversion(t, '__fromjs') &&
    !!this.jsConversion(t, '__tojs');
};

/** The type of a property before its conversion: any JavaScript value. */
Sema.prototype._rawPropertyType = function () {
  return this.types.pointer(this.types.builtin('void'));
};

/**
 * The value of a converted property or variable of JavaScript: `T::__fromjs(raw)`, a constant
 * temporary (modifying it would not change the property). `raw` is kept in `jsProperty`, for the
 * assignment.
 */
Sema.prototype._jsPropertyRead = function (raw, object, type, isArrow, range) {
  var fromJs = this.jsConversion(type, '__fromjs');
  var call = this._expr('CallExpr', range, {
    callee: this._expr('MemberExpr', range, { object: object, member: fromJs, isArrow: isArrow },
      fromJs.type, 'prvalue'),
    args: [raw],
    'function': fromJs
  }, this.types.qualified(type.unqualified, true, false), 'prvalue');
  call.jsProperty = raw;
  call.jsPropertyType = type.unqualified;
  return call;
};

/**
 * Calls a member function through a MemberExpr callee.
 */
Sema.prototype.actOnMemberCall = function (callee, args, range) {
  var statics = callee.object ? [] : (callee.candidates || []).filter(function (d) { return d.isStatic; });
  var node;
  var method;
  var name;
  // `C::f(a)` where the overloads of `f` are static and not: without an object only the static ones apply.
  if (statics.length) {
    name = this._expr('DeclRefExpr', callee.range, { decl: statics[0] }, statics[0].type, 'lvalue');
    name.candidates = statics;
    name.templateCandidates = [];
    return this.actOnCall(name, args, range);
  }
  node = this._memberCall(callee, args, range);
  method = node && node['function'];
  if (method && method.parent && method.parent.isJs) {
    this.addJsConversions(node, method.type, method.type.returnType);
  }
  return node;
};

Sema.prototype._memberCall = function (callee, args, range) {
  var objType = callee.object ? (callee.isArrow ? callee.object.type.pointee :
    callee.object.type) : null;
  var call;
  var chosen;
  var converted;
  var method;
  if (!callee.object) {
    this.error('call to non-static member function without an object argument', range);
    return null;
  }
  chosen = this.resolveMethodOverload(callee.templateCandidates &&
    callee.templateCandidates.length ? this._withTemplateCandidates(callee, args, []) :
    callee.candidates, objType, args, range, callee.member.name);
  if (!chosen) {
    return null;
  }
  method = chosen.decl;
  if (!this.checkAccess(method, callee.namingClass, callee.nameRange || range, null,
      objType.decl)) {
    return null;
  }
  converted = chosen.args;
  call = this._expr('CallExpr', range, {
    callee: this._expr('MemberExpr', callee.range, { object: callee.object, member: method,
      isArrow: callee.isArrow, isQualified: !!callee.isQualified }, method.type, 'prvalue'),
    args: converted,
    'function': method
  }, resultTypeOf(method.type.returnType), callCategoryOf(method.type.returnType));
  call.isVirtualCall = !!method.isVirtual && !callee.isQualified;
  return call;
};

function resultTypeOf(type) {
  if (T.isReference(type)) {
    return type.referee;
  }
  return T.isRecord(type) ? type : type.unqualified;
}

function callCategoryOf(type) {
  if (type.kind === T.TypeKind.LVALUE_REF) {
    return 'lvalue';
  }
  return type.kind === T.TypeKind.RVALUE_REF ? 'xvalue' : 'prvalue';
}

// ---------------------------------------------------------------------------
// Out-of-line member definitions.

/**
 * Redirects a qualified declaration `T C::m` to the class scope of C.
 */
Sema.prototype.startClassMemberDefinition = function (record, name, range) {
  var saved = this.scope;
  // Constructors and destructors (name null) are matched by the caller.
  var found = name === null ? [null] : record.scope.lookupLocal(name);
  if (!record.complete) {
    this.error('incomplete type ' + this.quote(this.types.record(record)) + ' named in ' +
      'nested name specifier', range);
    return null;
  }
  if (!found.length) {
    this.error('out-of-line definition of \'' + name + '\' does not match any declaration in ' +
      this.describeQualifier(record), range);
    return null;
  }
  if (this.scope.kind === ScopeKind.TEMPLATE) {
    // Out-of-line member of a class template: the class members hide the
    // template parameters (14.6.1/9).
    this.scope = new Scope(ScopeKind.CLASS, this.scope, record);
    return saved;
  }
  if (this.scope.kind !== ScopeKind.NAMESPACE) {
    this.error('cannot define or redeclare \'' + name + '\' here because ' +
      this.describeQualifier(record) + ' is not a namespace', range);
    return null;
  }
  this.scope = record.scope;
  return saved;
};

/**
 * Matches an out-of-line member function definition to its declaration.
 *
 * @returns {?Object} The FunctionDecl of the definition (linked to the
 *   in-class declaration through `previous`).
 */
Sema.prototype.actOnOutOfLineMethod = function (spec, declarator, type, record) {
  var candidates = record.scope.lookupLocal(declarator.name).filter(function (d) {
    return d.kind === 'FunctionDecl';
  });
  var match = null;
  var decl;
  var diag;
  var i;
  for (i = candidates.length - 1; i >= 0; i--) {
    if (sameMethodSignature(candidates[i].type, type)) {
      match = candidates[i];
      break;
    }
  }
  if (!match) {
    diag = this.error('out-of-line definition of \'' + declarator.name + '\' does not match ' +
      'any declaration in ' + this.describeQualifier(record), declarator.range);
    for (i = 0; i < candidates.length; i++) {
      this.note(diag, 'member declaration does not match because it ' +
        (candidates[i].type.methodConst !== type.methodConst ? 'is ' +
          (candidates[i].type.methodConst ? '' : 'not ') + 'const qualified' :
          'has a different signature'), candidates[i].range);
    }
    return null;
  }
  if (match.type.returnType !== type.returnType) {
    diag = this.error('return type of out-of-line definition of \'' + declarator.name +
      '\' differs from that in the declaration', declarator.range);
    this.note(diag, 'previous declaration is here', match.range);
    return null;
  }
  if (spec.storage === 'static') {
    this.error('\'static\' can only be specified inside the class definition',
      declarator.range);
  }
  if (spec.isVirtual) {
    this.error('\'virtual\' can only be specified inside the class definition',
      declarator.range);
  }
  decl = this.createDecl('FunctionDecl', declarator.range, {
    name: declarator.name,
    type: type,
    storage: '',
    isInline: !!spec.isInline,
    parent: record,
    previous: match,
    isMethod: true,
    isStatic: match.isStatic,
    isVirtual: match.isVirtual,
    access: match.access
  });
  decl.params = this._createParams(innermostParams(declarator));
  decl.methodKind = match.methodKind;
  decl.conversionType = match.conversionType;
  decl.overloadedOperator = match.overloadedOperator;
  decl.isExplicit = match.isExplicit;
  this._mergeDefaultArguments(decl, match);
  record.scope.declare(declarator.name, decl);
  return decl;
};

function sameMethodSignature(a, b) {
  var i;
  if (a.params.length !== b.params.length || a.variadic !== b.variadic ||
      a.methodConst !== b.methodConst || a.methodVolatile !== b.methodVolatile ||
      a.refQualifier !== b.refQualifier) {
    return false;
  }
  for (i = 0; i < a.params.length; i++) {
    if (a.params[i] !== b.params[i]) {
      return false;
    }
  }
  return true;
}

function innermostParams(declarator) {
  var d = declarator;
  var found = [];
  while (d) {
    if (d.suffixes.length && d.suffixes[0].kind === 'function') {
      found = d.suffixes[0].params;
    }
    if (d.ptrOps.length) {
      break;
    }
    d = d.nested;
  }
  return found;
}

// ---------------------------------------------------------------------------
// Aggregate initialization (C++11 8.5.1).

/**
 * Whether a class is an aggregate: no user-provided constructors, no
 * private or protected non-static data members, no base classes, no
 * virtual functions.
 */
Sema.prototype.isAggregate = function (record) {
  return !record.members.some(function (m) {
    return (m.kind === 'FieldDecl' && m.access !== 'public') ||
      (m.kind === 'FunctionDecl' && (m.isVirtual || (m.methodKind === 'constructor' &&
        !m.isImplicit)));
  }) && !(record.bases && record.bases.length);
};

/**
 * `S s = {a, b}` / `S s{a, b}` for an aggregate class: members are
 * copy-initialized in declaration order, the rest value-initialized.
 *
 * @returns {?Object} InitListExpr of the class type.
 */
Sema.prototype.aggregateInit = function (type, list) {
  var record = type.decl;
  var fields;
  var out = [];
  var i;
  var item;
  var converted;
  var result;
  if (!record.complete) {
    this.error('variable has incomplete type ' + this.quote(type), list.range);
    return null;
  }
  fields = record.members.filter(function (m) {
    return m.kind === 'FieldDecl' && m.width !== 0;
  });
  if (record.tag === 'union') {
    fields = fields.slice(0, 1);
  }
  if (list.inits.length > fields.length) {
    this.error('excess elements in ' + (record.tag === 'union' ? 'union' : 'struct') +
      ' initializer', list.inits[fields.length].range);
    return null;
  }
  for (i = 0; i < list.inits.length; i++) {
    item = list.inits[i];
    if (T.isRecord(fields[i].type) && item.kind === 'InitListExpr') {
      converted = this.initialize(fields[i].type, item, 'list', 'element');
      converted = converted ? converted.init : null;
    } else if (T.isArray(fields[i].type)) {
      result = this._arrayInit(fields[i].type, item);
      converted = result ? result.init : null;
    } else if (item.kind === 'InitListExpr') {
      converted = this._scalarListInit(item, fields[i].type);
    } else {
      converted = this.convertTo(item, fields[i].type, 'element', true);
      if (converted && !T.isReference(fields[i].type)) {
        this._checkNarrowing(item, fields[i].type);
      }
    }
    if (!converted) {
      return null;
    }
    out.push(converted);
  }
  for (i = list.inits.length; i < fields.length; i++) {
    if (T.isReference(fields[i].type)) {
      this.error('reference member \'' + fields[i].name + '\' is not initialized', list.range);
      return null;
    }
  }
  return this._expr('InitListExpr', list.range, { inits: out }, type, 'prvalue');
};

module.exports = {};
