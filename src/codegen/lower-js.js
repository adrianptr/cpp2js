'use strict';

/**
 * Lowering of the JavaScript interface (extends Lowering.prototype): `extern
 * "JS"` declarations (D-031) and `__js__` inline JavaScript (D-026), D-082.
 *
 * Values cross the boundary as plain JavaScript values: numbers and booleans
 * as they are, `char` pointers as JavaScript strings (a `const char *` result
 * becomes a read-only string pointer), pointers to functions as functions.
 * Other pointers and objects are passed as the wrappers and objects the
 * generated code uses.
 */

var J = require('./js-ast');
var T = require('../semantic/types');
var Lowering = require('./lower').Lowering;
var ptr = require('./lower-ptr');

function unqual(type) {
  return type && (type.unqualified || type);
}

/** Whether a namespace (or an enclosing one) was declared in `extern "JS"`. */
function isJsNamespace(ns) {
  while (ns && ns.kind === 'NamespaceDecl') {
    if (ns.isJs) {
      return true;
    }
    ns = ns.parent;
  }
  return false;
}

/** The JavaScript expression naming an `extern "JS"` function or variable. */
Lowering.prototype.jsRef = function (decl) {
  var chain = [];
  var p = decl.parent;
  var expr = null;
  var self = this;
  while (p && p.kind === 'NamespaceDecl' && p.name) {
    chain.unshift(p);
    p = p.parent;
  }
  // C++ namespaces around the foreign declarations (`namespace std { extern "JS" ... }`)
  // are not part of the JavaScript name.
  while (chain.length && !chain[0].isJs) {
    chain.shift();
  }
  chain.forEach(function (ns) {
    if (ns.jsModule) {
      expr = J.id(self.useModule(ns));
    } else {
      expr = expr ? J.member(expr, ns.name) : J.id(ns.name);
    }
  });
  var name = decl.jsName || decl.name;
  return expr ? J.member(expr, name) : J.id(name);
};

/**
 * The variable that holds a CommonJS module, declared once per module and named after it: a
 * namespace name could be shared by two modules, or clash with a name of the program.
 *
 * @returns {string}
 */
Lowering.prototype.useModule = function (ns) {
  var name = this.moduleNames[ns.jsModule];
  var base;
  var count = 1;
  var stmt;
  if (name) {
    return name;
  }
  base = '$mod_' + ns.jsModule.replace(/[^A-Za-z0-9]+/g, '_');
  name = base;
  while (this.moduleVariables[name]) {
    name = base + (++count);
  }
  this.moduleNames[ns.jsModule] = name;
  this.moduleVariables[name] = true;
  stmt = J.varDecl('var', [{ name: name, init: J.call(J.id('require'), [J.literal(ns.jsModule)]) }]);
  // Loaded when the program starts, not at the top level of the output (D-137).
  stmt.startup = true;
  this.requires.push(stmt);
  return name;
};

/** A C++ value of `type` as the JavaScript value a foreign function takes. */
Lowering.prototype.toJs = function (js, type) {
  var t = unqual(type);
  if (this.isWide(t)) {
    return this.wideToNumber(js, t);
  }
  if (t && T.isPointer(t)) {
    if (T.isFunction(unqual(t.pointee))) {
      return this.helperCall('$jsFn', [js]);
    }
    if (ptr.isCharLike(t.pointee)) {
      return this.helperCall('$jsStr', [js]);
    }
  }
  return js;
};

/** The C++ value of `type` for a value a foreign function returned. */
Lowering.prototype.fromJs = function (js, type) {
  var t = unqual(type);
  var info;
  var intInfo = require('./lower-expr').intInfo;
  if (!t) {
    return js;
  }
  if (this.isWide(t)) {
    return this.wideFromNumber(js, t);
  }
  if (T.isPointer(t)) {
    if (T.isFunction(unqual(t.pointee))) {
      return this.helperCall('$fptr', [js]);
    }
    return ptr.isCharLike(t.pointee) ? this.helperCall('$cstr', [js]) : js;
  }
  if (T.isBool(t)) {
    return J.unary('!', J.unary('!', js));
  }
  info = intInfo(t);
  if (info && info.bits <= 32) {
    return info.bits === 32 ? this.wrapInt(js, info) :
      this.wrapInt(J.binary('|', js, J.literal(0)), info);
  }
  if (T.isFloating(t) && T.sizeOf(t) === 4) {
    return this.fround(js);
  }
  return js;
};

