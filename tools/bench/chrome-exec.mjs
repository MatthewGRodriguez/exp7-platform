/* Chrome check for phase 2 of the runtime upgrade (exp7-platform 1.8.182): Exp7Exec's three tiers in a real browser page.
 *   CH=/usr/bin/google-chrome PUPPETEER_DIR=... node tools/bench/chrome-exec.mjs [--lean PATH] [--out FILE.json]
 * Serves the folder that holds this checkout and the exp7-platform checkout beside it over http://127.0.0.1 (loopback only).
 * 1. testpage (renderer from src/, the rest from the lean): JRViews.boot(), then
 *    - tier 2: real Workers, score batches of 64, 1,000 and 10,000 items against tier 1 (same scores; time each);
 *    - tier 3: bit kernels on JRender's own GPUDevice against tier 1 (same words; time each);
 *    - a GPU-resident Life attached to the page's renderer: N presents step it N times through Renderer.prepass, with no
 *      mapAsync during those frames (counted on GPUBuffer.prototype.mapAsync), then one read() equals the CPU's N steps.
 * 2. the null-origin viewer: a data: URL page with the lean written into it (origin "null", as Shortcuts' data: viewer):
 *    whether new Worker(blob:) is refused, and that a batch still gives tier 1's scores.
 * 3. 1.8.185 (follow-up): a host job (a <suspends> function awaiting a 10,000-row scoreColumns on the Workers), JFEngine's
 *    route with JRender's device, and E7C2 (1.8.186; E7C1 before) through a real IndexedDB (2,000 items, an int past 2^53)
 *    beside the legacy record, and an E7C1 record still read;
 *    in the viewer, whether the codec opt-in and IndexedDB are refused at origin null.
 * Headless Chrome on the box uses SwiftShader (a CPU WebGPU) and the box's cores: timings are [MEAS] for that machine and browser
 * only, GPU results are [MOCK] as evidence of a real GPU, and nothing here is Safari or Mac ([USER-HW] is Matthew's to give). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..');
const puppeteer = createRequire(process.env.PUPPETEER_DIR ? path.join(path.resolve(process.env.PUPPETEER_DIR), 'index.js') : import.meta.url)('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', null), LEAN = arg('--lean', 'exp7-platform/exp7-platform/exp7-platform-lean.html');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'access-control-allow-origin': '*' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const port = srv.address().port, repo = path.basename(path.resolve(HERE, '../..'));
const b = await puppeteer.launch({ executablePath: process.env.CH || '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SRC = 'Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\n';
/* runs in the page: scores on tier 1 and the default route for each size; same scores? */
const scoring = async (SRC, sizes) => {
  const X = window.Exp7Exec, L = window.Exp7Lang, F = window.Exp7Fail; await L.ready;
  const c = F.context('chk', () => L.load('ex', SRC, [], [], []), () => {}), out = { workers: await X.workers(), tiers: X.tiers(), sizes: [] };
  const same = (a, b) => a.length === b.length && Array.from(a).every((v, i) => (Number.isNaN(v) && Number.isNaN(b[i])) || v === b[i]);
  for (const n of sizes) {
    const mk = () => [new Float64Array(n).map((_, i) => (i % 7) - 1.5), new Float64Array(n).map((_, i) => i % 9)];
    let t = performance.now(); const a = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], mk(), {}, { tier: 1 }); const t1 = performance.now() - t;
    const r = X.route('score', n); t = performance.now(); const d = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], mk(), {}); const td = performance.now() - t;
    out.sizes.push({ n, tier1_ms: +t1.toFixed(2), routed: r.tier, routed_ms: +td.toFixed(2), same: same(a, d), nan: Array.from(a).filter(Number.isNaN).length });
  }
  out.stats = X.stats(); return out;
};
const res = { chrome: await b.version(), when: new Date().toISOString() };

