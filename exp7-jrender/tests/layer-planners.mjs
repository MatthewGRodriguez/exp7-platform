/* Layer planners (exp7-platform 1.8.217): the planning built-ins and the undo log, through the lean's
 * circuit-wasm.
 * - RunPlan is exp6's planner (FastBest): 400 made-up random plans give the same amounts, the same counts and the same
 *   failures as JFactor_exp6.js (JRender/scheduler_v19/provenance). exp6 remembers amounts by a 32-bit fingerprint, which two
 *   different amounts can share; here exp6 remembers the amounts themselves, as RunPlan does. No act is from and to one
 *   stock: exp6 overdraws there, and RunPlan refuses it.
 * - FindSchedule on scheduler_v20's twelve datasets: v20's own checker passes every schedule, it is no worse on the first
 *   count than the hybrid's own 2 second answer (JRender/scheduler_v20), and the same seed gives the same schedule.
 * - a press that changes 8 times the values takes nowhere near 64 times as long (it did before 1.8.217).
 * Made-up data only. */
import fs from 'node:fs';
import vm from 'node:vm';
import { Checks } from './lib/check.mjs';
import { validate } from '../../JRender/scheduler_v20/neutral.mjs';

const REPO = new URL('../../', import.meta.url), read = p => fs.readFileSync(new URL(p, REPO), 'utf8');
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const PLAN = `stock := struct{name:string, start:float, down:logic}
act := struct{name:string, by:string, scale:float, from:string, to:string, x:float, y:float, after:?string}
step := struct{act:?act, run:?string}
layer := struct{name:string, atomic:logic, repeat:int, steps:[]step}
result := struct{held:[string]float, ran:[string]int}
Go(Stocks:[]stock, Layers:[]layer, Root:string)<computes><decides>:result =
  R := RunPlan[Stocks, Layers, Root]
  result{held := R(0), ran := R(1)}
`;
const SCHED = `need := struct{of:string, choices:[]int}
choice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}
window := struct{from:int, to:int}
place := struct{choice:int, start:int}
job := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}
spot := struct{choice:int, start:int}
Go(Jobs:[string]job, Free:[string][]int, Seed:int, Changes:int)<computes><decides>:[]spot =
  R := FindSchedule[Jobs, Free, Seed, Changes]
  for (K : Keys(Jobs), P := R[K]) { spot{choice := P(0), start := P(1)} }
`;

/* ---------- exp6 ---------- */
function exp6() {
  const src = read('JRender/scheduler_v19/provenance/JFactor_exp6.original.js'), exact = src.replace('var fp = jfFingerprint(child, stocks);', "var fp = Array.prototype.join.call(stocks, ',');");
  if (exact === src) return null;
  const c = vm.createContext({ console: { warn() {}, log() {}, error() {} }, crypto: globalThis.crypto, performance, setTimeout, WebAssembly, TextDecoder, TextEncoder, atob, navigator: {} });
  return vm.runInContext(exact + '\n;({ JBlueprint, direct: JDirect, indirect: JIndirect, neutral: JNeutral })', c);
}
function viaExp6(E, p) {
  const b = E.JBlueprint.create(), seen = new Set(), by = a => a.scale ? a.by + '@' + a.scale : a.by;
  for (const s of p.Stocks) b.resource(s.name, { kind: 'joy', start: s.start, polarity: s.down ? '-' : '+' });
  for (const l of p.Layers) for (const { act: a } of l.steps) if (a && a.scale && !seen.has(by(a))) { seen.add(by(a)); b.methodFrom(by(a), E[a.by], a.scale); }
  for (const l of p.Layers) {
    b.layer(l.name, { atomic: l.atomic });
    for (const s of l.steps) if (s.act) { const a = s.act; b.do(a.name, { method: by(a), from: a.from, to: a.to, x: a.x, y: a.y, ...(a.after !== undefined ? { after: a.after } : {}) }); } else b.include(s.run);
    b.repeat(l.repeat);
  }
  const bp = b.build(p.Root); if (!bp._useFastBest) return null;
  bp.run({ sequenceMode: 'counts' }); const r = bp._lastFastRun;
  return { ok: r.ok, held: Object.fromEntries(p.Stocks.map((s, i) => [s.name, r.stocks[i]])), ran: r.counts };
}
function randomPlan(r) {
  const ri = n => r() * n | 0, pick = a => a[ri(a.length)], nS = 2 + ri(6), nL = 1 + ri(5), layers = []; let id = 0;
  const stocks = [...Array(nS)].map((_, i) => ({ name: 's' + i, start: pick([0, 0, 1, 5, 20, 100, 1000, 8000]), down: r() < .2 }));
  for (let l = 0; l < nL; l++) {
    const steps = [], names = [];
    for (let i = 0, n = 1 + ri(7); i < n; i++) {
      if (l > 0 && r() < (l === nL - 1 && i === 0 ? .8 : .3)) { steps.push({ run: 'L' + ri(l) }); continue; }
      const f = ri(nS), a = { name: 'a' + id++, by: pick(['direct', 'indirect', 'neutral']), scale: pick([0, 2, 2, 1]), from: 's' + f, to: 's' + (f + 1 + ri(nS - 1)) % nS, x: pick([1, 1, 2, 5, -1, -3, 0, 10, 0.5]), y: pick([-1, -1, -2, -5, 1, 3, 0, -10, -45, 0.25]) };
      if (names.length && r() < .5) a.after = pick(names);
      names.push(a.name); steps.push({ act: a });
    }
    layers.push({ name: 'L' + l, atomic: r() < .5, repeat: pick([1, 1, 2, 3, 7, 24]), steps });
  }
  return { Stocks: stocks, Layers: layers, Root: 'L' + (nL - 1) };
}
const flat = o => JSON.stringify(Object.entries(o).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => [k, v === 0 ? 0 : v]));