/** A call of an `extern "JS"` function. */
Lowering.prototype.jsCall = function (fn, callee, e) {
  var self = this;
  var params = fn.type.params || [];
  var args = e.args.map(function (a, i) {
    var conversion = e.jsArgs && e.jsArgs[i];
    var js = self.argument(a, params[i]);
    if (conversion) {
      self.useMember(conversion);
      return J.call(J.member(js, self.methodName(conversion)), []);
    }
    return self.toJs(js, params[i] || a.type);
  });
  var call = J.call(callee, args);
  if (e.jsResult) {
    this.useMember(e.jsResult);
    return J.call(this.staticMemberRef(e.jsResult), [call]);
  }
  return this.fromJs(call, fn.type.returnType);
};

// ---------------------------------------------------------------------------
// __js__

/** The wrapper function and call of an inline JavaScript fragment. */
Lowering.prototype._jsWrapper = function (parts, argValues, body) {
  var code = parts.map(function (p) { return typeof p === 'number' ? '$' + p : p; }).join('');
  var params = argValues.map(function (v, i) { return '$' + i; });
  var wrapper = J.functionExpr(null, params, J.block(body(code)));
  return J.call(J.member(wrapper, 'call'), [J.thisExpr()].concat(argValues));
};

/** `__js__("code" : outputs : inputs);` */
Lowering.prototype.jsStatement = function (s, out) {
  var self = this;
  var places;
  var values;
  var call;
  var temp;
  var seq;
  var ret;
  if (!s.code) {
    return;
  }
  places = s.outputs.map(function (o) { return self.dup(self.place(o)); });
  values = s.outputs.map(function (o, i) {
    return s.constraints[i] === '+' ? self.toJs(self.getPlace(places[i]), o.type) :
      J.unary('void', J.literal(0));
  }).concat(s.inputs.map(function (input) { return self.toJs(self.expr(input), input.type); }));
  ret = s.outputs.length === 1 ? J.id('$0') :
    J.array(s.outputs.map(function (o, i) { return J.id('$' + i); }));
  call = this._jsWrapper(s.code, values, function (code) {
    return [J.rawStmt(code.split('\n'))].concat(s.outputs.length ? [J.returnStmt(ret)] : []);
  });
  if (!s.outputs.length) {
    out.push(J.exprStmt(call));
    return;
  }
  seq = [];
  places.forEach(function (pl) { seq = seq.concat(pl.pre); });
  if (s.outputs.length === 1) {
    seq.push(this.setPlace(places[0], this.fromJs(call, s.outputs[0].type)));
  } else {
    temp = J.id(this.newTemp());
    seq.push(J.assign(temp, call));
    places.forEach(function (pl, i) {
      seq.push(self.setPlace(pl, self.fromJs(J.member(temp, J.literal(i), true),
        s.outputs[i].type)));
    });
  }
  out.push(J.exprStmt(J.sequence(seq)));
};

/** `__js__<T>("expression" : inputs)` */
Lowering.prototype.jsExpression = function (e) {
  var self = this;
  var values;
  var call;
  if (!e.code) {
    return J.literal(null);
  }
  values = e.inputs.map(function (input) { return self.toJs(self.expr(input), input.type); });
  call = this._jsWrapper(e.code, values, function (code) {
    return [J.returnStmt(J.raw(code, 0))];
  });
  return T.isVoid(unqual(e.type)) ? call : this.fromJs(call, e.type);
};

module.exports = { isJsNamespace: isJsNamespace };
