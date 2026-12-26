'use strict';

/**
 * Lowering of classes (extends Lowering.prototype), D-075.
 *
 * A class becomes an ES5 constructor function that creates the fields, with
 * the member functions on its prototype:
 *
 *   function P() { this.x = 0; $def(this, '$k3f9a1', 0); this.f = null; }
 *   P.prototype.$init$int$int = function (a, b) { ...; return this; };
 *   P.prototype.dot = function (o) { ... };
 *   P.count = 0;
 *
 * Constructors are `$init` methods (a suffix of parameter types tells the
 * overloads apart) and `new P(1, 2)` becomes `new P().$init$int$int(1, 2)`.
 * Destructors are `$dtor` methods, called by `delete` and when a local
 * object leaves its scope (`try`/`finally`). Private and protected members
 * get opaque, non-enumerable names (D-012). Implicit special members are
 * generated only when something uses them.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var names = require('./names');
var Lowering = require('./lower').Lowering;
var jsClassOf = require('./lower').jsClassOf;

/** The class declaration of a (possibly cv-qualified or reference) type, or null. */
function recordOf(type) {
  var t = type;
  while (t && (T.isReference(t))) {
    t = t.referee;
  }
  t = t && (t.unqualified || t);
  return t && T.isRecord(t) && !t.decl.isJs ? names.canonical(t.decl) : null;
}

/** Whether instances of the class (or of its bases) have data members. */
function hasFields(rec) {
  return fieldsOf(rec).length > 0 || names.baseRecords(rec).length > 1 || hasVirtual(rec) ||
    names.baseRecords(rec).some(hasFields);
}

/** Index of the base that is the prototype chain of the class: the first one that is not virtual. */
function primaryIndex(rec) {
  var bases = names.canonical(rec).bases || [];
  var i;
  for (i = 0; i < bases.length; i++) {
    if (!bases[i].isVirtual) {
      return i;
    }
  }
  return -1;
}

/** Whether the class has a virtual base, directly or through a base. */
function hasVirtual(rec) {
  var root = names.canonical(rec);
  return (root.bases || []).some(function (b) { return b.isVirtual; }) ||
    names.baseRecords(root).some(hasVirtual);
}

/** The virtual bases of a class (direct and indirect) in construction order: `[{rec, spec}]`. */
function virtualBasesOf(rec) {
  var out = [];
  function walk(cls) {
    (names.canonical(cls).bases || []).forEach(function (b) {
      var decl = names.canonical((b.type.unqualified || b.type).decl);
      walk(decl);
      if (b.isVirtual && !out.some(function (o) { return o.rec === decl; })) {
        out.push({ rec: decl, spec: b });
      }
    });
  }
  walk(rec);
  return out;
}

function fieldsOf(rec) {
  return rec.members.filter(function (m) { return m.kind === 'FieldDecl'; });
}

/**
 * Kind of a special member: 'default', 'copy', 'move', 'copy-assign',
 * 'move-assign', 'destructor', or null.
 */
function specialKind(decl) {
  var p;
  var t;
  var rec = decl.parent;
  if (decl.special) {
    return decl.special;
  }
  if (decl.methodKind === 'destructor') {
    return 'destructor';
  }
  p = decl.params && decl.params[0];
  if (decl.methodKind === 'constructor') {
    if (!decl.params.length) {
      return 'default';
    }
  } else if (decl.name !== 'operator=') {
    return null;
  }
  if (!p || decl.params.length !== 1 || (decl.methodKind === 'constructor' && !T.isReference(p.type))) {
    return null;
  }
  // `operator=(T)`, by value, is a copy assignment operator too.
  t = T.isReference(p.type) ? p.type.referee : p.type;
  t = t.unqualified || t;
  if (!T.isRecord(t) || names.canonical(t.decl) !== names.canonical(rec)) {
    return null;
  }
  if (decl.methodKind === 'constructor') {
    return (p.type.kind === T.TypeKind.RVALUE_REF) ? 'move' : 'copy';
  }
  return (p.type.kind === T.TypeKind.RVALUE_REF) ? 'move-assign' : 'copy-assign';
}

/** Finds a special member of a class (not deleted), or null. */
function findSpecial(rec, kind) {
  var list;
  var i;
  if (kind === 'destructor') {
    return rec.destructor || null;
  }
  if (kind === 'copy-assign' || kind === 'move-assign') {
    list = rec.scope.lookupLocal('operator=');
  } else {
    list = rec.constructors || [];
  }
  for (i = 0; i < list.length; i++) {
    if (list[i].kind === 'FunctionDecl' && !list[i].isDeleted && specialKind(list[i]) === kind) {
      return list[i];
    }
  }
  return null;
}

/** Whether destroying an object of the class needs code (`$dtor`). */
function needsDestructor(rec) {
  var d;
  if (rec.isLambda) {
    return false;
  }
  if (rec.cgNeedsDtor !== undefined) {
    return rec.cgNeedsDtor;
  }
  rec.cgNeedsDtor = false;
  d = rec.destructor;
  rec.cgNeedsDtor = !!(d && !d.isImplicit && !d.isDefaulted) || fieldsOf(rec).some(function (f) {
    var ft = f.type.unqualified || f.type;
    var r = !T.isReference(f.type) && recordOf(T.isArray(ft) ?
      require('./lower-ptr').elementOf(ft) : f.type);
    return !!r && needsDestructor(r);
  }) || names.baseRecords(rec).some(needsDestructor) || !!jsDestructorBase(rec);
  return rec.cgNeedsDtor;
}

// ---------------------------------------------------------------------------
// References and names.

/** The JavaScript base of `rec` when it, or one of its bases, declares a destructor with a body. */
function jsDestructorBase(rec) {
  var base = rec.extendsJs && rec.bases[0] && (rec.bases[0].type.unqualified || rec.bases[0].type).decl;
  return base && base.isJs && (function has(c) {
    return !!(c.destructor && !c.destructor.isImplicit && c.destructor.body) ||
      (c.bases || []).some(function (b) { return has((b.type.unqualified || b.type).decl); });
  }(base)) ? base : null;
}

