/* Layer exec (exp7-platform 1.8.182, phase 2 of the runtime upgrade: three execution tiers).
 * - Exp7Exec routes per job: events and transactions always tier 1; score batches under SMALL on tier 1, larger ones on the
 *   worker pool (tier 2) when there is one; uniform bit kernels from GPU_MIN words on JRender's GPU (tier 3) when there is one;
 * - tier 1 gives the same scores as one Exp7Lang.score call per item; a failing item is NaN and recorded alone;
 * - tier 2, here with a stand-in Worker run in its own vm context (the protocol, not a browser's threads; the Chrome check
 *   runs real Workers): same scores, the input columns are moved (Transferable: the sender's buffers are detached), item
 *   failures recorded the same; a Worker the page refuses (SecurityError, as in the null-origin data: viewer) leaves tier 2 off
 *   with the reason and the batch still runs on tier 1; a worker that breaks mid-batch is dropped and its part runs on tier 1;
 * - tier 3 work without a JRender GPU (Node) runs on tier 1 with the same answers: bit kernels against a plain reference,
 *   Life against a glider; a Life simulation attached to a renderer steps once per prepass call and detaches;
 * - JRender's present() calls Renderer.prepass(encoder) before beginRenderPass (shared frame encoder).
 * Made-up data only. */
import vm from 'node:vm';
import { Checks } from './lib/check.mjs';

const SRC = 'Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\n';
function cols(n) { return [new Float64Array(n).map((_, i) => (i % 7) - 1.5), new Float64Array(n).map((_, i) => i % 9)]; }
const same = (a, b) => a.length === b.length && Array.from(a).every((v, i) => (Number.isNaN(v) && Number.isNaN(b[i])) || v === b[i]);

/* a stand-in Worker: the worker source runs in its own vm context; messages go through structuredClone with the transfer list
 * (so moved buffers are detached on the sending side), a tick later. breakJob: the nth job gets an error event instead. */
function fakeWorkers(W, opt) {
  const blobs = new Map(); let nb = 0, made = 0, jobs = 0; const transfers = [];
  W.Blob = class { constructor(parts) { this.text = parts.join(''); } };
  W.URL = { createObjectURL(b) { const u = 'blob:fake/' + (++nb); blobs.set(u, b.text); return u; }, revokeObjectURL() {} };
  W.navigator = { hardwareConcurrency: 4 };
  W.Worker = class {
    constructor(url) {
      if (opt.refuse) { const e = new Error('Failed to construct Worker: script at blob: cannot be accessed from origin null'); e.name = 'SecurityError'; throw e; }
      made++; const me = this, self = { postMessage(m, tr) { const c = structuredClone(m, { transfer: tr || [] }); setTimeout(() => me.onmessage && me.onmessage({ data: c }), 0); } };
      this.ctx = vm.createContext({ self, WebAssembly, TextEncoder, TextDecoder, JSON, Math, Float64Array, Uint8Array, String }); vm.runInContext(blobs.get(url), this.ctx);
    }
    postMessage(m, tr) {
      if (m.t === 'job') { jobs++; transfers.push(...(tr || [])); if (opt.breakJob === jobs) { setTimeout(() => this.onerror && this.onerror({ message: 'stand-in worker crashed', preventDefault() {} }), 0); return; } }
      const c = m.t === 'init' ? m : structuredClone(m, { transfer: tr || [] });
      setTimeout(() => this.ctx.self.onmessage({ data: c }), 0);
    }
    terminate() { this.dead = true; }
  };
  return { made: () => made, jobs: () => jobs, transfers };
}

