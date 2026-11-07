// Exp7 Node tests (no GPU): tessellation, glyph holes, fuzz, hit order/hover, scrolling, patch == rebuild, multi-scene isolation,
// jr_ptr/jr_len before init. Usage: node node_tests.mjs [full.wasm] [legacy.wasm]   (writes results to stdout as JSON lines + summary)
import fs from 'fs';
import { Core, DL, Patch, EV, NF, GF, rgba, ViewStates, ANIM, POSES } from '../../web/exp7/jrender.js';
const R = new URL('../../', import.meta.url).pathname;
const WF = process.argv[2] || R + 'web/exp7/jrender_full.wasm', WL = process.argv[3] || R + 'web/jrender.wasm';
const results = []; let fails = 0;
const ok = (name, pass, info = {}) => { results.push({ name, pass, ...info }); if (!pass) fails++; console.log(JSON.stringify({ name, pass, ...info })); };
const inst = async (f) => (await WebAssembly.instantiate(fs.readFileSync(f), {})).instance.exports;
const fr = Math.fround;

// ---------- exact reference area of a contour set under a fill rule (independent f64 slab integration) ----------
function refArea(cs, eo) {
  const E = []; for (const c of cs) for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; if (a[1] !== b[1]) E.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1], 1] : [b[0], b[1], a[0], a[1], -1]); }
  const ys = new Set(); for (const e of E) { ys.add(e[1]); ys.add(e[3]); }
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const p = E[i], q = E[j];
    const d = (p[2] - p[0]) * (q[3] - q[1]) - (p[3] - p[1]) * (q[2] - q[0]); if (d === 0) continue;
    const t = ((q[0] - p[0]) * (q[3] - q[1]) - (q[1] - p[1]) * (q[2] - q[0])) / d, u = ((q[0] - p[0]) * (p[3] - p[1]) - (q[1] - p[1]) * (p[2] - p[0])) / d;
    if (t > 0 && t < 1 && u > 0 && u < 1) ys.add(p[1] + t * (p[3] - p[1])); }
  const Y = [...ys].sort((a, b) => a - b); let A = 0;
  for (let k = 0; k + 1 < Y.length; k++) { const y0 = Y[k], y1 = Y[k + 1], h = y1 - y0; if (!(h > 0)) continue; const ym = (y0 + y1) / 2, xs = [];
    for (const e of E) if (e[1] <= ym && e[3] > ym) xs.push([e[0] + (ym - e[1]) / (e[3] - e[1]) * (e[2] - e[0]), e[4]]);
    xs.sort((a, b) => a[0] - b[0]); let w = 0;
    for (let i = 0; i < xs.length; i++) { const inside = eo ? (w & 1) !== 0 : w !== 0; if (inside && i > 0) A += (xs[i][0] - xs[i - 1][0]) * h; w += xs[i][1]; } }
  return A;
}
const triA = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;

const fx = await inst(WF);
const putIn = (u32) => { const b = new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength); const p = fx.jrd_alloc(b.length); new Uint8Array(fx.memory.buffer, p, b.length).set(b); };
const enc = (cs) => { const a = [cs.length]; const f = new Float32Array(1), u = new Uint32Array(f.buffer); for (const c of cs) { a.push(c.length); for (const p of c) for (const v of p) { f[0] = v; a.push(u[0]); } } return new Uint32Array(a); };
function tess(cs, eo) { putIn(enc(cs)); const n = fx.jrt_tess(eo ? 1 : 0); if (n < 0) throw Error('tess input'); const f = new Float32Array(fx.memory.buffer, fx.jrt_ptr(), n * 2); const t = []; for (let i = 0; i < n; i++) t.push([f[2 * i], f[2 * i + 1]]); return t; }
function ear(c) { const a = [c.length]; const f = new Float32Array(1), u = new Uint32Array(f.buffer); for (const p of c) for (const v of p) { f[0] = v; a.push(u[0]); } putIn(new Uint32Array(a)); const n = fx.jrt_ear(); const F = new Float32Array(fx.memory.buffer, fx.jrt_ear_ptr(), n * 4); const t = []; for (let i = 0; i < n; i++) t.push([F[4 * i], F[4 * i + 1]]); return t; }
function triStats(t) { let abs = 0, neg = 0; for (let i = 0; i + 2 < t.length; i += 3) { const a = triA(t[i], t[i + 1], t[i + 2]); abs += Math.abs(a); if (a < -1e-9 * (1 + Math.abs(abs))) neg++; } return { abs, neg, finite: t.every(p => Number.isFinite(p[0]) && Number.isFinite(p[1])) }; }
const bboxA = (cs) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const c of cs) for (const p of c) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return x1 > x0 && y1 > y0 ? (x1 - x0) * (y1 - y0) : 0; };
// point coverage: count covering triangles at random points vs the rule's winding
function winding(cs, x, y) { let w = 0; for (const c of cs) for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; if ((a[1] <= y) !== (b[1] <= y)) { const t = (y - a[1]) / (b[1] - a[1]); if (a[0] + t * (b[0] - a[0]) > x) w += b[1] > a[1] ? 1 : -1; } } return w; }
function cover(t, x, y) { let n = 0; for (let i = 0; i + 2 < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]]; const d1 = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]), d2 = (c[0] - b[0]) * (y - b[1]) - (c[1] - b[1]) * (x - b[0]), d3 = (a[0] - c[0]) * (y - c[1]) - (a[1] - c[1]) * (x - c[0]); if ((d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0)) n++; } return n; }

// ---------- 1. jr_ptr / jr_len before init ----------
{ const errs = [];
  for (const f of [WL, WF]) { const x = await inst(f);
    try { for (let k = 0; k < 10; k++) { const p = x.jr_ptr(k), l = x.jr_len(k); if (k === 4 ? !(p > 0 && l > 1000) : (p !== 0 || l !== 0)) errs.push(`${f} k${k} p${p} l${l}`); }
      for (const fn of ['jr_frame', 'jr_resize', 'jr_pointer', 'jr_visible', 'jr_clicks', 'jr_aspect', 'jr_seek', 'jr_reduced']) if (x[fn]) x[fn](1, 1, 1);
      if (x.jrd_ptr) { for (const k of [0, 1, 2, 3, 4, 5, 9]) { if (x.jrd_ptr(7, k) !== 0 || x.jrd_len(7, k) !== 0) errs.push('jrd k' + k); } if (x.jrd_len(0, 6) < 100) errs.push('dl shader'); x.jrd_load(5); x.jrd_patch(0); x.jrd_pointer(3, 1, 1, 1, 0); x.jrd_free(9); x.jrd_wheel(2, 0, 0, 1, 1); }
      if (x.jrs_ptr) { if (x.jrs_ptr(3, 0) !== 0 || x.jrs_len(3, 0) !== 0) errs.push('jrs'); x.jrs_frame(4, 0); x.jrs_free(4); }
    } catch (e) { errs.push(f + ' trap ' + e.message); } }
  ok('jr_ptr_before_init', errs.length === 0, { errs }); }

