/* The lean in headless Chrome with SwiftShader WebGPU (Exp7 1.8.123). Made-up art only, nothing stored.
 *   node tests/gpu/lean.mjs            (EXP7_LEAN picks the lean, as for tests/run.mjs; CHROME and PLAYWRIGHT_CORE as for run.mjs)
 * Checks:
 * - idle: the lean opened and left still asks for few frames (no more than 2 a second over 3 s; 1.8.122 asked for about 60);
 * - a looping node drawn as a unit and posed draws what the old way drew (Exp7Art.frame's items loaded fresh) at 0, 125, 250,
 *   500 and 800 ms: at most 2 per channel off with no transform on the node; with a 1.1x transform at most 8 pixels more than
 *   24 off (edge antialiasing of GPU-scaled against CPU-tessellated shapes); the same node under every tap point;
 * - a looping tile piece (6 x 2 tiles, two parts) draws the same as the old frame at those times, at most 2 per channel off;
 * - 2 s of the loop: one requestAnimationFrame and one present a frame; 1 s after it stops, at most 2 frames asked for.
 * On a 1.8.122 lean it prints the old player's frame counts and fails. Exit 1 if any check fails. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { leanPath } from '../lib/lean.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const file = leanPath();
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on('pageerror', e => console.log('pageerror', e.message.slice(0, 300)));
await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__raf = { n: 0 }; window.requestAnimationFrame = f => { window.__raf.n++; return raf(f); }; });
await p.goto('file://' + file);
await p.waitForTimeout(6000);
const idle0 = await p.evaluate(() => window.__raf.n); await p.waitForTimeout(3000); const idle = (await p.evaluate(() => window.__raf.n)) - idle0;
const out = await p.evaluate(async () => {
  const A = window.Exp7Art, J = window.JRender, JV = window.JRViews, F = window.Exp7Fail, S0 = { app: 'budget', screen: 'test', token: () => F.FAIL, color: () => F.FAIL };
  const keysA = [[0, 0, 0, 1, 1], [0.5, 3, 2, 1.4, 0.5], [1, 0, 0, 1, 1]], keysB = [[0, 0, 0, 1, 1], [0.5, -4, 0, 0.7, 0.8], [1, 0, 0, 1, 1]];
  const piece = still => ({ component: 'LinkRow', slot: 'link.background', fit: 'stretch', viewBox: [0, 0, 100, 40], supports: { w: [50, 1000], h: [20, 400] },
    variants: { plain: { idle: [['rect', 0, 0, 100, 40, '#F4F1EA'], ['rrect', 10, 10, 20, 20, 4, { gradient: 'linear', spread: 'pad', p: [10, 10, 30, 30], stops: [[0, '#2E86AB', 1], [1, '#E84855', 1]] }],
      ['stroke', [['M', 40, 20], ['L', 60, 20]], '#333333', { width: 2, cap: 'round' }], ['path', [['M', 70, 10], ['L', 90, 10], ['L', 80, 30], ['Z']], '#7D74A8'], ['border', 2, 2, 96, 36, 6, 1.5, '#24232B']],
      hover: '=idle', pressed: '=idle', focus: '=idle' } },
    motion: { loop: { ms: 1000, still: still, parts: [{ items: [1], pivot: [20, 20], keys: keysA }, { items: [3], pivot: [80, 20], keys: keysB }] }, transitions: 'state-table' }, references: [] });
  const rect = [20, 30, 300, 80], fit = (pc) => { let v; F.context('t', () => { v = A.fitArt(S0, pc, 'plain', 'idle', rect, {}); return v; }, () => {}); return v; };
  F.clear(); const d = fit(piece(0.3)), base = fit(piece(0)); if (!Array.isArray(d) || !Array.isArray(base)) return { fail: F.records() };
  const n = { id: 0x01020304 + 0x80000000 >>> 0, key: 'loop', flags: 1, hit: rect, rest: 'idle', items: d.slice(), art: [{ slot: 'link.background', variant: 'plain', rect, drawn: { idle: d }, loop: { S: S0, piece: piece(0.3), where: {}, base: { idle: base } } }] };
  const n0 = { id: 0x81111111, flags: 0, items: [['rect', 0, 0, 340, 200, J.hex('#FFFFFF')]] }, n2 = { id: 0x82222222, flags: 0, items: [['rect', 40, 40, 60, 60, (J.hex('#00AA00') & 0xFFFFFF | 0x80000000) >>> 0]] };
  const W = 340, H = 200, L = { nodes: [n0, n, n2], H, W };
  const cv = document.createElement('canvas'); document.body.appendChild(cv); const cv2 = document.createElement('canvas'); document.body.appendChild(cv2);
  const r = await J.Renderer.init({ canvas: cv, core: JV.__core(), context: JV.gc(), clear: [0, 0, 0, 1], readback: true }); r.resize(W, H, 1);
  const r2 = await J.Renderer.init({ canvas: cv2, core: JV.__core(), context: JV.gc(), clear: [0, 0, 0, 1], readback: true }); r2.resize(W, H, 1);
  if (!A.unit) { const s = r.createScene(W, H); s.load(JV.fullDL(L, W, H)); r.layout([{ scene: s, x: 0, y: 0, w: W, h: H }]);
    const st0 = J.frameStats ? J.frameStats() : null, raf0 = window.__raf.n;
    const P = A.player([{ n, state: () => 'idle', draw: items => s.patch(new J.Patch().replace(n.id, q => JV.items(q, { items, hit: n.hit, flags: n.flags }))) }], () => r.draw(), A.browser());
    await new Promise(f => setTimeout(f, 2000)); P.stop(); const raf1 = window.__raf.n; await new Promise(f => setTimeout(f, 1000));
    return { old: true, loop2s: { raf: raf1 - raf0 }, rafAfterStop1s: window.__raf.n - raf1 }; }
  const s = r.createScene(W, H); s.load(JV.fullDL(L, W, H)); const U = JV.units(s).sync(L, true); r.layout([{ scene: s, x: 0, y: 0, w: W, h: H }]);
  const cmp = (a, c) => { let px = 0, big = 0, max = 0; for (let i = 0; i < a.length; i += 4) { let m = 0; for (let k = 0; k < 4; k++) m = Math.max(m, Math.abs(a[i + k] - c[i + k])); if (m) px++; if (m > 24) big++; if (m > max) max = m; } return { px, big, max }; };
  const ref = async (ms, N) => { const s2 = r2.createScene(W, H); s2.load(JV.fullDL({ nodes: [n0, { id: n.id, flags: n.flags, hit: n.hit, items: A.frame(n, 'idle', ms) }, n2], H, W }, W, H));
    if (N) s2.patch(new J.Patch().xform(n.id, N)); r2.layout([{ scene: s2, x: 0, y: 0, w: W, h: H }]); r2.present(); const px = await r2.read(); const hits = []; for (let y = 3; y < H; y += 11) for (let x = 3; x < W; x += 13) hits.push(s2.hit(x, y)); s2.free(); return { px, hits }; };
  const res = [];
  for (const N of [null, [1.1, 0, 0, 1.1, -17, -8]]) {
    if (N) s.patch(new J.Patch().xform(n.id, N));
    for (const ms of [0, 125, 250, 500, 800]) { U.at(ms); r.present(); const a = await r.read(); const hl = []; for (let y = 3; y < H; y += 11) for (let x = 3; x < W; x += 13) hl.push(s.hit(x, y));
      const q = await ref(ms, N); let hd = 0; hl.forEach((h, i) => { if (JSON.stringify(h) !== JSON.stringify(q.hits[i])) hd++; });
      const c = cmp(a, q.px); res.push({ xform: !!N, ms, diffPx: c.px, over24: c.big, maxDiff: c.max, hitDiff: hd, hits: hl.length }); } }
  /* a looping tile piece (Matthew, 2026-11-22: "Let tiles loop too"): 6 x 2 tiles, each tile's two parts posed about that tile's pivots */
  const tpiece = still => ({ component: 'LinkRow', slot: 'link.background', fit: 'tile', viewBox: [0, 0, 50, 40], supports: { w: [25, 400], h: [20, 80] },
    variants: { plain: { idle: [['rect', 0, 0, 50, 40, '#F4F1EA'], ['rrect', 5, 10, 20, 20, 4, { gradient: 'linear', spread: 'pad', p: [5, 10, 25, 30], stops: [[0, '#2E86AB', 1], [1, '#E84855', 1]] }],
      ['stroke', [['M', 28, 5], ['L', 28, 35]], '#333333', { width: 1.5, cap: 'round' }], ['path', [['M', 32, 12], ['L', 46, 12], ['L', 39, 28], ['Z']], '#7D74A8']], hover: '=idle', pressed: '=idle', focus: '=idle' } },
    motion: { loop: { ms: 1000, still: still, parts: [{ items: [1], pivot: [15, 20], keys: keysA }, { items: [3], pivot: [39, 20], keys: keysB }] }, transitions: 'state-table' }, references: [] });
  const dT = fit(tpiece(0.3)), bT = fit(tpiece(0)); if (!Array.isArray(dT) || !Array.isArray(bT)) return { fail: F.records() };
  const nT = { id: 0x81030405, key: 'tiles', flags: 1, hit: rect, rest: 'idle', items: dT.slice(), art: [{ slot: 'link.background', variant: 'plain', rect, drawn: { idle: dT }, loop: { S: S0, piece: tpiece(0.3), where: {}, base: { idle: bT } } }] };
  const LT = { nodes: [n0, nT], H, W }, sT = r.createScene(W, H); sT.load(JV.fullDL(LT, W, H)); const UT = JV.units(sT).sync(LT, true); r.layout([{ scene: sT, x: 0, y: 0, w: W, h: H }]);
  const tiles = [];
  for (const ms of [0, 125, 250, 500, 800]) { UT.at(ms); r.present(); const a = await r.read();
    const s2 = r2.createScene(W, H); s2.load(JV.fullDL({ nodes: [n0, { id: nT.id, flags: nT.flags, hit: nT.hit, items: A.frame(nT, 'idle', ms) }], H, W }, W, H)); r2.layout([{ scene: s2, x: 0, y: 0, w: W, h: H }]); r2.present();
    const c = cmp(a, await r2.read()); s2.free(); tiles.push({ ms, diffPx: c.px, over24: c.big, maxDiff: c.max }); }
  const tileGroups = JV.unitsOf(LT).get(nT.id).ids.filter(x => x.group !== undefined).length;
  r.layout([{ scene: s, x: 0, y: 0, w: W, h: H }]);
  const segs = JV.unitsOf(L).get(n.id).ids.length;
  /* frames: 2 s of the new player */
  const st0 = J.frameStats(), raf0 = window.__raf.n;
  const P = A.player([{ key: 't', at: ms => U.at(ms) }], () => r.draw(), A.browser());
  await new Promise(f => setTimeout(f, 2000)); P.stop(); const st1 = J.frameStats(), raf1 = window.__raf.n;
  await new Promise(f => setTimeout(f, 1000)); const raf2 = window.__raf.n;
  return { res, tiles, tileGroups, segs, loop2s: { raf: raf1 - raf0, requested: st1.requested - st0.requested, frames: st1.frames - st0.frames, presents: st1.presents - st0.presents }, rafAfterStop1s: raf2 - raf1 };
});
let bad = 0; const ok = (name, c, d) => { if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + name + (d === undefined ? '' : ': ' + d)); };
console.log('Lean under test: ' + file);
ok('idle: no more than 2 frames a second asked for over 3 s', idle <= 6, idle + ' in 3 s');
if (out.old) ok('the lean draws loops by group pose', false, 'old player: ' + JSON.stringify(out));
else if (out.fail) ok('the made-up loop piece lays out', false, JSON.stringify(out.fail));
else {
  out.res.forEach(x => ok((x.xform ? 'with a 1.1x transform, ' : '') + x.ms + ' ms: posed unit draws what the old frame drew, same tap targets',
    (x.xform ? x.over24 <= 8 : x.maxDiff <= 2) && x.hitDiff === 0, JSON.stringify(x)));
  ok('a looping tile piece of 6 x 2 tiles is drawn as 24 posed groups, one a part a tile', out.tileGroups === 24, out.tileGroups);
  out.tiles.forEach(x => ok('tiles, ' + x.ms + ' ms: every tile posed draws what the old frame drew', x.maxDiff <= 2, JSON.stringify(x)));
  const l = out.loop2s; ok('2 s of loop: one frame asked for and one present a frame', l.frames > 60 && Math.abs(l.raf - l.frames) <= 2 && Math.abs(l.presents - l.frames) <= 2, JSON.stringify(l));
  ok('stopped, at most 2 frames asked for in the next second', out.rafAfterStop1s <= 2, out.rafAfterStop1s);
}
await b.close(); process.exit(bad ? 1 : 0);
