/* Harness for zoom-prof.mjs: opens a viewer html with the platform served from a local lean (the viewer still SHA-256 checks it) in headless Chrome. [MEAS] box only. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
const ROOT = process.env.PUPPETEER_DIR ? process.env.PUPPETEER_DIR + '/..' : '/workspace/exp7-upgrades';
export const puppeteer = createRequire(path.join(ROOT, 'toolchain', 'index.js'))('puppeteer-core');
export const FAKE_PLAT = 'e'.repeat(40), FAKE_TIP = 'f'.repeat(40);
/* open a viewer html with the platform served from a local lean (the viewer still SHA-256 checks it); pack/tip from GitHub unless a pack is given */
export async function openViewer(o) {
  const html = fs.readFileSync(o.viewer), lean = fs.readFileSync(o.lean, 'utf8'), sha = crypto.createHash('sha256').update(lean).digest('hex');
  const mode = o.mode || 'http', vw = o.w || 1280, vh = o.h || 800;
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(mode === 'sandbox' ? Buffer.from('<!doctype html><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" srcdoc="' + html.toString().replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"></iframe>') : html); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(mode === 'file' ? ['--allow-file-access-from-files'] : [])] });
  const pg = await b.newPage(); await pg.setViewport({ width: vw, height: vh, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.mobile });
  const log = { errs: [], seen: [] }; let edited = false;
  pg.on('pageerror', e => log.errs.push('pageerror ' + e.message)); pg.on('console', m => { const t = m.text(); if (/error|FAIL|viewer:zoom/i.test(t) && m.type() !== 'verbose') log.errs.push(m.type() + ': ' + t.slice(0, 200)); });
  await pg.setRequestInterception(true); const CORS = { 'access-control-allow-origin': '*' };
  const state = { pack: o.pack || null };
  pg.on('request', rq => { const u = rq.url();
    if (/api\.github\.com\/repos\/MatthewGRodriguez\/exp7-platform\/commits\/main/.test(u)) return rq.respond({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: FAKE_PLAT }) });
    if (u.includes('/exp7-platform/' + FAKE_PLAT + '/exp7-platform/release.json')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: JSON.stringify({ format: 'exp7-platform-release/1', version: o.version || '9.9.9', file: 'exp7-platform/exp7-platform-lean.html', sha256: sha, minLauncherMajor: 1 }) });
    if (u.includes('/exp7-platform/' + FAKE_PLAT + '/exp7-platform/exp7-platform-lean.html')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: lean });
    if (state.pack && /api\.github\.com\/repos\/MatthewGRodriguez\/exp7-app-data\/commits\/main/.test(u)) return rq.respond({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: FAKE_TIP }) });
    if (state.pack && u.includes('/exp7-app-data/' + FAKE_TIP + '/packs/')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: state.pack });
    rq.continue(); });
  const T = () => mode === 'sandbox' ? (pg.frames()[1] || pg) : pg;
  const url = (mode === 'http' || mode === 'sandbox') ? 'http://127.0.0.1:' + port + '/' : mode === 'data' ? 'data:text/html;base64,' + html.toString('base64') : 'file://' + path.resolve(o.viewer);
  async function load() { await pg.goto(url, { waitUntil: 'load' });
    for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 500)); const s = await T().evaluate(() => ({ st: !!document.getElementById('st'), c: document.querySelectorAll('canvas').length, vs: !!document.getElementById('viewerStat') })).catch(() => ({})); if (s.c > 0 && !s.st && !s.vs) break; }
    await new Promise(r => setTimeout(r, 2500)); }
  return { b, pg, T, log, state, load, shot: async f => { await pg.screenshot({ path: f }); }, close: async () => { await b.close(); srv.close(); } };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
