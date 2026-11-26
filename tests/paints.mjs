/* Loop poses, gradient transforms and the tile paint in the JS host and wasm in src/ (exp7-jrender ash/frames-loops-paints,
 * 2026-11-22). Node, no GPU. Checks:
 * - the DL and Patch builders write exactly the 1.8.122 host's bytes for every existing call (the format is unchanged);
 * - setGroupPose / setGroupOpacity / Patch.pose are group-table writes: no vertex upload, no retessellation; the fade word is
 *   1 - opacity (children multiply); bad values throw and change nothing; GPOSE with insert, append or remove is refused;
 * - a loop drawn by poses lands where Patch.replace of the moved items lands (vertex positions, group transform applied on the
 *   CPU here) and fades the same within 1/255, with no vertex upload (bytes and CPU a frame printed);
 * - JRender.ellipse and radial(..., { transform }) write PAINT kind | 0x100 with the matrix; the vertex colours follow the ellipse;
 *   a bad transform throws;
 * - tile() writes one TILE op with its item count; the vertices equal the copies written out; bad tiles throw (builder) or are
 *   rejected (wasm). */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Checks } from './lib/check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const OLD_REF = process.env.EXP7_FRAMES_OLD_REF || 'b583593';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function host(src) { const ctx = { console, WebAssembly, TextDecoder, TextEncoder, setTimeout, clearTimeout, performance, queueMicrotask }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.JRender; }