// ---------- 2. glyph holes o 8 a B Q at several sizes ----------
{ const G = JSON.parse(fs.readFileSync(R + '../exp7base/glyphs.json', 'utf8')).g; const flat = (cmds, s, tol) => {
    const cs = []; let c = null, px = 0, py = 0; for (const k of cmds) { if (k[0] === 'M') { if (c) cs.push(c); c = [[fr(k[1] * s), fr(k[2] * s)]]; px = k[1]; py = k[2]; }
      else if (k[0] === 'L') { c.push([fr(k[1] * s), fr(k[2] * s)]); px = k[1]; py = k[2]; }
      else if (k[0] === 'Q') { const n = Math.max(2, Math.ceil(Math.sqrt(Math.hypot(px - 2 * k[1] + k[3], py - 2 * k[2] + k[4]) * s / (8 * tol)) * 2)); for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; c.push([fr((u * u * px + 2 * u * t * k[1] + t * t * k[3]) * s), fr((u * u * py + 2 * u * t * k[2] + t * t * k[4]) * s)]); } px = k[3]; py = k[4]; } }
    if (c) cs.push(c); return cs.map(c => { const l = c[c.length - 1]; return l[0] === c[0][0] && l[1] === c[0][1] ? c.slice(0, -1) : c; }); };
  for (const ch of ['o', '8', 'a', 'B', 'Q']) { const g = G[ch]; const per = [];
    for (const px of [9, 12, 16, 24, 48, 96, 300]) { const s = px / 2048; const cs = flat(g[1].flatMap(sub => sub), s, 0.2);
      // glyph contours come as a list of subpaths; re-split by 'M'
      const ref = refArea(cs, false), t = tess(cs, false), st = triStats(t); let bad = 0, pts = 0;
      const bb = bboxA(cs); for (let i = 0; i < 400; i++) { const x = (Math.random() * 1.1 - 0.05) * 1253 * s, y = (Math.random() * 1.6 - 0.3) * 1500 * s; const w = winding(cs, x, y), cv = cover(t, x, y); pts++; if (cv !== (w !== 0 ? 1 : 0)) bad++; }
      const rel = Math.abs(st.abs - ref) / Math.max(ref, 1e-12); per.push({ px, ref: +ref.toFixed(4), tri: +st.abs.toFixed(4), rel: +rel.toExponential(2), neg: st.neg, pointMismatch: bad, contours: cs.length });
    }
    // holes: the counters must stay empty. Holes are counter-wound contours; nonzero area < sum of |contour areas|
    const pass = per.every(p => p.rel < 1e-4 && p.neg === 0 && p.pointMismatch <= 1);
    ok('glyph_' + ch, pass, { per });
  }
  // the same glyphs through the font path (JRF in wasm): text node area equals the reference fill of the glyph outline
  const core = await Core.create(fs.readFileSync(WF)); const font = core.font(fs.readFileSync(R + 'web/dejavu.jrf')); const per = [];
  for (const ch of ['o', '8', 'a', 'B', 'Q']) for (const px of [10, 16, 48]) { const sc = core.createScene(400, 200, 1); sc.load(new DL().node(1).text(10, 100, px, rgba(0, 0, 0), font, ch));
    const v = new Float32Array(sc.buf(0).slice().buffer); let A = 0, neg = 0; for (let i = 0; i + 11 < v.length; i += 12) { const a = triA([v[i], v[i + 1]], [v[i + 4], v[i + 5]], [v[i + 8], v[i + 9]]); A += Math.abs(a); }
    const g = G[ch], s = px / 2048, cs = flat(g[1].flatMap(sub => sub), s, 0.05), ref = refArea(cs, false); per.push({ ch, px, rel: +(Math.abs(A - ref) / ref).toExponential(2) }); sc.free(); }
  ok('glyph_font_path', per.every(p => p.rel < 0.02), { per, note: 'font path flattens at 0.2 device px; reference at 0.05 px' });
}

// ---------- 3. fuzz: 10,000+ random polygons ----------
{ let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
  const simple = (c) => { const n = c.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      const [a, b, p, q] = [c[i], c[(i + 1) % n], c[j], c[(j + 1) % n]]; const d1 = triA(a, b, p), d2 = triA(a, b, q), d3 = triA(p, q, a), d4 = triA(p, q, b); if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return false; } return true; };
  const st = { polys: 0, trap: 0, earFail: 0, nzFail: 0, eoFail: 0, nonFinite: 0, earChecked: 0, maxRel: 0, kinds: {} , samples: [] };
  const check = (name, got, ref, scale) => { const err = Math.abs(got - ref), tol = 1e-5 * Math.max(scale, 1e-30) + 1e-4 * ref; const rel = err / Math.max(scale, 1e-30); if (rel > st.maxRel) st.maxRel = rel; return err <= tol; };
  const N = 10000;
  for (let it = 0; it < N; it++) { const kind = it % 4; let cs; const S = [1, 1e-3, 1e3, 1e5][(rnd() * 4) | 0];
    if (kind === 0 || kind === 1) { // star-shaped simple polygon with duplicates, collinear midpoints, grid snapping
      const n = 3 + ((rnd() * 40) | 0); const ang = Array.from({ length: n }, () => rnd() * Math.PI * 2).sort((a, b) => a - b); let c = ang.map(a => { const r = 0.2 + rnd(); return [Math.cos(a) * r, Math.sin(a) * r]; });
      if (kind === 1) { const snap = 4 + ((rnd() * 12) | 0); c = c.map(p => [Math.round(p[0] * snap) / snap, Math.round(p[1] * snap) / snap]); }
      const d = []; for (const p of c) { d.push(p); if (rnd() < 0.1) d.push([p[0], p[1]]); if (rnd() < 0.15) { const q = c[(c.indexOf(p) + 1) % c.length]; d.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); } }
      cs = [d.map(p => [fr(p[0] * S), fr(p[1] * S)])];
    } else if (kind === 2) { // random self-intersecting, 1-3 contours
      const k = 1 + ((rnd() * 3) | 0); cs = []; for (let j = 0; j < k; j++) { const n = 3 + ((rnd() * 20) | 0); cs.push(Array.from({ length: n }, () => [fr((rnd() < 0.2 ? Math.round(rnd() * 8) / 8 : rnd()) * S), fr((rnd() < 0.2 ? Math.round(rnd() * 8) / 8 : rnd()) * S)])); }
    } else { // degenerate: collinear, repeated point, tiny, slivers, NaN/Inf, 0-2 points
      const t = (rnd() * 7) | 0; const n = 3 + ((rnd() * 10) | 0);
      cs = [[() => Array.from({ length: n }, () => { const u = rnd(); return [u * S, 2 * u * S]; }), () => Array.from({ length: n }, () => [S, S]), () => Array.from({ length: n }, () => [rnd() * 1e-30, rnd() * 1e-30]),
        () => Array.from({ length: n }, (_, i) => [i * S, (i % 2) * 1e-6 * S]), () => [[0, 0], [NaN, 1], [1, 1], [Infinity, 0], [1, -Infinity]], () => [[0, 0], [1, 1]].slice(0, (rnd() * 3) | 0),
        () => [[0, 0], [S, 0], [S, S], [S, 0], [0, 0], [0, S]]][t]()].map(c => c.map(p => [fr(p[0]), fr(p[1])]));
    }
    st.polys++; st.kinds[kind] = (st.kinds[kind] || 0) + 1;
    try { const fin = cs.every(c => c.every(p => Number.isFinite(p[0]) && Number.isFinite(p[1])));
      const nz = tess(cs, false), eo = tess(cs, true); const sn = triStats(nz), se = triStats(eo); if (!sn.finite || !se.finite) st.nonFinite++;
      if (fin) { const sc = bboxA(cs); const rn = refArea(cs, false), re = refArea(cs, true);
        if (!check('nz', sn.abs, rn, sc) || sn.neg) { st.nzFail++; if (st.samples.length < 5) st.samples.push({ it, kind, rule: 'nz', got: sn.abs, ref: rn, neg: sn.neg }); }
        if (!check('eo', se.abs, re, sc) || se.neg) { st.eoFail++; if (st.samples.length < 5) st.samples.push({ it, kind, rule: 'eo', got: se.abs, ref: re, neg: se.neg }); }
        if (kind <= 1 && simple(cs[0])) { st.earChecked++; const e = ear(cs[0]); const ee = triStats(e); if (!check('ear', ee.abs, rn, sc)) { st.earFail++; if (st.samples.length < 5) st.samples.push({ it, kind, rule: 'ear', got: ee.abs, ref: rn }); } }
      } else { ear(cs[0] || []); }
    } catch (e) { st.trap++; if (st.samples.length < 5) st.samples.push({ it, kind, trap: e.message }); }
  }
  ok('fuzz_10000', st.trap === 0 && st.nzFail === 0 && st.eoFail === 0 && st.earFail === 0 && st.nonFinite === 0, st);
}