/** Expression naming a class (`P`, `ns.P`, `Outer.Inner`). */
Lowering.prototype.recordRef = function (rec) {
  var root = names.canonical(rec);
  var name = this.names.recordName(root);
  if (root.parent && root.parent.kind === 'RecordDecl') {
    return J.member(this.recordRef(root.parent), name);
  }
  if (root.parent && root.parent.kind === 'FunctionDecl') {
    return J.id(name);
  }
  return this.qualifiedRef(root.parent, name);
};

/** Property name of a member function. */
Lowering.prototype.methodName = function (decl) {
  this.useMember(decl);
  return this.names.methodName(decl);
};

/** Reference to a static member (data or function). */
Lowering.prototype.staticMemberRef = function (decl) {
  var root = names.canonical(decl);
  if (root.parent.isJs) {
    return J.member(this.jsRef(root.parent), root.jsName || root.name);
  }
  return J.member(this.recordRef(root.parent), root.kind === 'VarDecl' ?
    this.names.dataMemberName(root) : this.methodName(root));
};

/** Marks an implicit or defaulted member as used, so that it gets generated. */
Lowering.prototype.useMember = function (decl) {
  if ((decl.isImplicit || (decl.isDefaulted && !decl.body)) && !this.seen(decl, 'queued')) {
    this.pendingMembers.push(decl);
  }
};

/** `new C()`. */
Lowering.prototype.newObject = function (rec) {
  return J.newExpr(this.recordRef(rec), []);
};

// ---------------------------------------------------------------------------
// Classes.

/** A key that tells records apart even when nested classes of different classes share a name. */
Lowering.prototype._recordPath = function (rec) {
  var name = this.names.recordName(rec);
  var parent = rec.parent;
  while (parent && parent.kind === 'RecordDecl') {
    name = this.names.recordName(parent) + '.' + name;
    parent = parent.parent;
  }
  // The namespaces are part of the path: `js::function<T>` and `std::function<T>` get the same class name.
  this.names.namespacePath(parent).reverse().forEach(function (ns) { name = this.names.namespaceName(ns) + '.' + name; }, this);
  return name;
};

Lowering.prototype._record = function (rec) {
  var self = this;
  var fields;
  var ctor;
  var nested;
  var stmts = [];
  var name;
  var base;
  // A class that extends a JavaScript class is built on the object the base creates, with a
  // constructor function that only sets its own fields (D-141).
  var es6 = this.target === 'es6' && !rec.extendsJs;
  var node;
  var virt;
  var union = null;
  if (!rec.complete || rec.isDependent || this.seen(rec, 'lowered') ||
      !this.once('R:' + this._recordPath(rec))) {
    return;
  }
  if (rec.isJs) {
    // The class itself is JavaScript's: only its methods written in C++ are generated.
    (rec.members || []).forEach(function (m) {
      if (m.kind === 'FunctionDecl' && m.body && (!m.methodKind || m.methodKind === 'destructor') &&
          !m.isDeleted && !m.isImplicit) {
        self._method(m);
      }
    });
    return;
  }
  base = primaryIndex(rec) >= 0 ? recordOf(rec.bases[primaryIndex(rec)].type) : null;
  if (rec.bases) {
    rec.bases.forEach(function (b) {
      if (recordOf(b.type)) {
        self._record(recordOf(b.type));
      }
    });
  }
  // The classes with virtual bases pass the complete object (`$t`) down to the constructors of the bases.
  virt = hasVirtual(rec);
  if (virt && !es6) {
    stmts.push(J.exprStmt(J.assign(J.id('$t'), J.binary('||', J.id('$t'), J.thisExpr()))));
  }
  if (base) {
    if (es6) {
      // A derived ES6 constructor must call `super()` before using `this`.
      stmts.push(J.exprStmt(J.superCall(virt ? [J.id('$t')] : [])));
    } else if (hasFields(base)) {
      stmts.push(J.exprStmt(J.call(J.member(this.recordRef(base), 'call'),
        [J.thisExpr()].concat(virt ? [J.id('$t')] : []))));
    }
  }
  if (virt && es6) {
    stmts.push(J.exprStmt(J.assign(J.id('$t'), J.binary('||', J.id('$t'), J.thisExpr()))));
  }
  // A friend defined in the class is a function of the enclosing namespace.
  (rec.friends || []).forEach(function (f) {
    if (f.kind === 'FunctionDecl' && f.body) {
      self._functionDefinition(f);
    }
  });
  name = this.names.recordName(rec);
  fields = fieldsOf(rec);
  if (rec.tag === 'union') {
    union = this._unionLayout(rec);
    if (!union) {
      return;
    }
    stmts = this._unionConstructor(rec, union);
    fields = [];
  }
  fields.forEach(function (f) {
    var ft = f.type.unqualified || f.type;
    var er = T.isArray(ft) && recordOf(require('./lower-ptr').elementOf(ft));
    // Elements without a default constructor are built by the constructors.
    var value = er && !self._defaultConstructor(er) ? J.literal(null) :
      self.zeroValue(f.type, f.range);
    if (self.names.isHidden(f)) {
      stmts.push(J.exprStmt(J.call(J.id(self.helper('$def')), [J.thisExpr(),
        J.literal(self.names.dataMemberName(f)), value])));
    } else {
      stmts.push(J.exprStmt(J.assign(J.member(J.thisExpr(), self.names.dataMemberName(f)),
        value)));
    }
  });
  stmts = stmts.concat(this._subobjectStatements(rec));
  nested = !!(rec.parent && rec.parent.kind === 'RecordDecl') || (!this.names.isGlobal(rec.parent) &&
    !(rec.parent && rec.parent.kind === 'FunctionDecl'));
  if (es6) {
    // The methods are added to the class body as they are lowered (`_addMethod`).
    node = J.classNode(name, base ? this.recordRef(base) : null,
      [J.method('constructor', virt ? ['$t'] : [], J.block(stmts))], nested);
    this.classNodes.push({ rec: rec, node: node });
    this.classes.push(nested ? J.exprStmt(J.assign(this.recordRef(rec), node)) : node);
    node = null;
  } else {
    ctor = J.functionExpr(name, virt ? ['$t'] : [], J.block(stmts));
    if (nested) {
      this.classes.push(J.exprStmt(J.assign(this.recordRef(rec), ctor)));
    } else {
      this.classes.push(J.functionDecl(name, virt ? ['$t'] : [], J.block(stmts)));
    }
    if (base) {
      this.classes.push(J.exprStmt(J.call(J.id(this.helper('$extends')),
        [this.recordRef(rec), this.recordRef(base)])));
    }
  }
  if (union) {
    union.forEach(function (u) {
      self.classes.push(J.exprStmt(self.helperCall('$ufield', [self.recordRef(rec),
        J.literal(self.names.dataMemberName(u.field)), J.literal(u.view), J.literal(u.kind)])));
    });
  }
  rec.members.forEach(function (m) {
    switch (m.kind) {
      case 'FunctionDecl':
        if (m.body && !m.isDeleted) {
          self._method(m);
        }
        return;
      case 'VarDecl':
        // A member of a class template instantiation is defined by a copy of the
        // out-of-line definition (`template <class T> int C<T>::x = 3;`).
        if (m.init || (m.definition && m.definition.init)) {
          self._staticMember(m.init ? m : m.definition);
        }
        return;
      case 'RecordDecl':
        self._record(m);
        return;
      case 'TemplateDecl':
        // Its instantiations are generated from the list of the translation unit.
        return;
      default:
    }
  });
  if (rec.extendsJs) {
    this._extendsJs(rec);
  }
};

