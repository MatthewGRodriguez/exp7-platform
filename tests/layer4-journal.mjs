/* Budget's journal views (plan, ledger, cash) and Home's keyboard focus ring on components and art (design system phase 4,
 * part 3; docs/design-system.md section 10).
 * Checks:
 * - Budget's pack covers the new pieces (ViewHead, DateBand, MoneyRow, TotalRow, FocusFrame) and every new component is
 *   registered with fixtures that lay out;
 * - the journal layout code (budgetSession to overlay in journal-views) and the new components have no throw, try, catch,
 *   || default or literal colour, and the journal layout has fail logic;
 * - nothing changes on screen apart from the listed changes: against the previous release (EXP7_JOURNAL_PREV, a lean path,
 *   or EXP7_JOURNAL_PREV_REF, a git ref in the exp7-platform checkout, default 1.8.82's 56f15e0), every journal view state
 *   in fixtures/views.mjs (three fixtures) at 320, 390 and 1024 has the same nodes, ids, acts, hit boxes, items and hover.
 *   Positions are compared to 1/64 px (the components round there). Listed: a text the previous release cut off now wraps
 *   (everything under it moves down by the added lines) or shrinks, and the view's navigation hit box covers the view
 *   (it was 900 high). Home's focus ring draws the same bytes on every tap target at the three widths;
 * - fail first: a journal kind with no layout, a cash row with no amount, a forced journal layout and a forced focus ring
 *   each fail with the right code and return FAIL; a failed focus move keeps the old focus;
 * - swaps: an app-level piece for MoneyRow's rule changes only those rules, and clearing it gives the pack's look back. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { viewStates, VIEW_WIDTHS } from './fixtures/views.mjs';
import { homeOn } from './lib/home.mjs';
import { HOME_CASE } from './layer3-rollback.mjs';

const VARIANTS = ['ordinary', 'stress', 'accents'], NEW_PIECES = ['ViewHead', 'DateBand', 'MoneyRow', 'TotalRow', 'FocusFrame'];
const NEW_COMPONENTS = NEW_PIECES.concat(['Label']);
function prevPath() {
  if (process.env.EXP7_JOURNAL_PREV) return path.resolve(process.env.EXP7_JOURNAL_PREV);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_JOURNAL_PREV_REF || '56f15e0';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-journal-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
const journalOf = m => { const z = m && m.__vm && m.kids ? m.kids.filter(k => k && k.t === 'journal') : []; return z.length === 1 ? z[0] : null; };

/* the comparison, to 1/64 px */
const close = (a, b) => Math.abs(a - b) <= 1 / 64 + 1e-6;
function norm(it) { if (it[0] === 'stroke' && it[3] && it[3].miterLimit === 10) { const o = Object.assign({}, it[3]); delete o.miterLimit; it = it.slice(); it[3] = o; } return it; } /* 10 is the renderer's own default */
function shift(b, dy) { if (!dy) return b; b = b.slice();
  if (b[0] === 'text' || b[0] === 'rich' || b[0] === 'rect' || b[0] === 'border') b[2] -= dy;
  else if (b[0] === 'stroke' || b[0] === 'fill') b[1] = b[1].map(c => c.length > 2 ? c.map((v, i) => i > 0 && i % 2 === 0 ? v - dy : v) : c);
  return b; }
function same(a, b, dy) { a = norm(a); b = shift(norm(b), dy); if (a[0] !== b[0]) return false;
  if (a[0] === 'text') return close(a[1], b[1]) && close(a[2], b[2]) && a[3] === b[3] && a[4] === b[4] && a[5] === b[5] && a[7] === b[7] && !(b[6] > 0);
  if (a[0] === 'rich') return close(a[1], b[1]) && close(a[2], b[2]) && JSON.stringify(a[3]) === JSON.stringify(b[3]) && a[5] === b[5] && !(b[4] > 0);
  if (a[0] === 'rect' || a[0] === 'border') return a.slice(1).every((v, i) => typeof v === 'number' ? close(v, b[i + 1]) : JSON.stringify(v) === JSON.stringify(b[i + 1]));
  return JSON.stringify(a) === JSON.stringify(b); }