export async function layerExec(load) {
  const C = Checks('exec');
  const fresh = async () => { const W = await load(); await W.Exp7Lang.ready; const c = W.Exp7Fail.context('t', () => W.Exp7Lang.load('ex', SRC, [], [], []), () => {}); return { W, F: W.Exp7Fail, L: W.Exp7Lang, X: W.Exp7Exec, c }; };
  let { W, F, L, X, c } = await fresh();
  C.ok('the lean has Exp7Exec and says 1.8.182 or later', !!X && typeof X.scoreColumns === 'function' && /SHELL_VERSION="1\.8\.(18[2-9]|19\d|2\d\d)"/.test(require_text(W)));
  C.ok('the test circuit loads', c !== F.FAIL, JSON.stringify(F.records()));
  const T = X.tiers();
  C.ok('tiers: 1 ready, 2 not started, 3 off with the reason (no JRender GPU in Node)', T[1].ok && T[2].state === 'unknown' && !T[3].ok && /no GPU context/.test(T[3].why), JSON.stringify(T));
  const R = [X.route('event', 1e6), X.route('score', 100), X.route('score', 5000), X.route('bits', 1e6), X.route('bits', 100), X.route('anything', 1)];
  C.ok('routes: events tier 1, a small batch tier 1, a large batch tier 1 until workers are up, bits tier 1 without a GPU, unknown work tier 1', R.every(r => r.tier === 1) && /in order/.test(R[0].why) && /small batch/.test(R[1].why) && /workers unknown/.test(R[2].why) && /no GPU context/.test(R[3].why) && /small kernel/.test(R[4].why), JSON.stringify(R));
  const n = 2500, [xs, ns] = cols(n), want = new Float64Array(n);
  F.clear();
  for (let i = 0; i < n; i++) { const v = F.context('t', () => L.score(c, 'Score', { X: xs[i], N: Math.trunc(ns[i]) }, {}), () => {}); want[i] = v === F.FAIL ? NaN : v; }
  const wantFails = F.records().length, wantNaN = Array.from(want).filter(Number.isNaN).length;
  F.clear(); const got1 = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {});
  const rec1 = F.records().filter(r => r.context === 'exec:ex:Score');
  C.ok('tier 1 (no Worker here): the same score as one Exp7Lang call per item, NaN where it fails (' + wantNaN + ' of ' + n + ')', same(got1, want) && wantNaN > 0 && wantNaN < n);
  C.ok('each failing item is recorded alone (CIRCUIT_FAILED, exec:ex:Score), and only those', rec1.length === wantFails && rec1.every(r => r.code === 'CIRCUIT_FAILED'), rec1.length + ' vs ' + wantFails);
  C.ok('with no Worker, tier 2 is off with the reason and the batch ran on tier 1', X.tiers()[2].state === 'off' && /no Worker/.test(X.tiers()[2].why) && X.stats().routes[1] === 1);
  F.clear(); const bad = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs, new Float64Array(3)], {});
  C.ok('columns of different lengths: every item NaN, recorded once', Array.from(bad).every(Number.isNaN) && F.records().length === 1);

  ({ W, F, L, X, c } = await fresh()); let fk = fakeWorkers(W, {});
  const [xs2, ns2] = cols(n), keep = [xs2.slice(), ns2.slice()];
  F.clear(); const got2 = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs2, ns2], {}); const st2 = X.stats(), rec2 = F.records().filter(r => r.context === 'exec:ex:Score');
  C.ok('tier 2 (stand-in workers): ' + fk.made() + ' workers, ' + st2.workerJobs + ' jobs, the same scores as tier 1', X.tiers()[2].ok && st2.routes[2] === 1 && st2.workerJobs >= 2 && st2.workerItems === n && same(got2, want), JSON.stringify(st2));
  C.ok('tier 2 failures recorded per item the same as tier 1', rec2.length === wantFails, rec2.length + ' vs ' + wantFails);
  C.ok('tier 2 moves its column slices (Transferable: detached on the sender), and the caller\'s columns are untouched', fk.transfers.length === 2 * st2.workerJobs && fk.transfers.every(b => b.byteLength === 0) && same(xs2, keep[0]) && same(ns2, keep[1]));
  F.clear(); const small = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], cols(100), {});
  C.ok('a small batch stays on tier 1 with workers up', X.stats().routes[1] === 1 && X.stats().workerJobs === st2.workerJobs && small.length === 100);

  ({ W, F, L, X, c } = await fresh()); fk = fakeWorkers(W, { refuse: true });
  F.clear(); const got3 = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], cols(n), {});
  C.ok('a page that refuses new Worker (SecurityError, the null-origin viewer): tier 2 off with the reason, recorded, the batch on tier 1, same scores', !X.tiers()[2].ok && /SecurityError/.test(X.tiers()[2].why) && F.records().some(r => r.context === 'exec:worker') && X.stats().routes[1] === 1 && same(got3, want), X.tiers()[2].why);

  ({ W, F, L, X, c } = await fresh()); fk = fakeWorkers(W, { breakJob: 1 });
  F.clear(); const got4 = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], cols(n), {}); const st4 = X.stats();
  C.ok('a worker that breaks mid-batch is dropped, recorded, and its part runs on tier 1: same scores', same(got4, want) && st4.reroutes === 1 && X.tiers()[2].size === fk.made() - 1 && F.records().some(r => r.context === 'exec:worker' && /dropped/.test(r.detail)), JSON.stringify(st4));

  const rnd = (() => { let s = 179; return () => (s = (s * 1664525 + 1013904223) >>> 0); })(), a = new Uint32Array(1000).map(rnd), b = new Uint32Array(1000).map(rnd); a[0] = 0xffffffff; a[1] = 0;
  const pc = v => { let k = 0; for (let i = 0; i < 32; i++) k += (v >>> i) & 1; return k; };
  const ref = { and: (x, y) => (x & y) >>> 0, or: (x, y) => (x | y) >>> 0, xor: (x, y) => (x ^ y) >>> 0, andnot: (x, y) => (x & ~y) >>> 0, popcount: x => pc(x) };
  let okb = true; for (const op of Object.keys(ref)) { const o = await X.bits(op, a, b); okb = okb && Array.from(o).every((v, i) => v === ref[op](a[i], b[i])); }
  C.ok('bit kernels on tier 1 (no GPU here): and, or, xor, andnot, popcount equal a plain reference on 1,000 words', okb);
  F.clear(); const bb = await X.bits('nand', a, b);
  C.ok('an unknown bit op fails alone (FAIL, exec:bits recorded)', bb === F.FAIL && F.records().some(r => r.context === 'exec:bits'));
  const Wd = 64, H = 16, g = new Uint32Array(Wd / 32 * H), set = (x, y) => { g[y * 2 + (x >> 5)] |= (1 << (x & 31)) >>> 0; };
  [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(([x, y]) => set(x + 30, y + 5));
  const want4 = new Uint32Array(g.length); [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(([x, y]) => { const xx = x + 31, yy = y + 6; want4[yy * 2 + (xx >> 5)] |= (1 << (xx & 31)) >>> 0; });
  const sim = X.life(Wd, H, g), rend = {};
  sim.attach(rend); for (let i = 0; i < 4; i++) rend.prepass.forEach(f => f({}));
  const s4 = await sim.read(); sim.detach();
  C.ok('Life on tier 1 (no GPU): attached to a renderer it steps once per prepass call; a glider moves one cell diagonally in 4 steps, across a word boundary', sim.tier === 1 && sim.steps() === 4 && same(s4, want4) && rend.prepass.length === 0);
  F.clear(); C.ok('Life with a width that is not a multiple of 32 fails alone', X.life(40, 4, new Uint32Array(8)) === F.FAIL && F.records().some(r => r.context === 'exec:life'));
  const jr = W.__blocks.find(bk => bk.key === 'jrender').code;
  C.ok('JRender present() calls Renderer.prepass(encoder) before beginRenderPass, on the frame encoder', /const enc = this\.dev\.createCommandEncoder\(\); if \(this\.prepass\) for \(const f of this\.prepass\) f\(enc\); const p = enc\.beginRenderPass\(this\.rp\);/.test(jr));
  return C;
}
function require_text(W) { return W.__blocks.map(b => b.code).join('\n'); }