/** Links the prototype to the JavaScript base and installs the methods JavaScript sees (D-141). */
Lowering.prototype._extendsJs = function (rec) {
  var self = this;
  var base = (rec.bases[0].type.unqualified || rec.bases[0].type).decl;
  var stmt;
  if (base.isJs) {
    // In the start-up function: the module of the base is loaded there.
    stmt = J.exprStmt(this.helperCall('$jsExtends', [this.recordRef(rec), this.jsRef(base)]));
    stmt.startup = true;
    this.requires.push(stmt);
  }
  rec.members.forEach(function (m) {
    var params;
    var args;
    var call;
    var type;
    if (!m.jsExport || !m.body || (m.overrides && m.overrides.length)) {
      return;
    }
    type = m.type;
    params = type.params.map(function (p, i) { return '$' + i; });
    args = type.params.map(function (p, i) {
      if (m.jsParams[i]) {
        self.useMember(m.jsParams[i]);
        return J.call(self.staticMemberRef(m.jsParams[i]), [J.id(params[i])]);
      }
      return self.fromJs(J.id(params[i]), p);
    });
    call = J.call(J.member(J.thisExpr(), self.methodName(m)), args);
    if (m.jsReturn) {
      self.useMember(m.jsReturn);
      call = J.call(J.member(call, self.methodName(m.jsReturn)), []);
    } else if (!T.isVoid(type.returnType.unqualified || type.returnType)) {
      call = self.toJs(call, type.returnType);
    }
    self.methods.push(J.exprStmt(J.assign(J.member(J.member(self.recordRef(rec), 'prototype'), m.jsExport),
      J.functionExpr(null, params, J.block([J.returnStmt(call)])))));
  });
};

/** `return (function () { body }).call(object);`, for a constructor whose `this` is made by `creation`. */
Lowering.prototype.onCreated = function (body, creation) {
  return J.returnStmt(J.call(J.member(J.functionExpr(null, [], J.block(body)), 'call'), [creation]));
};

/** The JavaScript object a class gets from its JavaScript base, built with `args`. */
Lowering.prototype.jsBaseObject = function (rec, args) {
  var base = (rec.bases[0].type.unqualified || rec.bases[0].type).decl;
  return this.helperCall('$jsNew', [J.thisExpr(), this.jsRef(base), J.array(args)]);
};

// ---------------------------------------------------------------------------
// Unions.

/**
 * A union keeps its bytes in one `ArrayBuffer`; every member is a typed-array
 * view of it, reached through an accessor property of the prototype
 * (`$ufield`), so that writing one member changes the others as in C++.
 * Returns `[{field, view, ctor, count, kind}]`, or null (reported) when a
 * member cannot be stored in bytes.
 */
Lowering.prototype._unionLayout = function (rec) {
  var self = this;
  var out = [];
  var ok = true;
  var intInfo = require('./lower-expr').intInfo;
  fieldsOf(rec).forEach(function (f, i) {
    var t = f.type.unqualified || f.type;
    var count = 1;
    var info;
    var ctor = null;
    var kind;
    if (T.isArray(t)) {
      count = T.sizeOf(t) / (T.sizeOf(t.element) || 1);
      t = t.element.unqualified || t.element;
    }
    info = intInfo(t);
    if (info && !info.bool && info.bits === 64) {
      info = null;
    } else if (info) {
      ctor = info.bool ? 'Uint8Array' : (info.signed ? 'Int' : 'Uint') + info.bits + 'Array';
    } else if (T.isFloating(t)) {
      ctor = T.sizeOf(t) === 4 ? 'Float32Array' : 'Float64Array';
    }
    if (!ctor) {
      self.unsupported('unions with members of this type', f.range);
      ok = false;
      return;
    }
    kind = T.isArray(f.type.unqualified || f.type) ? 'a' : (info && info.bool ? 'b' : 'n');
    out.push({ field: f, view: '$v' + i, ctor: ctor, count: count, kind: kind });
  });
  return ok ? out : null;
};

/** The constructor body of a union: the buffer and the views of its members. */
Lowering.prototype._unionConstructor = function (rec, layout) {
  var stmts = [J.exprStmt(J.assign(J.member(J.thisExpr(), '$b'), J.newExpr(J.id('ArrayBuffer'),
    [J.literal(Math.max(rec.size || 0, 8))])))];
  layout.forEach(function (u) {
    stmts.push(J.exprStmt(J.assign(J.member(J.thisExpr(), u.view), J.newExpr(J.id(u.ctor),
      [J.member(J.thisExpr(), '$b'), J.literal(0), J.literal(u.count)]))));
  });
  return stmts;
};

/** A static data member with an initializer inside the class. */
Lowering.prototype._staticMember = function (decl) {
  var name = this.names.dataMemberName(decl);
  var target = this.recordRef(decl.parent);
  var exit;
  if (this.seen(decl, 'emitted')) {
    return;
  }
  if (decl.storage === 'extern') {
    return;
  }
  this.variables.push(this._defineStatic(decl, target, name, this._staticValue(decl)));
  exit = this.exitRegistration(decl, this.staticMemberRef(decl));
  if (exit) {
    this.variables.push(exit);
  }
};

