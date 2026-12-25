'use strict';

/**
 * Lowering of `goto` and labels (extends Lowering.prototype), D-048 / D-085.
 *
 * Hybrid technique: a function without `goto` stays structured code.
 *
 *   - a label whose jumps all come from the statement list that holds it is
 *     handled with labeled statements: forward jumps become `break` out of a
 *     labeled block that ends just before the label, backward jumps become
 *     `continue` of a labeled `for (;;)` that starts at the label and runs to
 *     the end of the list;
 *   - labels that are jumped to from outside their list (into a nested
 *     block, if branch or loop) and lists whose regions cross each other
 *     become a state machine: `$d: for (;;) { switch ($pc) { case 0: ... } }`
 *     over the smallest list region that holds the jumps and the labels; the
 *     statements of the region that contain labels are flattened into cases
 *     (if, while, do and for), the others are lowered as usual.
 *
 * `analyzeGotos` decides the technique of every label; `compound` then
 * rewrites the statement lists into synthetic region statements
 * (`$GotoFwd`, `$GotoBack`, `$GotoMachine`) that `stmt` lowers.
 */

var J = require('./js-ast');
var ast = require('../ast/nodes');
var Lowering = require('./lower').Lowering;

var LOOP_TYPES = {
  ForStatement: true, WhileStatement: true, DoWhileStatement: true, SwitchStatement: true
};

// ---------------------------------------------------------------------------
// Tree helpers (statements carry `cgParent`, set by the analysis).

function ancestors(node) {
  var out = [];
  var n = node.cgParent;
  while (n) {
    out.push(n);
    n = n.cgParent;
  }
  return out;
}

function isAncestor(a, node) {
  var n = node.cgParent;
  while (n) {
    if (n === a) {
      return true;
    }
    n = n.cgParent;
  }
  return false;
}

/** The outermost label of a chain `L1: L2: stmt` that `node` belongs to. */
function topLabel(node) {
  var t = node;
  while (t.cgParent && t.cgParent.kind === 'LabelStmt' && t.cgParent.body === t) {
    t = t.cgParent;
  }
  return t;
}

/** The nearest ancestor that is not a label. */
function enclosing(node) {
  var p = node.cgParent;
  while (p && p.kind === 'LabelStmt') {
    p = p.cgParent;
  }
  return p;
}

/** Index in `list.stmts` of the child of `list` that holds `node`. */
function childIndex(list, node) {
  var n = node;
  while (n && n.cgParent !== list) {
    n = n.cgParent;
  }
  return n ? list.stmts.indexOf(n) : -1;
}

/** The lowest compound statement that holds every node of `nodes`. */
function lowestCommon(nodes) {
  var chain = ancestors(nodes[0]);
  var i;
  var j;
  var ok;
  for (i = 0; i < chain.length; i++) {
    if (chain[i].kind === 'CompoundStmt') {
      ok = true;
      for (j = 1; j < nodes.length && ok; j++) {
        ok = isAncestor(chain[i], nodes[j]);
      }
      if (ok) {
        return chain[i];
      }
    }
  }
  return null;
}

function containsLabelOf(stmt, group) {
  var found = false;
  ast.walk(stmt, function (n) {
    if (found || n.kind === 'LambdaExpr') {
      return false;
    }
    if (n.kind === 'LabelStmt' && n.cgInfo && n.cgInfo.group === group) {
      found = true;
    }
    return !found;
  });
  return found;
}

function overlapsPartially(a, b) {
  return (a.lo < b.lo && b.lo <= a.hi && a.hi < b.hi) ||
    (b.lo < a.lo && a.lo <= b.hi && b.hi < a.hi);
}

// ---------------------------------------------------------------------------
// Analysis.

/**
 * Decides how every label of the function body is reached. Returns null when
 * the function has no `goto`.
 */