// ---------- 4. hit order with overlapping nodes, hover enter/leave, click ----------
const core = await Core.create(fs.readFileSync(WF)); const font = core.font(fs.readFileSync(R + 'web/dejavu.jrf'));
{ const s = core.createScene(300, 200, 1); const C = rgba(200, 0, 0);
  s.load(new DL().node(1, NF.HIT).rect(0, 0, 100, 100, C).node(2, NF.HIT).rect(50, 50, 100, 100, C).node(3, 0).rect(60, 60, 20, 20, C)
    .node(4, NF.HIT | NF.HIDDEN).rect(0, 0, 300, 200, C).node(5).rect(200, 0, 50, 50, C).hit(200, 0, 100, 100).node(6, NF.HIT, [1, 0, 0, 1, 0, 150]).rect(0, 0, 40, 40, C));
  const h = (x, y) => s.hit(x, y); const exp = [[10, 10, 1], [70, 70, 2], [120, 120, 2], [160, 160, null], [270, 80, 5], [20, 170, 6], [20, 140, null]];
  const got = exp.map(([x, y]) => h(x, y)); const pass1 = exp.every((e, i) => got[i] === e[2]);
  s.events(); const seq = []; const mv = (k, x, y, b = 0) => { for (const e of s.pointer(k, x, y, b)) seq.push(e.type + ':' + e.id); };
  mv(0, 10, 10); mv(0, 20, 20); mv(0, 70, 70); mv(0, 120, 120); mv(0, 160, 160); mv(0, 70, 70); mv(1, 70, 70, 1); mv(2, 72, 71); mv(1, 70, 70, 1); mv(0, 10, 10, 1); mv(2, 10, 10); mv(3, 0, 0);
  const want = 'enter:1,leave:1,enter:2,leave:2,enter:2,down:2,up:2,click:2,down:2,leave:2,enter:1,up:2,leave:1'; // v3: UP goes to the pressed node (capture)
  s.patch(new Patch().flags(2, NF.HIT | NF.HIDDEN)); const hid = h(70, 70); s.patch(new Patch().flags(2, NF.HIT));
  ok('hit_order_hover', pass1 && seq.join(',') === want && hid === 1, { got, seq: seq.join(','), want, afterHide: hid }); s.free(); }

// ---------- 5. scroll + clip: wheel, drag, touch-style drag, offsets readable, clipping of hits ----------
{ const s = core.createScene(300, 300, 2); const d = new DL().node(1, NF.HIT).rect(0, 0, 300, 40, rgba(0, 0, 255)).group(10, GF.SCROLL_Y, 20, 50, 200, 200, 200, 1000);
  for (let i = 0; i < 50; i++) d.node(100 + i, NF.HIT).rect(0, i * 20, 200, 19, rgba(i * 5, 100, 0)); d.end(); s.load(d);
  const r = {}; r.top = s.hit(30, 60); s.wheel(50, 100, 0, 130); r.after = s.scrollPos(10); r.hit = s.hit(30, 60); r.outside = s.hit(30, 260);
  s.wheel(50, 100, 0, 99999); r.max = s.scrollPos(10)[1]; s.wheel(50, 100, 0, -99999); r.min = s.scrollPos(10)[1]; s.events();
  r.unconsumed = s.wheel(5, 10, 0, 50).map(e => e.type + ':' + e.id).join(','); const de = [];
  for (const [k, y, b] of [[1, 200, 1], [0, 198, 1], [0, 150, 1], [0, 100, 1], [2, 100, 0]]) de.push(...s.pointer(k, 50, y, b)); r.drag = s.scrollPos(10)[1];
  r.dragEv = de.filter(e => e.kind !== EV.ENTER && e.kind !== EV.LEAVE).map(e => e.type).join(',');
  s.scroll(10, 0, 400); r.prog = s.scrollPos(10); s.patch(new Patch().scroll(10, 0, 20)); r.patch = s.scrollPos(10)[1];
  // clip in the group table is snapped to device px (dpr 2)
  const g = new Float32Array(s.buf(1).slice().buffer); r.clip = Array.from(g.slice(8 + 4, 8 + 8));
  const pass = r.top === 100 && r.after[1] === 130 && r.hit === 107 && r.outside === null && r.max === 800 && r.min === 0 && r.unconsumed === 'wheel:1' && r.drag === 98 && r.dragEv === 'down,cancel,scroll,scroll,up' && r.prog[1] === 400 && r.patch === 20 && r.clip.join() === '20,50,220,250';
  r.hitIn = s.hit(30, 60); ok('scroll_clip_logic', pass && r.hitIn === 101, r); s.free(); }

// ---------- 6. incremental patch == full rebuild (randomised, 400 rounds) ----------
function resolved(sc) { const v = sc.buf(0).slice(), f = new Float32Array(v.buffer), u = new Uint32Array(v.buffer), g = new Float32Array(sc.buf(1).slice().buffer), rg = new Uint32Array(sc.buf(3).slice().buffer), out = [];
  for (let i = 0; i < rg.length; i += 2) for (let t = rg[i]; t + 2 < rg[i] + rg[i + 1]; t += 3) { const a = t * 4, b = a + 4, c = a + 8; if (triA([f[a], f[a + 1]], [f[b], f[b + 1]], [f[c], f[c + 1]]) === 0) continue;
    const G = u[a + 3] * 8, W = sc.w || 320, Hh = sc.hh || 320, cx0 = Math.max(g[G + 4], 0), cy0 = Math.max(g[G + 5], 0), cx1 = Math.min(g[G + 6], W), cy1 = Math.min(g[G + 7], Hh);
    const xs = [f[a], f[b], f[c]].map(v => v + g[G]), ys = [f[a + 1], f[b + 1], f[c + 1]].map(v => v + g[G + 1]);
    if (Math.max(...xs) <= cx0 || Math.min(...xs) >= cx1 || Math.max(...ys) <= cy0 || Math.min(...ys) >= cy1) continue; // fully clipped: invisible
    out.push([f[a] + g[G], f[a + 1] + g[G + 1], f[b] + g[G], f[b + 1] + g[G + 1], f[c] + g[G], f[c + 1] + g[G + 1], u[a + 2], u[b + 2], u[c + 2], g[G + 4], g[G + 5], g[G + 6], g[G + 7]].join()); }
  return out; }
{ let seed = 777; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }; const ri = (n) => (rnd() * n) | 0;
  const C = () => rgba(ri(256), ri(256), ri(256), 128 + ri(128)); let nextId = 1;
  const item = () => { const k = ri(5), x = ri(250), y = ri(250); return [['rect', x, y, 5 + ri(60), 5 + ri(40), C()], ['rrect', x, y, 10 + ri(60), 10 + ri(40), ri(12), C()], ['border', x, y, 10 + ri(60), 10 + ri(40), ri(10), 1 + ri(4), C()],
    ['path', [['M', x, y], ['L', x + 40, y + 5], ['Q', x + 60, y + 50, x + 10, y + 40], ['Z'], ['M', x + 10, y + 10], ['L', x + 20, y + 30], ['L', x + 30, y + 12], ['Z']], C(), rnd() < 0.5], ['text', x, y + 20, 8 + ri(20), C(), font, 'Ag8 Q,' + ri(1000), { maxw: rnd() < 0.5 ? 40 + ri(80) : 0, ellipsis: rnd() < 0.5, align: ri(3) }]][k]; };
  const mkNode = () => ({ t: 'n', id: nextId++, flags: rnd() < 0.5 ? NF.HIT : 0, xf: rnd() < 0.3 ? [1, 0, 0, 1, ri(20), ri(20)] : null, items: Array.from({ length: 1 + ri(3) }, item) });
  const mkGroup = () => ({ t: 'g', id: nextId++, flags: ri(4), rect: [ri(100), ri(100), 50 + ri(150), 50 + ri(150)], content: [300, 600], kids: Array.from({ length: ri(4) }, mkNode) });
  const writeItems = (b, its) => { for (const i of its) b[i[0]](...i.slice(1)); };
  const writeNode = (b, n) => { b.node(n.id, n.flags, n.xf); writeItems(b, n.items); };
  const writeE = (b, e) => { if (e.t === 'n') writeNode(b, e); else { b.group(e.id, e.flags, ...e.rect, ...e.content); for (const k of e.kids) writeNode(b, k); b.end(); } };
  const model = Array.from({ length: 12 }, () => rnd() < 0.25 ? mkGroup() : mkNode());
  const full = () => { const d = new DL(); for (const e of model) writeE(d, e); return d; };
  const s = core.createScene(320, 320, 1.5); s.load(full()); let rounds = 0, mism = 0, mismC = 0, skipped = 0, firstBad = null, compactions = 0;
  const all = () => { const L = []; for (const e of model) { L.push([e, model, null]); if (e.t === 'g') for (const k of e.kids) L.push([k, e.kids, e]); } return L; };
  for (let r = 0; r < 400; r++) { const p = new Patch(); const nops = 1 + ri(4);
    for (let o = 0; o < nops; o++) { const L = all(), pick = L.length ? L[ri(L.length)] : null, op = ri(9);
      if (op === 0 && pick) { p.remove(pick[0].id); pick[1].splice(pick[1].indexOf(pick[0]), 1); }
      else if (op === 1) { const e = pick && pick[2] === null && rnd() < 0.3 ? mkGroup() : mkNode(); if (pick && (e.t === 'n' || pick[2] === null)) { p.insert(pick[0].id, b => writeE(b, e)); pick[1].splice(pick[1].indexOf(pick[0]), 0, e); } else { p.insert(0, b => writeE(b, e)); model.push(e); } }
      else if (op === 2) { const gs = model.filter(e => e.t === 'g'); if (gs.length) { const g = gs[ri(gs.length)], n = mkNode(); p.append(g.id, b => writeNode(b, n)); g.kids.push(n); } }
      else if (pick && pick[0].t === 'n') { const n = pick[0];
        if (op === 3) { n.items = Array.from({ length: 1 + ri(3) }, item); p.replace(n.id, b => writeItems(b, n.items)); }
        else if (op === 4) { n.xf = [1 + rnd() * 0.5, 0, 0, 1, ri(30), ri(30)]; p.xform(n.id, n.xf); }
        else if (op === 5) { const c = C(); for (const i of n.items) { const k = i[0] === 'text' ? 4 : i[0] === 'path' ? 2 : i.length - 1; i[k] = c; } p.color(n.id, c); }
        else if (op === 6) { n.flags ^= NF.HIDDEN; p.flags(n.id, n.flags); } }
      else if (pick && pick[0].t === 'g') { const g = pick[0]; if (op === 7) { p.scroll(g.id, ri(200), ri(400)); } else { g.rect = [ri(100), ri(100), 50 + ri(150), 50 + ri(150)]; p.grect(g.id, ...g.rect, ...g.content); } } }
    skipped += s.patch(p); rounds++;
    // fresh rebuild of the model, with the same scroll offsets
    const f = core.createScene(320, 320, 1.5); f.load(full()); const sp = new Patch(); let any = false; for (const e of model) if (e.t === 'g') { const [x, y] = s.scrollPos(e.id); if (x || y) { sp.scroll(e.id, x, y); any = true; } } if (any) f.patch(sp);
    const A = resolved(s), B = resolved(f); if (A.join('|') !== B.join('|')) { mism++; if (!firstBad) firstBad = { round: r, a: A.length, b: B.length, i: A.findIndex((x, i) => x !== B[i]) }; }
    if (r % 50 === 49) { s.compact(); compactions++; if (resolved(s).join('|') !== B.join('|')) mismC++; }
    f.free(); }
  const verts = s.buf(0).length / 16; ok('patch_equals_rebuild', mism === 0 && mismC === 0 && skipped === 0, { rounds, mismatches: mism, afterCompactMismatch: mismC, skipped, firstBad, arenaVerts: verts, ranges: s.buf(3).length / 8 });
  // dirty ranges: a colour patch uploads only its slot
  s.compact(); core.x.jrd_clean(s.h); const L = all().filter(e => e[0].t === 'n' && !(e[0].flags & NF.HIDDEN)); const n = L[0][0]; s.patch(new Patch().color(n.id, rgba(1, 2, 3)));
  const dr = Array.from(new Uint32Array(s.buf(4).slice().buffer)); ok('dirty_range_upload', dr.length === 2 && dr[1] < verts && (s.flags() & 16) === 0, { dirty: dr, totalVerts: verts, flags: s.flags() });
  // malformed patch: rejected, nothing applied; duplicate id: skipped count
  const before = resolved(s).join('|'); const bad = new Patch().color(n.id, rgba(9, 9, 9)).bytes(); const trunc = bad.slice(0, bad.length - 4);
  let threw = false; try { s.patch(trunc); } catch (e) { threw = true; } const dup = s.patch(new Patch().insert(0, b => b.node(n.id).rect(0, 0, 5, 5, 0xff000000)));
  ok('patch_errors', threw && resolved(s).join('|') === before && dup === 1, { malformedRejected: threw, duplicateSkipped: dup });
  s.free(); }