/** Initial value of a static data member (a box when its address is taken). */
Lowering.prototype._staticValue = function (decl) {
  var value = this.initialValue(decl);
  return this.isBoxed(decl) ? J.array([value]) : value;
};

/** `P.name = value;` or, for hidden members, `$def(P, '$k', value);`. */
Lowering.prototype._defineStatic = function (decl, target, name, value) {
  if (this.names.isHidden(decl)) {
    return J.exprStmt(J.call(J.id(this.helper('$def')), [target, J.literal(name), value]));
  }
  return J.exprStmt(J.assign(J.member(target, name), value));
};

/** Defines a static data member given outside its class. */
Lowering.prototype._staticDefinition = function (decl) {
  var root = names.canonical(decl);
  var first = root;
  var inClass;
  if (decl.init) {
    inClass = false;
  } else {
    inClass = !!(first.init && first.parent === decl.parent);
  }
  if (inClass || this.seen(decl, 'emitted') ||
      !this.once('S:' + this._recordPath(root.parent) + '.' + this.names.dataMemberName(root))) {
    return;
  }
  this.variables.push(this._defineStatic(root, this.recordRef(root.parent),
    this.names.dataMemberName(root), this._staticValue(decl)));
};

/** A member function with a body (in-class or out-of-line). */
Lowering.prototype._method = function (decl) {
  var self = this;
  var fn;
  var extra = null;
  if (this.seen(decl, 'emitted')) {
    return;
  }
  if (decl.methodKind === 'constructor') {
    extra = {
      isConstructor: true,
      prologue: function () { return self._constructorPrologue(decl); }
    };
  } else if (decl.methodKind === 'destructor' && !decl.parent.isJs) {
    // The members of a JavaScript class live in the JavaScript object: nothing else to destroy.
    extra = { epilogueFinally: function () { return self._fieldDestructors(decl.parent); } };
  }
  fn = this._functionBody(decl, extra);
  if (decl.methodKind === 'destructor' && !decl.parent.isJs && hasVirtual(decl.parent)) {
    fn.params = fn.params.concat(['$b']);
  }
  this._addMethod(decl, fn.params, fn.body);
};

/** Installs a function as a member of the prototype (or of the class when static). */
Lowering.prototype._addMethod = function (decl, params, body) {
  var rec = names.canonical(decl.parent);
  // A method of a JavaScript class written in C++ is a function of the program, called with the object as `this`.
  if (decl.parent.isJs) {
    if ((!decl.methodKind || decl.methodKind === 'destructor') && this.once('J:' + this.jsHelperName(decl))) {
      this.functions.push(this.located(J.functionDecl(this.jsHelperName(decl), params, body), decl.range));
    }
    return;
  }
  var name = this.names.methodName(decl);
  var target = decl.isStatic ? this.recordRef(rec) :
    J.member(this.recordRef(rec), 'prototype');
  var fn = J.functionExpr(null, params, body);
  var classNode;
  if (!this.once('M:' + this._recordPath(rec) + (decl.isStatic ? '::' : '.') + name)) {
    return;
  }
  classNode = this.target === 'es6' ? this._classNodeOf(rec) : null;
  var hidden = this.names.isHidden(decl) && decl.methodKind !== 'constructor' &&
    decl.methodKind !== 'destructor';
  if (classNode && !hidden) {
    classNode.members.push(this.located(J.method(name, params, body, decl.isStatic),
      decl.range));
    return;
  }
  if (this.names.isHidden(decl) && decl.methodKind !== 'constructor' &&
      decl.methodKind !== 'destructor') {
    this.methods.push(this.located(J.exprStmt(J.call(J.id(this.helper('$def')),
      [target, J.literal(name), fn])), decl.range));
  } else {
    this.methods.push(this.located(J.exprStmt(J.assign(J.member(target, name), fn)),
      decl.range));
  }
};

/** The ES6 class node generated for `rec` in this pass, if any. */
Lowering.prototype._classNodeOf = function (rec) {
  var i;
  for (i = 0; i < this.classNodes.length; i++) {
    if (this.classNodes[i].rec === rec) {
      return this.classNodes[i].node;
    }
  }
  return null;
};

// ---------------------------------------------------------------------------
// Constructors and destructors.

/** The statement `this.field = value;`. */
Lowering.prototype._setField = function (field, value) {
  if (typeof field.width === 'number') {
    value = this.truncateBits(value, field);
  }
  return J.exprStmt(J.assign(J.member(J.thisExpr(), this.names.dataMemberName(field)), value));
};

/** Member initialization of a user-defined constructor (inside its function context). */
Lowering.prototype._constructorPrologue = function (decl) {
  var inits = decl.ctorInits || [];
  var self = this;
  var out = [];
  var delegating = inits.filter(function (i) { return i.isDelegating; })[0];
  var call;
  if (delegating) {
    call = delegating.args[0];
    if (!call || call.kind !== 'ConstructExpr') {
      this.unsupported('this delegating constructor', decl.range);
      return out;
    }
    call = J.call(J.member(J.thisExpr(), this.methodName(call.constructorDecl)),
      call.args.map(function (a) { return self.expr(a); }));
    if (decl.parent.extendsJs) {
      this.fn.jsCreation = call;
    } else {
      out.push(J.exprStmt(call));
    }
    return out;
  }
  if (decl.parent.extendsJs) {
    this.fn.jsCreation = this._jsCreation(decl.parent, inits, decl.range);
  }
  virtualBasesOf(decl.parent).forEach(function (v) {
    var init = inits.filter(function (i) {
      return i.base && names.canonical((i.base.type.unqualified || i.base.type).decl) === v.rec;
    })[0];
    var target = self.adjustObject(J.thisExpr(), self.classAdjustment(decl.parent, v.rec));
    var call;
    call = self.fullExpression(function () {
      if (init && init.args[0] && init.args[0].kind === 'ConstructExpr') {
        return self._baseCall(v.rec, init.args[0].constructorDecl, init.args[0].args.map(
          function (a) { return self.expr(a); }), target);
      }
      return self._baseDefault(v.rec, decl.range, target);
    }, false);
    if (call) {
      out.push(self._onceOnly(target, call));
    }
  });
  names.baseRecords(decl.parent).forEach(function (base, index) {
    var init = inits.filter(function (i) {
      return i.base && names.canonical((i.base.type.unqualified || i.base.type).decl) === base;
    })[0];
    var target = self.baseTarget(decl.parent, index);
    var call;
    if (decl.parent.bases[index].isVirtual) {
      return;
    }
    if (decl.parent.extendsJs) {
      // The call of the base constructor is what creates the object.
      return;
    }
    call = self.fullExpression(function () {
      if (init && init.args[0] && init.args[0].kind === 'ConstructExpr') {
        return self._baseCall(base, init.args[0].constructorDecl, init.args[0].args.map(
          function (a) { return self.expr(a); }), target);
      }
      return self._baseDefault(base, decl.range, target);
    }, false);
    if (call) {
      out.push(J.exprStmt(call));
    }
  });
  fieldsOf(decl.parent).forEach(function (f) {
    var init = inits.filter(function (i) { return i.member === f; })[0];
    var value = self.fullExpression(function () {
      return self._fieldInitialValue(f, init);
    }, true);
    if (value) {
      out.push(self._setField(f, value));
    }
  });
  return out;
};