const hoverOf = n => n.looks ? (n.looks.hover ? n.looks.hover : null) /* 1.8.91: hover is n.looks.hover */ : n.hovItems ? n.hovItems : n.hov != null ? [Object.assign(n.items[0].slice(), { [n.items[0].length - 1]: n.hov })].concat(n.items.slice(1)) : null;
/* old and new layouts of one view state; returns { bad: [...], listed: [...] } */
function compare(P, LO, LN, kind) {
  const core = P.JRViews.__core(), jf = P.Exp7Journal.fonts(), bad = [], listed = [];
  const cut = it => it[0] === 'text' ? it[6] > 0 && core.measure(it[7], it[3], it[5]) > it[6] + 1e-6 : it[0] === 'rich' ? it[4] > 0 && core.measure(jf[1], it[3][0].size, it[3][0].text) > it[4] + 1e-6 : false;
  let dy = 0;
  const on = LO.nodes.filter(x => !(kind === 'ledger' && /:heading$/.test(x.key) && x.items.length)), nn = LN.nodes; /* the ledger's heading drew nothing visible */
  if (on.map(x => x.key).join() !== nn.map(x => x.key).join()) return { bad: ['node keys'], listed };
  on.forEach((a, i) => { const b = nn[i], dy0 = dy, bi = b.items.slice();
    if (a.id !== b.id) bad.push('id ' + a.key);
    if (a.act !== b.act || JSON.stringify(a.vm && a.vm.act) !== JSON.stringify(b.vm && b.vm.act)) bad.push('act ' + a.key);
    a.items.forEach((it, k) => { if (!cut(it)) return; let m = k; /* a cut-off text: count the lines it wraps to now */
      while (bi[m + 1] && bi[m + 1][0] === it[0] && close(bi[m + 1][1], it[1]) && bi[m + 1][2] > bi[m][2] && (it[0] !== 'text' || (bi[m + 1][3] === it[3] && bi[m + 1][4] === it[4]))) m++;
      const extra = m - k; listed.push(a.key + (extra ? ' wraps to ' + (extra + 1) + ' lines' : ' shrinks or fits'));
      if (extra) { dy += extra * (bi[k + 1][2] - bi[k][2]); bi.splice(k + 1, extra); } });
    if (/navigation$/.test(a.key)) listed.push(a.key + ' covers the view');
    else { const hb = Array.isArray(b.hit) ? [b.hit[0], b.hit[1] - dy0, b.hit[2], b.hit[3] - (dy - dy0)] : b.hit; if (JSON.stringify(a.hit) !== JSON.stringify(hb)) bad.push('hit ' + a.key); }
    if (a.items.length !== bi.length) { bad.push('items of ' + a.key); return; }
    a.items.forEach((it, k) => { if (!cut(it) && !same(it, bi[k], dy0)) bad.push('item ' + k + ' of ' + a.key); });
    const ha = hoverOf(a), hn = hoverOf(b);
    if (JSON.stringify(ha) !== JSON.stringify(hn) && !(ha && hn && ha.length === hn.length && ha.every((x, k) => same(x, hn[k], dy0)))) bad.push('hover of ' + a.key); });
  if (Math.abs(LO.H + dy - LN.H) > 1e-6) bad.push('height ' + LO.H + ' (+' + dy + ' listed) -> ' + LN.H);
  return { bad, listed };
}
/* Home's tap targets on what it last built, as Home itself lists them */
function targets(b) { const out = []; Object.keys(b.Ls).forEach(k => { const p = b.positions[k];
  b.Ls[k].nodes.forEach(n => { if (n.hit && (n.flags & 1)) out.push({ key: n.key, node: n, kind: k, rect: [p[0] + n.hit[0], p[1] + n.hit[1], n.hit[2], n.hit[3]] }); }); }); return out; }

