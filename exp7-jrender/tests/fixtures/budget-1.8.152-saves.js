  /* Budget's save as Exp7 1.8.152 made it, before it moved into Budget's circuit (1.8.153, phase B13): the views' pay,
   * debt and cash form (BudgetFlows's finSave), a new or edited asset, debt (with its payments on the calendar or not)
   * or pay, as oldFinOps: the form's errors and the ops it saved. Kept here only to compare the circuit's changes with
   * it, put through syncCalPlanOps as submitViews saved it; layer-lang puts it into BudgetFlows's scope of the lean it
   * loads. */
  function oldSetOps(id, it, patch) { var ops = [], v = rd(it && it.values); Object.keys(patch).forEach(function (k) { var val = patch[k];
      if (val === undefined) { if (v[k] !== undefined) ops.push({ path: 'items/' + id + '/values/' + k, op: 'drop' }); return; }
      if (JSON.stringify(v[k]) !== JSON.stringify(val)) ops.push({ path: 'items/' + id + '/values/' + k, op: v[k] === undefined ? 'add' : 'set', value: val }); }); return ops; }
  function oldNameOp(id, it, name) { return it && it.name !== name ? [{ path: 'items/' + id + '/name', op: 'set', value: name }] : []; }

  function oldFinOps(V) { var F = V.form, w = AW(V); var E = [], ops = [], id = F.item, it = id ? w.items[id] : null, bid = finBoard(w, F.type), calId = calIdOf(w);
    function fresh(name, values) { id = uniqItemId(name, V); ops.push({ path: 'items/' + id, op: 'add', value: mkItemRecord(id, name, { values: values }) }); if (bid) ops.push({ path: 'components/' + bid + '/items', op: 'add', value: 'item:' + id }); }
    if (F.type === 'asset') { var name = str(F.name).trim(), amt = BR.num(F.amount);
      if (!name) E.push('Give the asset a name.'); if (F.assetKind !== 'cash' && F.assetKind !== 'owned') E.push('Choose cash balance or owned item.'); if (!(amt >= 0)) E.push('Enter a balance or value of 0 or more.'); if (F.asOf && !BR.pdate(F.asOf)) E.push('As-of date must be a real date, YYYY-MM-DD.');
      if (!E.length) { var av = { type: 'asset', assetKind: F.assetKind, amount: BR.r2(amt) }; if (F.asOf) av.asOf = F.asOf;
        if (it) ops = oldNameOp(id, it, name).concat(oldSetOps(id, it, av)); else fresh(name, av); } }
    if (F.type === 'debt') { var cred = str(F.creditor).trim(), purp = str(F.purpose).trim(), S = BR.debtSchedule(debtInput(F));
      if (!cred) E.push('Enter the creditor.'); if (!purp) E.push('Enter what the debt was for.'); if (!S.ok) E = E.concat(S.errors);
      if (!E.length) { var dname = purp + ' (' + cred + ')', dv = { type: 'debt', creditor: cred, purpose: purp, amount: BR.r2(BR.num(F.balance)), asOf: F.asOf, apr: BR.num(F.apr), terms: S.terms, every: S.every, payment: S.payment };
        if (it) ops = oldNameOp(id, it, dname).concat(oldSetOps(id, it, dv)); else fresh(dname, dv);
        var auto = it ? autoPayer(w, id) : null, pv = { type: 'expense', flow: 'out', consume: true, payTo: 'item:' + id, autoFor: 'item:' + id, date: S.first, repeat: 'every', every: S.every, until: S.lastDate, amount: -S.payment, lastAmount: -S.last, charge: 'per', category: 'Debt payment', allDay: true };
        if (F.schedule) { var pname = purp + ' payment';
          if (auto) ops = ops.concat(oldNameOp(auto.id, auto, pname), oldSetOps(auto.id, auto, pv));
          else { var pid = uniqItemId(pname, V); if (pid === id) pid = pid + '_pay';
            ops.push({ path: 'items/' + pid, op: 'add', value: mkItemRecord(pid, pname, { values: pv }) }); if (finBoard(w, 'expense')) ops.push({ path: 'components/' + finBoard(w, 'expense') + '/items', op: 'add', value: 'item:' + pid }); if (calId) ops.push({ path: 'components/' + calId + '/items', op: 'add', value: 'item:' + pid }); } }
        else if (auto) { ['expense'].forEach(function (t) { if (finBoard(w, t)) ops.push({ path: 'components/' + finBoard(w, t) + '/items', op: 'remove', value: 'item:' + auto.id }); }); if (calId) ops.push({ path: 'components/' + calId + '/items', op: 'remove', value: 'item:' + auto.id }); ops.push({ path: 'items/' + auto.id, op: 'drop' }); } } }
    if (F.type === 'income') { var iname = str(F.name).trim(), T = BR.takeHome(incomeInput(F)), list = BR.monthDayList(F.days), ev = Math.floor(BR.num(F.every)), start = F.start, first = null;
      if (!iname) E.push('Give this pay a name.'); if (!T.ok) E = E.concat(T.errors);
      if (!BR.pdate(start)) E.push('Start date must be a real date, YYYY-MM-DD.');
      else if (F.sched === 'monthdays') { if (!list.length) E.push('Enter the days of the month you are paid, such as 1, 15.'); else first = firstMonthday(start, list); }
      else { if (!(ev >= 1)) E.push('Enter the number of days between paydays.'); else first = start; }
      if (!E.length) { var iv = { type: 'income', flow: 'in', gross: T.gross, deductions: T.lines.map(function (l) { return { name: l.name, kind: l.kind, value: l.value }; }), amount: T.net, charge: 'per', date: first, repeat: F.sched === 'monthdays' ? 'monthdays' : 'every',
          on: F.sched === 'monthdays' ? list : undefined, every: F.sched === 'monthdays' ? undefined : ev, pay: undefined, category: it ? (it.values ? it.values.category : undefined) : 'Pay', allDay: true }; /* 1.8.95: a new pay starts in Pay; an edit keeps its own category, and a missing one stays missing */
        if (it) ops = oldNameOp(id, it, iname).concat(oldSetOps(id, it, iv)); else { Object.keys(iv).forEach(function (k) { if (iv[k] === undefined) delete iv[k]; }); fresh(iname, iv); if (calId) ops.push({ path: 'components/' + calId + '/items', op: 'add', value: 'item:' + id }); }
        if (it && calId && calItems(w, calId).indexOf('item:' + id) < 0) ops.push({ path: 'components/' + calId + '/items', op: 'add', value: 'item:' + id }); } }
    return { errors: E, ops: ops }; }