Lowering.prototype.analyzeGotos = function (body) {
  var gotos = [];
  var labels = [];
  var jumps = [];
  var infos = [];
  var compounds = [];
  var go = { labelLoops: false, flat: [] };
  var changed;
  var groups;
  var counter = 0;

  ast.walk(body, function (n, parent) {
    if (n.kind === 'LambdaExpr') {
      return false;
    }
    n.cgParent = parent;
    if (n.kind === 'GotoStmt' && n.target) {
      gotos.push(n);
    } else if (n.kind === 'LabelStmt') {
      n.cgInfo = null;
      labels.push(n);
    } else if (n.kind === 'BreakStmt' || n.kind === 'ContinueStmt') {
      jumps.push(n);
    } else if (n.kind === 'CompoundStmt') {
      n.cgPlan = null;
      compounds.push(n);
    }
    return true;
  });
  if (!gotos.length) {
    return null;
  }
  gotos.forEach(function (g) {
    var info = g.target.cgInfo;
    if (!info) {
      info = { node: g.target, gotos: [], mode: 'struct', group: null, extra: [], state: 0,
        top: null, list: null, index: -1 };
      g.target.cgInfo = info;
      infos.push(info);
    }
    info.gotos.push(g);
  });
  infos.forEach(function (info) {
    var top = topLabel(info.node);
    var p = top.cgParent;
    var direct = !!p && p.kind === 'CompoundStmt' && p.stmts.indexOf(top) >= 0;
    info.top = top;
    if (direct) {
      info.list = p;
      info.index = p.stmts.indexOf(top);
    }
    info.mode = direct && info.gotos.every(function (g) { return isAncestor(p, g); }) ?
      'struct' : 'machine';
  });

  function buildGroups() {
    var out = [];
    infos.forEach(function (info) {
      var nodes;
      var list;
      var group = null;
      var i;
      var lo;
      var hi;
      info.group = null;
      if (info.mode !== 'machine') {
        return;
      }
      nodes = [info.node].concat(info.gotos, info.extra);
      list = lowestCommon(nodes);
      for (i = 0; i < out.length; i++) {
        if (out[i].list === list) {
          group = out[i];
        }
      }
      if (!group) {
        group = { list: list, lo: 1e9, hi: -1, labels: [], machine: null, id: 0 };
        out.push(group);
      }
      nodes.forEach(function (n) {
        var idx = childIndex(list, n);
        lo = idx;
        group.lo = Math.min(group.lo, lo);
        group.hi = Math.max(group.hi, idx);
      });
      group.labels.push(info);
      info.group = group;
    });
    return out;
  }

  /** Ranges of struct labels in `list` (and of the group of the list). */
  function rangesOf(list) {
    var out = [];
    infos.forEach(function (info) {
      var fwd = null;
      var hasBack = false;
      if (info.mode !== 'struct' || info.list !== list) {
        return;
      }
      info.gotos.forEach(function (g) {
        var idx = childIndex(list, g);
        if (idx < info.index) {
          g.cgDir = 'fwd';
          fwd = fwd === null ? idx : Math.min(fwd, idx);
        } else {
          g.cgDir = 'back';
          hasBack = true;
        }
      });
      if (fwd !== null) {
        out.push({ lo: fwd, hi: info.index - 1, kind: 'fwd', info: info });
      }
      if (hasBack) {
        out.push({ lo: info.index, hi: list.stmts.length - 1, kind: 'back', info: info });
      }
    });
    groups.forEach(function (g) {
      if (g.list === list) {
        out.push({ lo: g.lo, hi: g.hi, kind: 'machine', group: g });
      }
    });
    return out;
  }

  // Fixpoint: labels move from struct to machine (or machines are lifted)
  // until the regions are nested or disjoint.
  do {
    changed = false;
    groups = buildGroups();
    groups.forEach(function (g) {
      var flattened = [];
      g.labels.forEach(function (x) {
        ancestors(x.node).forEach(function (a) {
          if (a === g.list) {
            return;
          }
          if (isAncestor(g.list, a)) {
            flattened.push(a);
          }
        });
      });
      infos.forEach(function (info) {
        var a1 = enclosing(info.node);
        var inside;
        if (info.group === g) {
          return;
        }
        inside = (a1 === g.list && childIndex(g.list, info.node) >= g.lo &&
          childIndex(g.list, info.node) <= g.hi) || flattened.indexOf(a1) >= 0;
        if (!inside) {
          return;
        }
        if (info.mode === 'struct') {
          info.mode = 'machine';
        } else {
          g.labels.forEach(function (x) {
            if (info.extra.indexOf(x.node) < 0) {
              info.extra.push(x.node);
            }
          });
        }
        changed = true;
      });
    });
    if (!changed) {
      compounds.forEach(function (list) {
        var ranges = rangesOf(list);
        var i;
        var j;
        for (i = 0; i < ranges.length; i++) {
          for (j = i + 1; j < ranges.length; j++) {
            if (overlapsPartially(ranges[i], ranges[j])) {
              [ranges[i], ranges[j]].forEach(function (r) {
                if (r.info && r.info.mode === 'struct') {
                  r.info.mode = 'machine';
                  changed = true;
                }
              });
            }
          }
        }
      });
    }
  } while (changed);

  // Plans of the lists, names of regions and states.
  compounds.forEach(function (list) {
    var ranges = rangesOf(list);
    var plan = [];
    ranges.forEach(function (r) {
      var id;
      if (r.kind === 'machine') {
        if (!r.group.id) {
          r.group.id = ++counter;
          r.group.labels.forEach(function (info, i) { info.state = i + 1; });
          r.group.nextState = r.group.labels.length + 1;
        }
        plan.push(r);
      } else {
        if (!r.info.name) {
          r.info.name = ++counter;
        }
        id = r.info.name;
        r.name = (r.kind === 'fwd' ? '$gf' : '$gb') + id;
        r.info['label' + r.kind] = r.name;
        plan.push(r);
        go.labelLoops = go.labelLoops || r.kind === 'back';
      }
    });
    if (plan.length) {
      list.cgPlan = plan;
    }
  });
  groups.forEach(function () { go.labelLoops = true; });
  if (go.labelLoops) {
    jumps.forEach(function (j) {
      if (j.target && !j.target.cgLabel) {
        j.target.cgLabel = '$b' + (++counter);
      }
    });
  }
  return go;
};

