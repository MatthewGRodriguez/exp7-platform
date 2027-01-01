/* Layer keep (exp7-platform 1.8.185, follow-up step 1: a kept atlas, patched instead of re-sent).
 * - a test circuit with two handlers per event (a <decides> handler that fails part-way and rolls back, a map entry that doesn't
 *   fit its type, SHAPE): Exp7Lang.keep(c, atlas).fire / propose / score answer exactly as fire / propose / score with the whole
 *   atlas, on a twin atlas: the same counts, the same records, the same atlas after, and the kept copy equal to the host's;
 * - Budget's real circuit: 30 saves (NewCost, NewAsset) on a 2,000-item atlas with a revision, each applied and reported
 *   (Exp7Journal.budgetSynced), give exactly the ops the whole-atlas path gives, with the atlas sent whole once; a refused save
 *   is refused alike; a change that was not reported (the revision moved) sends the atlas whole again; a report whose revision
 *   did not move by one is not taken; an atlas with no revision is sent whole every time;
 * - a K.fire inside a context of the host's own applies its ops to both atlases only when that context commits;
 * - a patch the kept copy can't apply is recorded (circuit:keep:NAME) and the atlas goes whole on the next call; resident()
 *   taking the handle's atlas, and the handle going (70 circuits, at most 64 kept), send it whole again, with the same answers.
 * Made-up data only. */
import { Checks } from './lib/check.mjs';