// ---------- 7. multi-scene isolation (draw-list scenes and legacy scenes by handle) ----------
{ const a = core.createScene(200, 200, 1), b = core.createScene(400, 300, 2); a.load(new DL().node(1, NF.HIT).rect(0, 0, 50, 50, rgba(255, 0, 0)).node(2).text(5, 80, 14, rgba(0, 0, 0), font, 'scene A'));
  const snap = (s) => [0, 1, 2, 3].map(k => Buffer.from(s.buf(k)).toString('base64')).join('/'); const A0 = snap(a); a.events();
  b.load(new DL().node(1, NF.HIT).rect(0, 0, 400, 300, rgba(0, 255, 0)).group(7, GF.SCROLL_Y, 0, 0, 100, 100, 100, 900).node(8, NF.HIT).rect(0, 0, 100, 900, 0xff00ffff).end());
  for (let i = 0; i < 50; i++) { b.patch(new Patch().replace(1, p => p.rect(i, i, 100, 100, rgba(i, 0, 0)))); b.pointer(0, i, i); b.wheel(10, 10, 0, 5); }
  const c = core.createScene(10, 10, 1); c.load(new DL().node(1).rect(0, 0, 5, 5, 0xffffffff)); b.free(); const d = core.createScene(50, 50, 3);
  const isoDl = snap(a) === A0 && a.events().length === 0 && a.scrollPos(7)[1] === 0 && a.hit(10, 10) === 1 && d.h === 2 && c.h === 3;
  // legacy scenes by handle: room + coin + fish in one instance, interleaved, must equal one-instance-per-scene jr_init output
  const W = fs.readFileSync(WF); const x = await inst(WF); const hs = []; const names = ['room.jrb', 'coin.jrb', 'fish.jrb'];
  for (const nm of names) { const bb = fs.readFileSync(R + 'web/' + nm); const p = x.jr_alloc(bb.length); new Uint8Array(x.memory.buffer, p, bb.length).set(bb); hs.push(x.jrs_new(800, 600, 2, 0)); }
  let isoL = true; const det = [];
  for (let t = 0; t <= 2000; t += 400) for (let i = 0; i < 3; i++) { x.jrs_frame(hs[i], t); }
  for (let i = 0; i < 3; i++) { const y = await inst(WF); const bb = fs.readFileSync(R + 'web/' + names[i]); const p = y.jr_alloc(bb.length); new Uint8Array(y.memory.buffer, p, bb.length).set(bb); y.jr_init(800, 600, 2, 0);
    for (let t = 0; t <= 2000; t += 400) y.jr_frame(t);
    for (const k of [0, 1, 2, 3, 5, 6]) { const A = Buffer.from(new Uint8Array(x.memory.buffer, x.jrs_ptr(hs[i], k), x.jrs_len(hs[i], k))), B = Buffer.from(new Uint8Array(y.memory.buffer, y.jr_ptr(k), y.jr_len(k))); if (!A.equals(B)) { isoL = false; det.push(names[i] + ' k' + k); } } }
  ok('multi_scene_isolation', isoDl && isoL && hs.every(h => h > 0), { dl: isoDl, legacy: isoL, handles: hs, det, reuseHandle: d.h }); }

// ---------- text layout: measure / fit / ellipsis ----------
{ const w = core.measure(font, 16, 'Hello'), n = core.fit(font, 16, 'Hello, world of tables', 60, true), m = core.metrics(font);
  const s = core.createScene(200, 50, 1); s.load(new DL().node(1).text(0, 20, 16, 0xff000000, font, 'Hello, world of tables', { maxw: 60, ellipsis: true })); const v1 = s.buf(0).length;
  s.load(new DL().node(1).text(0, 20, 16, 0xff000000, font, 'Hello, world of tables')); const v2 = s.buf(0).length;
  ok('text_measure_fit', w > 30 && w < 50 && n > 2 && n < 8 && m.upm === 2048 && v1 < v2, { width: w, fit: n, metrics: m, vertsEllipsis: v1 / 16, vertsFull: v2 / 16 }); s.free(); }

