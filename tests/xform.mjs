/* Group transforms and wrap baselines (exp7-jrender ash/group-xform-baselines). Runs the JS host and wasm in src/ in Node, no GPU.
 * Checks:
 * - draw-list parity: with no group transform set, the wasm in src/ gives exactly the bytes the 1.8.73 wasm gives (vertices,
 *   draw ranges, uniforms, and the first 32 bytes of every 48-byte group record, whose last 16 bytes are the identity), and the
 *   same hit results, for a synthetic corpus (every item kind, nested and scrolled groups, node transforms, patches, resize)
 *   and for every Budget view the lean lays out (Home in every state at 320 / 390 / 1024, ordinary fixture, and every screen
 *   case at 390). The baseline wasm is EXP7_BASE_WASM, or src/jrender.wasm at BASE_REF read with git; its sha256 must match.
 * - setGroupTransform is a group-table write: no vertex upload, no slot or range change, no retessellation;
 * - hit tests and event coordinates use the inverse transform; bad transforms throw and change nothing;
 * - wrap() lines carry top and baseline equal (same f32 bits) to richLayout() for one run. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Checks, attempt } from './lib/check.mjs';
import { HOME_STATES, homeCase, homeInput } from './fixtures/budget.mjs';
import { SCREEN_CASES, screenCase, screenLayoutOf } from './fixtures/screens.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const BASE_REF = '5763547', BASE_SHA = '7a38472910d02abdc980df16a9eac1dddd8777dbd39de7f6784921f1742631f4';
const FONTS = ['jr-font.jrf', 'jr-font-bold.jrf', 'jr-font-ss3.jrf', 'jr-font-ss3-semibold.jrf']; // JRViews.core() order
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

function hostJR() { const ctx = { console, WebAssembly, TextDecoder, TextEncoder, setTimeout, clearTimeout, performance }; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/jrender.js'), 'utf8'), ctx, { filename: 'src/jrender.js' });
  ctx.JRender.U8 = vm.runInContext('Uint8Array', ctx); return ctx.JRender; }
function baseWasm() { const b = process.env.EXP7_BASE_WASM ? fs.readFileSync(process.env.EXP7_BASE_WASM) : execFileSync('git', ['-C', ROOT, 'show', BASE_REF + ':src/jrender.wasm'], { maxBuffer: 1 << 24 });
  if (sha(b) !== BASE_SHA) throw Error('baseline wasm is not the 1.8.73 release wasm (sha256 ' + sha(b) + ')'); return b; }
async function coreOf(JR, wasm) { const c = await JR.Core.create(wasm); for (const f of FONTS) c.font(fs.readFileSync(path.join(ROOT, 'src/fonts', f))); return c; }
const words = (s, k) => new Uint32Array(s.buf(k).slice().buffer);
/* everything a host reads after a step; groups split into the old 8-word record and the new matrix words */
function state(s, stride) { const g = words(s, 1), n = g.length / stride, head = [], mat = [];
  for (let i = 0; i < n; i++) { head.push(...g.slice(i * stride, i * stride + 8)); if (stride === 12) mat.push(...g.slice(i * stride + 8, i * stride + 12)); }
  return { v: sha(Buffer.from(s.buf(0))), r: sha(Buffer.from(s.buf(3))), u: sha(Buffer.from(s.buf(2))), d: sha(Buffer.from(s.buf(4))), g: sha(Buffer.from(new Uint32Array(head).buffer)), n, mat, fl: s.flags() }; }
const ONE = 0x3f800000;
const identityMats = st => { for (let i = 0; i < st.mat.length; i += 4) if (st.mat[i] !== ONE || st.mat[i + 1] !== 0 || st.mat[i + 2] !== 0 || st.mat[i + 3] !== ONE) return false; return st.mat.length === st.n * 4; };