// ---------------------------------------------------------------------------
// Rewriting of statement lists.

/** The statements of a compound, with the goto regions as synthetic statements. */
Lowering.prototype.gotoRewrite = function (compound) {
  var plan = compound.cgPlan;
  var stmts = compound.stmts || [];
  var regions;

  function build(from, to, inner) {
    var out = [];
    var i = from;
    var r;
    var k;
    var nested;
    var rest;
    while (i <= to) {
      r = null;
      for (k = 0; k < inner.length; k++) {
        if (inner[k].lo === i && (!r || inner[k].hi > r.hi)) {
          r = inner[k];
        }
      }
      if (!r) {
        out.push(stmts[i++]);
        continue;
      }
      nested = [];
      rest = [];
      inner.forEach(function (x) {
        if (x === r) {
          return;
        }
        (x.lo >= r.lo && x.hi <= r.hi ? nested : rest).push(x);
      });
      inner = rest;
      out.push({ kind: r.kind === 'fwd' ? '$GotoFwd' : r.kind === 'back' ? '$GotoBack' :
        '$GotoMachine', name: r.name, group: r.group, stmts: build(r.lo, r.hi, nested),
        range: stmts[r.lo] && stmts[r.lo].range });
      i = r.hi + 1;
    }
    return out;
  }

  if (!this.fn || !this.fn.goto || !plan) {
    return stmts;
  }
  regions = plan.slice();
  return build(0, stmts.length - 1, regions);
};

// ---------------------------------------------------------------------------
// Statements.

/** Labels the loop or switch lowered last in `out`. */
Lowering.prototype.labelLoop = function (out, label) {
  var holder = out;
  var idx = out.length - 1;
  var node = out[idx];
  while (node && node.type === 'BlockStatement' && node.body.length) {
    holder = node.body;
    idx = holder.length - 1;
    node = holder[idx];
  }
  if (node && LOOP_TYPES[node.type]) {
    holder[idx] = J.labeled(label, node);
  }
};

/** Whether `s` has a JavaScript label (a target of break or continue). */
Lowering.prototype.hasLoopLabel = function (s) {
  return !!(this.fn && this.fn.goto && this.fn.goto.labelLoops && s.cgLabel);
};

