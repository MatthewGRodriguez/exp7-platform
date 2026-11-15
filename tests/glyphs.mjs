/* Glyphs (1.8.78, the fuller journal font): names with accents draw on Budget Home, inside their bounds, and the layout of
 * names without accents is the same as the previous release.
 * Checks:
 * - both journal fonts (Source Sans 3 Regular and Semibold) have a real glyph for every printable character of Latin-1
 *   (U+00A0 to U+00FF) and Latin Extended-A (U+0100 to U+017F), with the same units per em, ascent and descent;
 * - every glyph's ink sits between the font's descent and ascent, so a text box taken from core.metrics holds its marks;
 * - Home with the accents fixture, in every state and at every width: no failure record, every accented name is in the
 *   layout as given (not cut, no ellipsis, no notdef box), and each one stays inside its box, its view and the column;
 * - with the previous release (EXP7_PREV, a lean path, or EXP7_PREV_REF, a git ref in the exp7-platform checkout,
 *   default 1.8.77's 43b9700): every character that release had measures the same, and Home's layout for the ordinary
 *   and stress fixtures is identical. The previous release on the accents fixture is listed, not failed.
 * Layer 2 (bounds) runs the accents fixture through all its checks too. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { HOME_STATES, WIDTHS, ACCENT_NAMES, homeCase, homeInput } from './fixtures/budget.mjs';

const EPS = 0.02;
const LATIN = []; for (let cp = 0xA0; cp <= 0x17F; cp++) LATIN.push(cp);
const printable = cp => !/\s/.test(String.fromCodePoint(cp)) && cp !== 0xAD; /* spaces and the soft hyphen draw no ink */
const show = r => '[' + r.map(v => Math.round(v * 100) / 100).join(',') + ']';
/* stroke options with JRender's defaults written out (miter join, butt cap, miter limit 10): since 1.8.80 strokes come from art,
 * which writes every option; the draw list encodes both the same (layer-art.mjs compares the bytes) */
const strokes = items => items.map(it => it[0] === 'stroke' ? ['stroke', it[1], it[2], Object.assign({ join: 'miter', cap: 'butt', miterLimit: 10 }, it[3])] : it);
/* 1.8.87: a bold line's rich item names its fonts (the journal's regular and semibold, ids 2 and 3), which the previous release
 * drew it in from a global; with those two it is the item the previous release drew, and with any others it stays different */
const named = items => items.map(it => it[0] === 'rich' && it.length === 8 && it[6] === 2 && it[7] === 3 ? it.slice(0, 6) : it);
const fingerprint = L => JSON.stringify([L.H, L.colW, L.padX, L.positions, Object.keys(L.Ls).map(k => L.Ls[k].nodes.map(n => [n.id, strokes(named(n.items)), n.hit, n.vm && n.vm.act]))]);