// ---------- v2: hit state after any patch sequence == fresh load (property test), REPLACE_F, COLOR_ITEM ----------
{ let seed = 4242; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }; const ri = (n) => (rnd() * n) | 0;
  const C = () => rgba(ri(256), ri(256), ri(256), 255); let nextId = 1;
  const item = () => { const k = ri(4), x = ri(200), y = ri(200); return k === 0 ? ['rect', x, y, 5 + ri(60), 5 + ri(40), C()] : k === 1 ? ['rrect', x, y, 10 + ri(60), 10 + ri(40), ri(8), C()] : k === 2 ? ['border', x, y, 10 + ri(60), 10 + ri(40), 3, 2, C()] : ['text', x, y + 16, 12 + ri(8), C(), font, 'Hit ' + ri(99)]; };
  const hitR = () => rnd() < 0.5 ? [ri(200), ri(200), 5 + ri(80), 5 + ri(80)] : null;
  const FL = () => [0, NF.HIT, NF.HIT | NF.MOVE, NF.HIDDEN, NF.HIT | NF.HIDDEN][ri(5)];
  const mk = () => { const n = { id: nextId++, flags: FL(), xf: rnd() < 0.3 ? [1, 0, 0, 1, ri(30), ri(30)] : null, items: Array.from({ length: 1 + ri(3) }, item), hit: hitR() }; if (n.hit) n.flags |= NF.HIT; return n; };
  const wr = (b, n) => { b.node(n.id, n.flags, n.xf); for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); };
  let model = Array.from({ length: 10 }, mk); const fresh = () => { const d = new DL(); for (const n of model) wr(d, n); return d; };
  const s = core.createScene(320, 320, 1); s.load(fresh()); let bad = 0, vbad = 0, firstBad = null, ops = 0;
  const colIdx = (it) => it[0] === 'text' ? 4 : it[0] === 'border' ? 7 : it[0] === 'rrect' ? 6 : 5;
  for (let r = 0; r < 500; r++) { const p = new Patch(); for (let o = 0, no = 1 + ri(4); o < no; o++) { ops++; const n = model[ri(model.length)], op = ri(8);
      if (!n) continue;
      if (op === 0) { const f = FL(); n.flags = f; if (!(f & NF.HIT)) n.hit = null; p.flags(n.id, f); }
      else if (op === 1) { n.items = Array.from({ length: 1 + ri(3) }, item); n.hit = hitR(); if (n.hit) n.flags |= NF.HIT; p.replace(n.id, b => { for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); }); }
      else if (op === 2) { n.flags = FL(); n.items = Array.from({ length: 1 + ri(3) }, item); n.hit = hitR(); if (n.hit) n.flags |= NF.HIT; p.replace(n.id, b => { for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); }, n.flags & ~NF.HIT | (n.flags & NF.HIT)); }
      else if (op === 3) { n.xf = [1, 0, 0, 1, ri(40), ri(40)]; p.xform(n.id, n.xf); }
      else if (op === 4) { const k = ri(n.items.length + 1), c = C(); if (k < n.items.length) n.items[k][colIdx(n.items[k])] = c; p.colorItem(n.id, k, c); }
      else if (op === 5) { p.remove(n.id); model = model.filter(q => q !== n); }
      else if (op === 6) { const m = mk(); p.insert(n.id, b => wr(b, m)); model.splice(model.indexOf(n), 0, m); }
      else { const c = C(); for (const i of n.items) i[colIdx(i)] = c; p.color(n.id, c); } }
    s.patch(p); const f = core.createScene(320, 320, 1); f.load(fresh());
    for (let y = 0; y < 320; y += 6) for (let x = 0; x < 320; x += 6) if (s.hit(x, y) !== f.hit(x, y)) { bad++; if (!firstBad) firstBad = { r, x, y, a: s.hit(x, y), b: f.hit(x, y) }; }
    if (resolved(s).join('|') !== resolved(f).join('|')) vbad++; f.free(); }
  ok('hit_patch_property', bad === 0 && vbad === 0, { rounds: 500, ops, gridPoints: 54 * 54, hitMismatches: bad, vertexMismatches: vbad, firstBad });
  // REPLACE_F carries flags; old REPLACE + FLAGS still work; dropping HIT clears an explicit hit rect
  const a = core.createScene(100, 100, 1); a.load(new DL().node(5, NF.HIT).rect(10, 10, 50, 20, 0xff0000ff).hit(0, 0, 80, 80));
  const h0 = a.hit(70, 70); a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff), 0)); const h1 = a.hit(20, 15);
  a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff), NF.HIT)); const h2 = a.hit(20, 15), h3 = a.hit(70, 70);
  a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff).hit(0, 0, 80, 80)).flags(5, 0)); const h4 = a.hit(70, 70);
  ok('replace_with_flags', h0 === 5 && h1 === null && h2 === 5 && h3 === null && h4 === null, { h: [h0, h1, h2, h3, h4] });
  // COLOR_ITEM: only that item's vertices change and only they are uploaded; equals a fresh load with that colour
  const mkc = (c1) => new DL().node(1, NF.HIT).rrect(0, 0, 100, 30, 6, 0xffeeeeee).text(8, 20, 14, c1, font, 'Hover row').border(0, 0, 100, 30, 6, 1, 0xff888888);
  const b = core.createScene(120, 40, 2); b.load(mkc(0xff000000)); core.x.jrd_clean(b.h); b.patch(new Patch().colorItem(1, 1, 0xff0000ff));
  const dr = Array.from(new Uint32Array(b.buf(4).slice().buffer)); const fb = core.createScene(120, 40, 2); fb.load(mkc(0xff0000ff));
  const same = Buffer.from(b.buf(0)).equals(Buffer.from(fb.buf(0))); const skip = b.patch(new Patch().colorItem(1, 9, 0)); const total = b.buf(0).length / 16;
  ok('color_item', same && dr.length === 2 && dr[1] < total && skip === 1, { equalsFresh: same, dirty: dr, totalVerts: total, badIndexSkipped: skip });
  a.free(); b.free(); fb.free(); s.free(); }

// ---------- v2: word wrap in wasm ----------
{ const W = (str, maxw, o) => core.wrap(font, 16, str, maxw, o); const T = (r) => r.lines.map(l => l.text);
  const r1 = W('The quick brown fox jumps over the lazy dog', 120), r2 = W('line one\nline two\n\nafter blank', 1000), r3 = W('Supercalifragilisticexpialidocious', 60);
  const r4 = W('alpha beta gamma delta epsilon zeta eta theta iota kappa', 100, { maxLines: 2, ellipsis: true }), r5 = W('', 100), r6 = W('ends with newline\n', 1000);
  const fits = (r, mw) => r.lines.every(l => l.width <= mw + 1e-3);
  const det = JSON.stringify(W('The quick brown fox jumps over the lazy dog', 120)) === JSON.stringify(r1);
  const c1 = r1.count >= 3 && fits(r1, 120) && T(r1).join(' ') === 'The quick brown fox jumps over the lazy dog';
  const c2 = JSON.stringify(T(r2)) === JSON.stringify(['line one', 'line two', '', 'after blank']);
  const c3 = r3.count > 1 && fits(r3, 60) && T(r3).join('') === 'Supercalifragilisticexpialidocious' && r3.lines.every(l => l.end > l.start);
  const c4 = r4.count === 2 && r4.lines[1].ellipsis && fits(r4, 100) && r4.height === 2 * 20;
  const c5 = r5.count === 1 && r6.count === 2;
  // drawn box: lines within [x, x + maxw], centre alignment symmetric, line count from est bounds
  const s = core.createScene(400, 400, 1); const bbox = () => { const f = new Float32Array(s.buf(0).slice().buffer); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < f.length; i += 4) { if (f[i] === 0 && f[i + 1] === 0) continue; x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]); } return [x0, x1, y0, y1]; };
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120)); const bl = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120, { align: 2 })); const br = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'abc', 120, { align: 1 })); const bc = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120, { lineHeight: 22, maxLines: 2, ellipsis: true })); const bm = bbox();
  const c6 = bl[0] >= 9 && bl[1] <= 130 && br[1] <= 130.5 && br[1] > 125 && Math.abs((bc[0] - 10) - (130 - bc[1])) < 2 && bm[3] < 30 + 22 + 6 && bl[3] > 30 + 2 * 20;
  // performance: 1000-line paragraph (~56k chars)
  const para = Array.from({ length: 1000 }, (_, i) => 'Line ' + i + ' of a long paragraph with several words to wrap').join('\n'); const t0 = performance.now(); let n = 0; for (let k = 0; k < 10; k++) n = core.wrap(font, 14, para, 160).count; const ms = (performance.now() - t0) / 10;
  ok('text_wrap', det && c1 && c2 && c3 && c4 && c5 && c6, { det, c1, c2, c3, c4, c5, c6, lines: T(r1), r4: T(r4), wrap1000LinesMs: +ms.toFixed(2), wrappedLines: n, chars: para.length, bl, br, bc, bm }); s.free(); }

