  /* Budget's save as Exp7 1.8.150 made it, before it moved into Budget's circuit (1.8.151, phase B11): an activity or cost
   * added from a day in the views (BudgetFlows's add:save), as oldActivityOps, with the id given so the two saves line up.
   * Kept here only to compare the circuit's save with it, put through syncCalPlanOps as submitViews saved it; layer-lang
   * puts it into BudgetFlows's scope of the lean it loads. */
  function oldActivityOps(w, F, day, id) {
      var name = str(F.name).trim(); if (!name) return { error: 'Name the activity or cost.' };
      var amt = BR.num(F.amount), date = F.date || day; if (!BR.pdate(date)) return { error: 'This item needs a date.' };
      var values = { type: 'expense', flow: 'out', date: date, allDay: !F.time, charge: 'per', amount: isFinite(amt) && amt ? -Math.abs(BR.r2(amt)) : 0 };
      if (F.time) values.time = F.time;
      if (F.rep === 'monthdays') { var L = BR.monthDayList(F.on); if (!L.length) return { error: 'Enter the days of the month, for example 1, 15.' }; values.repeat = 'monthdays'; values.on = L; }
      else if (F.rep === 'every') { var n = Math.floor(BR.num(F.every)); if (!(n >= 1)) return { error: 'Enter the number of days between repeats.' }; values.repeat = 'every'; values.every = n; }
      else if (F.rep === 'once') values.repeat = 'once'; else return { error: 'Pick how it repeats.' };
      var calId = calIdOf(w), ops = [
        { path: 'items/' + id, op: 'add', value: mkItemRecord(id, name, { values: values }) }
      ];
      if (calId) ops.push({ path: 'components/' + calId + '/items', op: 'add', value: 'item:' + id });
      var ids = rd(w.meta && w.meta.boardIds); if (ids.expense) ops.push({ path: 'components/' + ids.expense + '/items', op: 'add', value: 'item:' + id });
      return { ops: ops };
  }