/**
 * How a constructor of a class derived from a JavaScript class gets its object: from the constructor of
 * its C++ base, or from the JavaScript base with the arguments of its initializer.
 */
Lowering.prototype._jsCreation = function (rec, inits, range) {
  var self = this;
  var direct = (rec.bases[0].type.unqualified || rec.bases[0].type).decl;
  var base = names.canonical(direct);
  var init = inits.filter(function (i) {
    return i.base && names.canonical((i.base.type.unqualified || i.base.type).decl) === base;
  })[0];
  var construct = init && init.args[0] && init.args[0].kind === 'ConstructExpr' ? init.args[0] : null;
  return this.fullExpression(function () {
    var value;
    var ctor;
    if (direct.isJs) {
      value = construct && self.jsConstruct(direct, construct);
      return self.jsBaseObject(rec, value && value.type === 'NewExpression' ? value.arguments : []);
    }
    if (construct) {
      return self._baseCall(base, construct.constructorDecl,
        construct.args.map(function (a) { return self.expr(a); }));
    }
    ctor = self._defaultConstructor(base);
    if (!ctor) {
      self.unsupported('base classes without a default constructor', range);
      return J.thisExpr();
    }
    return self._baseCall(base, ctor, []);
  }, true);
};

/** `if (!t.$vi) { t.$vi = true; call; }`: a virtual base is built by the first constructor that reaches it. */
Lowering.prototype._onceOnly = function (target, call) {
  return J.ifStmt(J.unary('!', J.member(target, '$vi')), J.block([
    J.exprStmt(J.assign(J.member(target, '$vi'), J.literal(true))), J.exprStmt(call)]));
};

/** `Base.prototype.name.call(this, args)`: a base member function, not the overriding one. */
Lowering.prototype._baseCall = function (base, fn, args, target) {
  return J.call(J.member(J.member(J.member(this.recordRef(base), 'prototype'),
    this.methodName(fn)), 'call'), [target || J.thisExpr()].concat(args));
};

/** The argument an implicit assignment passes on: a copy when `operator=` takes it by value. */
Lowering.prototype._assignSource = function (rec, kind, special, src) {
  var param = special.params && special.params[0];
  var ctor;
  if (kind !== 'copy-assign' && kind !== 'move-assign' || !param || T.isReference(param.type)) {
    return src;
  }
  ctor = (kind === 'move-assign' && findSpecial(rec, 'move')) || findSpecial(rec, 'copy');
  return ctor ? J.call(J.member(this.newObject(rec), this.methodName(ctor)), [src]) : src;
};

/** Default initialization of a base class subobject. */
Lowering.prototype._baseDefault = function (base, range, target) {
  var ctor = this._defaultConstructor(base);
  if (!ctor) {
    this.unsupported('base classes without a default constructor', range);
    return null;
  }
  return this._baseCall(base, ctor, [], target);
};

/** Value a constructor gives a field, or null when it keeps its zero. */
Lowering.prototype._fieldInitialValue = function (field, init) {
  var rec = !T.isReference(field.type) && recordOf(field.type);
  var ctor;
  var ptr = require('./lower-ptr');
  var type = field.type.unqualified || field.type;
  if (T.isArray(type)) {
    return this._arrayField(field, init && init.args[0] || field.init);
  }
  if (T.isReference(field.type) && ptr.isScalarType(ptr.referent(field.type))) {
    return init && init.args.length ? this.bindReference(init.args[0]) :
      (field.init ? this.bindReference(field.init) : null);
  }
  if (init) {
    if (!init.args.length) {
      return rec ? this._defaultConstruct(rec, field.range) : this.zeroValue(field.type,
        field.range);
    }
    return this.expr(init.args[0]);
  }
  if (field.init) {
    return this.expr(field.init);
  }
  if (jsClassOf(field.type) && !T.isReference(field.type)) {
    return this.jsDefaultObject(jsClassOf(field.type), field.range);
  }
  if (rec) {
    ctor = this._defaultConstruct(rec, field.range);
    return ctor;
  }
  return null;
};

/** Value of an array member: its initializer, or the default construction of its elements. */
Lowering.prototype._arrayField = function (field, init) {
  var elem = require('./lower-ptr').elementOf(field.type);
  if (!init && !recordOf(elem) && !jsClassOf(elem)) {
    return null;
  }
  return this.arrayValue(field.type, init || null, null, field.range);
};

/** `new C().$init()` with the default constructor of the class. */
Lowering.prototype._defaultConstruct = function (rec, range) {
  var ctor = this._defaultConstructor(rec);
  if (!ctor) {
    this.unsupported('objects without a default constructor', range);
    return J.literal(null);
  }
  return J.call(J.member(this.newObject(rec), this.methodName(ctor)), []);
};

/** The constructor that default-initializes a class, or null. */
Lowering.prototype._defaultConstructor = function (rec) {
  return findSpecial(rec, 'default') || (rec.constructors || []).filter(function (c) {
    return !c.isDeleted && c.params.every(function (p) { return p.defaultArg; });
  })[0] || null;
};