// ---------- v2: missing glyphs, coverage ----------
{ const m = core.metrics(font), cov = core.coverage(font); const s = core.createScene(300, 60, 1);
  const vlen = (str) => { s.load(new DL().node(1).text(0, 30, 20, 0xff000000, font, str)); return s.buf(0).length / 16; };
  const wHan = core.measure(font, 20, '\u6f22'), wNd = m.upm * 0.6 * 20 / m.upm, wA = core.measure(font, 20, 'A');
  const drawn = vlen('\u6f22') > 0 && vlen('\u6f22') === vlen('\u4e00'); // notdef box, same for any missing char
  const ctrl = core.measure(font, 20, 'a\tb') === core.measure(font, 20, 'ab') && vlen('a\tb') === vlen('ab');
  const bboxW = (str) => { s.load(new DL().node(1).text(0, 30, 20, 0xff000000, font, str + 'I')); const f = new Float32Array(s.buf(0).slice().buffer); let x1 = -1e9; for (let i = 0; i < f.length; i += 4) x1 = Math.max(x1, f[i]); return x1; };
  const agree = Math.abs((bboxW('\u6f22\u6f22') - bboxW('')) - 2 * wNd) < 0.01; // drawing advances by exactly the measured notdef width
  const has = core.hasGlyph(font, 'A') && core.hasGlyph(font, '\u00e9') && core.hasGlyph(font, '\u2192') && core.hasGlyph(font, ' ') && !core.hasGlyph(font, '\u6f22') && !core.hasGlyph(font, 10);
  ok('missing_glyphs_coverage', Math.abs(wHan - wNd) < 1e-4 && drawn && ctrl && agree && has && cov.length === m.glyphs && wA > 0, { notdefWidth: wHan, glyphs: m.glyphs, coverageLen: cov.length, drawn, ctrl, agree, has, latin1: cov.filter(c => c >= 0xa0 && c <= 0xff).length }); s.free(); }

// ---------- v2: classic build + basE91 / base64 embedding ----------
{ const { execFileSync } = await import('child_process'); const tmp = '/tmp/jr_b91_' + process.pid;
  execFileSync('python3', ['-c', `import sys,base64;sys.path.insert(0,'${R}tools/exp7');sys.argv=['e'];exec(open('${R}tools/exp7/embed.py').read().split('args = sys.argv')[0]);d=open('${WF}','rb').read();open('${tmp}.b91','w').write(wrap(b91(d)));open('${tmp}.b64','w').write(base64.b64encode(d).decode());
import random;random.seed(5);open('${tmp}.rnd','wb').write(bytes(random.getrandbits(8) for _ in range(9973)));open('${tmp}.rnd91','w').write(b91(open('${tmp}.rnd','rb').read()))`]);
  const wasm = fs.readFileSync(WF), { b91ToBytes, b64ToBytes } = await import('../../web/exp7/jrender.js');
  const t91 = fs.readFileSync(tmp + '.b91', 'utf8'), ok91 = Buffer.from(b91ToBytes(t91)).equals(wasm), ok64 = Buffer.from(b64ToBytes(fs.readFileSync(tmp + '.b64', 'utf8'))).equals(wasm);
  const okR = Buffer.from(b91ToBytes(fs.readFileSync(tmp + '.rnd91', 'utf8'))).equals(fs.readFileSync(tmp + '.rnd'));
  const cls = fs.readFileSync(R + 'web/exp7/jrender.classic.js', 'utf8'); const g = {}; new Function('globalThis', cls)(g); const J = g.JRender;
  const c2 = await J.Core.create(J.b91ToBytes(t91)); const s2 = c2.createScene(50, 50, 1); s2.load(new J.DL().node(3, J.NF.HIT).rect(0, 0, 20, 20, J.rgba(1, 2, 3)));
  const ascii = /^[\x20-\x7e\n]*$/.test(cls);
  for (const e of ['.b91', '.b64', '.rnd', '.rnd91']) fs.unlinkSync(tmp + e);
  ok('classic_build_embed', ok91 && ok64 && okR && ascii && s2.hit(5, 5) === 3, { b91: ok91, b64: ok64, random: okR, ascii, b91Bytes: t91.replace(/\n/g, '').length, b64Bytes: Math.ceil(wasm.length / 3) * 4, wasmBytes: wasm.length }); }


// ---------- v3: drag events, capture, modifiers, threshold ----------
{ const { EV: E, MOD } = await import('../../web/exp7/jrender.js'); const s = core.createScene(300, 200, 1);
  s.load(new DL().node(1, NF.HIT | NF.DRAG).rect(10, 10, 50, 50, 0xff0000ff).node(2, NF.HIT).rect(100, 10, 50, 50, 0xff00ff00)
    .group(9, GF.SCROLL_Y, 0, 80, 300, 100, 300, 400).node(3, NF.HIT | NF.DRAG).rect(10, 10, 40, 40, 0xff0000ff).end());
  const L = []; s.onevent = (e) => L.push(e); const seq = () => L.map(e => e.type + ':' + e.id).join(',');
  s.pointer(1, 20, 20, 1, 7, MOD.SHIFT | MOD.ALT); const down = L.find(e => e.type === 'down'); s.pointer(0, 22, 21, 1, 7, 0); const pre = L.filter(e => e.type === 'drag').length;
  s.pointer(0, 40, 30, 1, 7, MOD.CTRL); s.pointer(0, 400, 300, 1, 7, MOD.META); const drags = L.filter(e => e.type === 'drag'); const ds = L.find(e => e.type === 'dragstart');
  s.pointer(2, 400, 300, 0, 7, 0); const up = L.find(e => e.type === 'up'), de = L.find(e => e.type === 'dragend');
  const c1 = down && down.id === 1 && down.shift && down.alt && !down.ctrl && down.pointerId === 7 && down.x === 20 && down.sx === 20 && pre === 0;
  const c2 = ds && ds.id === 1 && drags.length === 2 && drags[1].id === 1 && drags[1].x === 400 && drags[1].a === 380 && drags[1].b === 280 && drags[1].meta && drags[0].ctrl;
  const c3 = up && up.id === 1 && de && de.code === 0 && !L.some(e => e.type === 'click'); const s1 = seq(); L.length = 0;
  // non-drag node: click still works, no drag events past the threshold; UP outside -> no click
  s.pointer(1, 110, 20, 1); s.pointer(0, 130, 40, 1); s.pointer(2, 130, 40, 0); const c4 = !L.some(e => e.type.startsWith('drag')) && L.some(e => e.type === 'click' && e.id === 2); L.length = 0;
  s.pointer(1, 110, 20, 1); s.pointer(2, 250, 20, 0); const c5 = L.some(e => e.type === 'up' && e.id === 2) && !L.some(e => e.type === 'click'); L.length = 0;
  // drag node inside a scroll group does not scroll the group; x, y in group content space, vx, vy in scene px; cancel -> dragend code 1
  s.pointer(1, 20, 100, 1); s.pointer(0, 20, 60, 1); const sp = s.scrollPos(9); const dg = L.find(e => e.type === 'drag'); s.pointer(4, 0, 0, 0); const ce = L.find(e => e.type === 'dragend');
  const c6 = sp[1] === 0 && dg && dg.id === 3 && dg.y === -20 && dg.sy === 60 && ce && ce.code === 1 && L.some(e => e.type === 'cancel'); L.length = 0;
  // empty area still scroll-drags the group; threshold setting
  s.pointer(1, 200, 150, 1); s.pointer(0, 200, 100, 1); s.pointer(2, 200, 100, 0); const c7 = s.scrollPos(9)[1] > 0;
  s.scroll(9, 0, 0); s.dragThreshold(20); L.length = 0; s.pointer(1, 20, 20, 1); s.pointer(0, 30, 20, 1); const c8a = !L.some(e => e.type === 'dragstart'); s.pointer(0, 45, 20, 1); const c8 = c8a && L.some(e => e.type === 'dragstart'); s.pointer(2, 45, 20, 0);
  const c9 = s.nodeFlags(1) === (NF.HIT | NF.DRAG) && s.nodeFlags(2) === NF.HIT && s.nodeFlags(77) === 0;
  ok('drag_events', c1 && c2 && c3 && c4 && c5 && c6 && c7 && c8 && c9, { c1, c2, c3, c4, c5, c6, c7, c8, c9, seq: s1 }); s.free(); }