/* ---------- scheduler_v20's models as FindSchedule's jobs: times in slots, options best first ---------- */
function asJobs(m) {
  const st = m.step * 60000, h = m.horizon[0], n = (m.horizon[1] - h) / st, at = t => (t - h) / st, by = new Map(m.tasks.map(t => [t.id, t])), order = {};
  for (const t of m.tasks) { const off = i => t.pref && t.options[i].ref !== t.pref ? 1 : 0; order[t.id] = t.options.map((_, i) => i).sort((a, b) => t.options[a].rank - t.options[b].rank || off(a) - off(b)); }
  const need = x => { const [ref, key] = x.split('#'), of = ref.replace(/^item:/, ''); return { of, choices: order[of].flatMap((i, k) => !key || by.get(of).options[i].key.startsWith(key) ? [k] : []) }; };
  const Jobs = {}, Free = {};
  for (const t of m.tasks) {
    const nth = ref => order[t.id].findIndex(i => t.options[i].ref === ref), own = (t.needs || []).map(need), pin = t.pin && t.pin.enabled ? t.pin : null;
    Jobs[t.id] = {
      choices: order[t.id].map(i => { const o = t.options[i]; return { rank: o.rank, miss: t.pref && o.ref !== t.pref ? 1 : 0, length: o.duration / m.step, uses: o.resources, needs: [...own, ...(o.needs || []).map(need)] }; }),
      after: [...new Set([...(t.predecessor ? [t.predecessor] : []), ...own.map(q => q.of)])],
      windows: t.windows.map(([a, b]) => ({ from: Math.max(0, at(a)), to: Math.min(n, at(b), t.deadline != null ? at(t.deadline) : n) })).filter(w => w.to > w.from),
      ...(t.userPick ? { only: nth(t.userPick) } : pin && pin.ref ? { only: nth(pin.ref) } : {}), ...(pin ? { pin: at(pin.start) } : {}),
      ...(t.previous ? { was: { choice: nth(t.previous.ref), start: at(t.previous.start) } } : {}) };
  }
  for (const [k, r] of Object.entries(m.resources)) { const a = Array(n).fill(0); for (const [lo, hi] of r.availability) for (let i = Math.max(0, at(lo)); i < Math.min(n, at(hi)); i++) a[i] = r.capacity; Free[k] = a; }
  const back = spots => Object.fromEntries(m.tasks.map((t, i) => { const o = t.options[order[t.id][spots[i].choice]], start = h + spots[i].start * st; return [t.id, { id: t.id, ref: o.ref, start, end: start + o.duration * 60000, resources: o.resources }]; }));
  return { Jobs, Free, back };
}
/* the first count (ranks given up) of the hybrid's own answer to each after 2 seconds, measured 2026-12-22 */
const V20 = { generated24: 6, generated48: 10, 'generated24-replan': 7, 'generated48-replan': 10, 'heldout-30-202611071': 14, 'heldout-60-202611072': 24 };