/** Destructor calls for the fields of a class, in reverse order, then its base. */
Lowering.prototype._fieldDestructors = function (rec) {
  var out = [];
  var self = this;
  fieldsOf(rec).reverse().forEach(function (f) {
    var ft = f.type.unqualified || f.type;
    var er = T.isArray(ft) && recordOf(require('./lower-ptr').elementOf(ft));
    var r = !T.isReference(f.type) && recordOf(f.type);
    if (er && needsDestructor(er)) {
      out.push(J.exprStmt(self.helperCall('$dtorArray', [J.member(J.thisExpr(),
        self.names.dataMemberName(f))])));
      return;
    }
    if (r && needsDestructor(r)) {
      out.push(J.exprStmt(J.call(J.member(J.member(J.thisExpr(),
        self.names.dataMemberName(f)), self.methodName(r.destructor)), [])));
    }
  });
  var virt = hasVirtual(rec);
  names.baseRecords(rec).map(function (base, index) {
    return { base: base, index: index };
  }).reverse().forEach(function (b) {
    if (needsDestructor(b.base) && !rec.bases[b.index].isVirtual) {
      out.push(J.exprStmt(self._baseCall(b.base, b.base.destructor, virt ? [J.literal(true)] : [],
        self.baseTarget(rec, b.index))));
    }
  });
  if (jsDestructorBase(rec)) {
    out.push(J.exprStmt(this.jsDelete(jsDestructorBase(rec), J.thisExpr())));
  }
  if (virt) {
    // Only the destructor of the complete object (no argument) destroys the virtual bases, last.
    out.push(J.ifStmt(J.unary('!', J.id('$b')), J.block(virtualBasesOf(rec).reverse().filter(
      function (v) { return needsDestructor(v.rec); }).map(function (v) {
      return J.exprStmt(self._baseCall(v.rec, v.rec.destructor, [J.literal(true)],
        self.adjustObject(J.thisExpr(), self.classAdjustment(rec, v.rec))));
    }))));
  }
  return out;
};

// ---------------------------------------------------------------------------
// Multiple inheritance (D-090): the first base is the prototype chain; every further
// base is a subobject, an instance of the base stored in a property of the object that
// knows its enclosing object (`$outer`).

/** Property holding the subobject of the secondary base `base` of `rec`. */
Lowering.prototype.subobjectName = function (rec, base) {
  return '$sb$' + this.names.recordName(names.canonical(rec)) + '$' +
    this.names.recordName(names.canonical(base));
};

/** `this`, or `o` for the base number `index` of `rec`: the object that is that base. */
Lowering.prototype.baseTarget = function (rec, index, o) {
  var root = names.canonical(rec);
  var obj = o || J.thisExpr();
  var base = names.baseRecords(root)[index];
  if (root.bases[index].isVirtual) {
    return J.member(obj, this.virtualName(base));
  }
  return index === primaryIndex(root) ? obj : J.member(obj, this.subobjectName(root, base));
};

/** Property that holds the shared subobject of a virtual base. */
Lowering.prototype.virtualName = function (base) {
  return '$vb$' + this.names.recordName(names.canonical(base));
};

/** Steps `[{owner, base, index}]` from `derived` down to `base`, or null. */
function basePathOf(derived, base) {
  var bases = names.baseRecords(derived);
  var i;
  var rest;
  for (i = 0; i < bases.length; i++) {
    if (bases[i] === base) {
      return [{ owner: derived, base: base, index: i, virtual: !!derived.bases[i].isVirtual,
        primary: i === primaryIndex(derived) }];
    }
    rest = basePathOf(bases[i], base);
    if (rest) {
      return [{ owner: derived, base: bases[i], index: i, virtual: !!derived.bases[i].isVirtual,
        primary: i === primaryIndex(derived) }].concat(rest);
    }
  }
  return null;
}

/**
 * How a pointer or reference to `from` becomes one to `to` when one is a base of the other:
 * `{down: [property names], up: n}`, or null if it is the same JavaScript object.
 */
Lowering.prototype.classAdjustment = function (from, to) {
  var self = this;
  var a = from && names.canonical(from);
  var b = to && names.canonical(to);
  var path;
  var down = [];
  var up = 0;
  if (!a || !b || a === b) {
    return null;
  }
  path = basePathOf(a, b);
  if (path) {
    path.forEach(function (s) {
      if (s.virtual) {
        down.push(self.virtualName(s.base));
      } else if (!s.primary) {
        down.push(self.subobjectName(s.owner, s.base));
      }
    });
  } else {
    path = basePathOf(b, a);
    (path || []).forEach(function (s) {
      if (!s.primary && !s.virtual) {
        up++;
      }
    });
  }
  return down.length || up ? { down: down, up: up } : null;
};

/** Applies an adjustment to a JavaScript expression designating an object. */
Lowering.prototype.adjustObject = function (js, adj) {
  var out = js;
  var i;
  for (i = 0; i < adj.down.length; i++) {
    out = J.member(out, adj.down[i]);
  }
  for (i = 0; i < adj.up; i++) {
    out = J.member(out, '$outer');
  }
  return out;
};

/** The object of a member access, converted to the class that declares the member. */
Lowering.prototype.memberObject = function (e) {
  var js = this.objectOf(e.object, e.isArrow);
  var m = e.member;
  var objType = e.isArrow ? unqualType(e.object.type).pointee : T.removeReference(e.object.type);
  var adj;
  var nc;
  // A JavaScript object is used as it is, whatever the class that declares the member.
  if (!m.parent || m.parent.kind !== 'RecordDecl' || m.isStatic || m.parent.isJs) {
    return js;
  }
  nc = e.namingClass && e.namingClass.kind === 'RecordDecl' ? e.namingClass : null;
  if (nc && names.canonical(nc) !== names.canonical(recordOf(objType)) &&
      this.classAdjustment(recordOf(objType), nc)) {
    // `Base::member` names the member through that base.
    js = this.adjustObject(js, this.classAdjustment(recordOf(objType), nc));
    adj = this.classAdjustment(nc, m.parent);
    return adj ? this.adjustObject(js, adj) : js;
  }
  adj = this.classAdjustment(recordOf(objType), m.parent);
  return adj ? this.adjustObject(js, adj) : js;
};

function unqualType(type) {
  return type.unqualified || type;
}