const pg = await b.newPage(); const logs = []; pg.on('console', m => logs.push(m.type() + ': ' + m.text())); pg.on('pageerror', e => logs.push('pageerror: ' + e.message));
await pg.setViewport({ width: 420, height: 900 });
await pg.goto('http://127.0.0.1:' + port + '/' + repo + '/testpage/index.html?lean=/' + LEAN + '&view=home');
let ok = false; for (let i = 0; i < 120 && !ok; i++) { await new Promise(r => setTimeout(r, 500)); ok = await pg.evaluate(() => !!document.querySelector('#host canvas') && !!window.Exp7Exec && /drawn|Drawn|views/.test(document.getElementById('status').textContent)).catch(() => false); }
res.page = { ready: ok, origin: await pg.evaluate(() => location.origin) };
await pg.evaluate(() => window.JRViews.boot());
res.page.scoring = await pg.evaluate(scoring, SRC, [64, 1000, 10000]);
res.page.gpu = await pg.evaluate(async () => {
  const X = window.Exp7Exec, out = { tiers: X.tiers(), adapter: null, bits: [], life: null };
  const a = navigator.gpu ? await navigator.gpu.requestAdapter() : null; out.adapter = a ? (a.info ? (a.info.vendor + ' ' + a.info.architecture + ' ' + a.info.description) : 'adapter') : 'none';
  if (!out.tiers[3].ok) return out;
  let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0);
  for (const n of [1 << 16, 1 << 20]) for (const op of ['xor', 'popcount']) {
    const A = new Uint32Array(n).map(rnd), B = new Uint32Array(n).map(rnd);
    let t = performance.now(); const c1 = await X.bits(op, A, B, { tier: 1 }); const t1 = performance.now() - t;
    t = performance.now(); const c3 = await X.bits(op, A, B, { tier: 3 }); const t3 = performance.now() - t;
    out.bits.push({ op, n, tier1_ms: +t1.toFixed(2), tier3_ms: +t3.toFixed(2), routed: X.route('bits', n).tier, same: c1.length === c3.length && c1.every((v, i) => v === c3[i]) });
  }
  const R = window.JRender.Renderer, seen = new Set(); let r = null;
  (function find(o, d) { if (r || !o || typeof o !== 'object' || seen.has(o) || d > 3) return; seen.add(o); if (o instanceof R) { r = o; return; } Object.keys(o).forEach(k => find(o[k], d + 1)); })(window.__testpage.home, 0);
  if (!r) { out.life = { error: 'no renderer on the test page' }; return out; }
  const W = 256, H = 256, init = new Uint32Array(W / 32 * H).map(rnd), N = 60;
  const sim = X.life(W, H, init); sim.attach(r);
  const real = GPUBuffer.prototype.mapAsync; let maps = 0; GPUBuffer.prototype.mapAsync = function () { maps++; return real.apply(this, arguments); };
  let t = performance.now(); for (let i = 0; i < N; i++) { r.present(); await new Promise(x => requestAnimationFrame(x)); } const tp = performance.now() - t;
  GPUBuffer.prototype.mapAsync = real; sim.detach();
  const got = await sim.read(); let cpu = init; t = performance.now(); for (let i = 0; i < N; i++) cpu = X.lifeCpu(cpu, W, H); const tc = performance.now() - t;
  out.life = { tier: sim.tier, frames: N, steps: sim.steps(), mapAsync_during_frames: maps, same_as_cpu: got.every((v, i) => v === cpu[i]), frames_ms: +tp.toFixed(1), cpu_ms: +tc.toFixed(1), prepass_left: (r.prepass || []).length };
  sim.destroy(); return out;
});
res.page.logs = logs.filter(l => /error/i.test(l)).slice(0, 10);
/* the 2,000-item NewCost save through Budget's circuit (any lean): an accepted save (900 items on the calendar), the atlas sent
   whole each time; and on 1.8.185+ kept in circuit-wasm (Exp7Journal.budgetSynced after each save), as tests/bench.mjs does */