Lowering.prototype.stmt = function (s, out) {
  var first = out.length;
  var i;
  this._stmt(s, out);
  for (i = first; i < out.length; i++) {
    this.located(out[i], s.range);
  }
};

Lowering.prototype._stmt = function (s, out) {
  var n;
  if (this.hasLoopLabel(s) && (s.kind === 'WhileStmt' || s.kind === 'DoStmt' ||
      s.kind === 'ForStmt' || s.kind === 'SwitchStmt' || s.kind === 'RangeForStmt')) {
    n = out.length;
    this.plainStmt(s, out);
    if (out.length > n) {
      this.labelLoop(out, s.cgLabel);
    }
    return;
  }
  this.plainStmt(s, out);
};

/** `break` or `continue`. */
Lowering.prototype.breakOrContinue = function (s, out) {
  var isBreak = s.kind === 'BreakStmt';
  var flat = this.flatTarget(s.target);
  if (flat) {
    this.stateJump(flat.machine, isBreak ? flat.brk : flat.cont, out);
    return;
  }
  if (this.hasLoopLabel(s.target || {})) {
    out.push(isBreak ? J.breakStmt(s.target.cgLabel) : J.continueStmt(s.target.cgLabel));
    return;
  }
  out.push(isBreak ? J.breakStmt() : J.continueStmt());
};

Lowering.prototype.flatTarget = function (target) {
  var flat = this.fn && this.fn.goto ? this.fn.goto.flat : [];
  var i;
  for (i = 0; i < flat.length; i++) {
    if (flat[i].node === target) {
      return flat[i];
    }
  }
  return null;
};

/** `goto label;`. */
Lowering.prototype.gotoStmt = function (s, out) {
  var info = s.target && s.target.cgInfo;
  if (!info || !this.fn.goto) {
    this.unsupported('goto', s.range);
    return;
  }
  if (info.mode === 'struct') {
    out.push(s.cgDir === 'fwd' ? J.breakStmt(info.labelfwd) : J.continueStmt(info.labelback));
    return;
  }
  if (!info.group.machine) {
    this.unsupported('goto outside the region of its label', s.range);
    return;
  }
  this.stateJump(info.group.machine, info.state, out);
};

/** A label that is not a jump target of a region: just its statement. */
Lowering.prototype.labelStmt = function (s, out) {
  if (s.body) {
    this.stmt(s.body, out);
  }
};

/** `$pc = state; continue $d;`. */
Lowering.prototype.stateJump = function (machine, state, out) {
  out.push(J.exprStmt(J.assign(J.id(machine.pc), J.literal(state))));
  out.push(J.continueStmt(machine.disp));
};

/** Lowers the synthetic statements of the regions. */
Lowering.prototype.gotoRegion = function (s, out) {
  var self = this;
  var inner = [];
  var body;
  if (s.kind === '$GotoFwd') {
    // Variables of the region may be used after the label: declared before it.
    s.stmts.forEach(function (x) {
      if (x.kind === 'DeclStmt') {
        self.stmt(x, out);
      } else {
        inner.push(x);
      }
    });
    out.push(J.labeled(s.name, J.block(this.stmtList(inner))));
    return;
  }
  if (s.kind === '$GotoBack') {
    body = this.stmtList(s.stmts);
    body.push(J.breakStmt(s.name));
    out.push(J.labeled(s.name, J.forStmt(null, null, null, J.block(body))));
    return;
  }
  this._machine(s, out);
};

// ---------------------------------------------------------------------------
// State machines.

function Machine(group) {
  this.group = group;
  this.pc = '$pc' + group.id;
  this.disp = '$d' + group.id;
  this.cases = [];
  this.cur = null;
  this.hoisted = [];
}

Machine.prototype.newState = function () {
  return this.group.nextState++;
};

Machine.prototype.place = function (state) {
  this.cur = [];
  this.cases.push(J.switchCase(J.literal(state), this.cur));
};