/** Whether a derived/base conversion changes the JavaScript object. */
Lowering.prototype.castIsTrivial = function (e) {
  var from = unqualType(e.operand.type);
  var to = unqualType(e.type);
  var isPtr = T.isPointer(from) && T.isPointer(to);
  return !this.classAdjustment(recordOf(isPtr ? from.pointee : from),
    recordOf(isPtr ? to.pointee : to));
};

/** A derived-to-base or base-to-derived conversion of a pointer, reference or object. */
Lowering.prototype.classCast = function (e) {
  var from = unqualType(e.operand.type);
  var to = unqualType(e.type);
  var isPtr = T.isPointer(from) && T.isPointer(to);
  var adj = this.classAdjustment(recordOf(isPtr ? from.pointee : from),
    recordOf(isPtr ? to.pointee : to));
  var js = this.expr(e.operand);
  if (!adj) {
    return js;
  }
  if (!isPtr) {
    return this.adjustObject(js, adj);
  }
  return this.helperCall('$pcast', [js, J.functionExpr(null, ['o'],
    J.block([J.returnStmt(this.adjustObject(J.id('o'), adj))]))]);
};

/** Creates the subobjects of the secondary bases and the forwarding of their virtual functions. */
Lowering.prototype._subobjectStatements = function (rec) {
  var self = this;
  var out = [];
  var seen = {};
  var own = rec.members.filter(function (m) {
    return m.kind === 'FunctionDecl' && m.isVirtual && !m.methodKind;
  });
  var bases = names.baseRecords(rec);
  var ownDtor = needsDestructor(rec);

  function path(props) {
    return props.reduce(function (acc, p) { return J.member(acc, p); }, J.thisExpr());
  }

  function thunk(props, from, to) {
    var key = props.join('.') + ':' + from;
    if (!seen[key]) {
      seen[key] = true;
      out.push(J.exprStmt(self.helperCall('$thunk', [path(props), J.literal(from), J.thisExpr(),
        J.literal(to)])));
    }
  }

  function visit(cls, props) {
    cls.members.forEach(function (v) {
      if (v.kind !== 'FunctionDecl' || !v.isVirtual || v.methodKind) {
        return;
      }
      own.forEach(function (m) {
        if (overridesFunction(m, v)) {
          thunk(props, self.names.methodName(v), self.names.methodName(m));
        }
      });
    });
    if (ownDtor && cls.destructor && cls.destructor.isVirtual && needsDestructor(cls)) {
      thunk(props, '$dtor', '$dtor');
    }
  }

  function walk(cls, props) {
    names.baseRecords(cls).forEach(function (b, i) {
      var p = cls.bases[i].isVirtual ? props.concat([self.virtualName(b)]) :
        i === primaryIndex(cls) ? props : props.concat([self.subobjectName(cls, b)]);
      if (p.length) {
        visit(b, p);
      }
      walk(b, p);
    });
  }

  var virt = hasVirtual(rec);

  function create(b) {
    return J.newExpr(self.recordRef(b), virt ? [J.id('$t')] : []);
  }

  bases.forEach(function (b, i) {
    var holder;
    if (rec.bases[i].isVirtual) {
      // One instance for the whole object, made by the first constructor that needs it.
      holder = J.member(J.id('$t'), self.virtualName(b));
      out.push(J.exprStmt(J.assign(J.member(J.thisExpr(), self.virtualName(b)),
        J.binary('||', holder, J.assign(holder, self.helperCall('$sub', [create(b), J.id('$t')]))))));
    } else if (i !== primaryIndex(rec)) {
      out.push(J.exprStmt(J.assign(J.member(J.thisExpr(), self.subobjectName(rec, b)),
        self.helperCall('$sub', [create(b), J.thisExpr()]))));
    }
  });
  walk(rec, []);
  return out;
};

/** Whether `fn` overrides `target`, directly or through intermediate functions. */
function overridesFunction(fn, target) {
  return (fn.overrides || []).some(function (o) {
    return names.canonical(o) === names.canonical(target) || overridesFunction(o, target);
  });
}

// ---------------------------------------------------------------------------
// Implicit special members.

/** Generates the implicit (or defaulted) members used by the program. */
Lowering.prototype.drainMembers = function () {
  var decl;
  while (this.pendingMembers.length) {
    decl = this.pendingMembers.shift();
    if (decl.isDeleted) {
      continue;
    }
    this._implicitMember(decl);
  }
};

