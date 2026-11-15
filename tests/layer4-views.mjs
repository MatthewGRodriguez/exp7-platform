/* The universal Calendar, Board and Plan views (design system phase 4, docs/design-system.md section 10).
 * Checks:
 * - both view packs in the lean are exactly what tools/art compiles from their SVG sources (exp7-views for the platform
 *   look, budget-journal for Budget's), and each app's pack covers every view component it draws;
 * - the view components (design-views) are registered, and design-views has no throw, try, catch, || default or
 *   literal colour, and every failure context in it has fail logic;
 * - nothing changes on screen (the phase 4 gate): against the previous release (EXP7_VIEWS_PREV, a lean path, or
 *   EXP7_VIEWS_PREV_REF, a git ref in the exp7-platform checkout, default 1.8.80's c860a07), every view state in
 *   fixtures/views.mjs (Budget's look and the stock look, three fixtures) at 320, 390 and 1024 lays out to the same height,
 *   draw-list bytes, hover bytes, node fields and entrance list, with no failure records (Budget's plan, ledger and cash
 *   journal views are compared in layer4-journal.mjs, against 1.8.82); and Budget's keyboard focus ring
 *   draws the same bytes on every tap target of every full Budget view;
 * - fail first: a view model with no view token set, a component theme that names only some of bg, fg and accent, an ink
 *   that is not a token, an app with no pack, and a forced failure each fail the layout with the right code and return FAIL;
 * - swaps: an app-level piece for the platform look's panel face changes only panel faces, and clearing it gives the
 *   pack's look back. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { viewStates, VIEW_WIDTHS } from './fixtures/views.mjs';
import { captureLayout } from './lib/views-capture.mjs';
import { compilePack, leanPack, packText } from '../tools/art/compile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VARIANTS = ['ordinary', 'stress', 'accents'];
function artRoot() { return process.env.EXP7_ART ? path.resolve(process.env.EXP7_ART, '..') : path.resolve(HERE, '../../exp7-budget-studies/art'); }
function prevPath() {
  if (process.env.EXP7_VIEWS_PREV) return path.resolve(process.env.EXP7_VIEWS_PREV);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_VIEWS_PREV_REF || 'c860a07';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-views-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
/* every view state laid out at every width: key -> capture (or the failure records) */
async function captures(W) {
  const out = new Map(), states = await viewStates(W, VARIANTS);
  for (const s of states) { const m0 = await s.model(); if (m0.__vm && m0.kids && m0.kids.filter(k => k && k.t === 'journal').length === 1) continue; /* Budget's journal views: layer4-journal.mjs */
    for (const w of VIEW_WIDTHS) { W.Exp7Fail.clear(); const L = W.Exp7VM.layout(await s.model(), w);
    const recs = W.Exp7Fail.records(); out.set(s.key + ' @' + w, L === W.Exp7Fail.FAIL || recs.length ? { failed: recs.map(r => r.code + ' ' + (r.detail || '')) } : captureLayout(W, L, w)); } }
  return out;
}
/* the keyboard focus ring on each tap target of each full Budget view (ordinary fixture, 390) */
async function focusRings(W) {
  const out = new Map(), states = await viewStates(W, ['ordinary']);
  for (const s of states) { const m = await s.model(); if (!m.journalFull) continue;
    const L0 = W.Exp7VM.layout(m, 390); if (L0 === W.Exp7Fail.FAIL) { out.set(s.key, { failed: true }); continue; }
    for (const n of L0.nodes.filter(q => q.hit)) { const m2 = await s.model();
      m2.journalContext = Object.assign(Object.create(Object.getPrototypeOf(m2.journalContext)), m2.journalContext, { journalDateFocusKey: n.key });
      const L = W.Exp7VM.layout(m2, 390); out.set(s.key + ' | ' + n.key, L === W.Exp7Fail.FAIL ? { failed: true } : captureLayout(W, L, 390)); } }
  return out;
}
function differences(b, c) { const d = [];
  if (c.failed) return ['failed: ' + c.failed.join(' | ')];
  if (b.failed) return ['the previous release failed here'];
  if (c.H !== b.H) d.push('height ' + b.H + ' -> ' + c.H);
  if (c.dl !== b.dl) d.push('draw list');
  const hk = new Set(Object.keys(b.hov).concat(Object.keys(c.hov))); let hd = []; hk.forEach(k => { if (b.hov[k] !== c.hov[k]) hd.push(k); }); if (hd.length) d.push('hover of ' + hd.slice(0, 3).join(', '));
  const mk = new Set(Object.keys(b.meta).concat(Object.keys(c.meta))); let md = []; mk.forEach(k => { if (b.meta[k] !== c.meta[k]) md.push(k); }); if (md.length) d.push('fields of ' + md.slice(0, 3).join(', '));
  if (c.enter !== b.enter) d.push('entrance list');
  return d; }

