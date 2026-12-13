/* Chrome check for phase 2 of the runtime upgrade (exp7-platform 1.8.179): Exp7Exec's three tiers in a real browser page.
 *   CH=/usr/bin/google-chrome PUPPETEER_DIR=... node tools/bench/chrome-exec.mjs [--lean PATH] [--out FILE.json]
 * Serves the folder that holds this checkout and the exp7-platform checkout beside it over http://127.0.0.1 (loopback only).
 * 1. testpage (renderer from src/, the rest from the lean): JRViews.boot(), then
 *    - tier 2: real Workers, score batches of 64, 1,000 and 10,000 items against tier 1 (same scores; time each);
 *    - tier 3: bit kernels on JRender's own GPUDevice against tier 1 (same words; time each);
 *    - a GPU-resident Life attached to the page's renderer: N presents step it N times through Renderer.prepass, with no
 *      mapAsync during those frames (counted on GPUBuffer.prototype.mapAsync), then one read() equals the CPU's N steps.
 * 2. the null-origin viewer: a data: URL page with the lean written into it (origin "null", as Shortcuts' data: viewer):
 *    whether new Worker(blob:) is refused, and that a batch still gives tier 1's scores.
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
res.viewer.logs = vlogs.slice(0, 5);
await b.close(); srv.close();
console.log(JSON.stringify(res, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
