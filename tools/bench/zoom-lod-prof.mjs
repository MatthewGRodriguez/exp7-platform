/* Frame pacing of viewer zoom (exp7-platform 1.8.190: levels of detail baked ahead of time) against 1.8.189, at 1x, 2x, 4x and 8x, for a pinch stream
 * (ctrl+wheel), a plain wheel pan and a mouse drag, and the pause after the gesture ends. Headless Chrome with SwiftShader [MEAS]; not Safari.
 *   PUPPETEER_DIR=... node tools/bench/zoom-lod-prof.mjs LEAN VIEWER.html TAG [CPU_THROTTLE]   (writes PROF_OUT/TAG.json, default /tmp/zoom-lod-prof)
 * Also records, when the build has them, the bake of the levels (VZ.bakeStats) and memory (performance.memory, renderer memory()). Needs zoom-harness.mjs. */
import { openViewer, sleep } from './zoom-harness.mjs';
import fs from 'node:fs';
const [lean, viewer, tag, thr = '1'] = process.argv.slice(2); const D = (process.env.PROF_OUT || '/tmp/zoom-lod-prof') + '/'; fs.mkdirSync(D, { recursive: true });
const v = await openViewer({ viewer, lean, version: '9.9.9', dpr: +(process.env.DPR || 1) }); await v.load(); const T = v.T, cdp = await v.pg.createCDPSession();
await sleep(1500);
const bake = await T().evaluate(() => typeof VZ.bakeStats !== 'undefined' ? { baked: VZ.baked, stats: VZ.bakeStats, lods: Object.fromEntries(Object.entries(VZ.lods).map(([k, l]) => [k, { vertexBytes: l.s.buf(0).byteLength }])), mem: VV.vm.r.memory ? VV.vm.r.memory() : null, heap: performance.memory ? performance.memory.usedJSHeapSize : null } : null);
if (+thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
await T().evaluate(() => {
  const P = window.__prof = { spans: [], long: [], raf: [], on: false, draws: 0, shows: 0, layouts: 0 };
  const wrap = (obj, k, name) => { if (!obj || typeof obj[k] !== 'function') return; const o = obj[k]; obj[k] = function () { const t0 = performance.now(); const r = o.apply(this, arguments); if (r && r.then) return r.then(x => { P.spans.push([name, performance.now() - t0]); return x; }, e => { P.spans.push([name, performance.now() - t0]); throw e; }); P.spans.push([name, performance.now() - t0]); return r; }; };
  wrap(window, 'viewerDraw', 'viewerDraw'); wrap(window, 'vzCommit', 'vzCommit'); wrap(VV.vm, 'show', 'View.show'); wrap(VV.vm, 'setOffset', 'setOffset'); wrap(window.Exp7VM, 'layout', 'Exp7VM.layout');
  wrap(window, 'vzLive', 'vzLive'); wrap(window, 'vzPreview', 'vzPreview'); wrap(window, 'vzBake', 'vzBake'); wrap(VV.vm.r, 'draw', 'r.draw'); wrap(VV.vm.r, 'layout', 'r.layout');
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  let last = 0; const f = t => { if (P.on) { if (last) P.raf.push(t - last); } last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
});
const P0 = () => T().evaluate(() => { const P = window.__prof; P.spans = []; P.long = []; P.raf = []; P.on = true; });
const stats = (name) => T().evaluate(name => { const P = window.__prof; P.on = false; const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
  const by = {}; for (const [n, d] of P.spans) (by[n] = by[n] || []).push(d);
  const sp = {}; for (const k in by) sp[k] = { n: by[k].length, p50: q(by[k], .5), max: +Math.max(...by[k]).toFixed(1), sum: +by[k].reduce((a, b) => a + b, 0).toFixed(0) };
  const rf = P.raf; return { name, frames: rf.length, dtP50: q(rf, .5), dtP95: q(rf, .95), dtMax: +(Math.max(0, ...rf)).toFixed(0), over33: rf.filter(x => x > 33).length, over50: rf.filter(x => x > 50).length, long: P.long.length, longSum: +P.long.reduce((a, l) => a + l[1], 0).toFixed(0), longMax: +Math.max(0, ...P.long.map(l => l[1])).toFixed(0), spans: sp }; }, name);
const out = { tag, throttle: +thr, bake, runs: [] }; const rec = async n => { const s = await stats(n); s.z = await T().evaluate(() => [+VZ.c.z.toFixed(2), +VZ.want.z.toFixed(2), typeof VZ.lodNow !== 'undefined' ? VZ.lodNow : null]); out.runs.push(s); console.log(JSON.stringify(s)); };
const idle = async () => { await sleep(1200); };
const setZ = async z => { await T().evaluate(() => vzReset()); await idle(); if (z > 1) { await T().evaluate(z => { const g = VZ.geo, S = vzScene(z); VZ.want = vzClamp(z, Math.round(g.vw / 2 - 0.5 * S.W), Math.round(g.vh / 2 - 0.5 * S.H)); VZ.last = 0; if (VZ.baked) vzLive(); else vzCommit(); }, z); await idle(); } };
const wheel = (x, y, dy, mod = 2) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: mod });
const settle = async (name) => { /* after the last input: frames until 700 ms of quiet, and the longest frame in that window */ await P0(); await sleep(1600); await rec(name + ' (after release)'); };
for (const z0 of [1, 2, 4, 8]) {
  /* pinch stream: ctrl+wheel, in then out, 40 events 16 ms apart */
  await setZ(z0); await P0(); for (let i = 0; i < 40; i++) { await wheel(640, 400, i < 24 ? -14 : 14); await sleep(16); } await rec('pinch ' + z0 + 'x'); await settle('pinch ' + z0 + 'x');
  if (z0 > 1) {
    await setZ(z0); await P0(); for (let i = 0; i < 40; i++) { await wheel(640, 400, i < 20 ? 12 : -12, 0); await sleep(16); } await rec('wheel pan ' + z0 + 'x'); await settle('wheel pan ' + z0 + 'x');
    await setZ(z0); await P0(); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 700, y: 400, button: 'left', clickCount: 1 }); for (let i = 1; i <= 60; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700 - i * 3, y: 400 - (i % 2 ? 2 : -2) * 1, button: 'left', buttons: 1 }); await sleep(8); } await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 520, y: 400, button: 'left', clickCount: 1 }); await rec('drag ' + z0 + 'x'); await settle('drag ' + z0 + 'x');
  }
}
out.errs = v.log.errs; out.end = await T().evaluate(() => ({ fails: Exp7Fail.records().filter(r => /viewer:zoom/.test(r.context)).length, mem: VV.vm.r.memory ? VV.vm.r.memory() : null, heap: performance.memory ? performance.memory.usedJSHeapSize : null }));
console.log('errs', JSON.stringify(v.log.errs), JSON.stringify(out.end)); fs.writeFileSync(D + tag + '.json', JSON.stringify(out, null, 1)); await v.close();
