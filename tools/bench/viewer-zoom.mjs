/* Browser check for viewer zoom (exp7-platform 1.8.190: levels of detail baked ahead of time; 1.8.189: zoom itself came in 1.8.188): the Christmas party floor plan's public viewer, zoomed, in headless Chrome.
 *   CH=/usr/bin/google-chrome PUPPETEER_DIR=... node tools/bench/viewer-zoom.mjs --lean LEAN --viewer VIEWER.html [--base-lean LEAN_1.8.187] [--base-png FILE.png] [--shots DIR] [--out FILE.json]
 * The viewer file is exp7-app-data viewers/christmas-party-floor-plan.html (with zoom:true). The platform is served from the local lean (the viewer still
 * SHA-256 checks it); the pack comes from the public atlas repo (network). The page is loaded from http://127.0.0.1, in a sandboxed iframe (null origin)
 * and from file:. A live edit is mocked by answering the pack and tip requests (request interception); nothing is pushed anywhere.
 * Label: headless Chrome 157 with SwiftShader on the box. Timings are [MEAS] for that machine; touch is CDP's [MOCK]; Safari's gesture events are
 * synthetic [MOCK]; nothing here is Safari, the Shortcuts web view or a phone ([USER-HW], docs/user-hw-1.8.188.md in exp7-platform). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const puppeteer = createRequire(process.env.PUPPETEER_DIR ? path.join(path.resolve(process.env.PUPPETEER_DIR), 'index.js') : import.meta.url)('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const leanF = arg('--lean'), viewerF = arg('--viewer'), baseLean = arg('--base-lean'), basePng = arg('--base-png'), shots = arg('--shots', '/tmp/viewer-zoom-shots'), outF = arg('--out');
if (!leanF || !viewerF) { console.error('--lean and --viewer are required'); process.exit(2); }
fs.mkdirSync(shots, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)), res = { label: 'headless Chrome (SwiftShader) on the box; [MEAS] timings, [MOCK] touch and Safari gestures; not Safari', checks: [], draw_ms: [] };
const ck = (name, ok, detail) => { res.checks.push({ name, ok: !!ok, detail: ok ? undefined : detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(detail))); };
const FAKE_PLAT = 'e'.repeat(40), FAKE_TIP = 'f'.repeat(40), CORS = { 'access-control-allow-origin': '*' };

async function open(o) {
  const html = fs.readFileSync(o.viewer), lean = fs.readFileSync(o.lean, 'utf8'), sha = crypto.createHash('sha256').update(lean).digest('hex'), mode = o.mode || 'http';
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(mode === 'sandbox' ? '<!doctype html><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" srcdoc="' + html.toString().replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"></iframe>' : html); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: process.env.CH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(mode === 'file' ? ['--allow-file-access-from-files'] : [])] });
  const pg = await b.newPage(); await pg.setViewport({ width: o.w || 1280, height: o.h || 800, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.mobile });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setRequestInterception(true); const state = { pack: null };
  pg.on('request', rq => { const u = rq.url();
    if (/api\.github\.com\/repos\/MatthewGRodriguez\/exp7-platform\/commits\/main/.test(u)) return rq.respond({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: FAKE_PLAT }) });
    if (u.includes('/exp7-platform/' + FAKE_PLAT + '/exp7-platform/release.json')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: JSON.stringify({ format: 'exp7-platform-release/1', version: o.version || '1.8.188', file: 'exp7-platform/exp7-platform-lean.html', sha256: sha, minLauncherMajor: 1 }) });
    if (u.includes('/exp7-platform/' + FAKE_PLAT + '/exp7-platform/exp7-platform-lean.html')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: lean });
    if (state.pack && /api\.github\.com\/repos\/MatthewGRodriguez\/exp7-app-data\/commits\/main/.test(u)) return rq.respond({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ sha: FAKE_TIP }) });
    if (state.pack && u.includes('/exp7-app-data/' + FAKE_TIP + '/packs/')) return rq.respond({ status: 200, headers: CORS, contentType: 'text/plain', body: state.pack });
    rq.continue(); });
  const T = () => mode === 'sandbox' ? (pg.frames()[1] || pg) : pg;
  const url = mode === 'file' ? 'file://' + path.resolve(o.viewer) : 'http://127.0.0.1:' + port + '/';
  async function load() { await pg.goto(url, { waitUntil: 'load' });
    for (let i = 0; i < 80; i++) { await sleep(500); const s = await T().evaluate(() => ({ st: !!document.getElementById('st'), c: document.querySelectorAll('canvas').length, vs: !!document.getElementById('viewerStat') })).catch(() => ({})); if (s.c > 0 && !s.st && !s.vs) break; }
    await sleep(2500); }
  return { b, pg, T, errs, state, load, shot: async f => { await pg.screenshot({ path: path.join(shots, f) }); return path.join(shots, f); }, close: async () => { await b.close(); srv.close(); } };
}
const LOD = async T => T().evaluate(() => typeof vzBake === 'function');
const png = f => { const m = fs.readFileSync(f); return crypto.createHash('sha256').update(m).digest('hex'); };
const hideCtl = (T, h) => T().evaluate(h => { const e = document.getElementById('vzoom'); if (e) e.style.visibility = h ? 'hidden' : ''; }, h);
const st = T => T().evaluate(() => ({ z: +VZ.want.z.toFixed(3), tx: Math.round(VZ.want.tx), ty: Math.round(VZ.want.ty), cz: +VZ.c.z.toFixed(3), fails: Exp7Fail.records().map(r => r.context + ': ' + String(r.detail).slice(0, 80)), msg: document.getElementById('vzMsg').textContent, tf: document.querySelector('.viewerPage canvas').style.transform }));
const geo = T => T().evaluate(() => { const L = VV.vm.L, S = vzScene(VZ.c.z); return { dW: L.W - S.W, dH: L.H - S.H }; });

/* 1. zoom off: the viewer without zoom is the platform's own drawing; zoom on at 1 is that drawing, pixel for pixel */
const noZoomViewer = path.join(shots, 'viewer-no-zoom.html'); fs.writeFileSync(noZoomViewer, fs.readFileSync(viewerF, 'utf8').replace(/,\s*zoom:true/, ''));
let v = await open({ viewer: noZoomViewer, lean: leanF }); await v.load();
ck('opted out: no controls and no zoom state', await v.T().evaluate(() => !document.getElementById('vzoom') && VZ.on === false), 'controls or zoom present');
const offPng = await v.shot('off.png'); await v.close();
v = await open({ viewer: viewerF, lean: leanF }); await v.load(); const T = v.T;
ck('opted in: the controls show after the first draw', await T().evaluate(() => { const e = document.getElementById('vzoom'); return e && !e.hidden && getComputedStyle(e).display !== 'none'; }), 'no controls');
await hideCtl(T, true); const onPng = await v.shot('z1.png'); await hideCtl(T, false);
ck('zoom 1 is pixel-identical to the same platform with zoom off', png(offPng) === png(onPng), [png(offPng), png(onPng)]);
if (basePng) ck('zoom 1 is pixel-identical to the baseline image from platform 1.8.187', png(basePng) === png(onPng), [png(basePng), png(onPng)]);
if (baseLean) { const b0 = await open({ viewer: noZoomViewer, lean: baseLean, version: '1.8.187' }); await b0.load(); const p0 = await b0.shot('base-lean.png'); await b0.close(); ck('zoom 1 is pixel-identical to the platform before zoom (' + baseLean + ')', png(p0) === png(onPng), [png(p0), png(onPng)]); }
/* 2. buttons, sharp, exact geometry */
const dl = [];
for (let i = 1; i <= 5; i++) { const t0 = Date.now(); await T().evaluate(() => document.getElementById('vzIn').click()); await sleep(750); dl.push(Date.now() - t0 - 750); }
let s = await st(T), g = await geo(T);
ck('five plus presses reach the 8x limit (1.6^5 is 10.5, clamped) and plus is then disabled', s.z === 8 && await T().evaluate(() => document.getElementById('vzIn').disabled), s);
if (await LOD(T)) { const lg = await T().evaluate(() => { const e = VV.vm.r.entries[0], l = VZ.lods[8]; return { lod: VZ.lodNow, baked: VZ.baked, ew: e.w, eh: e.h, lw: l.W, lh: l.H, sw: vzScene(8).W, live: VZ.live, stats: VZ.bakeStats }; });
  res.lod_bake = lg.stats;
  ck('1.8.190: at 8x the picture is the level baked at 8x, drawn live, and that level is the scene W1 + 7 w1 wide', lg.baked && lg.live && lg.lod === 8 && lg.ew === lg.lw && lg.eh === lg.lh && Math.abs(lg.lw - lg.sw) <= 1, lg);
  ck('1.8.190: the levels 2, 4 and 8 were baked once after the first draw, off the gesture path', lg.stats && ['2', '4', '8'].every(k => lg.stats[k] && lg.stats[k].vertexBytes > 0), lg.stats);
} else ck('the scene laid out is exactly W1 + (z-1) w1 by H1 + (z-1) h1 at 8x', g.dW === 0 && g.dH === 0, g);
await hideCtl(T, true); await v.shot('z8.png'); await hideCtl(T, false);
await T().evaluate(() => document.getElementById('vzReset').click()); await sleep(900); s = await st(T);
ck('reset goes back to 100%, centred', s.z === 1 && s.tx === 20 && s.ty === 0 && !s.fails.length, s);
await hideCtl(T, true); ck('after reset the drawing is pixel-identical to zoom 1 again', png(await v.shot('reset.png')) === png(onPng), 'differs'); await hideCtl(T, false);
/* 3. the preview matches the commit (no jump): hold the commit, snapshot, commit, snapshot */
await T().evaluate(() => { window.__vzs = window.vzSchedule; window.vzSchedule = function () {}; });
const cdp = await v.pg.createCDPSession();
for (let i = 0; i < 6; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 500, y: 300, deltaX: 0, deltaY: -40, modifiers: 2 }); await sleep(20); }
await sleep(200); await hideCtl(T, true); const pre = await v.shot('pre.png'); await T().evaluate(() => vzCommit()); await sleep(1200); const post = await v.shot('post.png'); await hideCtl(T, false);
await T().evaluate(() => { window.vzSchedule = window.__vzs; });
const bl = await v.pg.evaluate(async (a, b) => { const ld = async (f, dx) => { const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const c = document.createElement('canvas'); c.width = Math.ceil(i.width / 8); c.height = Math.ceil(i.height / 8); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, dx / 8, 0, c.width, c.height); return x.getImageData(4, 4, c.width - 8, c.height - 8).data; };
  const A = await ld(a, 0), mad = B => { let d = 0; for (let i = 0; i < A.length; i += 4) d += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); return d / (A.length / 4) / 3; };
  return { aligned: mad(await ld(b, 0)), jump8: mad(await ld(b, 8)), jump16: mad(await ld(b, 16)) }; }, fs.readFileSync(pre).toString('base64'), fs.readFileSync(post).toString('base64'));