function prevPath() {
  if (process.env.EXP7_PREV) return path.resolve(process.env.EXP7_PREV);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_PREV_REF || '43b9700';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
/* ink bounds per glyph of a JRF v1 font (rust/runtime/src/dl.rs Font::parse): [cp, yMin, yMax] in font units */
function jrfInk(b) {
  let i = 14; const u16 = o => b[o] | b[o + 1] << 8, i16 = o => (u16(o) << 16) >> 16;
  const uv = () => { let v = 0, m = 1, x; do { x = b[i++]; v += (x & 0x7f) * m; m *= 128; } while (x & 0x80); return v; };
  const sv = () => { const v = uv(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const head = { upm: u16(6), asc: i16(8), desc: i16(10), q: u16(12) }, n = uv(), out = []; let cp = 0;
  for (let g = 0; g < n; g++) { cp += uv(); uv(); const ns = uv(); let y = 0, lo = Infinity, hi = -Infinity;
    for (let s = 0; s < ns; s++) { const nv = uv(); let pts = 1, pk = 0;
      for (let k = 0; k < nv; k++) { if (k % 4 === 0) pk = b[i++]; pts += ((pk >> (2 * (k % 4))) & 3) + 1; }
      for (let p = 0; p < pts; p++) { sv(); y += sv(); lo = Math.min(lo, y / head.q); hi = Math.max(hi, y / head.q); } }
    if (ns) out.push([cp, lo, hi]); }
  return { head, ink: out };
}

export async function glyphs(load) {
  const C = Checks('glyphs'), W = await load(), core = W.JRViews.__core(), fonts = W.Exp7Journal.fonts();
  if (!C.ok('the journal fonts load', fonts && fonts[0] >= 0 && fonts[1] >= 0)) return C;
  const faces = [['Regular', 'jr-font-ss3', fonts[0]], ['Semibold', 'jr-font-ss3-semibold', fonts[1]]];

  /* coverage and metrics */
  const metrics = faces.map(([, , id]) => core.metrics(id));
  for (const [i, [face, , id]] of faces.entries()) {
    const lack = LATIN.filter(cp => !core.hasGlyph(id, cp)).map(cp => 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'));
    C.ok(face + ' has every Latin-1 and Latin Extended-A character', lack.length === 0, lack.join(' '));
    C.info(face + ' glyphs', metrics[i].glyphs);
  }
  C.ok('both faces share units per em, ascent and descent', ['upm', 'asc', 'desc'].every(k => metrics[0][k] === metrics[1][k]), JSON.stringify(metrics));
  for (const [face, el] of faces) { const f = jrfInk(W.JRender.embedded(el)), over = f.ink.filter(([, lo, hi]) => hi > f.head.asc || lo < f.head.desc);
    C.ok(face + ': every glyph\'s ink is between the descent and the ascent', over.length === 0,
      over.slice(0, 8).map(([cp, lo, hi]) => String.fromCodePoint(cp) + ' ' + lo + '..' + hi).join(', ')); }
  /* a character with a mark has its own glyph: it is never drawn as the notdef box (0.6 em wide) */
  const box = faces.map(([, , id]) => core.measure(id, 1000, '\u{10FFFF}'));
  for (const [i, [face, , id]] of faces.entries()) { const asBox = LATIN.filter(printable).filter(cp => Math.abs(core.measure(id, 1000, String.fromCodePoint(cp)) - box[i]) < 1e-3 && !core.hasGlyph(id, cp));
    C.ok(face + ': no Latin character falls back to the notdef box', asBox.length === 0, asBox.map(cp => String.fromCodePoint(cp)).join('')); }

  /* Home with accented names */
  const names = Object.values(ACCENT_NAMES);
  for (const state of HOME_STATES) {
    const { W: HW, A, M } = await homeCase(load, 'accents', state);
    for (const width of WIDTHS) {
      const tag = 'accents / ' + state.name + ' / ' + width;
      const r = attempt(HW, 'test.home', () => HW.Exp7Journal.homeLayout(homeInput(HW, A, M, width)));
      if (!C.ok(tag + ': lays out with no failure', !r.failed && r.records.length === 0, JSON.stringify(r.records))) continue;
      const L = r.value, texts = [];
      Object.keys(L.Ls).forEach(k => L.Ls[k].texts.forEach(t => texts.push(Object.assign({ view: k, H: L.Ls[k].H }, t))));
      const shown = texts.filter(t => /[ -ſ]/.test(t.text));
      C.ok(tag + ': accented names are on Home', shown.length > 0, 'no text with an accent');
      const wrong = shown.filter(t => !names.some(nm => nm.includes(t.text.trim())) && !/\d/.test(t.text));
      C.ok(tag + ': each accented text is part of a name as given (no ellipsis, nothing replaced)', wrong.length === 0, wrong.map(t => JSON.stringify(t.text)).join(', '));
      const out = shown.filter(t => t.x < t.box[0] - EPS || t.x + t.width > t.box[0] + t.box[2] + EPS || t.box[0] < -EPS || t.box[0] + t.box[2] > L.colW + EPS || t.top < -EPS || t.bottom > t.H + EPS);
      C.ok(tag + ': accented texts stay inside their box, view and column', out.length === 0,
        out.slice(0, 3).map(t => t.view + ' ' + JSON.stringify(t.text) + ' x ' + show([t.x, t.width]) + ' box ' + show(t.box) + ' y ' + show([t.top, t.bottom])).join('; '));
      if (state.name === 'today' && width === 390) C.info('accented texts on Home today at 390', shown.map(t => JSON.stringify(t.text)).join(', '));
    }
  }

  /* the previous release: same advances, same layout without accents */
  const prev = prevPath(), loadPrev = () => loadLean(prev, { patch: exposeEntries });
  C.info('previous release lean', prev);
  const PW = await loadPrev(), pcore = PW.JRViews.__core(), pf = PW.Exp7Journal.fonts();
  for (const [i, [face]] of faces.entries()) { const had = []; for (let cp = 0x20; cp < 0x10000; cp++) if (pcore.hasGlyph(pf[i], cp)) had.push(cp);
    const moved = had.filter(cp => core.measure(fonts[i], 17, String.fromCodePoint(cp)) !== pcore.measure(pf[i], 17, String.fromCodePoint(cp)) || !core.hasGlyph(fonts[i], cp));
    C.ok(face + ': the ' + had.length + ' characters of the previous release keep their width', moved.length === 0, moved.map(cp => String.fromCodePoint(cp)).join('')); }
  for (const variant of ['ordinary', 'stress']) for (const state of HOME_STATES) {
    const a = await homeCase(loadPrev, variant, state), b = await homeCase(load, variant, state);
    for (const width of WIDTHS) {
      const ra = attempt(a.W, 'test.home', () => a.W.Exp7Journal.homeLayout(homeInput(a.W, a.A, a.M, width)));
      const rb = attempt(b.W, 'test.home', () => b.W.Exp7Journal.homeLayout(homeInput(b.W, b.A, b.M, width)));
      C.ok(variant + ' / ' + state.name + ' / ' + width + ': the same layout as the previous release', !ra.failed && !rb.failed && fingerprint(ra.value) === fingerprint(rb.value));
    }
  }
  { const a = await homeCase(loadPrev, 'accents', HOME_STATES[0]), r = attempt(a.W, 'test.home', () => a.W.Exp7Journal.homeLayout(homeInput(a.W, a.A, a.M, 390)));
    C.info('the previous release on the accents fixture', r.failed ? 'stops with ' + [...new Set(r.records.map(x => x.code + (x.detail ? ' ' + x.detail : '')))].join(', ') : 'lays out'); }
  return C;
}
