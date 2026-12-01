/* Budget's board saves as Exp7 1.8.153 made them, before they moved into Budget's circuit (1.8.154, phase B14): a
 * rename, Remove on a board, the debt an expense pays (and none), a new resource and a resource taken away, as
 * oldBoardOps(V, action, extra): the ops the board saved (null when it saved none). Kept here only to compare the
 * circuit's changes with them, put through syncCalPlanOps as submitViews saved them; layer-lang puts it into the views
 * host's scope of the lean it loads. */
function oldBoardOps(V, a, x) { const W = hostRd(activeAtlas(V)); let m;
  if ((m = /^rename:(.+)$/.exec(a))) { const id = m[1], it = W.items[id], name = String(x).replace(/\s+/g, ' ').trim();
    if (!it || !name || name === it.name) return null; return [{ path: 'items/' + id + '/name', op: 'set', value: name }]; }
  if ((m = /^brd:remove:(.+)$/.exec(a))) { const id = m[1], bid = boardCompId(V), ref = 'item:' + id;
    const ops = [{ path: 'components/' + bid + '/items', op: 'remove', value: ref }];
    ops.push({ path: 'items/' + id, op: 'drop' });
    catMembers(W.items[id]).forEach(function (mm) { if (mm !== ref && W.items[mm.slice(5)] && !itemInUse(W, mm, id)) ops.push({ path: 'items/' + mm.slice(5), op: 'drop' }); });
    Object.keys(W.items).forEach(function (oid) { const v = hostRd(W.items[oid].values); if (hostStr(v.payTo).replace(/^item:/, '') === id) ops.push({ path: 'items/' + oid + '/values/payTo', op: 'set', value: '' }); });
    return ops; }
  if ((m = /^brd:payto:(.+)$/.exec(a))) { const pair = m[1].split('/'), id = pair[0], did = pair[1], it = W.items[id]; if (!it || !did) return null;
    const has = it.values && it.values.payTo != null; return [{ path: 'items/' + id + '/values/payTo', op: has ? 'set' : 'add', value: 'item:' + did }]; }
  if ((m = /^brd:payclear:(.+)$/.exec(a))) { const id = m[1], it = W.items[id]; if (!it) return null;
    const has = it.values && it.values.payTo != null; return has ? [{ path: 'items/' + id + '/values/payTo', op: 'set', value: '' }] : []; }
  if (a === 'res:add') { const F = x, name = hostStr(F.name).trim(); if (!name) return null; const id = uniqItemId(name, V);
    const vals = { kind: 'resource' }, unit = hostStr(F.unit).trim(), stock = hostNum(F.stock); if (unit) vals.unit = unit; if (stock !== null) vals.stock = stock;
    const ops = [{ path: 'items/' + id, op: 'add', value: mkItemRecord(id, name, { values: vals }) }];
    if (!W.components.resources) ops.push({ path: 'components/resources', op: 'add', value: { id: 'resources', name: 'Resources', view: { layout: 'board', title: 'Resources', item: { show: [] }, states: {} }, items: ['item:' + id], blueprints: [], state: {}, sub: [] } });
    else ops.push({ path: 'components/resources/items', op: 'add', value: 'item:' + id });
    return ops; }
  if ((m = /^res:remove:(.+)$/.exec(a))) { const id = m[1]; if (!id || !W.items[id]) return null; const ref = 'item:' + id;
    const ops = [{ path: 'components/resources/items', op: 'remove', value: ref }];
    Object.keys(W.items).forEach(function (oid) { if (oid === id) return; const uses = W.items[oid] && W.items[oid].values && W.items[oid].values.uses; if (Array.isArray(uses) && uses.some(function (q) { return memberRef(q) === ref; })) ops.push({ path: 'items/' + oid + '/values/uses', op: 'remove', value: ref }); });
    ops.push({ path: 'items/' + id, op: 'drop' }); return ops; }
  return null; }