export async function layerPlanners(load) {
  const C = new Checks('planners'), W = await load(), L = W.Exp7Lang, F = W.Exp7Fail;
  C.ok('Exp7Lang starts, still language 15 (the planners are an addition: apps saved before load the same)', (await L.ready) === true && L.version() === 15);

  const plan = L.load('planner-plan', PLAN, [], [], []), E = exp6();
  C.ok('RunPlan loads', plan !== F.FAIL && plan.invalid.length === 0, JSON.stringify(plan.invalid));
  C.ok('exp6 (JFactor_exp6.js) is here to compare with', !!E);
  const r = rng(16), bad = []; let done = 0, failed = 0;
  for (let i = 0; i < 400; i++) {
    const p = randomPlan(r), a = viaExp6(E, p); if (!a) continue;
    F.clear(); const b = L.score(plan, 'Go', p, {}), why = b === F.FAIL ? JSON.stringify(F.records().slice(-1)[0]) : '';
    if (/LIMIT/.test(why)) continue;
    done++; if (!a.ok) failed++;
    if (a.ok !== (b !== F.FAIL) || a.ok && (flat(a.held) !== flat(b.held) || flat(a.ran) !== flat(b.ran))) bad.push(i);
  }
  F.clear();
  C.ok('RunPlan gives exp6\'s amounts and counts, and fails where it fails, on ' + done + ' random plans (' + failed + ' of them can\'t be done)', bad.length === 0 && done > 380 && failed > 50 && done - failed > 100, 'differ: ' + bad.slice(0, 5).join(', '));

  const sched = L.load('planner-sched', SCHED, [], [], []), sets = JSON.parse(read('JRender/scheduler_v20/datasets.json'));
  C.ok('FindSchedule loads', sched !== F.FAIL && sched.invalid.length === 0, JSON.stringify(sched.invalid));
  sets.forEach(m => {
    const q = asJobs(m), go = () => L.score(sched, 'Go', { Jobs: q.Jobs, Free: q.Free, Seed: 1, Changes: 40000 }, {}), a = go(), b = go();
    if (a === F.FAIL) { C.ok(m.id + ': a schedule', false, JSON.stringify(F.records().slice(-1))); return; }
    const v = validate(m, q.back(a));
    C.ok(m.id + ': v20\'s checker passes the schedule' + (V20[m.id] === undefined ? '' : ', and it gives up no more rank than v20\'s ' + V20[m.id]) + ' (' + v.objective.join(', ') + ')', v.valid && (V20[m.id] === undefined || v.objective[0] <= V20[m.id]), v.errors.slice(0, 2).join('; '));
    C.ok(m.id + ': the same seed gives the same schedule', JSON.stringify(a) === JSON.stringify(b));
  });

  const press = L.load('planner-press', 'cell := struct{n:int}\natlas := struct{cells:[string]cell}\nAll()<transacts><decides>:void =\n  for (K -> V : Atlas.cells) { if (set Atlas.cells[K].n = V.n + 1) {} }\nPress.Subscribe(All)\n', [], ['cells'], []);
  C.ok('the press loads', press !== F.FAIL && press.invalid.length === 0, JSON.stringify(press.invalid));
  const time = n => { const cells = Object.fromEntries([...Array(n)].map((_, i) => ['c' + i, { n: i }])); let best = Infinity, ops = 0; for (let k = 0; k < 7; k++) { const t = performance.now(), o = L.propose(press, 'Press', {}, { cells }); best = Math.min(best, performance.now() - t); ops = o === F.FAIL ? -1 : o.ops.length; } return { best, ops }; };
  const few = time(200), many = time(1600);
  C.ok('a press that changes 1,600 values changes them all, in less than 30 times a press that changes 200', few.ops === 200 && many.ops === 1600 && many.best < 30 * few.best, few.ops + ' in ' + few.best.toFixed(2) + ' ms, ' + many.ops + ' in ' + many.best.toFixed(2) + ' ms');
  return C;
}
