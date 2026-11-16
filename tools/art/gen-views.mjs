/* Phase 4: the art of the universal Calendar, Board and Plan views, as 1.8.80 drew them in code, written out as SVG sources
 * for the art compiler (docs/design-system.md sections 7 and 10).
 *   node tools/art/gen-views.mjs <exp7-budget-studies/art> [--lean <exp7-platform-lean.html>]
 * Writes two looks of the same pieces:
 *   exp7-views/              the platform look (pack exp7-views, app exp7). Colours are view tokens (var(--btnFill) and so
 *                            on), so one drawing serves every component theme: a theme's colours are worked out into the
 *                            view token set (Exp7Tokens.views).
 *   budget-journal/views/    Budget's journal look of the same pieces, added to budget-journal's manifest. Colours are the
 *                            journal's own, written out from the lean's Budget token sets.
 * The shapes are 1.8.80's Exp7VM skin (stock) and journal-views' jp skin, so the moved views draw byte for byte what they
 * drew before. After this, the SVGs are the art: edit them, not this file (running it again overwrites them).
 * Nine insets cover only the parts drawn a fixed distance from an edge (gloss lines, bars, rings); corner radii are not
 * stretched by placing, so they need no inset. Every variant of a slot shares the slot's box. */
import { writeFileSync, mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { loadLean, leanPath } from '../../tests/lib/lean.mjs';

const REF_STOCK = ['Exp7 1.8.80 views as drawn in code before phase 4 (Exp7VM skin: container, button, chip, field, day, row)'];
const REF_JOURNAL = ['exp7-budget-studies SPEC.md: the journal look (white page, thin rules, tints)', 'Budget 1.8.80 views as drawn in code before phase 4 (journal-views jp skin and its layout wrapper)'];
const SHADOW = '#1c2333', WHITE = '#ffffff', MAXS = 65536;
const a2 = (a) => (a < 16 ? '0' : '') + a.toString(16);
const alpha = (c, a255) => c.slice(0, 7).toLowerCase() + a2(a255);   /* a colour with an alpha byte */
const n6 = (v) => +(+v).toPrecision(12);

/* ---------- items -> SVG ---------- */
const colourAttr = (c) => c[0] === '#' ? c.toLowerCase() : 'var(--' + c + ')';
export function svgItem(it) {
  const k = it[0];
  if (k === 'rect') return `<rect x="${n6(it[1])}" y="${n6(it[2])}" width="${n6(it[3])}" height="${n6(it[4])}" fill="${colourAttr(it[5])}"/>`;
  if (k === 'rrect') return `<rect x="${n6(it[1])}" y="${n6(it[2])}" width="${n6(it[3])}" height="${n6(it[4])}" rx="${n6(it[5])}" fill="${colourAttr(it[6])}"/>`;
  if (k === 'border') { const [, x, y, w, h, r, sw, c] = it, hw = sw / 2;
    return `<rect x="${n6(x + hw)}" y="${n6(y + hw)}" width="${n6(w - sw)}" height="${n6(h - sw)}"${r > 0 ? ` rx="${n6(r - hw)}"` : ''} fill="none" stroke="${colourAttr(c)}" stroke-width="${n6(sw)}"/>`; }
  if (k === 'stroke') { const d = it[1].map((c) => c[0] + ' ' + c.slice(1).map(n6).join(' ')).join(' ');
    /* 1.8.80's strokes named only a width, so they drew at JRender's miter limit 10, not SVG's default 4 */
    return `<path d="${d}" fill="none" stroke="${colourAttr(it[2])}" stroke-width="${n6(it[3].width)}" stroke-miterlimit="10"/>`; }
  throw new Error('no SVG for ' + k);
}
/* 1.8.80's helpers: a rounded rect is a plain rect at radius 0 */
const rr = (x, y, w, h, r, c) => r > 0 ? ['rrect', x, y, w, h, Math.min(r, w / 2, h / 2), c] : ['rect', x, y, w, h, c];
const bd = (x, y, w, h, r, c, bw) => ['border', x, y, w, h, Math.min(r, w / 2, h / 2), bw || 1, c];
const recolour = (items, c) => [items[0].slice(0, -1).concat([c])].concat(items.slice(1));

/* ---------- variant names ---------- */
const ROLES = ['view', 'pop', 'cell', 'section', 'row', 'detail'], BARS = ['none', 'C', 'M', 'L'];
const cross = (...lists) => lists.reduce((acc, l) => [].concat(...acc.map((a) => l.map((b) => a.concat([b])))), [[]]);
export const NOTE_VARIANTS = ['note', 'note-ok', 'note-bad', 'note-warn'];   /* phase 4 part 4: a result or a status in a box */
export const PANEL_VARIANTS = cross(ROLES, BARS).map(([r, b]) => b === 'none' ? r : r + '-' + b).concat(['row-paying'], NOTE_VARIANTS);
export const BUTTON_VARIANTS = cross(['ctl', 'round'], ['plain', 'primary'], ['', '-on'], ['', '-inv'], ['', '-dis']).map((p) => p[0] + '-' + p[1] + p[2] + p[3] + p[4]);
export const BUTTON_SHADOWS = ['ctl', 'round', 'none'];
export const CHIP_VARIANTS = cross(['plain', 'bad', 'ok', 'warn'], ['', '-on'], ['', '-dim']).map((p) => p.join(''));
export const DAY_VARIANTS = cross(['none', 'C', 'M', 'L'], ['', '-sel'], ['', '-span'], ['', '-today'], ['', '-anchor']).map((p) => p.join(''));
export const ROW_VARIANTS = ['header', 'plain', 'sel', 'C', 'C-sel', 'M', 'M-sel', 'L', 'L-sel', 'ok', 'bad', 'warn'];
const TONE = { ok: 'Ok', bad: 'Bad', warn: 'Warn' };
export const STEP_VARIANTS = ['out', 'in', 'debt', 'routine'];
const flags = (v) => { const p = v.split('-'); return { head: p[0], has: (f) => p.indexOf(f) > 0 }; };

/* a slot: { component, slot, fit, box: [W, H], insets, origin, variants: { name: { idle: items, hover: items | null } } } */
const slot = (component, name, fit, box, insets, variants, origin) => ({ component, slot: name, fit, box, insets, origin, variants });

/* ---------- the platform look, in view tokens (1.8.80 BASE: radius 12, ctlRadius 8, shadow 1, density 1) ---------- */
export function stockSlots() {
  const RADIUS = 12, CTL = 8, out = [];
  const rOf = (role) => role === 'view' ? RADIUS + 2 : role === 'pop' ? RADIUS : role === 'cell' ? CTL : RADIUS - 2;
  /* Panel (container): fill, line, gloss, risk bar; its shadow is a node of its own under the face */
  const PW = 40, PH = 40, face = {}, shadow = {};
  for (const v of PANEL_VARIANTS) { const role = v.split('-')[0], bar = v.split('-')[1] || 'none', r = rOf(role);
    if (role === 'note') { const tok = 'note' + (TONE[bar] || 'Plain'); face[v] = { idle: [rr(0, 0, PW, PH, CTL, tok + 'Fill'), bd(0, 0, PW, PH, CTL, tok + 'Line')], hover: null }; shadow[v] = { idle: [], hover: null }; continue; }
    const fill = role === 'view' ? 'page' : bar === 'paying' ? 'panelPayingFill' : 'surface', line = role === 'detail' ? 'panelDetailLine' : 'line';
    const items = [rr(0, 0, PW, PH, r, fill), bd(0, 0, PW, PH, r, line)];
    if (role !== 'view') items.push(['rect', r * 0.6, 1, PW - r * 1.2, 1, alpha(WHITE, 179)]);
    if (bar !== 'none') items.push(rr(3, 6, 3, PH - 12, 1.5, bar === 'paying' ? 'riskM' : 'risk' + bar));
    face[v] = { idle: items, hover: null };
    /* shadow(x, y, w, h, r, k), its slot rect [x-1, y+1, w+2, h+3] (pop: drawn about y+2, h+2) */
    const k = role === 'view' ? 0.7 : role === 'pop' ? 2 : 0.8, SW = PW + 2, SH = PH + 3;
    shadow[v] = { hover: null, idle: [rr(0, 0, SW, SH, r + 1, alpha(SHADOW, Math.round(10 * k))), rr(1, 1, SW - 2, SH - 1.5, r, alpha(SHADOW, Math.round(16 * k))), rr(2, 0, SW - 4, SH - 2.5, r, alpha(SHADOW, Math.round(12 * k)))] }; }
  out.push(slot('Panel', 'panel.face', 'nine', [PW, PH], [8, 8, 8, 8], face), slot('Panel', 'panel.shadow', 'nine', [PW + 2, PH + 3], [3, 3, 3, 3], shadow));
  /* Button: 30 high; ctl corners ctlRadius, round (tab, pill) h / 2; on and invalid lines 1.5 */
  const BW = 44, BH = 30, bf = {}, bs = {};
  for (const v of BUTTON_VARIANTS) { const f = flags(v), r = f.head === 'round' ? BH / 2 : CTL, primary = v.indexOf('-primary') > 0, on = f.has('on'), inv = f.has('inv'), dis = f.has('dis');
    const tok = 'btn' + (primary ? 'Primary' : '') + (on ? 'On' : '') + (inv ? 'Inv' : '') + (dis ? 'Dis' : '');
    const items = [rr(0, 0, BW, BH, r, tok + 'Fill'), ['rect', r * 0.5, 1, BW - r, Math.max(1, BH * 0.45), alpha(WHITE, primary ? 36 : 140)], bd(0, 0, BW, BH, r, tok + 'Line', on || inv ? 1.5 : 1)];
    bf[v] = { idle: items, hover: recolour(items, tok + 'Hov') }; }
  for (const v of BUTTON_SHADOWS) bs[v] = { hover: null, idle: v === 'none' ? [] : [rr(0, 0, BW, BH + 0.5, v === 'round' ? BH / 2 : CTL, alpha(SHADOW, 18))] };
  out.push(slot('Button', 'button.face', 'nine', [BW, BH], [8, 8, 8, 8], bf), slot('Button', 'button.shadow', 'nine', [BW, BH + 0.5], [2, 2, 2, 2], bs));
  /* Chip: 24 high, round ends */
  const cf = {};
  for (const v of CHIP_VARIANTS) { const f = flags(v), tok = 'chip' + (TONE[f.head] || 'Sel') + (f.has('on') ? 'On' : '') + (f.has('dim') ? 'Dim' : '');
    const items = [rr(0, 0, 34, 24, 12, tok + 'Fill'), bd(0, 0, 34, 24, 12, tok + 'Line')]; cf[v] = { idle: items, hover: recolour(items, tok + 'Hov') }; }
  out.push(slot('Chip', 'chip.face', 'nine', [34, 24], [2, 2, 2, 2], cf));
  /* InputBox: the box a live text field draws, so waking a resting field changes no pixels */
  out.push(slot('InputBox', 'input.box', 'nine', [32, 32], [2, 2, 2, 2], { plain: { hover: null, idle: [rr(0, 0, 32, 32, 6, 'surface'), bd(0, 0, 32, 32, 6, 'fieldLine')] } }));
  /* DayCell: fill by risk and selection, gloss, line (accent when today), risk bar, selection and anchor rings, span bar */
  const DW = 28, DH = 28, df = {};
  for (const v of DAY_VARIANTS) { const f = flags(v), rk = f.head, sel = f.has('sel'), span = f.has('span'), today = f.has('today'), anchor = f.has('anchor'), r = CTL;
    const tok = 'day' + (rk === 'none' ? 'None' : rk) + (sel ? 'Sel' : span ? 'Span' : 'Plain');
    const items = [rr(0, 0, DW, DH, r, tok + 'Fill'), ['rect', r, 1, DW - 2 * r, 1, alpha(WHITE, 179)], bd(0, 0, DW, DH, r, today && !sel ? 'accent' : 'dayLine', today && !sel ? 1.5 : 1)];
    if (rk !== 'none') items.push(rr(3, 5, 3, DH - 10, 1.5, 'risk' + rk));
    if (sel) items.push(bd(1.5, 1.5, DW - 3, DH - 3, Math.max(0, r - 1.5), 'select', 2));
    if (anchor) items.push(bd(4, 4, DW - 8, DH - 8, Math.max(0, r - 3), 'anchor', 1.5));
    if (span) items.push(rr(8, DH - 6, DW - 16, 3, 1.5, 'daySpanBar'));
    df[v] = { idle: items, hover: recolour(items, tok + 'Hov') }; }
  out.push(slot('DayCell', 'day.face', 'nine', [DW, DH], [8, 8, 8, 8], df));
  out.push(slot('DayCell', 'day.shadow', 'nine', [DW, DH + 0.5], [2, 2, 2, 2], { plain: { hover: null, idle: [rr(0, 0, DW, DH + 0.5, CTL, alpha(SHADOW, 14))] } }));
  out.push(stepSlot());
  /* TableRow: fill, bottom rule, risk bar */
  const tf = {};
  for (const v of ROW_VARIANTS) { const header = v === 'header', rk = /^[CML]/.test(v) ? v[0] : null, sel = /sel$/.test(v);
    const tok = header ? 'rowHeader' : TONE[v] ? 'row' + TONE[v] : 'row' + (rk || 'None') + (sel ? 'Sel' : ''), items = [['rect', 0, 0, 12, 12, tok + 'Fill'], ['rect', 0, 11, 12, 1, header ? 'rowHeaderRule' : 'rowRule']];
    if (rk) items.push(['rect', 0, 2, 3, 8, 'risk' + rk]);
    tf[v] = { idle: items, hover: header ? null : recolour(items, tok + 'Hov') }; }
  out.push(slot('TableRow', 'row.face', 'nine', [12, 12], [2, 3, 2, 3], tf));
  return out;
}
/* the boxes a day's steps sit in, tinted by kind (both looks): corner 2, line 0.6; stretched, since nothing sits at an inset */
function stepSlot() {
  const TONE = { out: ['#7c5cd62e', '#7c5cd678'], in: ['#348cc42e', '#348cc478'], debt: ['#d6963c34', '#d6963c82'], routine: ['#78829628', '#7882966e'] }, v = {};
  for (const k of STEP_VARIANTS) v[k] = { hover: null, idle: [['rrect', 0, 0, 12, 12, 2, TONE[k][0]], ['border', 0, 0, 12, 12, 2, 0.6, TONE[k][1]]] };
  return slot('DayStep', 'step.box', 'stretch', [12, 12], null, v);
}

/* ---------- Budget's journal look (1.8.80 jp skin), its colours from the lean's Budget token sets ---------- */
export function journalSlots(BJ, VT) {
  const C = { muted: BJ.muted, line: BJ.line, lineSoft: BJ.lineSoft, pageEdge: BJ.pageEdge, white: BJ.page, wash: BJ.wash, accent: BJ.accent, mint: BJ.mint,
    calL: BJ.calLow, calM: BJ.calModerate, calC: BJ.calCritical, bad: VT.dangerInk };
  const out = [], face = {}, shadow = {};
  for (const v of PANEL_VARIANTS) { const role = v.split('-')[0], bar = v.split('-')[1] || 'none', W = 20, H = 20, items = [['rect', 0, 0, W, H, C.white]];
    if (role === 'note') { items.push(['border', 0, 0, W, H, 0, 1, C.lineSoft]); face[v] = { idle: items, hover: null }; shadow[v] = { idle: [], hover: null }; continue; }
    if (role === 'pop') items.push(['border', 0, 0, W, H, 4, 1, C.pageEdge]);
    else if (role === 'row' || role === 'section' || role === 'detail') items.push(['rect', 0, H - 1, W, 1, C.lineSoft]);
    if (bar !== 'none') items.push(['rect', 2, 6, 2, H - 12, C.accent]);
    face[v] = { idle: items, hover: null }; shadow[v] = { idle: [], hover: null }; }
  out.push(slot('Panel', 'panel.face', 'nine', [20, 20], [6, 4, 6, 4], face), slot('Panel', 'panel.shadow', 'nine', [22, 23], [3, 3, 3, 3], shadow));
  const bf = {}, bs = {};
  for (const v of BUTTON_VARIANTS) { const f = flags(v), primary = v.indexOf('-primary') > 0, on = f.has('on'), W = 12, H = 30;
    const items = [['rect', 0, 0, W, H, primary ? C.mint : on ? C.wash : C.white]];
    if (!primary) items.push(['border', 0, 0, W, H, 0, 1, C.line]);
    if (on && !primary) items.push(['rect', 0, H - 1, W, 1, C.accent]);
    if (f.has('inv')) items.push(['border', 0, 0, W, H, 0, 1, C.bad]);
    bf[v] = { idle: items, hover: f.has('dis') ? null : recolour(items, C.wash) }; }
  for (const v of BUTTON_SHADOWS) bs[v] = { idle: [], hover: null };
  out.push(slot('Button', 'button.face', 'nine', [12, 30], [2, 2, 2, 2], bf), slot('Button', 'button.shadow', 'nine', [12, 30.5], [2, 2, 2, 2], bs));
  const cf = {};
  for (const v of CHIP_VARIANTS) { const f = flags(v), on = f.has('on'), items = [['rect', 0, 0, 12, 24, on ? C.wash : f.head === 'ok' ? C.mint : C.wash], ['border', 0, 0, 12, 24, 0, 1, C.line]];
    if (on) items.push(['rect', 0, 23, 12, 1, C.accent]);
    cf[v] = { idle: items, hover: recolour(items, C.wash) }; }
  out.push(slot('Chip', 'chip.face', 'nine', [12, 24], [2, 2, 2, 2], cf));
  out.push(slot('InputBox', 'input.box', 'nine', [32, 32], [2, 2, 2, 2], { plain: { hover: null, idle: [rr(0, 0, 32, 32, 6, VT.surface), bd(0, 0, 32, 32, 6, VT.fieldLine)] } }));
  const df = {}, RF = { C: C.calC, M: C.calM, L: C.calL };
  for (const v of DAY_VARIANTS) { const f = flags(v), rk = f.head, sel = f.has('sel'), span = f.has('span'), W = 12, H = 12;
    const fill = sel ? C.wash : rk !== 'none' ? RF[rk] : span ? C.wash : C.white, items = [['rect', 0, 0, W, H, fill], ['border', 0, 0, W, H, 0, 1, C.lineSoft]];
    if (f.has('today') || sel || f.has('anchor')) items.push(['border', 1, 1, W - 2, H - 2, 0, sel ? 1.5 : 1, C.accent]);
    df[v] = { idle: items, hover: recolour(items, C.wash) }; }
  out.push(slot('DayCell', 'day.face', 'nine', [12, 12], [2, 2, 2, 2], df), slot('DayCell', 'day.shadow', 'nine', [12, 12.5], [2, 2, 2, 2], { plain: { idle: [], hover: null } }));
  out.push(stepSlot());
  const tf = {};
  for (const v of ROW_VARIANTS) { const header = v === 'header', items = [['rect', 0, 0, 12, 12, /sel$/.test(v) || TONE[v] ? C.wash : C.white], ['rect', 0, 11, 12, 1, header ? C.line : C.lineSoft]];
    tf[v] = { idle: items, hover: header ? null : recolour(items, C.wash) }; }
  out.push(slot('TableRow', 'row.face', 'nine', [12, 12], [2, 2, 2, 2], tf));
  /* the journal's layout wrapper: the date button's small chevron (drawn about its own centre) and the keyboard focus ring */
  out.push(slot('DateChevron', 'chevron.mark', 'fit', [8, 6], null, { down: { hover: null, idle: [['stroke', [['M', -3, -1.5], ['L', 0, 1.5], ['L', 3, -1.5]], C.muted, { width: 1 }]] } }, [-4, -3]));
  out.push(slot('FocusRing', 'focus.ring', 'nine', [12, 12], [2, 2, 2, 2], { plain: { hover: null, idle: [['border', 1, 1, 10, 10, 0, 1.2, C.accent]] } }));
  return out;
}

/* one slot -> its SVG file and manifest entry */
export function emit(dir, sub, s, refs) {
  const [W, H] = s.box, o = s.origin || [0, 0], file = (sub ? sub + '/' : '') + s.component + '/' + s.slot + '.svg';
  const lines = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o[0]} ${o[1]} ${W} ${H}" width="${W}" height="${H}">`], variants = {};
  for (const [v, d] of Object.entries(s.variants)) {
    lines.push(`  <g id="${v}-idle">`); d.idle.forEach((it) => lines.push('    ' + svgItem(it))); lines.push('  </g>'); variants[v] = { idle: '#' + v + '-idle', hover: '=idle', pressed: '=idle' }; /* 1.8.91: a view piece presses as it hovers */
    if (d.hover) { lines.push(`  <g id="${v}-hover">`); d.hover.forEach((it) => lines.push('    ' + svgItem(it))); lines.push('  </g>'); variants[v].hover = '#' + v + '-hover'; variants[v].pressed = '=hover'; } }
  lines.push('</svg>', '');
  mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), lines.join('\n'));
  const e = { component: s.component, slot: s.slot, file, fit: s.fit };
  if (s.fit === 'nine') e.insets = s.insets;
  e.supports = s.fit === 'fit' ? { w: [1, W], h: [1, H] } : s.fit === 'nine' ? { w: [s.insets[1] + s.insets[3], MAXS], h: [s.insets[0] + s.insets[2], MAXS] } : { w: [1, MAXS], h: [1, MAXS] };
  return Object.assign(e, { variants, motion: { loop: null, transitions: 'state-table' }, references: refs });
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const args = process.argv.slice(2), art = args[0], opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  if (!art) { console.log('usage: node tools/art/gen-views.mjs <exp7-budget-studies/art> [--lean lean.html]'); process.exit(1); }
  const W = await loadLean(opt('--lean') || leanPath()), T = W.Exp7Tokens, VT = T.views('budget', T.VIEW_JOURNAL);
  if (VT === W.Exp7Fail.FAIL) { console.log('the lean has no view token set for Budget', JSON.stringify(W.Exp7Fail.records())); process.exit(1); }
  const ex = join(art, 'exp7-views'); if (existsSync(ex)) rmSync(ex, { recursive: true });
  const exPieces = stockSlots().map((s) => emit(ex, '', s, REF_STOCK));
  writeFileSync(join(ex, 'manifest.json'), JSON.stringify({ format: 'exp7-art-manifest/1', pack: 'exp7-views', version: 1, app: 'exp7',
    note: 'The platform look of the Calendar, Board and Plan views: 1.8.80 as drawn in code, as SVG (phase 4). Colours are view tokens, so a component theme recolours them. Edit a piece\'s SVG, then compile with exp7-jrender tools/art/compile.mjs.', pieces: exPieces }, null, 1) + '\n');
  const bj = join(art, 'budget-journal'), man = JSON.parse(readFileSync(join(bj, 'manifest.json'), 'utf8')), vdir = join(bj, 'views');
  if (existsSync(vdir)) rmSync(vdir, { recursive: true });
  const keep = man.pieces.filter((p) => !p.file.startsWith('views/')), bjPieces = journalSlots(T.BUDGET_JOURNAL, VT).map((s) => emit(bj, 'views', s, REF_JOURNAL));
  man.pieces = keep.concat(bjPieces); writeFileSync(join(bj, 'manifest.json'), JSON.stringify(man, null, 1) + '\n');
  console.log('exp7-views: ' + exPieces.length + ' pieces; budget-journal: ' + keep.length + ' + ' + bjPieces.length + ' view pieces');
}