const throws = (f, re) => { try { f(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const F32 = (s, k) => new Float32Array(s.buf(k).slice().buffer), U32 = (s, k) => new Uint32Array(s.buf(k).slice().buffer);

/* every builder call the 1.8.122 host has, written by a host */
function corpus(JR) { const { DL, Patch, linear, radial, conic, NF, GF } = JR; const red = JR.rgba(200, 40, 40), ink = JR.rgba(20, 20, 30);
  const d = new DL(); d.node(1).rect(0, 0, 400, 800, JR.rgba(250, 248, 244)).rrect(10, 10, 120, 40, 8, red).border(10, 60, 120, 40, 10, 1.5, ink)
    .path([['M', 20, 120], ['L', 120, 130], ['Q', 140, 170, 100, 200], ['C', 60, 220, 30, 180, 20, 150], ['Z']], ink, true).hit(20, 120, 120, 80)
    .stroke([['M', 150, 20], ['L', 300, 40]], red, { width: 3, join: 'round', cap: 'square', dash: [6, 4], dashOffset: 2, miterLimit: 4 })
    .rrect(150, 140, 200, 60, 12, linear(150, 140, 350, 200, [[0, red], [0.4, ink], [1, JR.rgba(0, 0, 255)]], { spread: 'reflect' }))
    .rect(150, 210, 80, 80, radial(190, 250, 0, 190, 250, 40, [{ offset: 0, color: red }, { offset: 1, color: ink }], { spread: 'repeat' }))
    .rect(0, 300, 50, 50, conic(0.5, 25, 325, [[0, red], [1, ink]]))
    .text(20, 260, 16, ink, 0, 'Pay day: 1,250.00 USD', { maxw: 90, align: 1, ellipsis: true }).textBox(20, 350, 15, ink, 2, 'wrapped text here', 180, { lineHeight: 21, maxLines: 3, ellipsis: true })
    .richText(210, 300, [{ text: 'Rent ', size: 17 }, { text: 'due', bold: true, color: linear(0, 0, 10, 0, [[0, red], [1, ink]]) }, { text: 'chip', bg: red, hit: 7 }], { font: 2, maxWidth: 170 });
  d.node(2, NF.HIT, [0.8, 0.3, -0.3, 0.8, 40, 420]).rect(0, 0, 10, 10, ink); d.group(20, GF.SCROLL_Y, 0, 480, 400, 200, 400, 1400).node(3).rect(0, 0, 5, 5, red).end();
  const p = new Patch().remove(3).insert(2, q => q.node(9).rect(1, 2, 3, 4, red)).append(20, q => q.node(10).rect(0, 0, 1, 1, ink)).replace(1, q => q.rect(0, 0, 1, 1, radial(0, 0, 0, 0, 0, 1, [[0, red], [1, ink]]))).replace(2, q => q.hit(0, 0, 1, 1), NF.HIT)
    .colorItem(1, 0, red).xform(2, [1, 0, 0, 1, 3, 4]).scroll(20, 0, 30).flags(2, 0).color(2, ink).grect(20, 0, 0, 10, 10, 10, 20);
  return [d.bytes(), p.bytes()]; }

export async function paints() {
  const C = Checks('paints');
  const JR = host(fs.readFileSync(path.join(ROOT, 'src/jrender.js'), 'utf8'));
  const core = await JR.Core.create(fs.readFileSync(path.join(ROOT, 'src/jrender.wasm')));
  const { DL, Patch, rgba } = JR;

  /* 1 the format is unchanged for every existing call */
  try { const OLD = host(execFileSync('git', ['-C', ROOT, 'show', OLD_REF + ':src/jrender.js'], { maxBuffer: 1 << 24 }).toString());
    const [a, b] = corpus(JR), [c, d] = corpus(OLD); C.ok('DL and Patch builders write the 1.8.122 host\'s bytes for every existing call', sha(a) === sha(c) && sha(b) === sha(d), sha(a) + ' / ' + sha(c)); }
  catch (e) { C.ok('the 1.8.122 host is readable from git (' + OLD_REF + ')', false, e.message); }

  /* 2 group pose and opacity */
  const partDL = () => { const d = new DL(); d.node(1).rect(0, 0, 300, 200, rgba(250, 250, 250));
    d.group(50, 0, 0, 0, 300, 200); d.node(51, JR.NF.HIT).rect(100, 80, 40, 20, rgba(30, 60, 90, 200)).hit(100, 80, 40, 20); d.end();
    d.group(60, 0, 0, 0, 300, 200); d.group(61, 0, 0, 0, 300, 200); d.node(62).rect(10, 10, 20, 20, rgba(200, 0, 0)); d.end(); d.end(); return d; };
  { const s = core.createScene(300, 200, 2); s.load(partDL()); s.x.jrd_clean(s.h); const v0 = sha(Buffer.from(s.buf(0))), g0 = U32(s, 1);
    C.ok('a loaded scene\'s fade words are all 0', [...Array(g0.length / 32).keys()].every(i => g0[i * 32 + 2] === 0));
    s.setGroupPose(50, [1.5, 0, 0, 1.5], [120, 90], [0, 0], 0.4);
    const fl = s.flags(); C.ok('setGroupPose writes only the group table (no VERTS, REALLOC or RANGES; same vertex bytes)', (fl & (JR.F.VERTS | JR.F.REALLOC | JR.F.RANGES)) === 0 && (fl & JR.F.GROUPS) && sha(Buffer.from(s.buf(0))) === v0, fl);
    const g = F32(s, 1); const recs = []; for (let i = 0; i < g.length / 32; i++) recs.push(Array.from(g.slice(i * 32, i * 32 + 12)));
    const posed = recs.find(r => r[8] === 1.5); C.ok('the posed group record has fade 1 - 0.4 and the matrix', posed && Math.abs(posed[2] - 0.6) < 1e-6 && posed[11] === 1.5, JSON.stringify(posed));
    C.ok('groupOpacity reads it back', Math.abs(s.groupOpacity(50) - 0.4) < 1e-6 && s.groupOpacity(0) === 1);
    C.ok('the posed part still hits where it is drawn (scaled about 120, 90)', s.hit(120, 90) === 51 && s.hit(95, 90) === 51 && s.hit(150, 90) === null, [s.hit(120, 90), s.hit(95, 90), s.hit(150, 90)]);
    s.setGroupOpacity(60, 0.5); s.setGroupOpacity(61, 0.5); const g2 = F32(s, 1); const fades = []; for (let i = 0; i < g2.length / 32; i++) fades.push(g2[i * 32 + 2]);
    C.ok('a child group\'s fade multiplies with its parent\'s (0.5 x 0.5 opacity is fade 0.75)', fades.includes(0.75) && fades.includes(0.5), fades.join(','));
    const t0 = sha(Buffer.from(s.buf(1)));
    C.ok('bad poses throw and change nothing', throws(() => s.setGroupPose(50, [1, 0, 0, 1], [0, 0], [0, 0], 1.2), /opacity outside/) && throws(() => s.setGroupOpacity(50, NaN), /not finite/)
      && throws(() => s.setGroupPose(999, [1, 0, 0, 1]), /unknown group/) && throws(() => s.setGroupPose(50, [1, 0, 0])) && throws(() => s.setGroupPose(50, [1, 0, 0, 1], [0, 0], [NaN, 0]), /not finite/) && throws(() => s.setGroupPose(50, [1, 0, 0, 1], [0, 0], 0.5), /t \[tx, ty\]/) && sha(Buffer.from(s.buf(1))) === t0);
    C.ok('Patch.pose is the same write as setGroupPose', (() => { const a = core.createScene(300, 200, 2), b = core.createScene(300, 200, 2); a.load(partDL()); b.load(partDL());
      a.setGroupPose(50, [0.5, 0, 0, 2], [10, 20], [3, -4], 0.25); b.patch(new Patch().pose(50, [0.5, 0, 0, 2], [10, 20], [3, -4], 0.25)); const ok = sha(Buffer.from(a.buf(1))) === sha(Buffer.from(b.buf(1))); a.free(); b.free(); return ok; })());
    C.ok('a patch with GPOSE and a remove is refused whole (-7)', throws(() => s.patch(new Patch().pose(50, [1, 0, 0, 1]).remove(62)), /-7/) && s.hit(15, 15) === null && sha(Buffer.from(s.buf(1))) === t0);
    C.ok('a rotation pose on a group with child groups is applied (it threw before projective groups) and the identity restores the table', !throws(() => s.setGroupPose(60, [0, 1, -1, 0])) && sha(Buffer.from(s.buf(1))) !== t0 && !throws(() => s.setGroupPose(60, [1, 0, 0, 1], [0, 0], [0, 0], 0.5)) && sha(Buffer.from(s.buf(1))) === t0);
    C.ok('GPOSE with an opacity out of range is malformed (-2)', throws(() => s.patch(new Patch().pose(50, [1, 0, 0, 1], [0, 0], [0, 0], -1)), /-2/));
    s.free(); }

  /* 3 a loop: three parts (a filled curve and a bar each) that move, scale and fade for 60 frames, drawn by Patch.replace of the
   * moved items (what Exp7Art.playView does today) and by one Patch.pose per frame (the new path) */
  { const W = 390, H = 120, parts = [[20, 30, 30, 30], [120, 40, 60, 20], [250, 20, 24, 60]], col = [rgba(40, 80, 160, 255), rgba(200, 60, 40, 220), rgba(30, 150, 90, 255)];
    const key = (f, i) => { const t = f / 60 * Math.PI * 2 + i; return { dx: 8 * Math.sin(t), dy: 4 * Math.cos(t), s: 1 + 0.25 * Math.sin(t * 2), o: 0.5 + 0.5 * Math.cos(t) }; };
    const pivot = i => [parts[i][0] + parts[i][2] / 2, parts[i][1] + parts[i][3] / 2];
    const fade = (c, o) => ((c & 0x00ffffff) | (Math.round(((c >>> 24) & 255) * o) << 24)) >>> 0;
    // a part's items with every point mapped by T (identity for the posed scene, the frame's pose for the replaced one)
    const draw = (q, i, T, c, flat) => { const [x, y, w, h] = parts[i], P = (a, b) => T(a, b);
      q.path(flat ? [['M', ...P(x, y + h)], ['L', ...P(x + w / 3, y + h / 4)], ['L', ...P(x + w, y)], ['L', ...P(x + w, y + h)], ['Z']] : [['M', ...P(x, y + h)], ['C', ...P(x, y + h / 3), ...P(x + w / 3, y), ...P(x + w, y)], ['L', ...P(x + w, y + h)], ['Z']], c, true)
        .path([['M', ...P(x, y + h + 4)], ['L', ...P(x + w, y + h + 4)], ['L', ...P(x + w, y + h + 7)], ['L', ...P(x, y + h + 7)], ['Z']], c); };
    const pose = (f, i) => { const k = key(f, i), [px, py] = pivot(i); return (a, b) => [px + (a - px) * k.s + k.dx, py + (b - py) * k.s + k.dy]; };
    const A = core.createScene(W, H, 2), B = core.createScene(W, H, 2);
    { const d = new DL(); d.node(1).rect(0, 0, W, H, rgba(255, 255, 255)); d.node(2); parts.forEach((p, i) => draw(d, i, (a, b) => [a, b], col[i])); A.load(d); }
    // each part its own group (rect = the slot, so nothing is clipped) holding a node with the part's items
    { const d = new DL(); d.node(1).rect(0, 0, W, H, rgba(255, 255, 255)); parts.forEach((p, i) => { d.group(100 + i, 0, 0, 0, W, H); d.node(200 + i); draw(d, i, (a, b) => [a, b], col[i]); d.end(); }); B.load(d); }
    A.x.jrd_clean(A.h); B.x.jrd_clean(B.h); const vB = sha(Buffer.from(B.buf(0))); let bytesA = 0, bytesB = 0, vertsA = 0, worstPos = 0, worstA = 0, tess = 0;
    const up = (s) => { let n = 0; const fl = s.flags(); if (fl & JR.F.REALLOC) n += s.buf(0).length; else { const d = U32(s, 4); for (let i = 0; i < d.length; i += 2) n += d[i + 1] * 16; } if (fl & JR.F.GROUPS) n += s.buf(1).length; return n; };
    for (let f = 0; f < 60; f++) {
      A.patch(new Patch().replace(2, q => parts.forEach((p, i) => draw(q, i, pose(f, i), fade(col[i], key(f, i).o)))));
      const pp = new Patch(); parts.forEach((p, i) => { const k = key(f, i); pp.pose(100 + i, [k.s, 0, 0, k.s], pivot(i), [k.dx, k.dy], k.o); }); B.patch(pp);
      bytesA += up(A); bytesB += up(B); vertsA += A.flags() & JR.F.VERTS ? 1 : 0; if (B.flags() & (JR.F.VERTS | JR.F.REALLOC)) tess++;
      // positions: a fresh scene of the moved parts (straight edges only, so the flattening does not depend on the scale) against
      // B's vertices placed by B's group records (m p + o.xy); alpha against vertex alpha x (1 - fade)
      const E = core.createScene(W, H, 2); { const d = new DL(); d.node(1).rect(0, 0, W, H, rgba(255, 255, 255)); d.node(2); parts.forEach((p, i) => draw(d, i, pose(f, i), fade(col[i], key(f, i).o), true)); E.load(d); }
      const S = core.createScene(W, H, 2); { const d = new DL(); d.node(1).rect(0, 0, W, H, rgba(255, 255, 255)); parts.forEach((p, i) => { d.group(100 + i, 0, 0, 0, W, H); d.node(200 + i); draw(d, i, (a, b) => [a, b], col[i], true); d.end(); }); S.load(d); }
      { const pq = new Patch(); parts.forEach((p, i) => { const k = key(f, i); pq.pose(100 + i, [k.s, 0, 0, k.s], pivot(i), [k.dx, k.dy], k.o); }); S.patch(pq); }
      const va = F32(E, 0), ua = U32(E, 0), vb = F32(S, 0), ub = U32(S, 0), g = F32(S, 1), ptsA = [], ptsB = []; E.free(); S.free();
      for (let i = 0; i < va.length; i += 4) if (ua[i + 2] && (ua[i + 2] & 0xffffff) !== 0xffffff) ptsA.push([va[i], va[i + 1], ua[i + 2] >>> 24, ua[i + 2] & 0xffffff]);
      for (let i = 0; i < vb.length; i += 4) { const c = ub[i + 2]; if (!c || (c & 0xffffff) === 0xffffff) continue; const r = g.subarray(ub[i + 3] * 32, ub[i + 3] * 32 + 12); ptsB.push([r[8] * vb[i] + r[10] * vb[i + 1] + r[0], r[9] * vb[i] + r[11] * vb[i + 1] + r[1], (c >>> 24) * (1 - r[2]), c & 0xffffff]); }
      if (ptsA.length !== ptsB.length) { worstPos = Infinity; C.info('frame ' + f + ' vertex counts', ptsA.length + ' vs ' + ptsB.length); break; }
      const ord = a => a.sort((x, y) => x[3] - y[3] || x[0] - y[0] || x[1] - y[1]); ord(ptsA); ord(ptsB);
      for (let j = 0; j < ptsA.length; j++) { worstPos = Math.max(worstPos, Math.hypot(ptsA[j][0] - ptsB[j][0], ptsA[j][1] - ptsB[j][1])); worstA = Math.max(worstA, Math.abs(ptsA[j][2] - ptsB[j][2])); }
      A.x.jrd_clean(A.h); B.x.jrd_clean(B.h); }
    C.ok('posing never touches a vertex (60 frames: no VERTS or REALLOC, same vertex bytes)', tess === 0 && sha(Buffer.from(B.buf(0))) === vB, tess);
    C.ok('a posed loop lands where the moved items land (60 frames, 3 parts, vertices within 1/1000 px)', worstPos < 1e-3, worstPos.toExponential(2));
        C.info('posed against moved vertices, worst distance', worstPos.toExponential(2) + ' px over 60 frames');
    C.ok('and fades the same within one 8-bit step', worstA <= 1, worstA.toFixed(3));
    C.ok('the posed loop uploads less than the replaced one', bytesB < bytesA, bytesA + ' vs ' + bytesB);
    C.info('bytes uploaded for 60 loop frames, 3 parts', 'Patch.replace ' + bytesA + ' B (vertices on ' + vertsA + ' frames + group table), Patch.pose ' + bytesB + ' B (group table only, ' + (B.buf(1).length) + ' B a frame)');
    const N = 600, t0 = performance.now(); for (let f = 0; f < N; f++) A.patch(new Patch().replace(2, q => parts.forEach((p, i) => draw(q, i, pose(f, i), fade(col[i], key(f, i).o))))); const tA = performance.now() - t0;
    const t1 = performance.now(); for (let f = 0; f < N; f++) { const pp = new Patch(); parts.forEach((p, i) => { const k = key(f, i); pp.pose(100 + i, [k.s, 0, 0, k.s], pivot(i), [k.dx, k.dy], k.o); }); B.patch(pp); } const tB = performance.now() - t1;
    C.info('CPU for ' + N + ' loop frames, 3 parts (Node, wasm)', 'Patch.replace ' + (tA / N * 1000).toFixed(1) + ' us a frame, Patch.pose ' + (tB / N * 1000).toFixed(1) + ' us a frame');
    A.free(); B.free(); }

  /* 4 gradient transforms */
  { const st = [[0, rgba(255, 255, 255)], [1, rgba(0, 0, 0)]], e = JR.ellipse(100, 50, 80, 30, st), r = JR.radial(0, 0, 0, 0, 0, 1, st, { transform: [80, 0, 0, 30, 100, 50] });
    C.ok('ellipse(cx, cy, rx, ry) is radial(unit circle) with transform [rx, 0, 0, ry, cx, cy]', JSON.stringify(e) === JSON.stringify(r), JSON.stringify(e));
    const d = new DL(); d.node(1).rect(0, 0, 200, 100, e); const w = new Uint32Array(d.bytes().buffer); const paint = [...w].findIndex(v => v >>> 24 === 11 && (v & 0xffffff) === 9 + 4 + 6);
    C.ok('it writes PAINT with kind 2 | 0x100, the params, the 6 matrix floats and the stops', paint > 0 && w[paint + 1] === 0x102 && new Float32Array(w.buffer)[paint + 9] === 80 && new Float32Array(w.buffer)[paint + 12] === 30, paint);
    const s = core.createScene(200, 100, 1); s.load(d); const v = F32(s, 0), u = U32(s, 0); let worst = 0, n = 0;
    for (let i = 0; i < v.length; i += 4) { if (!u[i + 2]) continue; const x = v[i], y = v[i + 1], t = Math.min(1, Math.hypot((x - 100) / 80, (y - 50) / 30)); const want = Math.round(255 * (1 - t)); worst = Math.max(worst, Math.abs((u[i + 2] & 255) - want)); n++; }
    C.ok('the vertex colours follow the ellipse (t = |((x - cx) / rx, (y - cy) / ry)|) within 1 step', worst <= 1 && n > 50, worst + ' over ' + n + ' vertices');
    const rot = JR.ellipse(100, 50, 80, 30, st, { angle: Math.PI / 2 }); s.load((() => { const q = new DL(); q.node(1).rect(0, 0, 200, 100, rot); return q; })());
    const v2 = F32(s, 0), u2 = U32(s, 0); let w2 = 0; for (let i = 0; i < v2.length; i += 4) { if (!u2[i + 2]) continue; const t = Math.min(1, Math.hypot((v2[i + 1] - 50) / 80, (v2[i] - 100) / 30)); w2 = Math.max(w2, Math.abs((u2[i + 2] & 255) - Math.round(255 * (1 - t)))); }
    C.ok('o.angle turns the ellipse (90 degrees swaps its axes)', w2 <= 1, w2);
    C.ok('a transform that is not 6 finite numbers, or not invertible, throws', throws(() => JR.radial(0, 0, 0, 0, 0, 1, st, { transform: [1, 0, 0, 1, 0] })) && throws(() => JR.radial(0, 0, 0, 0, 0, 1, st, { transform: [1, 2, 2, 4, 0, 0] }), /invertible/) && throws(() => JR.linear(0, 0, 1, 0, st, { transform: [NaN, 0, 0, 1, 0, 0] })));
    C.ok('a hand-written singular transform is rejected by the wasm', (() => { const q = new DL(); q.node(1).rect(0, 0, 10, 10, Object.assign({}, r, { m: [1, 1, 1, 1, 0, 0] })); return throws(() => s.load(q), /rejected/); })());
    C.ok('linear and conic take a transform too', (() => { const q = new DL(); q.node(1).rect(0, 0, 50, 50, JR.linear(0, 0, 10, 0, st, { transform: [2, 0, 0, 1, 5, 0], spread: 'repeat' })).rect(0, 0, 50, 50, JR.conic(0, 0, 0, st, { transform: [1, 0, 0, 2, 25, 25] })); return s.load(q) >= 0; })());
    s.free(); }

  /* 5 tile paint */
  { const ink = rgba(20, 30, 40), bg = rgba(240, 240, 250);
    const t = new DL(); t.node(1).tile(3, 2, 40, 30, b => b.rect(0, 0, 40, 30, bg).rect(10, 10, 8, 8, ink)).rect(200, 0, 10, 10, ink);
    const m = new DL(); m.node(1); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) m.rect(i * 40, j * 30, 40, 30, bg).rect(i * 40 + 10, j * 30 + 10, 8, 8, ink); m.rect(200, 0, 10, 10, ink);
    const w = new Uint32Array(t.bytes().buffer), k = [...w].findIndex(v => v >>> 24 === 12);
    C.ok('tile() writes one TILE op (nx, ny, dx, dy, k = 2)', k > 0 && w[k + 1] === 3 && w[k + 2] === 2 && w[k + 5] === 2, [...w.slice(k, k + 6)]);
    const a = core.createScene(300, 100, 2), b = core.createScene(300, 100, 2); a.load(t); b.load(m);
    C.ok('the tiled node draws the same vertex bytes as the copies written out', sha(Buffer.from(a.buf(0))) === sha(Buffer.from(b.buf(0))));
    C.info('tile 3 x 2 of 2 items', 'draw list ' + t.bytes().length + ' B against ' + m.bytes().length + ' B written out');
    a.patch(new Patch().colorItem(1, 0, rgba(255, 0, 0))); const ua = U32(a, 0); let reds = 0; for (let i = 0; i < ua.length; i += 4) if (ua[i + 2] === rgba(255, 0, 0)) reds++;
    C.ok('colorItem(node, 0) recolours every copy of the tile (one item)', reds === 72, reds);
    const big = new DL(); big.node(1).tile(32, 32, 12, 12, q => q.rrect(0, 0, 11, 11, 3, bg).path([['M', 2, 2], ['L', 9, 2], ['L', 5, 9], ['Z']], ink)); a.load(big);
    C.info('a 32 x 32 tile of 2 items', 'draw list ' + big.bytes().length + ' B, ' + a.x.jrd_len(a.h, 0) / 16 + ' vertices');
    C.ok('a gradient on the tile paints the whole grid', (() => { const q = new DL(); q.node(1).tile(4, 1, 50, 0, z => z.rect(0, 0, 50, 20, ink), JR.linear(0, 0, 200, 0, [[0, rgba(255, 0, 0)], [1, rgba(0, 0, 255)]])); a.load(q); const u = U32(a, 0); const cs = new Set(); for (let i = 0; i < u.length; i += 4) if (u[i + 2]) cs.add(u[i + 2]); return cs.size >= 5; })());
    C.ok('bad tiles throw in the builder', throws(() => new DL().node(1).tile(0, 1, 1, 1, q => q.rect(0, 0, 1, 1, ink))) && throws(() => new DL().node(1).tile(65, 64, 1, 1, q => q.rect(0, 0, 1, 1, ink)))
      && throws(() => new DL().node(1).tile(2, 2, 1, 1, () => {}), /added 0/) && throws(() => new DL().node(1).tile(2, 2, 1, 1, q => q.tile(2, 2, 1, 1, z => z.rect(0, 0, 1, 1, ink))), /inside a tile/)
      && throws(() => new DL().node(1).tile(2, 2, NaN, 1, q => q.rect(0, 0, 1, 1, ink))) && throws(() => new DL().node(1).tile(2, 2, 1, 1, q => q.rect(0, 0, 1, 1, ink), ink), /gradient/));
    C.ok('hit and paint ops inside a tile are not counted as items', (() => { const q = new DL(); q.node(1, JR.NF.HIT).tile(2, 1, 5, 0, z => z.hit(0, 0, 10, 10).rect(0, 0, 4, 4, JR.linear(0, 0, 4, 0, [[0, ink], [1, bg]]))); const u = new Uint32Array(q.bytes().buffer); const i = [...u].findIndex(v => v >>> 24 === 12); return u[i + 5] === 1 && a.load(q) >= 0; })());
    C.ok('a TILE whose items run out is rejected by the wasm', (() => { const q = new DL(); q.node(1).tile(2, 1, 5, 0, z => z.rect(0, 0, 4, 4, ink)); const by = q.bytes(); const u = new Uint32Array(by.buffer); const i = [...u].findIndex(v => v >>> 24 === 12); u[i + 5] = 2; return throws(() => a.load(by), /rejected/); })());
    a.free(); b.free(); }
  return C;
}
