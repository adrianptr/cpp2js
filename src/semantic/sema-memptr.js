'use strict';

/**
 * Pointers to members (C++11 5.3.1/3, 5.5, 4.11), extends Sema.prototype, D-092.
 */

var T = require('./types');
var scopes = require('./scope');
var Sema = require('./sema').Sema;

/**
 * `& Class :: member`.
 *
 * @param {Object} record The class named by the qualifier.
 * @param {string} name
 * @param {Object} range
 * @returns {Object|null|undefined} The MemberPointerExpr, null after an error, or undefined when
 *   the operand is not a non-static member (an ordinary address-of then applies).
 */
Sema.prototype.actOnMemberPointer = function (record, name, range) {
  var result = scopes.lookupMember(record, name);
  var member = result.decls[0];
  var methods;
  var type;
  if (!member || result.ambiguous) {
    return undefined;
  }
  if (member.kind === 'FunctionDecl' && member.isMethod && !member.isStatic) {
    methods = result.decls.filter(function (d) { return d.kind === 'FunctionDecl'; });
    if (methods.length > 1) {
      this.error('taking the address of the overloaded member function \'' + name +
        '\' is not supported yet', range);
      return null;
    }
    type = member.type;
  } else if (member.kind === 'FieldDecl') {
    if (member.width !== null && member.width !== undefined) {
      this.error('address of bit-field requested', range);
      return null;
    }
    if (T.isReference(member.type)) {
      this.error('cannot form a pointer to member of reference type ' + this.quote(member.type),
        range);
      return null;
    }
    if (member.parent.anonHolder) {
      this.error('pointers to members of anonymous unions are not supported yet', range);
      return null;
    }
    type = member.type;
  } else {
    return undefined;
  }
  if (!this.checkAccess(member, record, range)) {
    return null;
  }
  return this._expr('MemberPointerExpr', range, { member: member },
    this.types.memberPointer(this.types.record(member.parent), type), 'prvalue');
};

/**
 * `object .* pointer` and `pointer-to-object ->* pointer`.
 *
 * @returns {?Object} MemberPtrAccessExpr; for a pointer to a member function it has the function
 *   type and can only be called.
 */
Sema.prototype.actOnMemberPointerAccess = function (op, left, right, range) {
  var isArrow = op === '->*';
  var pointer = this.rvalue(right);
  var object;
  var cls;
  var objType;
  var type;
  var node;
  if (!pointer) {
    return null;
  }
  if (!T.isMemberPointer(pointer.type)) {
    this.error('right hand operand to \'' + op + '\' has non-pointer-to-member type ' +
      this.quote(pointer.type), range);
    return null;
  }
  cls = pointer.type.cls.decl;
  if (isArrow) {
    object = this.rvalue(left);
    if (!object) {
      return null;
    }
    if (!T.isPointer(object.type) || !T.isRecord(object.type.pointee)) {
      this.error('left hand operand to \'->*\' must be a pointer to class compatible with the ' +
        'right hand operand, but is ' + this.quote(object.type), range);
      return null;
    }
    objType = object.type.pointee;
  } else {
    object = left;
    objType = T.removeReference(object.type);
    if (!T.isRecord(objType)) {
      this.error('left hand operand to \'.*\' must be a class compatible with the right hand ' +
        'operand, but is ' + this.quote(object.type), range);
      return null;
    }
  }
  if (objType.decl !== cls && !this.isDerivedFrom(objType.decl, cls)) {
    this.error('pointer to member of type ' + this.quote(pointer.type) + ' cannot be applied ' +
      'to an object of type ' + this.quote(objType.unqualified), range);
    return null;
  }
  if (objType.decl !== cls && !this.checkBaseConversion(objType, this.types.record(cls), range)) {
    return null;
  }
  type = pointer.type.pointee;
  if (!T.isFunction(type)) {
    type = this.types.addQualifiers(type, objType.isConst, objType.isVolatile);
  }
  node = this._expr('MemberPtrAccessExpr', range, { object: object, pointer: pointer,
    isArrow: isArrow }, type, T.isFunction(type) ? 'prvalue' :
    (isArrow || object.valueCategory === 'lvalue' ? 'lvalue' : 'xvalue'));
  return node;
};