export async function layer4journal(load) {
  const C = Checks('journal'), W = await load(), F = W.Exp7Fail, FAIL = F.FAIL, A = W.Exp7Art, X = W.Exp7VM, D = W.Exp7Components;

  /* the pieces and the components */
  const comps = A.components('budget') || [];
  C.ok('Budget\'s pack covers the journal views\' pieces and the focus frame', NEW_PIECES.every(c => comps.includes(c)), NEW_PIECES.filter(c => !comps.includes(c)).join(' '));
  NEW_COMPONENTS.forEach(n => { const d = D.get(n); C.ok('component registered with fixtures: ' + n, !!d && !!d.bounds && !!d.slots && d.fixtures.length > 0); });

  /* the code */
  const jv = (W.__blocks.find(b => b.key === 'journal-views') || {}).code || '', dc = (W.__blocks.find(b => b.key === 'design-components') || {}).code || '';
  const lay = (/function budgetSession[\s\S]*?(?=var oldLayout=X\.layout)/.exec(jv) || [''])[0], comp = (/\/\* ViewHead:[\s\S]*?(?=\/\* -+[^\n]*budget|budget:)/.exec(dc) || [''])[0];
  C.ok('the journal layout code and the new components are in the lean', !!lay && !!comp);
  for (const [name, src] of [['the journal layout', lay], ['the new components', comp]]) { const code = codeOnly(src);
    C.ok(name + ': no throw, try or catch', !/\b(throw|try|catch)\b/.test(code));
    C.ok(name + ': no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(code));
    C.ok(name + ': no literal colours', !/#[0-9a-fA-F]{6}\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, ''))); }
  C.ok('the journal layout runs in a failure context with fail logic', /F[A-Z]*\.context\('views\.journal:budget',function\(\)\{[\s\S]*?\},function\(/.test(lay));
  C.ok('the old hand-placed colours, type sizes and glyphs are gone from journal-views', !/\b(chevronRight|chevronDown|markRule|TYPE|SPACE)\b/.test(codeOnly(jv)) && !W.Exp7Journal.glyphs && !W.Exp7Journal.colors);

  /* nothing changes on screen apart from the listed changes */
  const prev = prevPath(); C.info('previous release lean', prev);
  const P = await loadLean(prev, { patch: exposeEntries }), before = await viewStates(P, VARIANTS), now = new Map((await viewStates(W, VARIANTS)).map(s => [s.key, s]));
  let n = 0, ok = 0; const listed = new Map(), kinds = {};
  for (const s of before) { const j = journalOf(await s.model()); if (!j) continue; const sn = now.get(s.key);
    if (!sn) { C.ok(s.key + ': in the new fixtures', false); continue; }
    for (const w of VIEW_WIDTHS) { n++; kinds[j.kind] = (kinds[j.kind] || 0) + 1; F.clear();
      const LO = P.Exp7VM.layout(await s.model(), w), LN = X.layout(await sn.model(), w);
      if (LN === FAIL || F.records().length) { C.ok(s.key + ' @' + w + ': lays out', false, JSON.stringify(F.records().slice(-1))); continue; }
      const r = compare(P, LO, LN, j.kind); r.listed.forEach(l => { const k = l.replace(/^journal:[a-z]+:[^:]+:/, '').replace(/[0-9]+/g, '#'); listed.set(k, (listed.get(k) || 0) + 1); });
      if (r.bad.length) C.ok(s.key + ' @' + w + ': the same as the previous release apart from the listed changes', false, r.bad.slice(0, 5).join('; ')); else ok++; } }
  C.info('journal view states compared', n + ' (' + Object.keys(kinds).map(k => kinds[k] + ' ' + k).join(', ') + ')');
  C.info('listed changes', [...listed].map(([k, v]) => k + ' x' + v).join(', '));
  C.ok('every journal view lays out the same as the previous release apart from the listed changes (' + ok + ' of ' + n + ')', ok === n && n > 0);

  /* Home's focus ring: the same bytes on every tap target */
  let rings = 0, rs = 0;
  for (const width of VIEW_WIDTHS) {
    const o = await homeOn(() => loadLean(prev, { patch: exposeEntries }), 'ordinary', HOME_CASE, width), h = await homeOn(load, 'ordinary', HOME_CASE, width);
    const to = targets(o.h.built), tn = targets(h.h.built);
    C.ok('Home @' + width + ': the same tap targets', JSON.stringify(to.map(t => [t.key, t.rect])) === JSON.stringify(tn.map(t => [t.key, t.rect])));
    for (const t of to) { rings++; const a = o.J.overlay(width, o.h.built.H, null, o.h.core, t.rect).dl.bytes(), r = h.J.overlay(width, h.h.built.H, t.key, tn);
      if (r !== h.W.Exp7Fail.FAIL && Buffer.compare(Buffer.from(a), Buffer.from(r.dl.bytes())) === 0) rs++; else C.ok('Home @' + width + ' focus ring on ' + t.key, false); } }
  C.ok('Home\'s focus ring draws the same bytes on every tap target (' + rs + ' of ' + rings + ')', rs === rings && rings > 0);

  /* fail first */
  const states = await viewStates(W, ['ordinary']), pick = async kind => { for (const s of states) { const j = journalOf(await s.model()); if (j && j.kind === kind) return s; } return null; };
  const ledger = await pick('ledger'), cash = await pick('cash');
  let ruled = null; for (const s of states) { const m = await s.model(), j = journalOf(m); if (!j || j.kind !== 'ledger') continue; const L = X.layout(m, 390);
    if (L !== FAIL && L.nodes.some(nd => (nd.art || []).some(a => a.slot === 'row.rule'))) { ruled = s; break; } } /* a ledger with rows */
  { const m = await ledger.model(); journalOf(m).kind = 'calendar'; const r = attempt(W, 'test.journal', () => X.layout(m, 390));
    C.ok('a journal kind with no layout (calendar) fails with DATA_MISSING and returns FAIL', r.failed && r.records.some(x => x.code === 'DATA_MISSING'), JSON.stringify(r.records)); }
  { const m = await cash.model(), j = journalOf(m), g = ['cash', 'owned', 'unmarked'].map(k => j.rows[k]).find(q => q.length);
    if (g) g[0].amount = NaN;
    const r = attempt(W, 'test.journal', () => X.layout(m, 390));
    C.ok('a cash row with no amount fails with DATA_MISSING', !!g && r.failed && r.records.some(x => x.code === 'DATA_MISSING'), JSON.stringify(r.records)); }
  for (const s of [ledger, cash, await pick('plan')]) { const m = await s.model(); F.force('views.journal:budget'); const r = attempt(W, 'test.journal', () => X.layout(m, 390)); F.unforce();
    C.ok('a forced failure of the ' + journalOf(m).kind + ' layout fails and returns FAIL', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); }
  { const { W: HW, h } = await homeOn(load, 'ordinary', HOME_CASE, 390), HF = HW.Exp7Fail, tn = targets(h.built), paints = h.paints;
    h.focusKey = tn[0].key; HF.force('budget.focus'); HF.clear(); const r = h.render(); HF.unforce();
    C.ok('a forced failure of Home\'s focus ring fails the render (FAIL, nothing painted)', r === HF.FAIL && h.paints === paints && HF.records().some(x => x.code === 'FORCED'), JSON.stringify(HF.records()));
    h.render(); const sc = { selector: { scene: { load() {} } } }; Object.keys(h.built.Ls).forEach(k => { sc[k] = { scene: { patch() {} } }; });
    Object.assign(h, { targets: tn, H: h.built.H, views: sc, r: { draw() {} }, blobs: {}, placeScenes() {}, drawOrder: Object.keys(h.built.Ls).concat(['selector']), layouts: h.built.Ls }); /* the GPU half the recorder leaves out (1.8.90: a focus move redraws the nodes it leaves and reaches, so each view has a scene; 1.8.121: and plays what loops on what paint drew) */
    const moved = h.focus(tn[0].key) === true && h.focusKey === tn[0].key; HF.force('budget.focus'); const r2 = h.focus(tn[1].key); HF.unforce();
    C.ok('a focus move draws the ring first; a failed one returns FAIL and keeps the old focus', moved && r2 === HF.FAIL && h.focusKey === tn[0].key && !!h.lastFailure); }

  /* swaps */
  { const piece = JSON.parse(JSON.stringify(A.pack('budget').pieces.get('MoneyRow/row.rule'))), L0 = X.layout(await ruled.model(), 390);
    const shade = it => { const c = it[0] === 'stroke' ? 2 : it.length - 1; const o = it.slice(); o[c] = '#336699'; return o; };
    Object.keys(piece.variants).forEach(v => { const d = piece.variants[v]; d.idle = d.idle.map(shade); });
    C.info('swap case', ruled.key);
    const r = attempt(W, 'test.journal', () => A.override('budget', 'views', null, piece)), L1 = X.layout(await ruled.model(), 390);
    const changed = L1 === FAIL ? [] : L1.nodes.filter((nd, i) => JSON.stringify(nd.items) !== JSON.stringify(L0.nodes[i].items)), wrong = changed.filter(nd => !(nd.art || []).some(a => a.slot === 'row.rule'));
    C.ok('an app-level MoneyRow rule changes only those rules', !r.failed && changed.length > 0 && wrong.length === 0, changed.length + ' changed, ' + wrong.map(nd => nd.key).slice(0, 3).join(' '));
    A.clear('budget', 'views'); const L2 = X.layout(await ruled.model(), 390);
    C.ok('clearing it gives the pack\'s look back', L2 !== FAIL && L2.nodes.every((nd, i) => JSON.stringify(nd.items) === JSON.stringify(L0.nodes[i].items))); }
  return C;
}
