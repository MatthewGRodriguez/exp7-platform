/* Exp7 runtime bench (phase 0 of the runtime upgrade, exp7-platform 1.8.177+): measures, never guesses.
 *   node tests/bench.mjs [--reps N] [--out FILE.json]
 * Loads the lean under test into Node (lib/lean.mjs: the real circuit-wasm, jrender.wasm Core and JFEngine wasm, no DOM and
 * no GPU), turns on Exp7Perf's probes and runs three made-up flows:
 *   A. a standard Budget tap flow: on Home (ordinary fixture, 390 wide) every tap that stays on the screen, each laid out
 *      again and encoded to draw lists (JRViews.fullDL, what paint loads), then a save of a new cost through Budget's
 *      circuit (Exp7Journal.budgetChange 'NewCost': one Exp7Lang call across the JS/WASM boundary);
 *   B. a composer copy/instance layout edit (1.8.170 free boxes, 1.8.175 re-layout after edits): Home laid out in free boxes,
 *      one section box moved, laid out again and encoded;
 *   C. batch evaluation: a 1,000-step Exp7Lang score (a loop of 1,000 iterations), 1,000 alternatives scored one Exp7Lang
 *      call each (the per-call boundary cost), and one JFEngine batch of 1,000 alternatives (Exp6 kernel rows).
 * Results are wall-clock on whatever machine runs this: label them [MEAS] with the machine and runtime (Node version, CPU),
 * never as Safari or Mac results. GPU present is not reached in Node (no WebGPU): gpu.present is measured by the Chrome
 * bench (tools/bench/chrome-bench.mjs) and is CPU-side encode and submit only. Made-up data only. */
import fs from 'node:fs';
import os from 'node:os';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { homeOn, tapsOf, reachesPast } from './lib/home.mjs';
import { homeInput, HOME_STATES } from './fixtures/budget.mjs';
import { tap, HOME_CASE } from './layer3-rollback.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const REPS = +arg('--reps', 20), OUT = arg('--out', null);
const file = leanPath(), load = () => loadLean(file, { patch: exposeEntries });
const hr = () => Number(process.hrtime.bigint()) / 1e6;
function summary(a) { const s = a.slice().sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, median: q(0.5), p95: q(0.95), min: s[0], max: s[s.length - 1] }; }
const fmt = ms => ms === null || ms === undefined ? '-' : ms < 1 ? (ms * 1000).toFixed(1) + ' us' : ms.toFixed(3) + ' ms';
function probes(W) { const st = W.Exp7Perf.stats(), o = {}; Object.keys(st).forEach(k => { o[k] = { n: st[k].n, median: st[k].median, p95: st[k].p95, mean: st[k].mean }; }); return o; }

const report = { lean: file, node: process.version, cpu: os.cpus()[0].model, cores: os.cpus().length, reps: REPS, when: new Date().toISOString(), flows: {} };