Lowering.prototype._machine = function (s, out) {
  var self = this;
  var group = s.group;
  var m = new Machine(group);
  var kind = this.declKind();
  var decls = [];
  group.machine = m;
  m.place(0);
  s.stmts.forEach(function (x) { self._flatten(m, x); });
  out.push(J.varDecl(kind, [{ name: m.pc, init: J.literal(0) }]));
  m.hoisted.forEach(function (name) { decls.push({ name: name }); });
  if (decls.length) {
    out.push(J.varDecl(kind, decls));
  }
  out.push(J.labeled(m.disp, J.forStmt(null, null, null, J.block([
    J.switchStmt(J.id(m.pc), m.cases), J.breakStmt(m.disp)]))));
  group.machine = null;
};

/** A statement of the region with no label of the machine in it. */
Lowering.prototype._flatSimple = function (m, s) {
  var tmp;
  if (s.kind !== 'DeclStmt') {
    this.stmt(s, m.cur);
    return;
  }
  if (this.localDestructors(s).length) {
    this.unsupported('goto in a scope with local objects that have destructors', s.range);
  }
  tmp = [];
  this.stmt(s, tmp);
  tmp.forEach(function (node) {
    if (node.type !== 'VariableDeclaration') {
      m.cur.push(node);
      return;
    }
    node.declarations.forEach(function (d) {
      if (m.hoisted.indexOf(d.id.name) < 0) {
        m.hoisted.push(d.id.name);
      }
      if (d.init) {
        m.cur.push(J.exprStmt(J.assign(J.id(d.id.name), d.init)));
      }
    });
  });
};

Lowering.prototype._flatten = function (m, s) {
  var self = this;
  var elseState;
  var endState;
  if (!s) {
    return;
  }
  if (!containsLabelOf(s, m.group)) {
    this._flatSimple(m, s);
    return;
  }
  switch (s.kind) {
    case 'LabelStmt':
      if (s.cgInfo && s.cgInfo.group === m.group) {
        m.place(s.cgInfo.state);
      }
      this._flatten(m, s.body);
      return;
    case 'CompoundStmt':
      s.stmts.forEach(function (x) { self._flatten(m, x); });
      return;
    case 'IfStmt':
      if (s.conditionVar) {
        this.unsupported('goto into an if with a declaration in its condition', s.range);
        return;
      }
      elseState = m.newState();
      endState = m.newState();
      m.cur.push(J.ifStmt(this.not(this.expr(s.condition)), J.block(this._jumpList(m,
        s.otherwise ? elseState : endState))));
      this._flatten(m, s.then);
      if (s.otherwise) {
        m.cur.push.apply(m.cur, this._jumpList(m, endState));
        m.place(elseState);
        this._flatten(m, s.otherwise);
      }
      m.place(endState);
      return;
    case 'WhileStmt':
    case 'DoStmt':
    case 'ForStmt':
      this._flatLoop(m, s);
      return;
    default:
      this.unsupported('goto into a statement of kind ' + s.kind, s.range);
  }
};

Lowering.prototype._jumpList = function (m, state) {
  var out = [];
  this.stateJump(m, state, out);
  return out;
};

/** `while`, `do` and `for` that contain labels, as states. */
Lowering.prototype._flatLoop = function (m, s) {
  var head = m.newState();
  var next = m.newState();
  var end = m.newState();
  var entry = { node: s, machine: m, brk: end, cont: head };
  if (s.conditionVar) {
    this.unsupported('goto into a loop with a declaration in its condition', s.range);
    return;
  }
  this.fn.goto.flat.push(entry);
  if (s.kind === 'DoStmt') {
    m.place(head);
    entry.cont = next;
    this._flatten(m, s.body);
    m.place(next);
    m.cur.push(J.ifStmt(this.expr(s.condition), J.block(this._jumpList(m, head))));
    m.place(end);
    return;
  }
  if (s.kind === 'ForStmt') {
    if (s.init) {
      this._flatSimple(m, s.init);
    }
    entry.cont = next;
  }
  m.place(head);
  if (s.condition) {
    m.cur.push(J.ifStmt(this.not(this.expr(s.condition)), J.block(this._jumpList(m, end))));
  }
  this._flatten(m, s.body);
  if (s.kind === 'ForStmt') {
    m.place(next);
    if (s.increment) {
      m.cur.push(J.exprStmt(this.exprForEffect(s.increment)));
    }
  }
  m.cur.push.apply(m.cur, this._jumpList(m, head));
  m.place(end);
};

module.exports = {};