/* synthetic corpus: steps run on a scene; each returns nothing, state is compared after every step */
function corpus(JR) { const { DL, Patch, linear, radial, GF, NF } = JR; const red = JR.rgba(200, 40, 40), ink = JR.rgba(20, 20, 30);
  const base = () => { const d = new DL();
    d.node(1).rect(0, 0, 400, 800, JR.rgba(250, 248, 244)).rrect(10, 10, 120, 40, 8, red).border(10, 60, 120, 40, 10, 1.5, ink);
    d.node(2, NF.HIT).path([['M', 20, 120], ['L', 120, 130], ['Q', 140, 170, 100, 200], ['C', 60, 220, 30, 180, 20, 150], ['Z']], ink, true).hit(20, 120, 120, 80);
    d.node(3).stroke([['M', 150, 20], ['L', 300, 40], ['L', 220, 120]], red, { width: 3, join: 'round', cap: 'round', dash: [6, 4] });
    d.node(4).rrect(150, 140, 200, 60, 12, linear(150, 140, 350, 200, [[0, JR.rgba(255, 0, 0)], [1, JR.rgba(0, 0, 255)]])).rect(150, 210, 80, 80, radial(190, 250, 0, 190, 250, 40, [[0, JR.rgba(255, 255, 255)], [1, JR.rgba(0, 0, 0)]]));
    d.node(5).text(20, 260, 16, ink, 0, 'Pay day: 1,250.00 USD').text(20, 290, 18, ink, 2, 'Source Sans 3 regular').text(20, 320, 17, ink, 3, 'Semibold heading', { maxWidth: 90, ellipsis: true });
    d.node(6, NF.HIT).textBox(20, 350, 15, ink, 2, 'A wrapped paragraph of journal text that spans several lines at this width.', 180, { lineHeight: 21, maxLines: 3, ellipsis: true }).hit(20, 335, 180, 70);
    d.node(7).richText(210, 300, [{ text: 'Rent ', size: 17 }, { text: 'due', bold: true, size: 17 }, { text: ' today', italic: true, underline: true, size: 15 }, { text: 'chip', bg: JR.rgba(230, 230, 250), size: 13, hit: 77 }], { font: 2, maxWidth: 170 });
    d.node(8, 0, [0.8, 0.3, -0.3, 0.8, 40, 420]).rrect(0, 0, 100, 50, 10, red).text(10, 30, 16, ink, 0, 'turned');
    d.group(20, GF.SCROLL_Y, 0, 480, 400, 200, 400, 1400);
    for (let i = 0; i < 20; i++) d.node(100 + i, NF.HIT).rrect(10, 10 + i * 66, 380, 56, 10, JR.rgba(240, 236, 228)).text(24, 44 + i * 66, 16, ink, 2, 'Row ' + i).hit(10, 10 + i * 66, 380, 56);
    d.group(21, 0, 300, 20, 80, 40); d.node(130).rect(0, 0, 200, 200, red); d.end();
    d.end(); return d; };
  return [
    ['load', (s) => s.load(base())],
    ['patch replace + color + xform', (s) => s.patch(new Patch().replace(5, q => q.text(20, 260, 16, red, 0, 'Pay day changed')).color(1, JR.rgba(10, 10, 10)).xform(8, [1, 0, 0, 1, 60, 430]))],
    ['scroll', (s) => s.scroll(20, 0, 300)],
    ['insert + remove + grect', (s) => s.patch(new Patch().remove(103).append(20, q => q.node(200).rrect(10, 1300, 380, 56, 10, red)).grect(20, 0, 470, 400, 220, 400, 1500))],
    ['resize dpr 2', (s) => s.resize(400, 700, 2)],
    ['scroll far', (s) => s.scroll(20, 0, 1200)],
    ['compact', (s) => s.compact()],
  ];
}