res.preview_vs_commit = { pre: png(pre), post: png(post), mean_abs_diff_downscaled_8x: bl };
ck('the sharp picture lands where the preview was (a shift of 8 px would show as a clearly bigger difference than none: no jump)', bl.aligned < bl.jump8 * 0.8 && bl.jump8 < bl.jump16, bl);
await T().evaluate(() => vzReset()); await sleep(900);
/* 4. pinch with real touch events (CDP), pan, wheel, gesture events, double tap, keys */
const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
await tp('touchStart', [[500, 400], [700, 400]]); for (let i = 1; i <= 12; i++) { await tp('touchMove', [[500 - i * 12, 400], [700 + i * 12, 400]]); await sleep(16); } await tp('touchEnd', []); await sleep(1200);
s = await st(T); ck('a two-finger pinch zooms (CDP touch [MOCK])', s.z > 2 && s.z < 3.2 && !s.fails.length, s);
const tx0 = s.tx; await tp('touchStart', [[600, 400]]); for (let i = 1; i <= 8; i++) { await tp('touchMove', [[600 + i * 10, 400]]); await sleep(16); } await tp('touchEnd', []); await sleep(800); s = await st(T);
ck('a one-finger drag pans (the scene follows the finger)', s.tx > tx0 + 40, [tx0, s.tx]);
await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -100, modifiers: 4 }); await sleep(900); const z1 = (await st(T)).z;
ck('cmd + wheel zooms in', z1 > s.z, [s.z, z1]); const s1 = await st(T);
await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: 120, modifiers: 0 }); await sleep(700); const s2 = await st(T);
ck('a plain wheel pans when zoomed (the zoom stays)', s2.z === z1 && s2.ty < s1.ty, [s1, s2]);
await T().evaluate(() => vzReset()); await sleep(900);
await T().evaluate(() => { const mk = (t, sc) => { const e = new Event(t, { bubbles: true, cancelable: true }); e.scale = sc; e.clientX = 640; e.clientY = 400; return e; }; document.dispatchEvent(mk('gesturestart', 1)); for (let i = 1; i <= 8; i++) document.dispatchEvent(mk('gesturechange', 1 + i * 0.25)); document.dispatchEvent(mk('gestureend', 3)); });
await sleep(1200); s = await st(T); ck('Safari gesturestart/gesturechange zoom (synthetic events [MOCK])', s.z > 2.5, s);
await T().evaluate(() => vzReset()); await sleep(900);
await v.pg.keyboard.press('='); await sleep(900); const k1 = (await st(T)).z; await v.pg.keyboard.press('-'); await sleep(900); const k2 = (await st(T)).z; await v.pg.keyboard.press('=');  await v.pg.keyboard.press('0'); await sleep(900);
ck('keys: + zooms in, - out, 0 resets', k1 > 1 && k2 === 1 && (await st(T)).z === 1, [k1, k2]);
await T().evaluate(() => { const r = document.querySelector('.viewerPage canvas').getBoundingClientRect(); window.__c = [r.left + 400, r.top + 300]; });
const c = await T().evaluate(() => window.__c); await v.pg.mouse.click(c[0], c[1]); await sleep(80); await v.pg.mouse.click(c[0], c[1]); await sleep(900); s = await st(T); ck('a double click zooms to 250% at the point', Math.abs(s.z - 2.5) < 0.01, s);
await T().evaluate(() => vzReset()); await sleep(900);
/* 4b. 1.8.189: the gesture path. Count and time every draw; a wheel stream and a pan must not draw mid-gesture, and a pan at a drawn zoom is CSS only */
await T().evaluate(() => { window.__shows = []; const o = VV.vm.show; VV.vm.show = function (cv, m, W, opt) { const t0 = performance.now(), n = __shows.length; __shows.push({ t: t0, ms: 0, vp: !!(opt && opt.viewport), cull: !!(opt && opt.cull) }); const p = o.apply(this, arguments); Promise.resolve(p).finally(() => { __shows[n].ms = +(performance.now() - t0).toFixed(1); }); return p; };
  window.__draws = 0; window.__lays = 0; { const d0 = VV.vm.r.draw; VV.vm.r.draw = function () { __draws++; return d0.apply(this, arguments); }; const l0 = window.Exp7VM.layout; window.Exp7VM.layout = function () { __lays++; return l0.apply(this, arguments); }; }
  window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) __lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch (e) { } });