export async function layer4(load) {
  const C = Checks('views'), W = await load(), F = W.Exp7Fail, FAIL = F.FAIL, A = W.Exp7Art, X = W.Exp7VM, T = W.Exp7Tokens;
  const lean = fs.readFileSync(leanPath(), 'utf8');

  /* the packs */
  for (const [dir, app] of [['exp7-views', 'exp7'], ['budget-journal', 'budget']]) { const src = path.join(artRoot(), dir);
    if (!fs.existsSync(src)) { C.ok('art sources found for ' + dir + ' (' + src + ')', false); continue; }
    const compiled = compilePack(src);
    C.ok(dir + ': the pack in the lean is exactly the compiled sources (' + compiled.pieces.length + ' pieces)', leanPack(lean, compiled.pack) === packText(compiled));
    const comps = A.components(app) || [];
    C.ok(app + '\'s pack is assigned and covers the view components', !!A.pack(app) && W.Exp7ViewComponents.views.every(c => comps.includes(c)), comps.join(' ')); }
  C.ok('Budget\'s pack also covers the date chevron and the focus ring', W.Exp7ViewComponents.journal.every(c => (A.components('budget') || []).includes(c)));

  /* the components and their script */
  W.Exp7ViewComponents.views.concat(W.Exp7ViewComponents.journal).forEach(n => { const d = W.Exp7Components.get(n);
    C.ok('view component registered: ' + n, !!d && !!d.bounds && !!d.slots && d.fixtures.length > 0); });
  const dv = (W.__blocks.find(b => b.key === 'design-views') || {}).code || '', code = codeOnly(dv);
  C.ok('design-views is in the lean', !!dv);
  C.ok('design-views: no throw, try or catch', !/\b(throw|try|catch)\b/.test(code));
  C.ok('design-views: no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(code));
  C.ok('design-views: no literal colours', !/#[0-9a-fA-F]{6}\b/.test(dv.replace(/\/\*[\s\S]*?\*\//g, '')));
  { const calls = (code.match(/\bF\.context\(/g) || []).length; C.ok('design-views: its failure context has fail logic', calls === 1 && /F\.context\('art:exp7', function[\s\S]*?\}, function \(failure\)/.test(dv)); }
  const vm = (W.__blocks.find(b => b.key === 'exp7-vm') || {}).code || '', laid = (/function tw\([\s\S]*?(?=\/\* -+ motion)/.exec(vm) || [''])[0]; /* measuring and laying out, up to the motion code */
  C.ok('Exp7VM.layout: no throw, try or catch while laying out', !!laid && !/\b(throw|try|catch)\b/.test(codeOnly(laid)));
  C.ok('Exp7VM: the stock skin, its colour mixing and the default view tokens are gone', !/\b(SKIN|skinParts|fromTheme)\b/.test(codeOnly(vm)) && !X.skin && !X.tokens && !X.BASE);

  /* nothing changes on screen */
  const prev = prevPath(); C.info('previous release lean', prev);
  const P = await loadLean(prev, { patch: exposeEntries }), before = await captures(P), now = await captures(W);
  let same = 0; for (const [k, b] of before) { const c = now.get(k); if (!c) { C.ok(k + ': laid out', false); continue; } const d = differences(b, c);
    if (d.length) C.ok(k + ': the same as the previous release', false, d.join('; ')); else same++; }
  C.ok('every view state is laid out the same as the previous release (' + same + ' of ' + before.size + ')', same === before.size && now.size === before.size);
  const rb = await focusRings(P), rn = await focusRings(W); let rs = 0;
  for (const [k, b] of rb) { const c = rn.get(k); const d = c ? differences(b, c) : ['missing']; if (d.length) C.ok(k + ': focus ring the same', false, d.join('; ')); else rs++; }
  C.ok('the keyboard focus ring draws the same on every tap target (' + rs + ')', rs === rb.size && rb.size > 0);

  /* fail first */
  const states = await viewStates(W, ['ordinary']), stock = states.find(s => / > stock > /.test(s.key) && !/ > .*:/.test(s.key.split(' > ').slice(3).join(' > '))) || states.find(s => / > stock > /.test(s.key));
  const budget = states.find(s => / > budget > /.test(s.key));
  C.info('fault cases on', stock.key + ' and ' + budget.key);
  { const m = await stock.model(); delete m.tokens; const r = attempt(W, 'test.views', () => X.layout(m, 390));
    C.ok('a view model with no view token set fails with TOKEN_MISSING', r.failed && r.records.some(x => x.code === 'TOKEN_MISSING'), JSON.stringify(r.records)); }
  { const r = attempt(W, 'test.views', () => T.theme('exp7', { bg: '#ffffff', fg: '#000000' }));
    C.ok('a component theme naming only bg and fg fails with TOKEN_MISSING', r.failed && r.records.some(x => x.code === 'TOKEN_MISSING'), JSON.stringify(r.records)); }
  { const r = attempt(W, 'test.views', () => T.theme('exp7', { bg: '#ffffff', fg: '#000000', accent: '#2458a6', glow: '#ffffff' }));
    C.ok('a component theme naming an unknown key fails with TOKEN_UNKNOWN', r.failed && r.records.some(x => x.code === 'TOKEN_UNKNOWN'), JSON.stringify(r.records)); }
  { const m = await stock.model(), m2 = { __vm: true, app: m.app, tokens: m.tokens, kids: [X.col('t', [X.text('x', 'Made-up text', 'body', { color: 'noSuchInk' })], { role: 'view' })] };
    const r = attempt(W, 'test.views', () => X.layout(m2, 390));
    C.ok('an ink that is not a view token fails with TOKEN_UNKNOWN', r.failed && r.records.some(x => x.code === 'TOKEN_UNKNOWN'), JSON.stringify(r.records)); }
  { const m = await stock.model(); m.app = 'no-such-app'; const r = attempt(W, 'test.views', () => X.layout(m, 390));
    C.ok('an app with no pack fails with ART_MISSING', r.failed && r.records.some(x => x.code === 'ART_MISSING'), JSON.stringify(r.records)); }
  for (const s of [stock, budget]) { const m = await s.model(); F.force('views.layout:' + m.app); const r = attempt(W, 'test.views', () => X.layout(m, 390)); F.unforce();
    C.ok('a forced failure of the ' + m.app + ' views fails the layout and returns FAIL', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); }
  { const m = await budget.model(); if (m.journalFull) { F.force('views.journal:budget'); const r = attempt(W, 'test.views', () => X.layout(m, 390)); F.unforce();
    C.ok('a forced failure of Budget\'s chevron and focus ring fails the whole layout', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); } }

  /* swaps */
  { const L0 = X.layout(await stock.model(), 390), panel = JSON.parse(JSON.stringify(A.pack('exp7').pieces.get('Panel/panel.face')));
    const shade = it => { const c = it[0] === 'stroke' ? 2 : it.length - 1; const o = it.slice(); o[c] = '#336699'; return o; };
    Object.keys(panel.variants).forEach(v => { const d = panel.variants[v]; d.idle = d.idle.map(shade); if (Array.isArray(d.hover)) d.hover = d.hover.map(shade); });
    const r = attempt(W, 'test.views', () => A.override('exp7', 'views', null, panel)), L1 = X.layout(await stock.model(), 390);
    const changed = L1.nodes.filter((n, i) => JSON.stringify(n.items) !== JSON.stringify(L0.nodes[i].items)), wrong = changed.filter(n => !(n.art || []).some(a => a.slot === 'panel.face'));
    C.ok('an app-level panel face changes only panel faces in the platform look', !r.failed && changed.length > 0 && wrong.length === 0, changed.length + ' changed, ' + wrong.map(n => n.key).slice(0, 3).join(' '));
    A.clear('exp7', 'views'); const L2 = X.layout(await stock.model(), 390);
    C.ok('clearing it gives the pack\'s look back', L2.nodes.every((n, i) => JSON.stringify(n.items) === JSON.stringify(L0.nodes[i].items))); }
  return C;
}
