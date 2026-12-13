/* Chrome bench (phase 0 of the runtime upgrade): the renderer's present (JRender.Renderer.prototype.present: command
 * encoding and queue.submit, CPU side) and Budget Home's layout, timed by Exp7Perf in a real browser page.
 *   CH=/usr/bin/google-chrome PUPPETEER_DIR=... node tools/bench/chrome-bench.mjs [--reps N] [--out FILE.json] [--lean PATH]
 * Serves the folder that holds this checkout and the exp7-platform checkout beside it over http://127.0.0.1 (no network
 * beyond loopback), opens testpage/index.html (the real Budget journal views, renderer from src/, everything else from the
 * lean under test), waits for it to draw, turns Exp7Perf on and calls present() on the page's renderer N times.
 * Headless Chrome on the box uses SwiftShader (a CPU WebGPU): these timings are [MEAS] for that machine and browser only,
 * and the page is [MOCK] as visual evidence. They are never Safari or Mac results ([USER-HW] is Matthew's to give). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..');
/* puppeteer-core from PUPPETEER_DIR (a folder with node_modules/puppeteer-core), else from this checkout */
const puppeteer = createRequire(process.env.PUPPETEER_DIR ? path.join(path.resolve(process.env.PUPPETEER_DIR), 'index.js') : import.meta.url)('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const REPS = +arg('--reps', 60), OUT = arg('--out', null), LEAN = arg('--lean', 'exp7-platform/exp7-platform/exp7-platform-lean.html');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const port = srv.address().port, repo = path.basename(path.resolve(HERE, '../..'));
const b = await puppeteer.launch({ executablePath: process.env.CH || '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage(); const logs = []; pg.on('console', m => logs.push(m.type() + ': ' + m.text())); pg.on('pageerror', e => logs.push('pageerror: ' + e.message));
await pg.setViewport({ width: 420, height: 900 });
await pg.goto('http://127.0.0.1:' + port + '/' + repo + '/testpage/index.html?lean=/' + LEAN + '&view=home');
let ok = false; for (let i = 0; i < 120 && !ok; i++) { await new Promise(r => setTimeout(r, 500)); ok = await pg.evaluate(() => !!document.querySelector('#host canvas') && !!window.Exp7Perf && /drawn|Drawn|views/.test(document.getElementById('status').textContent)).catch(() => false); }
const res = await pg.evaluate(async (reps) => {
  const P = window.Exp7Perf, out = { adapter: null, status: document.getElementById('status').textContent.slice(0, 400) };
  const a = navigator.gpu ? await navigator.gpu.requestAdapter() : null; out.adapter = a ? (a.info ? (a.info.vendor + ' ' + a.info.architecture + ' ' + a.info.description) : 'adapter') : 'none';
  out.hooks = P.enable(); P.reset();
  /* the page's renderer: the JRender.Renderer the testpage's Home holds (searched three levels down) */
  const R = window.JRender.Renderer, seen = new Set(); let r = null;
  (function find(o, d) { if (r || !o || typeof o !== 'object' || seen.has(o) || d > 3) return; seen.add(o); if (o instanceof R) { r = o; return; } Object.keys(o).forEach(k => find(o[k], d + 1)); })(window.__testpage.home, 0);
  if (!r) { out.error = 'no renderer found on the test page'; return out; }
  P.reset(); for (let i = 0; i < reps; i++) { r.present(); await new Promise(x => requestAnimationFrame(x)); }
  out.stats = P.stats(); return out;
}, REPS);
res.chrome = await b.version(); res.logs = logs.filter(l => /error/i.test(l)).slice(0, 10); res.reps = REPS; res.when = new Date().toISOString();
await b.close(); srv.close();
console.log(JSON.stringify(res, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