// ---------- v3: rich text runs ----------
{ const runs = [{ text: 'Plain text, ' }, { text: 'bold words', bold: true }, { text: ' and ' }, { text: 'italic', italic: true, color: 0xff2040c0 }, { text: ', a ' },
    { text: 'chip', bg: 0xffe0e8ff, radius: 6, hit: 77 }, { text: ' then ' }, { text: 'BIG', size: 30 }, { text: ' underline', underline: true }, { text: ' strike', strike: true }, { text: '\nhard break line' }];
  const o = { maxWidth: 220, size: 16, lineHeight: 1.25 }; const L = core.richLayout(runs, o, 10, 20), L2 = core.richLayout(runs, o, 10, 20);
  const det = JSON.stringify(L) === JSON.stringify(L2);
  const fit = L.lines.every(l => l.width <= 220 + 0.01) && L.frags.every(f => f.x >= 10 - 4 - 0.01 && f.x + f.w <= 230 + 4.01);
  const all = runs.map((r, i) => L.frags.filter(f => f.run === i).map(f => f.text).join('')).join(''); const joined = runs.map(r => r.text).join('').replace(/\n/g, '');
  const textOk = all.replace(/ /g, '') === joined.replace(/ /g, '');
  // baseline shared by all frags of a line; the BIG run grows its line; hard break makes a new line
  const bigLine = L.frags.find(f => f.run === 7).line, lh = L.lines.map(l => l.height); const bigTaller = lh[bigLine] > Math.min(...lh) + 5;
  const hb = L.frags.find(f => f.run === 10 && f.text.startsWith('hard')); const hardOk = hb && hb.line === L.count - 1 && hb.x === 10;
  const mono = L.lines.every((l, i) => i === 0 || l.top >= L.lines[i - 1].top + L.lines[i - 1].height - 0.01) && Math.abs(L.height - lh.reduce((a, b) => a + b, 0)) < 0.01 && L.lines[0].top === 20;
  // measure == draw: drawn vertex bbox within the measured box; chip hit id at the chip rect, not elsewhere
  const s = core.createScene(400, 400, 1); s.load(new DL().node(1).richText(10, 20, runs, o));
  const f = new Float32Array(s.buf(0).slice().buffer); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < f.length; i += 4) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]); }
  const inBox = x0 >= 10 - 4 && x1 <= 10 + 220 + 4 && y0 >= 20 - 1 && y1 <= 20 + L.height + 1;
  const chip = L.runRects[5][0]; const hitChip = s.hit(chip.x + chip.w / 2, chip.y + chip.h / 2), hitOther = s.hit(12, 25);
  // ellipsis + maxLines; alignment
  const E = core.richLayout(runs, { ...o, maxLines: 2, ellipsis: true }), ell = E.count === 2 && E.frags.some(f => f.ellipsis) && E.lines.every(l => l.width <= 220.01);
  const C = core.richLayout([{ text: 'abc' }], { maxWidth: 200, align: 'center' }), R_ = core.richLayout([{ text: 'abc' }], { maxWidth: 200, align: 'right' });
  const al = Math.abs(C.frags[0].x - (200 - C.lines[0].width) / 2) < 0.01 && Math.abs(R_.frags[0].x + R_.frags[0].w - 200) < 0.6;
  // synthetic bold is wider than regular, italic does not change width
  const wB = core.richLayout([{ text: 'Hello', bold: true }], {}).lines[0].width, wR = core.richLayout([{ text: 'Hello' }], {}).lines[0].width, wI = core.richLayout([{ text: 'Hello', italic: true }], {}).lines[0].width;
  const bold = wB > wR && wI === wR; let boldReal = null;
  if (fs.existsSync(R + 'web/dejavu_bold.jrf')) { const bf = core.font(new Uint8Array(fs.readFileSync(R + 'web/dejavu_bold.jrf'))); const wRB = core.richLayout([{ text: 'Hello', bold: true }], { boldFont: bf }).lines[0].width; boldReal = { realBoldWidth: wRB, syntheticWidth: wB, regularWidth: wR, ok: wRB > wR }; }
  ok('rich_text', det && fit && textOk && bigTaller && hardOk && mono && inBox && hitChip === 77 && hitOther === null && ell && al && bold && (!boldReal || boldReal.ok),
    { det, fit, textOk, bigTaller, hardOk, mono, inBox, hitChip, hitOther, ell, al, bold, boldReal, lines: L.count, height: L.height, verts: f.length / 4 }); s.free(); }

// ---------- v3: TextEdit (grapheme-aware editing model) ----------
{ const { TextEdit, graphemeBounds } = await import('../../web/exp7/jrender.js');
  const fam = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}', flag = '\u{1f1fa}\u{1f1f8}', thumb = '\u{1f44d}\u{1f3fd}', comb = 'e\u0301', sur = '\u{1d11e}';
  const str = 'a' + fam + flag + thumb + comb + sur + 'z'; const want = [0, 1, 1 + fam.length, 1 + fam.length + 4, 1 + fam.length + 8, 1 + fam.length + 10, 1 + fam.length + 12, str.length];
  const gExp = [0, 1, 1 + fam.length, 1 + fam.length + 4, 1 + fam.length + 8, 1 + fam.length + 10, 1 + fam.length + 12, str.length];
  const gbA = JSON.stringify(graphemeBounds(str)), gbF = JSON.stringify(graphemeBounds(str, true)), gOk = gbA === JSON.stringify(gExp) && gbF === gbA;
  const m = new TextEdit({ value: str }); m.select(str.length); const steps = []; while (m.f > 0) { m.move(m.prev(m.f)); steps.push(m.f); }
  const back = JSON.stringify(steps) === JSON.stringify(gExp.slice(0, -1).reverse());
  m.select(0); m.move(m.next(m.next(0))); m.del(false); const bs = m.value === 'a' + flag + thumb + comb + sur + 'z'; m.del(false); m.del(true); const bs2 = m.value === thumb + comb + sur + 'z' && m.f === 0;
  m.select(3); const sn = m.f === 0; // an index inside a skin-tone emoji snaps down to its start, never splits it
  // no lone surrogates after any sequence of edits
  let lone = 0; const rnd = (() => { let x = 12345; return () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })(); const t = new TextEdit({ value: str + str });
  for (let k = 0; k < 2000; k++) { const r = rnd(); if (r < .2) t.move(Math.floor(rnd() * (t.value.length + 1)), rnd() < .5); else if (r < .4) t.del(rnd() < .5, rnd() < .3); else if (r < .6) t.insert([fam, 'x', comb, flag, 'ab cd'][k % 5]); else if (r < .7) t.undo(); else if (r < .75) t.redo(); else t.move(rnd() < .5 ? t.prev(t.f) : t.next(t.f), rnd() < .5);
    if (/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(t.value) || t.f !== t.snap(t.f) || t.a !== t.snap(t.a)) lone++; }
  // undo coalescing: typing 'hello' is one undo step; paste is its own; redo; maxLength in graphemes; single-line newline
  const u = new TextEdit(); for (const c of 'hello') u.insert(c); u.insert(' world!'); const u1 = u.value; u.undo(); const u2 = u.value; u.undo(); const u3 = u.value; u.redo(); const u4 = u.value;
  const undoOk = u1 === 'hello world!' && u2 === 'hello' && u3 === '' && u4 === 'hello';
  const ml = new TextEdit({ maxLength: 3 }); ml.insert('ab'); ml.insert(fam + 'cd'); const mlOk = ml.value === 'ab' + fam && ml.graphemes() === 3;
  const sl = new TextEdit(); sl.insert('a\nb\r\nc'); const ml2 = new TextEdit({ multiline: true }); ml2.insert('a\r\nb'); const nlOk = sl.value === 'a b c' && ml2.value === 'a\nb';
  // word jumps, double-click word, line start/end
  const w = new TextEdit({ value: 'foo bar_baz, qux' }); const wl = [w.wordRight(0), w.wordRight(3), w.wordLeft(16), w.wordLeft(12)], wa = w.wordAt(6);
  const wordOk = JSON.stringify(wl) === '[3,11,13,4]' && JSON.stringify(wa) === '[4,11]';
  w.select(16); w.del(false, true); const wd = w.value === 'foo bar_baz, ';
  // composition: shown but not committed until end, one undo step, replaces the selection
  const c = new TextEdit({ value: 'ab' }); c.select(1); c.compStart(); c.compUpdate('n'); const v1 = c.view(); c.compUpdate('\u306b'); const mid = c.value; c.compEnd('\u65e5'); const compOk = v1.text === 'anb' && v1.ul[0] === 1 && v1.ul[1] === 2 && mid === 'ab' && c.value === 'a\u65e5b' && c.f === 2 && (c.undo(), c.value === 'ab');
  ok('text_edit', gOk && back && bs && bs2 && sn && lone === 0 && undoOk && mlOk && nlOk && wordOk && wd && compOk, { gOk, gb: gbA, back, bs, bs2, sn, lone, undoOk, mlOk, nlOk, wordOk, wl, wa, wd, compOk, segmenter: typeof Intl.Segmenter }); }

