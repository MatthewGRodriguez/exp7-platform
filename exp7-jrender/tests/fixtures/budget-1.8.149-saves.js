  /* Budget's save as Exp7 1.8.149 made it, before it moved into Budget's circuit (1.8.150, phase B10): a new alternative
   * from the alternatives panel (alt2Save's 'alt' step), as oldChoiceOps, with the ids given so the two saves line up.
   * Kept here only to compare the circuit's save with it, put through syncCalPlanOps as submitViews saved it; layer-lang
   * puts it into BudgetFlows's scope of the lean it loads. */
  function oldChoiceOps(w, F, tid, CID, start, amt, an) { var e = w.items[F.item], ops = [];
      var isCat = !!e.alts, curRef = isCat ? selectedRef(w, F.item) : 'item:' + F.item, cur = curRef && w.items[bare(curRef)], ev = rd((cur && cur.values) || e.values), S = schedFrom(F, start, cur); if (!S.ok) return S;
      var income = ev.flow === 'in' || ev.type === 'income', tv = Object.assign({ allDay: true, charge: 'per' }, S.patch); if (ev.type != null) tv.type = ev.type; if (ev.flow != null) tv.flow = ev.flow; if (ev.type === 'expense') tv.consume = true; /* 1.8.95: type and flow copy what is there; missing stays missing */
      if (amt > 0) tv.amount = BR.r2(income ? amt : -amt); else tv.amount = 0; if (ev.category) tv.category = ev.category;
      var cid = F.item; ops.push({ path: 'items/' + tid, op: 'add', value: mkItemRecord(tid, an, { values: tv }) });
      if (!isCat) { cid = CID; var cv = { isCategory: true }; if (ev.type != null) cv.type = ev.type; if (ev.flow != null) cv.flow = ev.flow; if (ev.category) cv.category = ev.category; if (cv.type === 'expense') cv.consume = true;
        var rec = mkItemRecord(cid, F.cname, { values: cv, alts: Object.assign({ members: ['item:' + F.item, 'item:' + tid] }, F.preferred ? { pref: 'item:' + tid } : {}, { unavail: [], method: 'best' }) }); /* 1.8.148: no preferred leaves pref out */ rec.state = { userPick: 'item:' + F.item };
        ops.push({ path: 'items/' + cid, op: 'add', value: rec });
        compsWith(w, 'item:' + F.item).forEach(function (k) { ops.push({ path: 'components/' + k + '/items', op: 'remove', value: 'item:' + F.item }, { path: 'components/' + k + '/items', op: 'add', value: 'item:' + cid }); }); }
      else { ops.push({ path: 'items/' + cid + '/alts/members', op: 'add', value: 'item:' + tid }); if (F.preferred) ops.push({ path: 'items/' + cid + '/alts/pref', op: 'ref', value: 'item:' + tid }); }
      return { ops: ops, cid: cid }; }