export async function layerKeep(load) {
  const C = Checks('keep'), W = await load(), F = W.Exp7Fail, L = W.Exp7Lang, J = W.Exp7Journal;
  await L.ready;
  C.ok('the lean is 1.8.185+ and has Exp7Lang.keep and Exp7Journal.budgetSynced', /SHELL_VERSION="1\.8\.(18[5-9]|19\d|2\d\d)"/.test(W.__blocks.map(b => b.code).join('\n')) && typeof L.keep === 'function' && typeof J.budgetSynced === 'function');
  const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
  const SRC = 'item := struct{name:string, amount:int}\natlas := struct{items:[string]item, total:int, log:[]string}\n' +
    'Add(K:string, N:int)<transacts><decides>:void =\n  set Atlas.total += N\n  set Atlas.log += array{K}\n  N > 0\n  set Atlas.items[K] = item{name := K, amount := N}\n' +
    'Bump(K:string, N:int)<transacts><decides>:void =\n  set Atlas.items[K].amount += N\n' +
    'Total()<reads><decides>:int = Atlas.total\nAmount(K:string)<reads><decides>:int = Atlas.items[K].amount\n' +
    'E.Subscribe(Add)\nE.Subscribe(Bump)\n';
  F.clear();
  const c = L.load('keeptest', SRC, [], ['items', 'total', 'log'], []);
  C.ok('the test circuit loads whole', c !== F.FAIL && c.invalid.length === 0, c === F.FAIL ? JSON.stringify(F.records()) : JSON.stringify(c.invalid));
  if (c === F.FAIL) return C;
  const start = () => ({ items: { odd: { name: 'not an item' }, b: { name: 'b', amount: 1 } }, total: 0, log: [] });
  const P = start(), A = start(), K = L.keep(c, A);
  const steps = [['a', 5], ['z', -1], ['odd', 2], ['b', 3], ['y', 0], ['c', 7], ['b', -4], ['odd', 1], ['c', 2], ['a', 1]];
  let fires = 0, sameAll = true, why = '';
  const kinds = { rolled: 0, shape: 0 };
  steps.forEach(([k, n]) => {
    F.clear(); const p = L.fire(c, 'E', { K: k, N: n }, P, L.apply(P)), rp = recs();
    F.clear(); const q = K.fire('E', { K: k, N: n }), rq = recs();
    fires++;
    if (rp.some(x => /FALSE/.test(x))) kinds.rolled++; /* Add got past its total and log, then N > 0 failed */
    if (rp.some(x => /SHAPE/.test(x))) kinds.shape++;
    const ok = JSON.stringify(p) === JSON.stringify(q) && rp.join('\n') === rq.join('\n') && JSON.stringify(P) === JSON.stringify(A) && K.check() === true;
    if (!ok && sameAll) why = k + ',' + n + ': ' + JSON.stringify({ p, q, rp, rq, P, A });
    sameAll = sameAll && ok;
  });
  C.ok(fires + ' fires on the kept atlas answer as the whole-atlas fires: counts, records, the atlas after, the kept copy equal', sameAll, why);
  C.ok('they include <decides> handlers that failed part-way and rolled back (' + kinds.rolled + ') and map entries that do not fit (SHAPE, ' + kinds.shape + '), each failing alone', kinds.rolled >= 2 && kinds.shape >= 1);
  C.ok('the rolled-back handlers left nothing: total and log hold only the handlers that worked', A.total === P.total && A.log.join() === P.log.join() && A.log.indexOf('z') < 0 && A.log.indexOf('y') < 0, JSON.stringify(A));
  C.ok('the entry that does not fit is left as it was (no write over it)', JSON.stringify(A.items.odd) === '{"name":"not an item"}');
  F.clear(); const s1 = L.score(c, 'Amount', { K: 'c' }, P), s2 = K.score('Amount', { K: 'c' }), s3 = F.context('t', () => K.score('Amount', { K: 'odd' }), () => {}), s4 = F.context('t', () => L.score(c, 'Amount', { K: 'odd' }, P), () => {});
  C.ok('K.score answers as score: a value, and a SHAPE read that fails alike', s1 === s2 && s1 === 9 && s3 === F.FAIL && s4 === F.FAIL, JSON.stringify([s1, s2, recs()]));
  const pp = L.propose(c, 'E', { K: 'b', N: 2 }, P), kp = K.propose('E', { K: 'b', N: 2 });
  C.ok('K.propose gives the same ops as propose and changes neither atlas', JSON.stringify(pp) === JSON.stringify(kp) && JSON.stringify(P) === JSON.stringify(A) && K.check() === true);
  C.ok('the atlas went whole once; every other call sent only its event', K.stats().sends === 1 && K.stats().calls === fires + 3, JSON.stringify(K.stats()));

  /* a fire inside a context of the host's own: its ops apply (to both) only when that context commits */
  F.clear(); const before = JSON.stringify(A);
  F.context('outer', () => { K.fire('E', { K: 'q', N: 4 }); return F.with('CIRCUIT_FAILED', { detail: 'the outer step refuses' }); }, () => {});
  C.ok('a K.fire inside an outer context that fails changes neither the host atlas nor the kept copy', JSON.stringify(A) === before && K.check() === true);
  F.context('outer', () => { K.fire('E', { K: 'q', N: 4 }); return true; }, () => {});
  C.ok('... and inside one that works, both take its ops when it commits', A.items.q !== undefined && A.items.q.amount === 4 && K.check() === true, JSON.stringify(A));
  L.fire(c, 'E', { K: 'q', N: 4 }, P, L.apply(P));

  /* out of step, and the handle taken */
  F.clear(); A.total = 100; K.patch([{ op: 'delta', path: 'log', value: 1 }]);
  C.ok('a patch the kept copy can not apply is recorded (circuit:keep:keeptest) and the atlas goes whole on the next call', F.records().length === 1 && F.records()[0].context === 'circuit:keep:keeptest' && !K.kept(), JSON.stringify(F.records()));
  P.total = 100; const t1 = K.score('Total', {}), t2 = L.score(c, 'Total', {}, P);
  C.ok('... and it does: the next score sees the host\'s atlas (' + t1 + ')', t1 === 100 && t2 === 100 && K.stats().sends === 2 && K.check() === true);
  A.total = 5; P.total = 5; K.put(['total']);
  C.ok('K.put sends a value the host changed its own way', K.score('Total', {}) === 5 && K.stats().sends === 2 && K.check() === true);
  L.resident(c, { items: {}, total: -1, log: [] });
  C.ok('resident() taking the handle\'s atlas sends the kept atlas whole on the next call', K.score('Total', {}) === 5 && K.stats().sends === 3);
  const many = []; for (let i = 0; i < 70; i++) many.push(L.load('kk' + i, 'One()<computes>:int = ' + i + '\n', [], [], []));
  many.forEach(m => L.score(m, 'One', {}, {}));
  C.ok('the handle going (70 circuits; at most 64 kept) opens the circuit again and sends the atlas whole, same answer', K.score('Total', {}) === 5 && K.stats().sends === 4 && K.check() === true, JSON.stringify(K.stats()));
  const B2 = start(); K.reset(B2);
  C.ok('reset(another atlas): the next call sends that one', K.score('Total', {}) === 0 && K.stats().sends === 5 && K.atlas() === B2);

  /* Budget's real circuit through Exp7Journal */
  const cost = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } } }, joys: {}, components: { costs: { items: [] }, assets: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs', asset: 'assets' } } });
  const big = () => { const a = cost(); for (let i = 0; i < 2000; i++) { a.items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14' } }; if (i < 900) a.components.cal.items.push('item:i' + i); } return a; };
  const cArgs = i => ({ Item: 'n' + i, Name: 'Bus pass ' + i, Amount: 3.5 + i, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' });
  const aArgs = i => ({ Item: 'a' + i, Name: 'Savings ' + i, Kind: 'cash', Amount: 100 + i, When: '2026-11-14' });
  const paths = ops => [...new Set(ops.map(o => o.path.split('/').slice(0, 2).join('/')))];
  const BA = big(), BB = big(); BA.rev = 1;
  const s0 = J.budgetKeptStats() ? J.budgetKeptStats().sends : 0;
  let bsame = 0, bwhy = '', synced = 0, checked = 0;
  for (let i = 0; i < 30; i++) {
    const ev = i % 3 === 2 ? 'NewAsset' : 'NewCost', args = ev === 'NewAsset' ? aArgs(i) : cArgs(i);
    F.clear(); const ka = J.budgetChange(BA, ev, args), ra = recs();
    F.clear(); const kb = J.budgetChange(BB, ev, args), rb = recs();
    if (JSON.stringify(ka) === JSON.stringify(kb) && ra.join() === rb.join() && ka !== F.FAIL) bsame++; else if (!bwhy) bwhy = ev + ' ' + i + ': ' + JSON.stringify([ka, kb, ra, rb]).slice(0, 600);
    if (ka === F.FAIL || kb === F.FAIL) continue;
    W.BudgetFlows.applyOpsTo(BA, ka); W.BudgetFlows.applyOpsTo(BB, kb); delete BB.rev;
    if (J.budgetSynced(BA, paths(ka))) synced++;
    if (J.budgetKeptCheck() === true) checked++;
  }
  C.ok('Budget: 30 saves (NewCost, NewAsset) on a kept 2,000-item atlas give exactly the whole-atlas ops and records', bsame === 30, bwhy);
  C.ok('each save was reported and taken, and after each the kept copy equals the host\'s atlas', synced === 30 && checked === 30, synced + ' synced, ' + checked + ' checked');
  C.ok('the atlas went whole once for the 30 saves', J.budgetKeptStats().sends - s0 === 1, JSON.stringify(J.budgetKeptStats()));
  const full = big(); for (let i = 0; i < 200; i++) full.components.cal.items.push('item:x' + i);
  for (let i = 0; i < 200; i++) full.items['x' + i] = { name: 'x', values: { amount: 1 } };
  full.rev = 7; const fullB = JSON.parse(JSON.stringify(full)); delete fullB.rev;
  F.clear(); const fa = J.budgetChange(full, 'NewCost', cArgs(99)), rfa = recs(); F.clear(); const fb = J.budgetChange(fullB, 'NewCost', cArgs(99)), rfb = recs();
  C.ok('a save Budget refuses (its calendar past 1,000) is refused alike on a kept atlas, with the same records', fa === F.FAIL && fb === F.FAIL && rfa.join('\n') === rfb.join('\n'), JSON.stringify([rfa, rfb]));
  const s1b = J.budgetKeptStats().sends;
  BA.items.i5.name = 'Changed in place'; BA.rev++;
  F.clear(); const ua = J.budgetChange(BA, 'NewCost', cArgs(500)); BB.items.i5.name = 'Changed in place'; const ub = J.budgetChange(BB, 'NewCost', cArgs(500));
  C.ok('a change that was not reported (the revision moved) sends the atlas whole again, same ops', JSON.stringify(ua) === JSON.stringify(ub) && J.budgetKeptStats().sends === s1b + 1 && J.budgetKeptCheck() === true);
  W.BudgetFlows.applyOpsTo(BA, ua); BA.rev++;
  C.ok('a report whose revision moved by more than one is not taken (the next save sends the atlas whole)', J.budgetSynced(BA, paths(ua)) === false);
  const s2b = J.budgetKeptStats().sends, NR = big();
  J.budgetChange(NR, 'NewCost', cArgs(600)); J.budgetChange(NR, 'NewCost', cArgs(601));
  C.ok('an atlas with no revision is sent whole every time, as before (the kept one is not touched)', J.budgetKeptStats().sends === s2b);
  /* [OPEN] the contract: every change to an atlas with a revision moves it (the store's saves do, BudgetFlows.applyOpsTo does). A change
     made in place without moving it is not in the kept copy until the revision moves; budgetKeptCheck() (a debugging read-back) shows it. */
  const RV = big(); RV.rev = 1; J.budgetChange(RV, 'NewCost', cArgs(700)); RV.items.i7.name = 'In place, no revision';
  F.clear(); const stale = F.context('test.keep.stale', () => J.budgetKeptCheck(), () => {}), staleRec = recs().join('\n'); RV.rev++; J.budgetChange(RV, 'NewCost', cArgs(701));
  C.ok('[OPEN] a change made in place without moving the revision is not in the kept copy (budgetKeptCheck() fails: CIRCUIT_FAILED, the kept atlas differs from the host\'s); once the revision moves the atlas is sent whole again (true)', stale === F.FAIL && /differs from the host/.test(staleRec) && J.budgetKeptCheck() === true, JSON.stringify([stale, staleRec]));
  return C;
}