res.page.saves = await pg.evaluate(async () => {
  const J = window.Exp7Journal, F = window.Exp7Fail, BF = window.BudgetFlows; await window.Exp7Lang.ready;
  const cost = () => ({ items: { rent: { name: 'Rent', values: { amount: -900 } } }, joys: {}, components: { costs: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } });
  const cArgs = i => ({ Item: 'k' + i, Name: 'Bus pass ' + i, Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' });
  const bigOk = () => { const a = cost(); for (let i = 0; i < 2000; i++) { a.items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14' } }; if (i < 900) a.components.cal.items.push('item:i' + i); } return a; };
  const med = a => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(s.length / 2)].toFixed(3); };
  const small = [], whole = [], kept = [], sync = []; let bad = 0;
  for (let r = 0; r < 25; r++) { const t = performance.now(); if (J.budgetChange(cost(), 'NewCost', cArgs(r)) === F.FAIL) bad++; small.push(performance.now() - t); }
  for (let r = 0; r < 25; r++) { const a = bigOk(), t = performance.now(); if (J.budgetChange(a, 'NewCost', cArgs(r)) === F.FAIL) bad++; whole.push(performance.now() - t); }
  if (typeof J.budgetSynced === 'function') {
    const a = bigOk(); a.rev = 1; const paths = ops => [...new Set(ops.map(o => o.path.split('/').slice(0, 2).join('/')))];
    const first = J.budgetChange(a, 'NewCost', cArgs(1000)); BF.applyOpsTo(a, first); J.budgetSynced(a, paths(first));
    for (let r = 0; r < 25; r++) { const t = performance.now(), m = J.budgetChange(a, 'NewCost', cArgs(1001 + r)); kept.push(performance.now() - t); if (m === F.FAIL) { bad++; continue; } BF.applyOpsTo(a, m); const t1 = performance.now(); J.budgetSynced(a, paths(m)); sync.push(performance.now() - t1); }
  }
  return { small_ms: med(small), save2000_whole_ms: med(whole), save2000_kept_ms: kept.length ? med(kept) : null, synced_ms: sync.length ? med(sync) : null, failed: bad, kept_stats: J.budgetKeptStats ? J.budgetKeptStats() : null };
});
/* 1.8.185 (follow-up): host jobs on real Workers, JFEngine on JRender's device, E7C1 through a real IndexedDB */
res.page.followup = await pg.evaluate(async (SRC) => {
  const X = window.Exp7Exec, L = window.Exp7Lang, F = window.Exp7Fail, JF = window.JFEngine, S = window.Exp7Codec && window.Exp7Codec.stored, out = {};
  if (typeof L.scoreAsync !== 'function' || !S) return { skipped: 'this lean is before 1.8.185' };
  const c = F.context('chk', () => L.load('hostchk', SRC + 'Sum1(K:string)<computes><suspends>:float =\n  V := HostFloats(K)\n  Sum(V)\n', [], [], []), () => {});
  const n = 10000, xs = new Float64Array(n).map((_, i) => (i % 7) + 0.5), ns = new Float64Array(n).map((_, i) => i % 9);
  const want = Array.from(await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {}, { tier: 1 })).reduce((a, b) => a + b, 0);
  const r2 = X.stats().routes[2]; let t = performance.now();
  const v = await L.scoreAsync(c, 'Sum1', { K: 'big' }, {}, X.jobs({ big: { scoreColumns: [c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {}] } }));
  out.host = { value_ok: v === want, ms: +(performance.now() - t).toFixed(2), tier2_jobs: X.stats().routes[2] - r2 };
  JF.init(); const rows = []; for (let i = 0; i < 4096; i++) rows.push({ methodId: i % 3, x: (i % 9) + 1, y: (i % 5) + 1, xMax: 10, yMax: 6, scale: 0, skip: false });
  t = performance.now(); const jr = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' }); const cpu = JF.scoreSync(rows).scores;
  out.jfengine = { backend: jr.backend, tried: jr.tried, gpu: JF.gpuInfo(), ms: +(performance.now() - t).toFixed(2), max_diff: Math.max(...Array.from(jr.scores).map((s, i) => Math.abs(s - cpu[i]))) };
  const items = {}; for (let i = 0; i < 2000; i++) items['i' + i] = { name: 'Item ' + i, values: { amount: i * 1.25, every: i % 30 } };
  const rec = { atlas: { format: 'jeditor-atlas', rev: 1, items }, at: Date.now(), big: [BigInt(2) ** BigInt(60) + BigInt(1)] };
  const db = await new Promise((ok, no) => { const q = indexedDB.open('exp7-codec-check', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const put = (k, val) => new Promise((ok, no) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, k); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
  const get = k => new Promise((ok, no) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  t = performance.now(); await put('legacy', rec); const lg = await get('legacy'); const tl = performance.now() - t; /* the form 1.8.185 wrote by default: the record as it is (structured clone) */
  t = performance.now(); const bytes = S.pack('atlasState', rec); await put('e7c2', bytes); const raw = await get('e7c2'); const back = S.unpack('atlasState', raw); const te = performance.now() - t;
  const lb = S.unpack('atlasState', lg);
  const e1 = window.Exp7Codec.encode('exp7-store/atlasState', Object.keys(rec).map(k => [k, rec[k]])), e1b = S.unpack('atlasState', e1);
  out.codec = { legacy_structured_ms: +tl.toFixed(2), e7c2_ms: +te.toFixed(2), e7c2_bytes: bytes.length, stored_as: Object.prototype.toString.call(raw), magic: S.isE7C2(raw),
    same: back !== F.FAIL && back.skipped.length === 0 && back.value.big[0] === rec.big[0] && JSON.stringify(back.value.atlas) === JSON.stringify(rec.atlas),
    legacy_read_as_stored: lb.form === 'legacy' && JSON.stringify(lb.value.atlas) === JSON.stringify(rec.atlas), e7c1_still_reads: e1b !== F.FAIL && e1b.form === 'E7C1' && JSON.stringify(e1b.value.atlas) === JSON.stringify(rec.atlas), default_form_is_e7c2: S.isE7C2(bytes) && !('on' in S) && !('optIn' in S) };
  db.close(); await new Promise(ok => { const q = indexedDB.deleteDatabase('exp7-codec-check'); q.onsuccess = ok; q.onerror = ok; q.onblocked = ok; });
  return out;
}, SRC);

/* the null-origin viewer */
const pv = await b.newPage(); const vlogs = []; pv.on('pageerror', e => vlogs.push('pageerror: ' + e.message));
/* the lean is handed over CDP and written into the data: page (a loopback fetch from origin null is refused), so the page
 * keeps origin null, as the data: viewer does */
await pv.goto('data:text/html,' + encodeURIComponent('<!doctype html><title>viewer</title>'));
const leanText = fs.readFileSync(path.join(ROOT, LEAN), 'utf8');
await pv.evaluate(t => { document.open(); document.write(t); document.close(); }, leanText);
let vok = false; for (let i = 0; i < 120 && !vok; i++) { await new Promise(r => setTimeout(r, 500)); vok = await pv.evaluate(() => !!window.Exp7Exec && !!window.Exp7Lang).catch(() => false); }
res.viewer = { ready: vok, origin: await pv.evaluate(() => String(self.origin)), href: await pv.evaluate(() => location.href.slice(0, 20)) };
if (vok) { res.viewer.scoring = await pv.evaluate(scoring, SRC, [1000]); res.viewer.failures = await pv.evaluate(() => window.Exp7Fail.records().filter(r => r.context === 'exec:worker').map(r => r.detail)); }
if (vok) res.viewer.followup = await pv.evaluate(async () => {
  if (!window.Exp7Codec || !window.Exp7Codec.stored) return { skipped: 'this lean is before 1.8.185' };
  const S = window.Exp7Codec.stored, JF = window.JFEngine, out = { has_opt_in: ('on' in S) || ('optIn' in S) || ('force' in S) };
  let idb = 'unknown'; try { const q = indexedDB.open('exp7-null-origin-check'); idb = await new Promise(ok => { q.onsuccess = () => { q.result.close(); ok('opened'); }; q.onerror = () => ok('error: ' + (q.error && q.error.name)); }); } catch (e) { idb = 'throws: ' + e.name; }
  out.indexedDB = idb; JF.init(); const r = await JF.scoreAsync([{ methodId: 1, x: 1, y: 1, xMax: 2, yMax: 2, scale: 0, skip: false }], { prefer: 'auto', workers: 'off' });
  out.jfengine = { backend: r.backend, tried: r.tried, gpu: JF.gpuInfo() }; return out;
}).catch(e => ({ error: e.message }));
res.viewer.logs = vlogs.slice(0, 5);
await b.close(); srv.close();
console.log(JSON.stringify(res, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
