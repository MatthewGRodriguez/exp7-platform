/* Budget's board saves as Exp7 1.8.154 made them, before they moved into Budget's circuit (1.8.155, phase B15): the
 * sign on a values form, Set values, a new item category and a choice taken off its
 * category, as oldBoardOps154(V, action, extra): the ops the board saved (null when it saved none). Kept here only to
 * compare the circuit's changes with them, put through syncCalPlanOps as submitViews saved them; layer-lang puts it
 * into the views host's scope of the lean it loads. */
function oldBoardOps154(V, a, x) { const W = hostRd(activeAtlas(V)); let m;
  if (a === 'form:sign') { const id = x.item, it = W.items[id]; if (!it) return null; const n = hostNum(negateAmount(x.amount)); if (n === null) return null;
    const has = it.values && it.values.amount != null; return [{ path: 'items/' + id + '/values/amount', op: has ? 'set' : 'add', value: n }]; }
  if (a === 'values') { const F = x, id = F.item, it = id && W.items[id]; if (!it) return null; const ops = [];
    function setv(k, val) { const has = it.values && it.values[k] != null; ops.push({ path: 'items/' + id + '/values/' + k, op: has ? 'set' : 'add', value: val }); }
    if (F.date != null) setv('date', String(F.date).trim());
    if (F.repeat != null && String(F.repeat).trim()) setv('repeat', String(F.repeat).trim());
    if (F.amount != null && String(F.amount).trim() !== '') setv('amount', +F.amount);
    return ops; }
  if (a === 'newitem') { const F = x, name = hostStr(F.name).trim(); if (!name) return null; const id = uniqItemId(name, V);
    const uses = Object.keys(hostRd(F.usesIds)).filter(k => F.usesIds[k] && W.items[k]).map(k => 'item:' + k);
    const vals = {}; if (uses.length) vals.uses = uses;
    const _bid = boardCompId(V); const bm = /^board_(expense|income|debt|asset)$/.exec(hostStr(_bid)); if (bm && vals.type == null) vals.type = bm[1];
    if (bm && vals.flow == null) vals.flow = bm[1] === 'income' ? 'in' : 'out';
    if (bm && vals.consume == null) vals.consume = bm[1] === 'expense';
    const jid = hostStr(F.jreq).replace(/^item:/, ''); const jref = jid && W.items[jid] ? 'item:' + jid : null;
    const rec = mkItemRecord(id, name, { values: vals, jreq: jref });
    return [{ path: 'items/' + id, op: 'add', value: rec }, { path: 'components/' + _bid + '/items', op: 'add', value: 'item:' + id }]; }
  if ((m = /^alt:remove:(.+)$/.exec(a))) { const pair = m[1].split('/'), id = pair[0], mid = pair[1], it = W.items[id]; if (!it || !mid || !it.alts) return null;
    const A = it.alts, ref = memberRef(mid), same = function (q) { return memberRef(q) === ref; }; const ops = [];
    if (Array.isArray(A.members) && A.members.some(same)) ops.push({ path: 'items/' + id + '/alts/members', op: 'remove', value: A.members.find(same) });
    if (Array.isArray(A.unavail) && A.unavail.some(same)) ops.push({ path: 'items/' + id + '/alts/unavail', op: 'remove', value: A.unavail.find(same) });
    if (A.pref != null && same(A.pref)) ops.push({ path: 'items/' + id + '/alts/pref', op: 'drop' });
    if (it.state && it.state.userPick != null && same(it.state.userPick)) ops.push({ path: 'items/' + id + '/state/userPick', op: 'drop' });
    if (W.meta && W.meta.budget && W.items[mid] && !itemInUse(W, ref, id)) ops.push({ path: 'items/' + mid, op: 'drop' });
    return ops.length ? ops : null; }
  return null; }
