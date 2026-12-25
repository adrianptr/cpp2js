'use strict';

/**
 * JavaScript intermediate representation (D-074): a small ESTree-like
 * tree that lowering produces and the printer turns into text. Nodes are
 * plain objects `{type, ...}`; every factory below builds one kind.
 *
 * Only constructs valid in ES5 are used, plus `let`/`const` declarations
 * and `class` for the ES6 target.
 */

function node(type, fields) {
  var n = { type: type };
  var key;
  for (key in fields) {
    if (fields.hasOwnProperty(key)) {
      n[key] = fields[key];
    }
  }
  return n;
}

// ---------------------------------------------------------------------------
// Expressions.

function id(name) {
  return node('Identifier', { name: name });
}

/** Number, string, boolean or null literal. */
function literal(value) {
  return node('Literal', { value: value });
}

function binary(operator, left, right) {
  return node(operator === '&&' || operator === '||' ? 'LogicalExpression' :
    'BinaryExpression', { operator: operator, left: left, right: right });
}

function unary(operator, argument) {
  return node('UnaryExpression', { operator: operator, argument: argument });
}

function update(operator, argument, prefix) {
  return node('UpdateExpression', { operator: operator, argument: argument, prefix: prefix });
}

function assign(left, right, operator) {
  return node('AssignmentExpression', { operator: operator || '=', left: left, right: right });
}

function conditional(test, consequent, alternate) {
  return node('ConditionalExpression', { test: test, consequent: consequent,
    alternate: alternate });
}

function call(callee, args) {
  return node('CallExpression', { callee: callee, arguments: args || [] });
}

function newExpr(callee, args) {
  return node('NewExpression', { callee: callee, arguments: args || [] });
}

/** `object.name` (a string) or `object[expr]` when `computed`. */
function member(object, property, computed) {
  return node('MemberExpression', { object: object,
    property: computed ? property : id(property), computed: !!computed });
}

function sequence(expressions) {
  return node('SequenceExpression', { expressions: expressions });
}

function array(elements) {
  return node('ArrayExpression', { elements: elements });
}

/** `{key: value, ...}`; keys are strings. */
function object(properties) {
  return node('ObjectExpression', { properties: properties });
}

function property(key, value) {
  return { key: key, value: value };
}

function thisExpr() {
  return node('ThisExpression', {});
}

function functionExpr(name, params, body) {
  return node('FunctionExpression', { id: name ? id(name) : null, params: params.map(id),
    body: body });
}

/** `(params) => { body }` (ES6 target). */
function arrow(params, body) {
  return node('ArrowFunctionExpression', { params: params.map(id), body: body });
}

/** A BigInt literal from the decimal digits of a non-negative value (ES6 target). */
function bigint(digits) {
  return node('BigIntLiteral', { digits: digits });
}

/**
 * An ES6 class; `members` come from `method`. It is a declaration statement
 * or, when `isExpression`, an expression (`ns.C = class C {...}`).
 */
function classNode(name, superClass, members, isExpression) {
  return node(isExpression ? 'ClassExpression' : 'ClassDeclaration', { id: id(name),
    superClass: superClass || null, members: members });
}

/** A method of a class body (`constructor` included). */
function method(name, params, body, isStatic) {
  return node('MethodDefinition', { key: name, params: params.map(id), body: body,
    isStatic: !!isStatic });
}

/** `super(args)`. */
function superCall(args) {
  return call(node('Super', {}), args || []);
}

/** JavaScript text inserted as is (inline JavaScript, D-026). */
function raw(code, precedence) {
  return node('Raw', { code: code, precedence: precedence === undefined ? 0 : precedence });
}

// ---------------------------------------------------------------------------
// Statements.

function program(body) {
  return node('Program', { body: body });
}

function block(body) {
  return node('BlockStatement', { body: body });
}

function exprStmt(expression) {
  return node('ExpressionStatement', { expression: expression });
}

/** `var`/`let`/`const` with `[{name, init}]`. */
function varDecl(kind, declarations) {
  return node('VariableDeclaration', { kind: kind, declarations: declarations.map(function (d) {
    return { id: id(d.name), init: d.init || null };
  }) });
}

function functionDecl(name, params, body) {
  return node('FunctionDeclaration', { id: id(name), params: params.map(id), body: body });
}

function returnStmt(argument) {
  return node('ReturnStatement', { argument: argument || null });
}

function ifStmt(test, consequent, alternate) {
  return node('IfStatement', { test: test, consequent: consequent, alternate: alternate || null });
}

function whileStmt(test, body) {
  return node('WhileStatement', { test: test, body: body });
}

function doWhile(body, test) {
  return node('DoWhileStatement', { body: body, test: test });
}

function forStmt(init, test, updateExpr, body) {
  return node('ForStatement', { init: init || null, test: test || null,
    update: updateExpr || null, body: body });
}

function breakStmt(label) {
  return node('BreakStatement', { label: label ? id(label) : null });
}

function continueStmt(label) {
  return node('ContinueStatement', { label: label ? id(label) : null });
}

function labeled(label, body) {
  return node('LabeledStatement', { label: id(label), body: body });
}

/** `switch` with `[{test (null for default), consequent: [stmts]}]`. */
function switchStmt(discriminant, cases) {
  return node('SwitchStatement', { discriminant: discriminant, cases: cases });
}

function switchCase(test, consequent) {
  return { test: test, consequent: consequent };
}

/** `try { block } finally { finalizer }`. */
function tryFinally(block, finalizer) {
  return node('TryStatement', { block: block, finalizer: finalizer });
}

/** `try { block } catch (param) { handler }`. */
function tryCatch(block, param, handler) {
  return node('TryStatement', { block: block, param: id(param), handler: handler, finalizer: null });
}

/** `throw argument;` */
function throwStmt(argument) {
  return node('ThrowStatement', { argument: argument });
}

function empty() {
  return node('EmptyStatement', {});
}

/** Lines of JavaScript printed as they are, indented (runtime helpers). */
function rawStmt(lines) {
  return node('RawStatement', { lines: lines });
}

/** A comment line, printed before the next statement (pretty output only). */
function comment(text) {
  return node('Comment', { text: text });
}

module.exports = {
  id: id,
  literal: literal,
  binary: binary,
  unary: unary,
  update: update,
  assign: assign,
  conditional: conditional,
  call: call,
  newExpr: newExpr,
  member: member,
  sequence: sequence,
  array: array,
  object: object,
  property: property,
  thisExpr: thisExpr,
  functionExpr: functionExpr,
  arrow: arrow,
  bigint: bigint,
  classNode: classNode,
  method: method,
  superCall: superCall,
  raw: raw,
  program: program,
  block: block,
  exprStmt: exprStmt,
  varDecl: varDecl,
  functionDecl: functionDecl,
  returnStmt: returnStmt,
  ifStmt: ifStmt,
  whileStmt: whileStmt,
  doWhile: doWhile,
  forStmt: forStmt,
  breakStmt: breakStmt,
  continueStmt: continueStmt,
  labeled: labeled,
  switchStmt: switchStmt,
  switchCase: switchCase,
  tryFinally: tryFinally,
  tryCatch: tryCatch,
  throwStmt: throwStmt,
  empty: empty,
  rawStmt: rawStmt,
  comment: comment
};
