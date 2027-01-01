/* Profile of the viewer zoom path (exp7-platform 1.8.189): scenarios A wheel stream, B wheel with gaps, C drag pan, D CDP touch pinch, E commit at 2x 4x 8x, F key pan. Headless Chrome with SwiftShader [MEAS].
 *   PUPPETEER_DIR=... PROF_OUT=DIR node tools/bench/zoom-prof.mjs LEAN VIEWER.html TAG [CPU_THROTTLE]   (writes DIR/TAG.json). Needs zoom-harness.mjs (request interception for the platform and pack). */
import { openViewer, sleep } from './zoom-harness.mjs';
import fs from 'node:fs';
const [lean, viewer, tag, thr = '1'] = process.argv.slice(2); const D = (process.env.PROF_OUT || '/tmp/zoom-prof') + '/'; fs.mkdirSync(D, { recursive: true });
const v = await openViewer({ viewer, lean, version: '9.9.9', dpr: +(process.env.DPR || 1) }); await v.load(); const T = v.T, cdp = await v.pg.createCDPSession();
if (+thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
/* instrumentation: spans for the draw path, long tasks, rAF deltas, event handler time */
await T().evaluate(() => {
  const P = window.__prof = { spans: [], long: [], raf: [], on: false, ev: [] };
  const wrap = (obj, k, name) => { const o = obj[k]; obj[k] = function () { const t0 = performance.now(); const r = o.apply(this, arguments); if (r && r.then) return r.then(x => { P.spans.push([name, t0, performance.now() - t0]); return x; }, e => { P.spans.push([name, t0, performance.now() - t0]); throw e; }); P.spans.push([name, t0, performance.now() - t0]); return r; }; };
  wrap(window, 'viewerDraw', 'viewerDraw'); wrap(window, 'vzCommit', 'vzCommit'); wrap(VV.vm, 'show', 'View.show'); wrap(VV.vm, 'setOffset', 'setOffset'); wrap(window.Exp7VM, 'layout', 'Exp7VM.layout'); wrap(window.Exp7Composer, 'show', 'Composer.show'); if (window.vzPreview) wrap(window, 'vzPreview', 'vzPreview');
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  let last = 0; const f = t => { if (P.on) { if (last) P.raf.push(t - last); } last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  for (const t of ['wheel', 'pointermove', 'gesturechange']) addEventListener(t, () => { P.t0 = performance.now(); }, { capture: true, passive: true });
});
const P0 = () => T().evaluate(() => { const P = window.__prof; P.spans = []; P.long = []; P.raf = []; P.on = true; P.start = performance.now(); });
const stats = (name) => T().evaluate(name => { const P = window.__prof; P.on = false; const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
  const by = {}; for (const [n, , d] of P.spans) (by[n] = by[n] || []).push(d);
  const sp = {}; for (const k in by) sp[k] = { n: by[k].length, sum: +by[k].reduce((a, b) => a + b, 0).toFixed(0), max: +Math.max(...by[k]).toFixed(0) };
  const rf = P.raf; return { name, frames: rf.length, dtP50: q(rf, .5), dtP95: q(rf, .95), dtMax: +(Math.max(0, ...rf)).toFixed(0), over33: rf.filter(x => x > 33).length, over50: rf.filter(x => x > 50).length, long: P.long.length, longSum: +P.long.reduce((a, l) => a + l[1], 0).toFixed(0), longMax: +Math.max(0, ...P.long.map(l => l[1])).toFixed(0), spans: sp }; }, name);
const out = []; const rec = async n => { const s = await stats(n); out.push(s); console.log(JSON.stringify(s)); };
const z = () => T().evaluate(() => +VZ.c.z.toFixed(2) + '/' + +VZ.want.z.toFixed(2));
const idle = async () => { for (let i = 0; i < 60; i++) { await sleep(100); if (await T().evaluate(() => !VV.drawing && !VZ.busy && (typeof vzNeed==="function"?!vzNeed():vzSettled()) && !document.querySelector('.viewerPage canvas').style.transform)) break; } await sleep(300); };
const wheel = (x, y, dy, mod = 2) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: mod });
/* A: continuous trackpad-pinch stream (ctrl+wheel) 1 -> ~5x, 16 ms apart, no gaps */
await P0(); for (let i = 0; i < 70; i++) { await wheel(640, 400, -22); await sleep(16); } await sleep(50); await rec('A wheel-pinch stream (70 ev, 16ms)'); await idle(); console.log('z', await z());
/* B: the same with 180 ms gaps (momentum / hesitating fingers) */
await T().evaluate(() => vzReset()); await idle(); await P0(); for (let k = 0; k < 4; k++) { for (let i = 0; i < 12; i++) { await wheel(640, 400, -26); await sleep(16); } await sleep(200); } await sleep(50); await rec('B wheel-pinch with 200ms gaps'); await idle(); console.log('z', await z());
/* C: pan by drag at the current zoom (mouse) */
await P0(); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 700, y: 400, button: 'left', clickCount: 1 }); for (let i = 1; i <= 90; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700 - i * 4, y: 400 - i * 2, button: 'left', buttons: 1 }); await sleep(8); } await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 340, y: 220, button: 'left', clickCount: 1 }); await sleep(300); await rec('C drag pan (90 moves, 8ms) at ' + await z()); await idle();
/* D: touch pinch with CDP touch events, 1 -> ~3x */
await T().evaluate(() => vzReset()); await idle(); await P0();
const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
await tp('touchStart', [[540, 400], [740, 400]]); for (let i = 1; i <= 80; i++) { await tp('touchMove', [[540 - i * 5, 400], [740 + i * 5, 400]]); await sleep(12); } await tp('touchEnd', []); await sleep(100); await rec('D touch pinch (80 moves, 12ms)'); await idle(); console.log('z', await z());
/* E: the sharp redraw at 2x, 4x, 8x: a button step per run, time to settle, draw spans */
await T().evaluate(() => vzReset()); await idle();
for (const target of [2, 4, 8]) { await T().evaluate(t => { VZ.want = vzAt(t, VZ.geo.vw / 2, VZ.geo.vh / 2, VZ.want); }, target); await P0(); const t0 = Date.now(); await T().evaluate(() => vzCommit()); await idle(); await rec('E commit draw to ' + target + 'x (settled in ' + (Date.now() - t0 - 400) + ' ms)'); await T().evaluate(() => { document.getElementById('vzoom').style.visibility = 'hidden'; }); await v.shot('/workspace/exp7-upgrades/work/zoom/prof/' + tag + '-z' + target + '.png'); await T().evaluate(() => { document.getElementById('vzoom').style.visibility = ''; }); }
/* F: pan at 8x by setOffset only (cost per frame) */
await P0(); for (let i = 0; i < 60; i++) { await T().evaluate(i => { const w = VZ.want; vzTo(vzClamp(w.z, w.tx - 20, w.ty - 10), false); }, i); await sleep(16); } await sleep(300); await rec('F key-pan at 8x (60 steps, 16ms)');
console.log('errs', v.log.errs); fs.writeFileSync(D + tag + '.json', JSON.stringify(out, null, 1)); await v.close();