export async function xform(load) {
  const C = Checks('xform'); const JR = hostJR();
  let OLD; try { OLD = baseWasm(); C.ok('baseline wasm is the 1.8.73 release wasm', true); } catch (e) { C.ok('baseline wasm is the 1.8.73 release wasm', false, e.message); return C; }
  const NEW = fs.readFileSync(path.join(ROOT, 'src/jrender.wasm')); C.info('wasm under test', NEW.length + ' B, sha256 ' + sha(NEW));
  const co = await coreOf(JR, OLD), cn = await coreOf(JR, NEW);
  C.ok('src/jrender.wasm has zero imports', WebAssembly.Module.imports(cn.mod).length === 0);

  /* 1 parity: synthetic corpus */
  { const so = co.createScene(400, 700, 1), sn = cn.createScene(400, 700, 1), steps = corpus(JR), probes = [];
    for (let y = 5; y < 700; y += 23) for (let x = 7; x < 400; x += 29) probes.push([x, y]);
    for (const [name, f] of steps) { f(so); f(sn); const a = state(so, 8), b = state(sn, 12);
      C.ok('synthetic / ' + name + ': same vertices, ranges, uniforms and dirty ranges', a.v === b.v && a.r === b.r && a.u === b.u && a.d === b.d, JSON.stringify({ a, b }));
      C.ok('synthetic / ' + name + ': same group offsets and clips, identity matrices', a.g === b.g && a.n === b.n && identityMats(b));
      const bad = probes.filter(([x, y]) => so.hit(x, y) !== sn.hit(x, y)); C.ok('synthetic / ' + name + ': same hit results at ' + probes.length + ' points', bad.length === 0, JSON.stringify(bad.slice(0, 4)));
      so.x.jrd_clean(so.h); sn.x.jrd_clean(sn.h); } }

  /* 2 parity: every Budget view the lean lays out */
  if (load) { let views = 0, bytes = 0; const bad = [];
    const one = (tag, W, L) => { Object.keys(L.Ls).forEach(k => { const V = L.Ls[k], dl = new JR.U8(W.JRViews.fullDL(V, L.colW, V.H).bytes()); /* copied into the host's realm */ views++; bytes += dl.length;
      for (const dpr of [1, 2]) { const so = co.createScene(L.colW, Math.max(1, V.H), dpr), sn = cn.createScene(L.colW, Math.max(1, V.H), dpr);
        so.load(dl); sn.load(dl); let a = state(so, 8), b = state(sn, 12);
        if (!(a.v === b.v && a.r === b.r && a.u === b.u && a.g === b.g && identityMats(b))) bad.push(tag + ' ' + k + ' dpr ' + dpr);
        for (let y = 3; y < V.H; y += 17) for (let x = 5; x < L.colW; x += 41) if (so.hit(x, y) !== sn.hit(x, y)) { bad.push(tag + ' ' + k + ' hit ' + x + ',' + y); y = V.H; break; }
        so.free(); sn.free(); } }); };
    for (const st of HOME_STATES) { const c = await homeCase(load, 'ordinary', st);
      for (const width of [320, 390, 1024]) { const r = attempt(c.W, 'test.home', () => c.W.Exp7Journal.homeLayout(homeInput(c.W, c.A, c.M, width)));
        if (C.ok('Home ' + st.name + ' / ' + width + ' lays out', !r.failed, JSON.stringify(r.records))) one('Home ' + st.name + ' / ' + width, c.W, r.value); } }
    for (const sc of SCREEN_CASES) { const c = await screenCase(load, 'ordinary', sc); const r = attempt(c.W, 'test.screen', () => screenLayoutOf(c.W, c.A, c.M, sc.route, 390));
      if (C.ok(sc.name + ' / 390 lays out', !r.failed, JSON.stringify(r.records))) one(sc.name + ' / 390', c.W, r.value); }
    C.ok('every Budget view draws the same bytes and hits the same nodes on both wasm builds (' + views + ' views, dpr 1 and 2)', bad.length === 0 && views > 0, bad.slice(0, 6).join('; '));
    C.info('Budget draw lists compared', views + ' views, ' + bytes + ' bytes'); }

  /* 3 setGroupTransform: no retessellation, inverse hit test, loud failures */
  { const s = cn.createScene(400, 700, 2); s.load((() => { const d = new JR.DL(); d.group(20, JR.GF.SCROLL_Y, 0, 0, 400, 300, 400, 900);
      d.node(101, JR.NF.HIT).rrect(10, 10, 100, 40, 8, JR.rgba(200, 0, 0)).hit(10, 10, 100, 40); d.node(102).textBox(10, 80, 16, JR.rgba(0, 0, 0), 2, 'some text to keep', 200); d.end();
      d.group(30, 0, 0, 320, 400, 300); d.group(31, 0, 0, 0, 100, 100); d.node(103, JR.NF.HIT).rect(0, 0, 20, 20, JR.rgba(0, 0, 255)).hit(0, 0, 20, 20); d.end(); d.end(); return d; })());
    s.x.jrd_clean(s.h); const v0 = Buffer.from(s.buf(0)).toString('hex'), r0 = Buffer.from(s.buf(3)).toString('hex');
    s.setGroupTransform(20, [1.5, 0, 0, 1.5], [10, 10]); const fl = s.flags(), F = JR.F;
    C.ok('setGroupTransform flags only the group table (no VERTS, REALLOC or RANGES)', (fl & F.GROUPS) && !(fl & (F.VERTS | F.REALLOC | F.RANGES)), fl);
    C.ok('setGroupTransform leaves no dirty vertex range (nothing retessellated or uploaded)', s.x.jrd_len(s.h, 4) === 0);
    C.ok('setGroupTransform leaves the vertices and draw ranges byte-identical', Buffer.from(s.buf(0)).toString('hex') === v0 && Buffer.from(s.buf(3)).toString('hex') === r0);
    const g = new Float32Array(s.buf(1).slice().buffer); C.ok('the group record is 48 bytes with the matrix in its last 16', g.length % 12 === 0 && [...g].join(',').includes('1.5,0,0,1.5'), [...g].join(','));
    // rrect content 10..110 x 10..50 scaled 1.5 about (10, 10): scene 10..160 x 10..70
    C.ok('hit test uses the transform: inside the scaled rect', s.hit(150, 60) === 101); C.ok('hit test uses the transform: outside it', s.hit(165, 60) === null);
    const evs = []; s.onevent = e => evs.push(e); s.pointer(1, 85, 40, 1); s.pointer(2, 85, 40, 0);
    const dn = evs.find(e => e.type === 'down'); C.ok('event coordinates are in the node\'s content space (inverse transform)', dn && dn.id === 101 && Math.abs(dn.x - 60) < 1e-4 && Math.abs(dn.y - 30) < 1e-4, JSON.stringify(dn));
    const t = (f) => { try { f(); return null; } catch (e) { return e.message; } };
    const g0 = Buffer.from(s.buf(1)).toString('hex');
    C.ok('unknown group throws', /unknown group/.test(t(() => s.setGroupTransform(999, [1, 0, 0, 1]))) );
    C.ok('a value that is not finite throws', /not finite/.test(t(() => s.setGroupTransform(20, [NaN, 0, 0, 1]))));
    C.ok('rotation on a group with child groups throws', /child groups/.test(t(() => s.setGroupTransform(30, [0, 1, -1, 0], [0, 0]))));
    C.ok('a malformed matrix argument throws', /must be/.test(t(() => s.setGroupTransform(20, [1, 0, 0]))));
    C.ok('a refused transform changes nothing', Buffer.from(s.buf(1)).toString('hex') === g0);
    s.setGroupTransform(31, [0, 1, -1, 0], [10, 10]);
    { const v1 = Buffer.from(s.buf(0)).toString('hex'), g1 = Buffer.from(s.buf(1)).toString('hex');
      C.ok('a patch putting a group into a rotated group throws (-4) and changes nothing', /-4/.test(t(() => s.patch(new JR.Patch().append(31, q => q.node(41).rect(0, 0, 2, 2, 0).group(40, 0, 0, 0, 5, 5).end())))) &&
        Buffer.from(s.buf(0)).toString('hex') === v1 && Buffer.from(s.buf(1)).toString('hex') === g1 && s.hit(1, 321) === 103); }
    // rotated 90 degrees about (10, 10): node 103 content 0..20 -> scene x 0..20, y 320 + 0..20 (the square turns onto itself about its centre)
    C.ok('a rotated leaf group hits through the inverse rotation', s.hit(5, 335) === 103 && s.hit(25, 335) === null);
    C.ok('scale up then retessGroup refines (more vertices) and reports the scale', (() => { s.setGroupTransform(20, [6, 0, 0, 6], [0, 0]); const before = s.x.jrd_len(s.h, 0); const n = s.retessGroup(20); return n === 2 && s.groupScale(20) === 6 && s.x.jrd_len(s.h, 0) >= before; })());
    s.setGroupTransform(20, [0, 0, 0, 0], [0, 0]); C.ok('a singular transform hits nothing in the group', s.hit(20, 20) === null);
    s.free(); }

  /* 4 wrap top / baseline against richLayout for one run */
  { const cases = [], bad = [];
    for (const font of [0, 2, 3]) for (const [str, size, maxw, factor] of [['The quick brown fox jumps over the lazy dog, twice over and again.', 16, 140, 0], ['one\ntwo\n\nfour', 17, 0, 1.5],
      ['', 13, 60, 0], ['trailing\n', 15, 200, 2], ['Rent due today at the corner office', 20, 90, 1.25], ['tight lines', 24, 50, 0.5]]) cases.push([font, str, size, maxw, factor]);
    for (const [font, str, size, maxw, factor] of cases) { const w = cn.wrap(font, size, str, maxw, { lineHeight: factor ? size * factor : 0 }), r = cn.richLayout([{ text: str, font, size }], { maxWidth: maxw, lineHeight: factor });
      const f32 = v => Math.fround(v); const ok = w.count === r.count && w.lines.every((l, i) => f32(l.top) === f32(r.lines[i].top) && f32(l.baseline) === f32(r.lines[i].baseline) && typeof l.top === 'number');
      if (!ok) bad.push(JSON.stringify({ font, str, size, maxw, factor, w: w.lines.map(l => [l.top, l.baseline]), r: r.lines.map(l => [l.top, l.baseline]) })); }
    C.ok('wrap() top and baseline equal richLayout() for one run (' + cases.length + ' cases, fonts 0, 2, 3)', bad.length === 0, bad.slice(0, 2).join(' | ')); }
  return C;
}
