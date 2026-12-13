/* Made-up atlases for Budget.Monthly (1.8.181): a seeded random board of expenses and pay with every kind of schedule
 * (once, daily, weekdays, weekly with or without days, monthly, monthdays, every N days, each, first, last, until,
 * lastAmount, days, an occurrence skipped, moved or with its own amount, a later phase or a this-and-future change),
 * choices with a selected one, a handoff and unavailable ones, requirements of a choice, a resource and an asset, and an
 * item on both boards; and the rows the journal's own ledger model gives for it. Made-up data only. */
export function seeded(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
const day = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
export function monthlyAtlas(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const rday = () => { const m = pick([[2026, 10], [2026, 11], [2026, 12], [2026, 12], [2026, 12], [2027, 1]]); return day(m[0], m[1], 1 + Math.floor(rnd() * 28)); };
  function sched(v) {
    if (rnd() < 0.85) v.date = rday();
    v.repeat = pick(['once', 'daily', 'weekdays', 'weekly', 'weekly', 'monthly', 'monthdays', 'every', '', undefined]);
    if (v.repeat === 'weekly' && rnd() < 0.5) v.on = [pick([0, 1, 2, 3, 4, 5, 6]), pick([1, 3, 5])].filter((x, i, a) => a.indexOf(x) === i);
    if (v.repeat === 'monthdays') v.on = [pick([1, 5, 15, 28, 30, 31]), pick([10, 20, 31])].filter((x, i, a) => a.indexOf(x) === i);
    if (v.repeat === 'every') v.every = pick([1, 2, 3, 7, 10, 0]);
    v.charge = pick(['per', 'per', 'each', 'first', 'last', undefined, 'odd']);
    if (rnd() < 0.9) v.amount = pick([0, 12.5, 40, 100, 7.25, 1200]);
    if (rnd() < 0.3) v.until = rday();
    if (rnd() < 0.2) v.lastAmount = pick([5, 33.3]);
    if (rnd() < 0.2) v.days = pick([2, 3, 5]);
    if (rnd() < 0.3) { v.ex = {}; const k = day(2026, 12, 1 + Math.floor(rnd() * 28)); v.ex[k] = pick([{ skip: true }, { moved: day(2026, 12, 1 + Math.floor(rnd() * 31)) }, { amount: 9 }, { moved: day(2026, 12, 3), amount: 4 }]); }
    if (rnd() < 0.2) { const t = { date: day(2026, 12, 5 + Math.floor(rnd() * 20)) }; if (rnd() < 0.5) { t.delta = true; t.cut = day(2026, 12, 2 + Math.floor(rnd() * 20)); }
      if (rnd() < 0.7) t.amount = pick([20, 60]); if (rnd() < 0.5) t.repeat = pick(['daily', 'weekly', 'monthly']); if (rnd() < 0.4) t.charge = pick(['per', 'each']); v.then = t; }
    Object.keys(v).forEach(k => v[k] === undefined && delete v[k]);
    return v;
  }
  const items = {}, exp = [], inc = [], ast = [], n = 8 + Math.floor(rnd() * 14);
  for (let i = 0; i < n; i++) { const id = 'i' + i; items[id] = { name: 'Item ' + i, values: sched({}) }; (rnd() < 0.7 ? exp : inc).push('item:' + id); }
  items.res = { name: 'Res', values: { kind: 'resource', date: '2026-12-02', repeat: 'daily', charge: 'per', amount: 3 } }; exp.push('item:res');
  items.ast = { name: 'Ast', values: { type: 'asset', assetKind: 'cash', amount: 50, date: '2026-12-01', charge: 'per' } }; exp.push('item:ast'); ast.push('item:ast');
  const nc = Math.floor(rnd() * 3);
  for (let c = 0; c < nc; c++) {
    const cid = 'c' + c, m = [];
    for (let j = 0; j < 3; j++) { const id = cid + 'm' + j; items[id] = { name: 'Choice ' + c + j, values: sched({}) }; m.push('item:' + id); if (rnd() < 0.4) exp.push('item:' + id); }
    items[cid] = { name: 'Cat ' + c, values: rnd() < 0.5 ? {} : sched({}), alts: { members: m.concat(rnd() < 0.5 ? ['item:' + cid] : []) }, state: {} };
    if (rnd() < 0.3) items[cid].alts.unavail = [pick(m)];
    if (rnd() < 0.8) items[cid].state.userPick = pick(m);
    if (rnd() < 0.6) items[cid].state.prev = pick(m);
    if (rnd() < 0.8) exp.push('item:' + cid);
    for (let r = 0; r < 2; r++) { const id = cid + 'r' + r; items[id] = { name: 'Req ' + c + r, values: Object.assign(sched({}), { forAlt: pick(m) }) }; (rnd() < 0.5 ? exp : inc).push('item:' + id); }
  }
  if (rnd() < 0.3 && exp.length) inc.push(exp[0]);
  return { items, components: { exp: { name: 'Expense', items: exp }, inc: { name: 'Income', items: inc }, ast: { items: ast }, cal: { items: [] } },
    meta: { budget: true, calId: 'cal', boardIds: { expense: 'exp', income: 'inc', asset: 'ast' } }, rev: 1 };
}
/* the journal's ledger model's rows for month and day through, but an inactive requirement's (the code listed one under
 * "Needs a date"; the circuit leaves it out, as the plan does) */
export function ledgerRows(W, A, month, through) {
  const lm = W.Exp7Journal.ledgerModel({ journalDay: through, journalMonth: month }, A, Object.assign({ id: 'exp' }, A.components.exp), { board: { ledgerSources: [{ root: 'comp:inc', role: 'income' }] } });
  return lm.rows.filter(r => { if (!r.undated) return true; const e = W.BudgetFlows.eff(A, r.id, A.items[r.id]); return !(e.values && e.values.inactive); })
    .map(r => ({ id: r.id, date: r.date, income: r.type === 'income', amount: +r.amount, scheduled: r.scheduled }));
}