// ---------- v4: Exp7 ViewStates (real view.states semantics) + rich lineHeight footgun + legacy fish/coin/button ----------
{
  const core = await Core.create(fs.readFileSync(WF));
  const font = core.font(fs.readFileSync(R + 'web/dejavu_basic.jrf'));
  // richText lineHeight is a factor; absolute px (>4) must not explode height
  const runs = [{ text: 'Hello ', size: 13, color: 0xffffffff }, { text: 'BOLD', size: 13, color: 0xffffffff, bold: true }, { text: ' world', size: 13, color: 0xffffffff }];
  const good = core.richLayout(runs, { maxw: 400, lineHeight: 1.45, font });
  const misuse = core.richLayout(runs, { maxw: 400, lineHeight: 19, font }); // was ~247; now treated as 19/13 factor
  const wrap = core.wrap(font, 13, 'Hello BOLD world', 400, { lineHeight: 19 });
  const richOk = good.height < 40 && misuse.height < 40 && Math.abs(misuse.height - good.height) < 8 && wrap.height === 19;
  ok('rich_lineheight_units', richOk, { goodH: good.height, misuseH: misuse.height, wrapH: wrap.height });

  // ViewStates: calendar-like risk + button sm + pulse/shake/glow
  const sc = core.createScene(400, 200, 1);
  const d = new DL();
  d.node(10).rrect(40, 40, 120, 40, 8, rgba(200, 60, 60)).border(40, 40, 120, 40, 8, 2, rgba(120, 20, 20));
  d.node(11).rrect(200, 40, 120, 40, 8, rgba(60, 140, 80));
  d.node(12).rrect(40, 120, 120, 40, 8, rgba(40, 100, 200));
  sc.load(d);
  const RISK = {
    critical: { bg: rgba(200, 60, 60), border: rgba(120, 20, 20), sm: 'invalid', anim: 'shake', label: 'CRITICAL' },
    moderate: { bg: rgba(220, 160, 40), border: rgba(160, 100, 20), sm: 'idle', anim: 'none', label: 'MODERATE' },
    low: { bg: rgba(60, 140, 80), border: rgba(30, 90, 50), sm: 'idle', anim: 'none', label: 'LOW' },
    idle: { bg: rgba(40, 100, 200), border: rgba(20, 60, 140), sm: 'idle', anim: 'none' },
    hover: { bg: rgba(60, 120, 220), border: rgba(20, 60, 140), sm: 'hover', anim: 'none' },
    pressed: { bg: rgba(30, 80, 180), border: rgba(20, 60, 140), sm: 'pressed', anim: 'none' },
    alert: { bg: rgba(40, 100, 200), border: rgba(20, 60, 140), sm: 'idle', anim: 'pulse' },
    shine: { bg: rgba(40, 100, 200), border: rgba(20, 60, 140), sm: 'idle', anim: 'glow' }
  };
  const vs = new ViewStates(sc, { states: RISK });
  vs.register(10, { cx: 100, cy: 60, bgId: 10, borderId: 10, bg: RISK.moderate.bg, border: RISK.moderate.border });
  vs.register(11, { cx: 260, cy: 60, bgId: 11, bg: RISK.low.bg });
  vs.register(12, { cx: 100, cy: 140, bgId: 12, bg: RISK.idle.bg });
  vs.go(10, 'critical', 0);
  vs.go(11, 'low', 0);
  vs.go(12, 'alert', 0);
  let shook = false, pulsed = false;
  for (let t = 0; t <= 500; t += 16) {
    vs.tick(t);
    const a = vs.view(10); if (a && a.anim === 'shake') shook = true;
    const b = vs.view(12); if (b && b.anim === 'pulse') pulsed = true;
  }
  const v0 = vs.view(10); // after edge ease: invalid pose (scale 1.0374) + shake
  vs.go(12, 'shine', 600);
  let glowed = false;
  for (let t = 600; t <= 1800; t += 16) { vs.tick(t); if (vs.view(12).anim === 'glow') glowed = true; }
  // button pointer mapping
  vs.pointer(12, 'enter', 2000); const hov = vs.view(12);
  vs.pointer(12, 'down', 2100); const pr = vs.view(12);
  vs.pointer(12, 'up', 2200); const up = vs.view(12);
  vs.setReduced(true); vs.go(10, 'critical', 3000); vs.tick(3000);
  const rm = vs.view(10);
  const poseOk = v0 && Math.abs(v0.pose.scale - POSES.invalid.scale) < 1e-6 && v0.pose.ring === 3;
  // shake is a one-shot (~400ms); after the 0..500 loop it may already be 'none' — shook captures it fired
  ok('view_states', v0 && v0.state === 'critical' && v0.sm === 'invalid' && poseOk
    && shook && pulsed && glowed
    && hov.sm === 'hover' && pr.sm === 'pressed' && up.sm === 'hover'
    && rm.anim === 'none' && rm.pose.scale === 1 && rm.pose.lift === 0
    && ANIM.SHAKE === 'shake' && POSES.pressed.scale === 0.985,
    { v0, poseOk, hov: hov && hov.sm, pr: pr && pr.sm, up: up && up.sm, rmAnim: rm && rm.anim, rmScale: rm && rm.pose.scale, shook, pulsed, glowed });

  // legacy fish / coin / button: bare .jrb = room role only; fish+coin need JRBX (scene.jrbx). Button SM on room.jrb.
  const loadLeg = async (name) => {
    const leg = await inst(WL); const b = fs.readFileSync(R + 'web/' + name); const pa = leg.jr_alloc(b.length);
    new Uint8Array(leg.memory.buffer, pa, b.length).set(b); const r = leg.jr_init(800, 600, 1, 0); leg.jr_visible(1); return { leg, r, b };
  };
  const dumpOf = (leg) => { const parts = []; for (const k of [0, 1, 2, 3, 5, 6]) parts.push(Buffer.from(new Uint8Array(leg.memory.buffer, leg.jr_ptr(k), leg.jr_len(k)))); return Buffer.concat(parts); };
  // Determinism without pointer (cold frames + seek)
  const det = async (name) => {
    const run = async () => { const { leg, r } = await loadLeg(name); if (r < 0) return null;
      for (const t of [0, 250, 1000, 2000, 4000, 8000]) { if (name.includes('scene') && t === 2000) leg.jr_seek(2000); leg.jr_frame(t); }
      return dumpOf(leg); };
    const a = await run(), b = await run(); return { ok: !!a && !!b && a.equals(b), bytes: a && a.length };
  };
  // Interaction: pointer on button region drives SM / fish aim; expect ANIM bit and/or clicks
  const drive = async (name) => {
    const { leg, r } = await loadLeg(name); if (r < 0) return { ok: false, r };
    let ptr = 0, flags = [];
    for (const t of [0, 16, 100, 500, 520, 600, 1000, 2000, 4000]) {
      if (t === 100) ptr |= leg.jr_pointer(0, 400, 300);
      if (t === 500) { ptr |= leg.jr_pointer(0, 400, 300); ptr |= leg.jr_pointer(1, 400, 300); }
      if (t === 520) ptr |= leg.jr_pointer(2, 400, 300);
      if (name.includes('scene') && t === 1000) leg.jr_seek(3500);
      flags.push(leg.jr_frame(t) >>> 0);
    }
    return { ok: true, verts: (leg.jr_len(0) + leg.jr_len(1)) >>> 0, ptr: ptr >>> 0, flags, anim: flags.some(f => (f & 16) !== 0) || (ptr & 16) !== 0, clicks: leg.jr_clicks() >>> 0 };
  };
  const sceneDet = await det('scene.jrbx');
  const roomDet = await det('room.jrb');
  const sceneDrv = await drive('scene.jrbx');
  const roomDrv = await drive('room.jrb');
  ok('legacy_fish_coin_button', sceneDet.ok && roomDet.ok && sceneDrv.anim && roomDrv.anim && sceneDrv.verts > 1000 && (roomDrv.clicks >= 1 || (roomDrv.ptr & 16)),
    { sceneDet, roomDet, sceneDrv, roomDrv, note: 'fish+coin in scene.jrbx; button SM in room.jrb; bare coin.jrb/fish.jrb are room-role only' });
}

ok('wasm_memory', true, { fullWasmMemoryBytes: core.wasmBytes(), fuzzInstanceBytes: fx.memory.buffer.byteLength });
console.log(`SUMMARY ${results.length - fails}/${results.length} passed`); fs.writeFileSync(process.env.OUT || '/tmp/node_tests.json', JSON.stringify(results, null, 1)); process.exit(fails ? 1 : 0);