/* A. Budget tap flow */
{
  const { W, h, A } = await homeOn(load, 'ordinary', HOME_CASE, 390), P = W.Exp7Perf, F = W.Exp7Fail, J = W.Exp7Journal, JV = W.JRViews;
  if (!P) throw new Error('this lean has no Exp7Perf (phase 0 probes are 1.8.177+)');
  await W.Exp7Lang.ready;
  const seen = new Set(), taps = tapsOf(h).filter(t => !reachesPast(h.route, t.act) && !seen.has(t.act) && seen.add(t.act));
  const encode = () => { const L = h.built; Object.keys(L.Ls).forEach(k => { const V = L.Ls[k]; JV.fullDL(V, L.colW, V.H).bytes(); }); };
  const cost = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } } }, joys: {}, components: { costs: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } });
  const cArgs = { Item: 'n2', Name: 'Bus pass', Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' };
  const big = () => { const a = cost(); for (let i = 0; i < 2000; i++) { a.items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14' } }; a.components.cal.items.push('item:i' + i); } return a; };
  const warm = J.budgetChange(cost(), 'NewCost', cArgs); if (warm === F.FAIL) throw new Error('budgetChange failed: ' + JSON.stringify(F.records()));
  P.enable(); P.reset();
  const flow = [], save = [], saveBig = [], perTap = [];
  for (let r = 0; r < REPS; r++) {
    const t0 = hr();
    for (const t of taps) { const snap = h.snapshot(), a = hr(); F.clear(); await tap(h, t); encode(); perTap.push(hr() - a); h.restore(snap); h.dateTarget = snap.dateTarget; h.render(); }
    const s0 = hr(); J.budgetChange(cost(), 'NewCost', cArgs); save.push(hr() - s0);
    flow.push(hr() - t0);
  }
  const lang = probes(W); P.reset();
  for (let r = 0; r < REPS; r++) { const a = big(), s0 = hr(); J.budgetChange(a, 'NewCost', cArgs); saveBig.push(hr() - s0); }
  const bigProbes = probes(W);
  /* 1.8.185 (follow-up step 1): the 2,000-item save above is refused by Budget's circuit (a board holds at most 1,000 items:
     its calendar here holds 2,001), so it times a refusal. bigOk: 2,000 items, 900 of them on the calendar, a save the circuit
     accepts. Whole: a fresh atlas each save, sent whole (every lean). Kept (1.8.185+, Exp7Journal.budgetSynced): one atlas with
     a revision, kept in circuit-wasm; each save is applied to it (BudgetFlows.applyOpsTo moves rev on by one) and reported,
     as Budget's page does; the save and the report are timed apart. Each save adds a new item, so every one is accepted. */
  const bigOk = () => { const a = cost(); for (let i = 0; i < 2000; i++) { a.items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14' } }; if (i < 900) a.components.cal.items.push('item:i' + i); } return a; };
  const nArgs = i => Object.assign({}, cArgs, { Item: 'k' + i, Name: 'Bus pass ' + i });
  const okWhole = [], okKept = [], okSync = [];
  P.reset();
  for (let r = 0; r < REPS; r++) { const a = bigOk(), s0 = hr(), m = J.budgetChange(a, 'NewCost', nArgs(r)); okWhole.push(hr() - s0); if (m === F.FAIL) throw new Error('the accepted 2,000-item save failed: ' + JSON.stringify(F.records().slice(-2))); }
  const okWholeProbes = probes(W);
  let okKeptProbes = null;
  if (typeof J.budgetSynced === 'function') {
    const a = bigOk(); a.rev = 1;
    const paths = ops => [...new Set(ops.map(o => o.path.split('/').slice(0, 2).join('/')))];
    const first = J.budgetChange(a, 'NewCost', nArgs(10000)); W.BudgetFlows.applyOpsTo(a, first); J.budgetSynced(a, paths(first));
    P.reset();
    for (let r = 0; r < REPS; r++) {
      const s0 = hr(), m = J.budgetChange(a, 'NewCost', nArgs(10001 + r)); okKept.push(hr() - s0);
      if (m === F.FAIL) throw new Error('a kept 2,000-item save failed: ' + JSON.stringify(F.records().slice(-2)));
      W.BudgetFlows.applyOpsTo(a, m);
      const s1 = hr(), ok = J.budgetSynced(a, paths(m)); okSync.push(hr() - s1);
      if (!ok) throw new Error('a kept save was not taken by budgetSynced');
    }
    okKeptProbes = probes(W);
    const st = J.budgetKeptStats(); if (st.sends !== 1 || st.outOfStep !== 0) throw new Error('the kept atlas was sent ' + st.sends + ' times, ' + st.outOfStep + ' out of step');
  }
  /* what the wasm time of a save is made of: Budget's circuit parsed and checked alone (the check op), every call */
  const built = JSON.parse(W.document.getElementById('builtin-apps').textContent), apps = W.Exp7AtlasApps.load({ builtIn: built.apps, atlas: [] });
  if (apps === F.FAIL) throw new Error('built-in apps did not load: ' + JSON.stringify(F.records()));
  const bc = apps.apps.budget.circuit, checkOnly = [];
  P.reset(); for (let r = 0; r < REPS; r++) { const s0 = hr(); if (W.Exp7Lang.check(bc.src, [], bc.owns, bc.listed) === F.FAIL) throw new Error('check failed'); checkOnly.push(hr() - s0); }
  const checkProbes = probes(W);
  report.flows.A = { what: 'Budget Home, ' + taps.length + ' taps that stay on the screen (each tap + re-layout + draw lists), then one NewCost save through Budget\'s circuit',
    taps: taps.length, flow: summary(flow), perTap: summary(perTap), save: summary(save), saveWith2000Items: summary(saveBig), save2000Whole: summary(okWhole), save2000Kept: okKept.length ? summary(okKept) : null, save2000KeptSync: okSync.length ? summary(okSync) : null, probes2000Whole: okWholeProbes, probes2000Kept: okKeptProbes, checkOnly: summary(checkOnly), circuitBytes: bc.src.length, probes: lang, probesBigSave: bigProbes, probesCheckOnly: checkProbes };
  P.disable();
}

/* B. composer copy/instance layout edit in free boxes */
{
  const { W, A, M } = await homeOn(load, 'ordinary', HOME_CASE, 390), P = W.Exp7Perf, F = W.Exp7Fail, J = W.Exp7Journal, JV = W.JRViews;
  const at = sections => J.homeLayout(Object.assign(homeInput(W, A, M, 390), sections === undefined ? {} : { sections }));
  const col = at(); if (col === F.FAIL) throw new Error('Home did not lay out: ' + JSON.stringify(F.records()));
  const boxes = {}; Object.keys(col.positions).forEach((k, n) => { const q = col.positions[k]; boxes[k] = { box: { x: q[0], y: q[1], w: q[2], h: q[3], turn: 0 }, depth: n + 1 }; });
  const moved = Object.keys(boxes).filter(k => k !== 'page')[0];
  P.enable(); P.reset(); const edit = [];
  for (let r = 0; r < REPS; r++) {
    boxes[moved].box.x = (r % 2) ? 10 : 0; F.clear();
    const t0 = hr(), L = at(boxes); if (L === F.FAIL) throw new Error('free boxes failed: ' + JSON.stringify(F.records()));
    Object.keys(L.Ls).forEach(k => { const V = L.Ls[k]; JV.fullDL(V, L.colW, V.H).bytes(); });
    edit.push(hr() - t0);
  }
  report.flows.B = { what: 'Home in free boxes: move section ' + moved + ' by 10 px, lay Home out again and encode every view (what the composer preview and an instance re-mount do)', edit: summary(edit), probes: probes(W) };
  P.disable();
}

/* C. batch evaluation */
{
  const W = await load(), P = W.Exp7Perf, F = W.Exp7Fail, L = W.Exp7Lang; await L.ready;
  const steps = L.load('bench', 'atlas := struct{w:[string]float}\nSteps(N:int)<computes>:int =\n  var S:int = 0\n  for (I := 1..N):\n    set S = S + I\n  S\nPick(A:float, B:float, C:float)<computes>:float = A * 0.5 + B * 0.3 + C * 0.2\n', [], [], []);
  if (steps === F.FAIL || steps.invalid.length) throw new Error('bench circuit did not load: ' + JSON.stringify(steps.invalid || F.records()));
  const atlas = { w: { a: 1 } };
  const v = L.score(steps, 'Steps', { N: 1000 }, atlas); if (v !== 500500) throw new Error('Steps gave ' + JSON.stringify(v));
  P.enable(); P.reset(); const one = [], alts = [], jf = [];
  for (let r = 0; r < REPS; r++) { const t0 = hr(); L.score(steps, 'Steps', { N: 1000 }, atlas); one.push(hr() - t0); }
  const stepProbes = probes(W); P.reset();
  for (let r = 0; r < Math.max(3, REPS >> 2); r++) { const t0 = hr(); for (let i = 0; i < 1000; i++) L.score(steps, 'Pick', { A: i, B: i * 2, C: 1000 - i }, atlas); alts.push(hr() - t0); }
  const altProbes = probes(W); P.reset();
  const rows = []; for (let i = 0; i < 1000; i++) rows.push({ x: (i % 97) / 97, y: (i % 89) / 89, xMax: 1, yMax: 1 });
  for (let r = 0; r < REPS; r++) { const t0 = hr(); W.Exp7Rank.jfactorRows(rows); jf.push(hr() - t0); }
  report.flows.C = { what: 'batch evaluation', steps1000: { what: 'one Exp7Lang score of a 1,000-iteration loop', ...summary(one), probes: stepProbes },
    alternatives1000: { what: '1,000 alternatives, one Exp7Lang score call each (whole batch)', ...summary(alts), probes: altProbes },
    jfengine1000: { what: 'one JFEngine batch of 1,000 alternatives through Exp7Rank.jfactorRows', ...summary(jf), backend: W.Exp7Rank.stats.backend, probes: probes(W) } };
  P.disable();
}

const line = (name, s) => console.log('  ' + name.padEnd(58) + ' median ' + fmt(s.median).padStart(11) + '   p95 ' + fmt(s.p95).padStart(11) + '   n ' + s.n);
console.log('Exp7 bench [MEAS] ' + report.cpu + ' x' + report.cores + ', Node ' + report.node + ', lean ' + file);
console.log('A. ' + report.flows.A.what); line('whole flow', report.flows.A.flow); line('one tap (tap + layout + draw lists)', report.flows.A.perTap); line('save NewCost (Exp7Lang, small atlas)', report.flows.A.save); line('save NewCost (2,000-item atlas, refused: calendar past 1,000)', report.flows.A.saveWith2000Items); line('save NewCost (2,000 items, accepted), atlas sent whole', report.flows.A.save2000Whole); if (report.flows.A.save2000Kept) { line('save NewCost (2,000 items, accepted), atlas kept', report.flows.A.save2000Kept); line('  its report to the kept atlas (budgetSynced)', report.flows.A.save2000KeptSync); } line('Budget circuit parse + check only (' + report.flows.A.circuitBytes + ' B)', report.flows.A.checkOnly);
Object.keys(report.flows.A.probes).forEach(k => line('  probe ' + k, report.flows.A.probes[k]));
Object.keys(report.flows.A.probesBigSave).forEach(k => line('  probe (2,000 items) ' + k, report.flows.A.probesBigSave[k]));
console.log('B. ' + report.flows.B.what); line('edit', report.flows.B.edit); Object.keys(report.flows.B.probes).forEach(k => line('  probe ' + k, report.flows.B.probes[k]));
console.log('C. batch evaluation'); ['steps1000', 'alternatives1000', 'jfengine1000'].forEach(k => { const s = report.flows.C[k]; line(s.what, s); Object.keys(s.probes).forEach(p => line('  probe ' + p, s.probes[p])); });
if (OUT) { fs.writeFileSync(OUT, JSON.stringify(report, null, 1)); console.log('written ' + OUT); }
