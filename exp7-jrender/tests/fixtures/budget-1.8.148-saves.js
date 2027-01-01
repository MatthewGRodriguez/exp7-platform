  /* Budget's saves as Exp7 1.8.148 made them, before they moved into Budget's circuit: the requirement ops of the
   * alternatives panel (reqAddOps, reqDropOps, copyReq) and the switch (oldAcceptOps, oldAcceptChoice). Kept here only to
   * compare the circuit's saves with them; layer-lang puts them into BudgetFlows's scope of the lean it loads. */
  function oldAcceptOps(w, p) { var c = w.items[p.cat], ops = [], st = c.state && typeof c.state === 'object' ? c.state : null, T = w.items[bare(p.to)];
    if (!st) ops.push({ path: 'items/' + p.cat + '/state', op: 'add', value: { userPick: p.to, prev: p.from } });
    else { ops.push({ path: 'items/' + p.cat + '/state/userPick', op: Object.prototype.hasOwnProperty.call(st, 'userPick') ? 'ref' : 'add', value: p.to }); ops.push({ path: 'items/' + p.cat + '/state/prev', op: st.prev === undefined ? 'add' : 'set', value: p.from }); }
    if (T && Object.keys(rd(p.reviews)).length) ops.push({ path: 'items/' + bare(p.to) + '/values/reqReview', op: rd(T.values).reqReview === undefined ? 'add' : 'set', value: clone(p.reviews) });
    return ops; }
  function oldAcceptChoice(w, V, cat, to, answers, extra) {
    if (!w || !w.items || !w.items[cat]) return { ok: false, note: 'That step is no longer in the plan.' };
    var tid = bare(to), T = w.items[tid], ref = 'item:' + tid, C0 = w.items[cat], cname = C0.name || (C0.alts && C0.alts.name) || cat;
    if (!T || catMembers(w.items[cat]).indexOf(ref) < 0) return { ok: false, note: 'That choice is no longer one of the alternatives for ' + cname + '.' };
    var cur = selectedRef(w, cat);
    if (cur === ref) return { ok: true, ops: [], note: T.name + ' is already in use for ' + cname + '.', done: function () {} };
    var p = propFor(w, cat, ref), ops = [], reviews = {}, taken = [];
    ls(answers).forEach(function (a) { var rid = bare(a && a.id), d = a && a.d; if (!rid || !w.items[rid]) return;
      if (d === 'reuse') { var c = copyReq(w, V, rid, tid, taken); if (c) { ops = ops.concat(c.ops); reviews[rid] = { d: 'reuse', ref: 'item:' + c.id }; } }
      else if (d === 'own' || d === 'none') reviews[rid] = { d: d }; });
    ls(extra).forEach(function (x) { if (!x || !str(x.name).trim()) return; var v = Object.assign({}, rd(x.values)); v.forAlt = ref;
      var id = uid(x.name + ' ' + T.name, V, taken); ops = ops.concat(reqAddOps(w, id, String(x.name).trim(), v)); });
    ops = ops.concat(oldAcceptOps(w, { cat: cat, to: ref, from: cur, reviews: Object.assign({}, rd(p && p.reviews), reviews) }));
    return { ok: true, ops: ops, note: 'Plan updated: ' + cname + ' now uses ' + T.name + '.',
      done: function () { allProps().forEach(function (q) { if (q.cat === cat) dropProp(q.id); }); if (p && OPEN_PROP === p.id) OPEN_PROP = null; refreshAll(); } };
  }
  function reqAddOps(w, rid, name, values) { var calId = calIdOf(w), pid = planIdOf(w), ops = [{ path: 'items/' + rid, op: 'add', value: mkItemRecord(rid, name, { values: values }) }, { path: 'components/' + finBoard(w, 'expense') + '/items', op: 'add', value: 'item:' + rid }];
    if (calId) ops.push({ path: 'components/' + calId + '/items', op: 'add', value: 'item:' + rid });
    if (w.meta && w.meta.planOwn && pid) ops.push({ path: 'components/' + pid + '/items', op: 'add', value: 'item:' + rid }); return ops; }
  function reqDropOps(w, rid) { var ops = []; compsWith(w, 'item:' + rid).forEach(function (k) { ops.push({ path: 'components/' + k + '/items', op: 'remove', value: 'item:' + rid }); }); ops.push({ path: 'items/' + rid, op: 'drop' }); return ops; }
  function copyReq(w, V, rid, toId, taken) { var c = copyPlan(w, V, rid, toId, taken); return c ? { id: c.id, ops: reqAddOps(w, c.id, c.name, c.v) } : null; }