await T().evaluate(() => vzReset()); await sleep(900);
for (const z of [2, 4, 8]) { await T().evaluate(z => { __shows.length = 0; const g = VZ.geo, S = vzScene(z); VZ.want = vzClamp(z, Math.round(g.vw / 2 - 0.4 * S.W), Math.round(g.vh / 2 - 0.5 * S.H)); VZ.last = 0; if (VZ.baked) vzLive(); else vzCommit(); }, z); await sleep(1500);
  const sh = await T().evaluate(() => __shows.filter(x => x.vp)); (res.commit_ms = res.commit_ms || {})[z + 'x'] = sh.map(x => x.ms);
  if (await LOD(T)) { const q = await T().evaluate(() => ({ lod: VZ.lodNow, live: VZ.live, shows: __shows.length, lays: __lays || 0 }));
    ck('1.8.190: at ' + z + 'x the picture is the level baked at ' + z + 'x, drawn live, with no layout and no scene load', q.live && q.lod === z && q.shows === 0, q); }
  else ck('a commit at ' + z + 'x is one cull draw with a viewport (items outside the screen are not tessellated)', sh.length === 1 && sh[0].cull, sh); }
await T().evaluate(() => vzReset()); await sleep(900);
await T().evaluate(() => { const g = VZ.geo, S = vzScene(4); VZ.want = vzClamp(4, Math.round(g.vw / 2 - 0.5 * S.W), Math.round(g.vh / 2 - 0.5 * S.H)); VZ.last = 0; if (VZ.baked) vzLive(); else vzCommit(); }); await sleep(1500);
await T().evaluate(() => { __shows.length = 0; __lt.length = 0; __draws = 0; __lays = 0; window.__t0 = performance.now(); });
const px0 = await T().evaluate(() => ({ tx: VZ.want.tx, ty: VZ.want.ty, cx: VZ.c.tx })); await tp('touchStart', [[600, 400]]); for (let i = 1; i <= 10; i++) { await tp('touchMove', [[600 + i * 2, 400 + i]]); await sleep(16); }
const mid = await T().evaluate(() => ({ shows: __shows.length, tf: document.querySelector('.viewerPage canvas').style.transform })); await tp('touchEnd', []); await sleep(120);
const aft = await T().evaluate(() => ({ shows: __shows.length, tx: VZ.want.tx, cz: VZ.c.z }));
if (await LOD(T)) { const q = await T().evaluate(() => ({ draws: __draws, lays: __lays, ex: VV.vm.r.entries[0].x, tx: VZ.c.tx, pad: VZ.pad.x }));
  ck('1.8.190: a pan of 20 px moves the baked picture with the finger while the finger is down (a GPU draw per move, no layout, no scene load, no CSS transform)', mid.shows === 0 && aft.shows === 0 && q.lays === 0 && aft.tx > px0.tx + 12 && !mid.tf && q.draws >= 5 && Math.abs(q.ex - (q.tx + q.pad)) < 1.01, { px0, mid, aft, q }); }
