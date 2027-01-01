  /* Budget's save as Exp7 1.8.151 made it, before it moved into Budget's circuit (1.8.152, phase B12): the views'
   * occurrence form (BudgetFlows's occSave), one occurrence or this and every later one, changed or recorded, as oldOccOps
   * (it was BudgetFlows.occOps). Kept here only to compare the circuit's changes with it, put through syncCalPlanOps as
   * submitViews saved it; layer-lang puts it into BudgetFlows's scope of the lean it loads. */
  function oldOccBase(tid, path) { return 'items/' + tid + '/values' + path.map(function (p) { return '/' + p; }).join(''); }
  /* scope 'once' writes values.ex[day]; 'future' starts a new phase (values.then, a delta) from this occurrence on. Earlier occurrences are never rewritten. */
  function oldOccOps(w, e, c, scope, day) { var ops = [], base = oldOccBase(e.tid, e.path), tv = rd(rd(w.items[e.tid]).values), ph = tv; e.path.forEach(function (p) { ph = rd(ph && ph[p]); });
    function exWith(extra) { var X = clone(rd(ph.ex)), cur = Object.assign({}, rd(X[e.exKey]), extra); Object.keys(cur).forEach(function (k) { if (cur[k] === undefined) delete cur[k]; }); X[e.exKey] = cur; return X; }
    if (scope !== 'future' || !e.repeating) { var one = {}; ['amount', 'time', 'endTime', 'moved', 'skip', 'outcome', 'note', 'actual'].forEach(function (k) { if (c[k] !== undefined) one[k] = c[k]; });
      if (c.actual) one.at = budgetTodayKey(); if (c.skip) { one.moved = undefined; } if (c.outcome && c.outcome !== 'skipped') one.skip = undefined;
      /* an actual cost remembers the planned amount it replaced, so 'happened as planned' can put it back */
      var prevX = rd(rd(ph.ex)[e.exKey]);
      if (c.actual && c.outcome === 'changed' && prevX.was === undefined) one.was = (prevX.amount != null && !prevX.actual) ? prevX.amount : null;
      if (c.actual && c.outcome !== 'changed' && prevX.was !== undefined) { one.amount = prevX.was === null ? undefined : prevX.was; one.was = undefined; }
      if (Object.keys(one).length) ops.push({ path: base + '/ex', op: ph.ex ? 'set' : 'add', value: exWith(one) }); return ops; }
    /* this and future */
    var delta = {}; if (c.amount !== undefined) delta.amount = c.amount; if (c.time !== undefined) { delta.time = c.time; delta.allDay = !c.time; } if (c.endTime !== undefined) delta.endTime = c.endTime;
    var start = c.moved || day, sameStart = e.first && !c.moved;
    if (sameStart) { Object.keys(delta).forEach(function (k) { ops.push({ path: base + '/' + k, op: ph[k] === undefined ? 'add' : 'set', value: delta[k] }); }); }
    else { var nx = Object.assign({ delta: true, cut: e.exKey, date: start }, delta); if (ph.then && String(ph.then.date) > String(start)) nx.then = clone(ph.then);
      /* overrides already made for this day or later belong to the new phase */
      var X = rd(ph.ex), keep = {}, moved = {}; Object.keys(X).forEach(function (k) { if (String(k) >= String(e.exKey)) moved[k] = X[k]; else keep[k] = X[k]; }); delete moved[e.exKey];
      if (Object.keys(moved).length) { nx.ex = moved; ops.push({ path: base + '/ex', op: 'set', value: keep }); }
      ops.push({ path: base + '/then', op: ph.then ? 'set' : 'add', value: nx }); }
    if (c.actual) { var rec = { actual: true, outcome: c.outcome, at: budgetTodayKey() }; if (c.note) rec.note = c.note;
      if (sameStart) ops.push({ path: base + '/ex', op: ph.ex ? 'set' : 'add', value: exWith(rec) });
      else { var last = ops[ops.length - 1]; last.value.ex = Object.assign({}, rd(last.value.ex)); last.value.ex[start] = rec; } }
    return ops; }