Lowering.prototype._implicitMember = function (decl) {
  var kind = specialKind(decl);
  var rec = names.canonical(decl.parent);
  var self = this;
  var stmts = [];
  var params = kind === 'destructor' || kind === 'default' ? [] : ['o'];
  var o = J.id('o');

  if (!kind) {
    return;
  }
  if (rec.tag === 'union' && kind !== 'destructor') {
    // The bytes of a union are copied as they are.
    if (kind !== 'default') {
      stmts.push(J.exprStmt(this.helperCall('$ucopy', [J.thisExpr(), o])));
    }
  } else if (kind === 'destructor') {
    if (!needsDestructor(rec)) {
      return;
    }
    stmts = this._fieldDestructors(rec);
    if (hasVirtual(rec)) {
      params = ['$b'];
    }
  } else if (kind === 'default') {
    virtualBasesOf(rec).forEach(function (v) {
      var target = self.adjustObject(J.thisExpr(), self.classAdjustment(rec, v.rec));
      var call = self._baseDefault(v.rec, rec.range, target);
      if (call) {
        stmts.push(self._onceOnly(target, call));
      }
    });
    names.baseRecords(rec).forEach(function (base, index) {
      var call;
      if (rec.bases[index].isVirtual || rec.extendsJs) {
        return;
      }
      call = self._baseDefault(base, rec.range, self.baseTarget(rec, index));
      if (call) {
        stmts.push(J.exprStmt(call));
      }
    });
    fieldsOf(rec).forEach(function (f) {
      var value = self._fieldInitialValue(f, null);
      if (value) {
        stmts.push(self._setField(f, value));
      }
    });
  } else {
    if (kind === 'copy' || kind === 'move') {
      virtualBasesOf(rec).forEach(function (v) {
        var target = self.adjustObject(J.thisExpr(), self.classAdjustment(rec, v.rec));
        var special = (kind === 'move' && findSpecial(v.rec, 'move')) || findSpecial(v.rec, 'copy');
        stmts.push(self._onceOnly(target, self._baseCall(v.rec, special,
          [self.adjustObject(o, self.classAdjustment(rec, v.rec))], target)));
      });
    }
    names.baseRecords(rec).forEach(function (base, index) {
      var special;
      if (rec.bases[index].isVirtual && (kind === 'copy' || kind === 'move')) {
        return;
      }
      special = kind === 'copy' || kind === 'move' ?
        (kind === 'move' && findSpecial(base, 'move')) || findSpecial(base, 'copy') :
        (kind === 'move-assign' && findSpecial(base, 'move-assign')) ||
        findSpecial(base, 'copy-assign');
      stmts.push(J.exprStmt(self._baseCall(base, special,
        [self._assignSource(base, kind, special, self.baseTarget(rec, index, o))],
        self.baseTarget(rec, index))));
    });
    fieldsOf(rec).forEach(function (f) {
      var src = J.member(o, self.names.dataMemberName(f));
      var field = J.member(J.thisExpr(), self.names.dataMemberName(f));
      var fr = !T.isReference(f.type) && recordOf(f.type);
      var special;
      if (T.isArray(f.type.unqualified || f.type)) {
        stmts.push(J.exprStmt(J.assign(field, self.copyArray(f.type, src))));
        return;
      }
      if (!fr) {
        stmts.push(J.exprStmt(J.assign(field, src)));
      } else if (kind === 'copy' || kind === 'move') {
        special = (kind === 'move' && findSpecial(fr, 'move')) || findSpecial(fr, 'copy');
        stmts.push(J.exprStmt(J.assign(field, J.call(J.member(self.newObject(fr),
          self.methodName(special)), [src]))));
      } else {
        special = (kind === 'move-assign' && findSpecial(fr, 'move-assign')) ||
          findSpecial(fr, 'copy-assign');
        stmts.push(J.exprStmt(J.call(J.member(field, self.methodName(special)),
          [self._assignSource(fr, kind, special, src)])));
      }
    });
  }
  if (kind !== 'destructor') {
    stmts.push(J.returnStmt(J.thisExpr()));
  }
  if (kind === 'default' && rec.extendsJs) {
    stmts = [this.onCreated(stmts, this._jsCreation(rec, [], rec.range))];
  }
  this._addMethod(decl, params, J.block(stmts));
};

// ---------------------------------------------------------------------------
// Destruction at the end of a scope.

/** Destructor statements for the local objects a declaration statement creates. */
Lowering.prototype.localDestructors = function (stmt) {
  var out = [];
  var self = this;
  if (stmt.kind !== 'DeclStmt') {
    return out;
  }
  stmt.decls.slice().reverse().forEach(function (d) {
    var rec;
    var name;
    var extended;
    if (d.kind === 'VarDecl' && d.storage !== 'static' && d.storage !== 'extern' &&
        T.isReference(d.type) && (extended = self.extendedTemporary(d))) {
      // A temporary bound to a local reference lives as long as the reference.
      out.push(J.exprStmt(J.call(J.member(J.id(self.fn.nameOf(d)),
        self.methodName(extended.destructor)), [])));
      return;
    }
    if (d.kind !== 'VarDecl' || d.storage === 'static' || d.storage === 'extern' ||
        T.isReference(d.type)) {
      return;
    }
    var dt = d.type.unqualified || d.type;
    var isArray = T.isArray(dt);
    rec = recordOf(isArray ? require('./lower-ptr').elementOf(dt) : d.type);
    name = rec && self.fn && self.fn.nameOf(d);
    if (rec && name && needsDestructor(rec)) {
      out.push(J.exprStmt(isArray ? self.helperCall('$dtorArray', [J.id(name)]) :
        J.call(J.member(J.id(name), self.methodName(rec.destructor)), [])));
    }
  });
  return out;
};

/**
 * The class of the temporary whose lifetime a local reference extends
 * (`const T &r = T();`), or null: the initializer is a prvalue of exactly the
 * referenced class, with a destructor.
 */
Lowering.prototype.extendedTemporary = function (decl) {
  var core = decl.init;
  var rec;
  while (core && (core.kind === 'ParenExpr' || (core.kind === 'CastExpr' &&
      core.conversion === 'NoOp' && core.valueCategory !== 'lvalue'))) {
    core = core.kind === 'ParenExpr' ? core.operand || core.expr : core.operand;
  }
  if (!core || core.valueCategory !== 'prvalue' ||
      (core.kind !== 'CallExpr' && core.kind !== 'ConstructExpr') || !this.fn ||
      !this.fn.nameOf(decl)) {
    return null;
  }
  rec = recordOf(core.type);
  return rec && needsDestructor(rec) && recordOf(T.removeReference(decl.type)) === rec ? rec : null;
};

/**
 * Statement registering the destruction of an object of static storage
 * duration (a global, a static local or a static member) at program exit; null
 * when the type needs no destructor. `ref` names the object.
 */
Lowering.prototype.exitRegistration = function (decl, ref) {
  var dt;
  var isArray;
  var rec;
  var call;
  if (T.isReference(decl.type)) {
    return null;
  }
  dt = decl.type.unqualified || decl.type;
  isArray = T.isArray(dt);
  rec = recordOf(isArray ? require('./lower-ptr').elementOf(dt) : decl.type);
  if (!rec || !needsDestructor(rec)) {
    return null;
  }
  this.useMember(rec.destructor);
  call = isArray ? this.helperCall('$dtorArray', [ref]) :
    J.call(J.member(ref, this.methodName(rec.destructor)), []);
  return J.exprStmt(this.helperCall('$atexit', [J.functionExpr(null, [], J.block([
    J.exprStmt(call)]))]));
};

/** Destructor statements for the by-value parameters of a function. */
Lowering.prototype.parameterDestructors = function (decl) {
  var out = [];
  var self = this;
  decl.params.slice().reverse().forEach(function (p) {
    var rec = !T.isReference(p.type) && recordOf(p.type);
    var name = rec && self.fn.nameOf(p);
    if (rec && name && needsDestructor(rec)) {
      out.push(J.exprStmt(J.call(J.member(J.id(name), self.methodName(rec.destructor)), [])));
    }
  });
  return out;
};

module.exports = {
  recordOf: recordOf,
  needsDestructor: needsDestructor,
  specialKind: specialKind,
  findSpecial: findSpecial,
  fieldsOf: fieldsOf
};