else ck('a pan inside the margin of the drawn picture (20 px) is a CSS move only (no draw during it or right after it)', mid.shows === 0 && aft.shows === 0 && aft.tx > px0.tx + 12 && /translate/.test(mid.tf), { px0, mid, aft });
await sleep(900);
if (await LOD(T)) { await T().evaluate(() => { const g = VZ.geo, S = vzScene(4); VZ.want = vzClamp(4, Math.round(g.vw / 2 - 0.5 * S.W), Math.round(g.vh / 2 - 0.5 * S.H)); VZ.last = 0; vzLive(); }); await sleep(800); }
await T().evaluate(() => { __shows.length = 0; __lt.length = 0; __draws = 0; __lays = 0; window.__zs = []; });
for (let i = 0; i < 40; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: (await LOD(T)) ? -12 : (i < 20 ? -30 : 30), modifiers: 2 }); await sleep(16); }
const stream = await T().evaluate(() => ({ shows: __shows.length, lt: __lt.slice(), draws: __draws, lays: __lays, z: VZ.c.z, wz: VZ.want.z })); await sleep(1500); const settled = await T().evaluate(() => ({ shows: __shows.length, ms: __shows.map(x => x.ms), draws: __draws, z: VZ.c.z, wz: VZ.want.z, lod: typeof VZ.lodNow !== 'undefined' ? VZ.lodNow : null }));
if (await LOD(T)) ck('1.8.190: a 40-event wheel stream (0.7 s) from 4x is drawn sharp as it runs (a GPU draw of a baked level per event), with no layout and no scene load, and ends at the zoom asked', stream.draws >= 30 && stream.shows === 0 && stream.lays === 0 && settled.shows === 0 && Math.abs(settled.z - settled.wz) < 1e-9 && settled.z > 1, { stream, settled });
else ck('a 40-event wheel stream (0.7 s) draws nothing while it runs and once after it stops, at the zoom asked', stream.shows === 0 && settled.shows === 1 && Math.abs(settled.z - settled.wz) < 1e-9, { stream, settled });
res.long_tasks_during_wheel_stream = stream.lt; res.wheel_commit_ms = settled.ms;
await T().evaluate(() => vzReset()); await sleep(900);
/* 5. a zoomed draw that throws: recorded, said on screen, the whole plan again, no silent fallback; and it works again after */
await T().evaluate(() => { const o = VV.vm.show; let n = 0; VV.vm.show = function (cv, m, W, opt) { if (opt && opt.viewport && n++ === 0) return Promise.reject(new Error('forced zoom failure (test)')); return o.apply(this, arguments); }; });
await T().evaluate(() => document.getElementById('vzIn').click()); await sleep(1500); s = await st(T);
if (await LOD(T)) { await T().evaluate(() => vzReset()); await sleep(900); await T().evaluate(() => { for (const l of Object.values(VZ.lods)) { const s = l.s; s.__o = s.setGroupTransform; s.setGroupTransform = () => { throw new Error('forced zoom failure (test)'); }; } });
  await T().evaluate(() => document.getElementById('vzIn').click()); await sleep(1500); s = await st(T);
  ck('1.8.190: a level of detail that cannot be drawn is recorded (CONTEXT_FAILED viewer:zoom), said on screen, and the whole plan shows again', s.z === 1 && /Zoom could not draw/.test(s.msg) && s.fails.some(f => /viewer:zoom/.test(f)), s);
  await T().evaluate(() => { for (const l of Object.values(VZ.lods)) { const s = l.s; if (s.__o) s.setGroupTransform = s.__o; } });
} else ck('a failed zoomed draw is recorded (CONTEXT_FAILED viewer:zoom), said on screen, and the whole plan shows again', s.z === 1 && /Zoom could not draw/.test(s.msg) && s.fails.some(f => /viewer:zoom/.test(f)), s);
await T().evaluate(() => document.getElementById('vzIn').click()); await sleep(1200); ck('zoom works again after a failed draw', (await st(T)).z > 1, await st(T));
/* 6. a live edit while zoomed: a new tip of the pack redraws at the same zoom and place (the tab keeps it) */
await T().evaluate(() => vzReset()); await sleep(800); for (let i = 0; i < 3; i++) { await T().evaluate(() => document.getElementById('vzIn').click()); await sleep(600); } await sleep(500);
const before = await st(T), packTxt = await (await fetch('https://raw.githubusercontent.com/MatthewGRodriguez/exp7-app-data/main/packs/christmasPartyFloorPlan.json')).text();
v.state.pack = packTxt.split('"#2C2420"').join('"#1D4ED8"'); const edited = v.state.pack !== packTxt;
await hideCtl(T, true); const live0 = await v.shot('live-before.png'); await v.load(); const after = await st(T); await hideCtl(v.T, true); const live1 = await v.shot('live-after.png');
ck('a live edit (mocked pack, new tip) redraws at the same zoom and place', edited ? (after.z === before.z && after.tx === before.tx && after.ty === before.ty && png(live0) !== png(live1)) : (after.z === before.z && after.tx === before.tx), { before, after, edited });
res.draw_note = 'draw times in ms for the 5 button presses (time past the 750 ms wait): ' + dl.join(', '); res.errs = v.errs; await v.close();
/* 7. null origin (a sandboxed iframe): zoom works, it is not kept across a reload, and that is recorded as info */
v = await open({ viewer: viewerF, lean: leanF, mode: 'sandbox' }); await v.load();
await v.T().evaluate(() => document.getElementById('vzIn').click()); await sleep(900); s = await st(v.T);
ck('null origin: zoom works and the refused storage is recorded as info, not hidden', s.z > 1 && !s.fails.length && await v.T().evaluate(() => R.steps.some(x => x.step === 'viewer_zoom' && x.status === 'info')), s); await v.close();
/* 8. file: */
v = await open({ viewer: viewerF, lean: leanF, mode: 'file' }); await v.load(); await v.T().evaluate(() => document.getElementById('vzIn').click()); await sleep(900); ck('file: origin: zoom works', (await st(v.T)).z > 1, await st(v.T)); await v.close();
/* 9. a phone: 390 x 844 at 3x with touch: the page itself does not zoom, the controls sit inside the screen */
v = await open({ viewer: viewerF, lean: leanF, w: 390, h: 844, dpr: 3, touch: true, mobile: true }); await v.load(); const cd = await v.pg.createCDPSession();
const tq = (type, pts) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
await tq('touchStart', [[150, 420], [240, 420]]); for (let i = 1; i <= 10; i++) { await tq('touchMove', [[150 - i * 8, 420], [240 + i * 8, 420]]); await sleep(16); } await tq('touchEnd', []); await sleep(1500);
s = await st(v.T); const vis = await v.T().evaluate(() => ({ scale: visualViewport.scale, ctl: (() => { const r = document.getElementById('vzoom').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight; })() }));
ck('phone (390 x 844 at 3x): a pinch zooms the plan, the page does not zoom (visual viewport scale 1), the controls are inside the screen', s.z > 2 && vis.scale === 1 && vis.ctl && !s.fails.length, { s, vis }); await v.shot('phone-pinch.png'); await v.close();
res.failed = res.checks.filter(x => !x.ok).length; console.log('\n' + (res.checks.length - res.failed) + ' passed, ' + res.failed + ' failed');
if (outF) fs.writeFileSync(outF, JSON.stringify(res, null, 1) + '\n'); process.exit(res.failed ? 1 : 0);
