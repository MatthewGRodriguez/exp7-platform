/* The universal Calendar, Board and Plan views (design system phase 4, docs/design-system.md section 10).
 * Checks:
 * - both view packs in the lean are exactly what tools/art compiles from their SVG sources (exp7-views for the platform
 *   look, budget-journal for Budget's), and each app's pack covers every view component it draws;
 * - the view components (design-views) are registered, and design-views has no throw, try, catch, || default or
 *   literal colour, and every failure context in it has fail logic;
 * - nothing changes on screen apart from the listed changes (1.8.87): against the previous release (EXP7_VIEWS_PREV, a lean
 *   path, or EXP7_VIEWS_PREV_REF, a git ref in the exp7-platform checkout, default 1.8.86's 43637a4), every view state in
 *   fixtures/views.mjs (Budget's look and the stock look, three fixtures) at 320, 390 and 1024 lays out with no failure
 *   records and the same nodes. A platform-look state with no mark and no letter from U+0100-017F keeps its height, every
 *   node's items (apart from the font each text item now names), hits, hover and fields: its only change is that its text
 *   draws in DejaVu Sans, the font it is measured in (1.8.86 drew it in Source Sans 3). The listed changes: a platform state
 *   with marks (drawn as Mark art now) or such letters (now in DejaVu Sans), and every Budget state (measured in Source Sans 3,
 *   the font it draws in). Budget's plan, ledger and cash journal views are compared in layer4-journal.mjs; Budget's
 *   keyboard focus ring on every tap target of every full Budget view keeps the same nodes. 1.8.103 lists one more: a board
 *   with no name or title shows no title (1.8.86 showed its id); 1.8.104 one more: these views have no proposer, so a tap that
 *   writes (prefer, unavailable, remove, sort, filter, sign) leaves the view as its parent state, which is no longer a new state;
 * - marks are art (1.8.87): no text item draws a mark character; every U+FFFC a text item draws has a Mark drawing at its
 *   place, in the variant for its text's tone; and a colour no mark tone has fails with TOKEN_UNKNOWN;
 * - fail first: a view model with no view token set, a component theme that names only some of bg, fg and accent, an ink
 *   that is not a token, an app with no pack, and a forced failure each fail the layout with the right code and return FAIL;
 * - pressed (1.8.91): every view node that hovers has a pressed look equal to its hover look, and JRViews draws a view node
 *   in each look at hover, pressed, hover and rest through enter, down, up and leave, and back to hover after a cancelled press;
 * - lost hits (1.8.161): the view motion puts a lifted or pressed node that lost its hit (a button the next layout disables)
 *   back at rest on the next enter or release, and throws nothing;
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
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_VIEWS_PREV_REF || '43637a4';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-views-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
/* every view state laid out at every width: key -> capture (or the failure records) */
async function captures(W) {
  const out = new Map(), states = await viewStates(W, VARIANTS);
  for (const s of states) { const m0 = await s.model(); if (m0.__vm && m0.kids && m0.kids.filter(k => k && k.t === 'journal').length === 1) continue; /* Budget's journal views: layer4-journal.mjs */
    for (const w of VIEW_WIDTHS) { W.Exp7Fail.clear(); const L = W.Exp7VM.layout(await s.model(), w);
    const recs = W.Exp7Fail.records(); out.set(s.key + ' @' + w, L === W.Exp7Fail.FAIL || recs.length ? { failed: recs.map(r => r.code + ' ' + (r.detail || '')) } : Object.assign(captureLayout(W, L, w), { L, look: m0.app })); } }
  return out;
}
/* the keyboard focus ring on each tap target of each full Budget view (ordinary fixture, 390) */
async function focusRings(W) {
  const out = new Map(), states = await viewStates(W, ['ordinary']);
  for (const s of states) { const m = await s.model(); if (!m.journalFull) continue;
    const L0 = W.Exp7VM.layout(m, 390); if (L0 === W.Exp7Fail.FAIL) { out.set(s.key, { failed: true }); continue; }
    for (const n of L0.nodes.filter(q => q.hit)) { const m2 = await s.model();
      m2.journalContext = Object.assign(Object.create(Object.getPrototypeOf(m2.journalContext)), m2.journalContext, { journalDateFocusKey: n.key });
      const L = W.Exp7VM.layout(m2, 390); out.set(s.key + ' | ' + n.key, L === W.Exp7Fail.FAIL ? { failed: true } : { L }); } }
  return out;
}
/* 1.8.87: an item as 1.8.86 had it: no font fields, each mark character as the U+FFFC that holds its place */
const MARK_CH = /[\u2190\u2192\u25B8\u25BE\u2713\u2717\u2605\u2606\u26A0\u27F3\u25CF\u25CB]/g, PLACE = '\uFFFC';
const placed = t => String(t).replace(MARK_CH, PLACE);
function oldForm(it, old) { const k = it[0];
  if (k === 'text') { const o = it.slice(0, 7); if (old) o[5] = placed(o[5]); return o; }
  if (k === 'tbox') { const o = it.slice(0, 8); if (old) o[5] = placed(o[5]); return o; }
  if (k === 'rich') { const o = it.slice(0, 6); if (old) o[3] = o[3].map(r => Object.assign({}, r, { text: placed(r.text) })); return o; }
  return it; }
/* 1.8.87: a bold label wider than its room shrinks to fit on one line (1.8.86 gave it a rich item that wrapped out of its box) */
const shrunkBold = (o, n) => o[0] === 'rich' && n[0] === 'rich' && o[3].length === 1 && n[3].length === 1 && o[3][0].bold && n[3][0].bold
  && o[3][0].text === n[3][0].text && n[3][0].size < o[3][0].size && o[4] > 0 && n[4] === 0 && Math.abs(n[2] - (o[2] + 0.92 * (o[3][0].size - n[3][0].size))) < 1e-6;
const markItems = n => new Set((n.art || []).filter(a => a.slot === 'mark.glyph').flatMap(a => a.idle));
const texts = L => L.nodes.flatMap(n => n.items.flatMap(it => it[0] === 'text' || it[0] === 'tbox' ? [String(it[5])] : it[0] === 'rich' ? it[3].map(r => String(r.text)) : []));
/* what changed from 1.8.86 to 1.8.87 in one view state: { bad: [...], listed: '...' or null } */
function explain(b, c) {
  if (c.failed) return { bad: ['failed: ' + c.failed.join(' | ')] };
  if (b.failed) return { bad: ['the previous release failed here'] };
  const LO = b.L, LN = c.L, keys = L => L.nodes.map(n => n.key).join('\n');
  if (keys(LO) !== keys(LN)) { /* 1.8.103: a board with no name or title shows no title (1.8.86 showed its id) */
    const gone = LO.nodes.filter(n => !LN.nodes.some(q => q.key === n.key)), idTitle = n => { const m = /^brd:([^/]+)\/title:tx$/.exec(n.key), t = texts({ nodes: [n] }).join('');
      return !!m && (t === m[1] || t === m[1] + ' \u00b7 Board'); };
    if (gone.length && gone.every(idTitle) && LO.nodes.filter(n => !gone.includes(n)).map(n => n.key).join('\n') === keys(LN)) return { bad: [], listed: 'a board with no name or title shows no title, not its id' };
    return { bad: ['node keys'] }; }
  if (c.look !== 'exp7') return { bad: [], listed: 'Budget measures its text in Source Sans 3, the font it draws in' };
  const old = texts(LO).join(''); MARK_CH.lastIndex = 0;
  if (MARK_CH.test(old)) return { bad: [], listed: 'platform look: its marks are Mark art' };
  if (/[\u0100-\u017F]/.test(old)) return { bad: [], listed: 'platform look: letters from U+0100-017F draw in DejaVu Sans' };
  const bad = []; let shrunk = 0; if (LO.H !== LN.H) bad.push('height ' + LO.H + ' -> ' + LN.H);
  LO.nodes.forEach((a, i) => { const n = LN.nodes[i], mi = markItems(n), ni = n.items.filter(it => !mi.has(it)).map((it, j) => { const o = a.items[j]; if (o && shrunkBold(o, it)) { shrunk++; return o; } return it; });
    if (JSON.stringify(a.items.map(it => oldForm(it, true))) !== JSON.stringify(ni.map(it => oldForm(it, false)))) bad.push('items of ' + a.key);
    if (JSON.stringify(a.hit) !== JSON.stringify(n.hit)) bad.push('hit of ' + a.key);
    const ha = a.hovItems || null, nh = n.looks && n.looks.hover ? n.looks.hover : null, hn = nh ? nh.filter(it => !mi.has(it)) : null; /* 1.8.91: hover is n.looks.hover */
    if (JSON.stringify(ha && ha.map(it => oldForm(it, true))) !== JSON.stringify(hn && hn.map(it => oldForm(it, false)))) bad.push('hover of ' + a.key); });
  const mk = new Set(Object.keys(b.meta).concat(Object.keys(c.meta))); mk.forEach(k => { if (b.meta[k] !== c.meta[k]) bad.push('fields of ' + k); });
  if (c.enter !== b.enter) bad.push('entrance list');
  return { bad, listed: shrunk ? 'platform look: a bold label too wide for its room shrinks to fit on one line' : 'platform look: its text draws in DejaVu Sans, the font it is measured in' }; }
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
  /* the journal look's marks are in hex, like its other art: each tone must be the colour VIEW_JOURNAL gives it, so a mark draws in its text's colour */
  { const svg = path.join(artRoot(), 'budget-journal', 'views', 'Mark', 'mark.glyph.svg'), src = fs.existsSync(svg) ? fs.readFileSync(svg, 'utf8') : '', off = [];
    for (const tone of W.Exp7ViewComponents.markTones) { const want = T.VIEW_JOURNAL[tone]; if (want == null) continue;
      for (const m of Object.values(W.Exp7ViewComponents.marks)) { const g = new RegExp('<g id="' + m + '-' + tone + '-idle">([\\s\\S]*?)</g>').exec(src);
        const cols = g ? g[1].match(/#[0-9a-fA-F]{6}/g) || [] : []; if (!cols.length || cols.some(c => c.toLowerCase() !== String(want).toLowerCase())) off.push(m + '-' + tone); } }
    C.ok('Budget\'s Mark art draws each tone in the colour VIEW_JOURNAL gives it', src !== '' && off.length === 0, off.slice(0, 6).join(' ')); }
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

  /* nothing changes on screen apart from the listed changes */
  const prev = prevPath(); C.info('previous release lean', prev);
  const P = await loadLean(prev, { patch: exposeEntries }), before = await captures(P), now = await captures(W);
  let same = 0; const listed = new Map();
  /* 1.8.104: a view writes its atlas only through a proposal, and these views have none. A state the previous release reached
   * only by writing into the atlas when nothing took the write is no longer a state: the tap leaves the view as it was (its
   * parent state, which is still laid out). */
  const UNTAKEN = /^(alt:pref:|alt:restrict:|alt:remove:|res:remove:|act:sort |act:filter |form:sign )/, parentOf = k => k.replace(/ > [^>]+( @\d+)$/, '$1');
  for (const [k, b] of before) { const c = now.get(k);
    if (!c && UNTAKEN.test(k.split(' > ').pop()) && now.has(parentOf(k))) { same++; listed.set('a write nothing takes leaves the view as it was (1.8.104)', (listed.get('a write nothing takes leaves the view as it was (1.8.104)') || 0) + 1); continue; }
    if (!c) { C.ok(k + ': laid out', false); continue; } const r = explain(b, c);
    if (r.bad.length) C.ok(k + ': the same as the previous release apart from the listed changes', false, r.bad.slice(0, 4).join('; ')); else { same++; listed.set(r.listed, (listed.get(r.listed) || 0) + 1); } }
  /* 1.8.155: Budget's flows claimed every form: button and did nothing with the host's own, so a tap on one left the view as
   * it was; they now claim only form:cancel, and a form button the host has reaches a state of its own (the new item form's
   * Requires opens its picker). A new state is listed only when it is such a tap from a state the previous release laid out. */
  const OPENED = 'a form button Budget\'s flows used to swallow reaches the host (1.8.155)';
  const added = [...now.keys()].filter(k => !before.has(k)), unlisted = added.filter(k => !(/^form:(?!cancel)/.test(k.split(' > ').pop().replace(/ @\d+$/, '')) && before.has(parentOf(k))));
  if (added.length) listed.set(OPENED, added.length - unlisted.length);
  C.info('listed changes', [...listed].map(([k, v]) => k + ' x' + v).join(', '));
  if (unlisted.length) C.info('new states not listed', unlisted.slice(0, 6).join(' | '));
  C.ok('every view state is laid out the same as the previous release apart from the listed changes (' + same + ' of ' + before.size + ')', same === before.size && unlisted.length === 0);
  const rb = await focusRings(P), rn = await focusRings(W); let rs = 0;
  for (const [k, b] of rb) { const c = rn.get(k); const ok = c && !c.failed && !b.failed && c.L.nodes.map(n => n.key).join() === b.L.nodes.map(n => n.key).join(); if (!ok) C.ok(k + ': focus ring laid out with the same nodes', false); else rs++; }
  C.ok('the keyboard focus ring lays out with the same nodes on every tap target (' + rs + ')', rs === rb.size && rb.size > 0);

  /* marks are art */
  { let places = 0, drawn = 0, inText = 0, wrongTone = 0; const tones = W.Exp7ViewComponents.markTones, marks = W.Exp7ViewComponents.marks;
    C.ok('the mark characters are the ones this test knows', Object.keys(marks).join('') === MARK_CH.source.replace(/\\u([0-9A-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).slice(1, -1));
    for (const c of now.values()) { if (c.failed) continue; const T = c.L.tokens;
      c.L.nodes.forEach(n => { const its = n.items.filter(it => it[0] === 'text' || it[0] === 'tbox' || it[0] === 'rich');
        its.forEach(it => { const ts = it[0] === 'rich' ? it[3].map(r => r.text) : [it[5]]; ts.forEach(t => { MARK_CH.lastIndex = 0; if (MARK_CH.test(t)) inText++; places += (String(t).match(/\uFFFC/g) || []).length; }); });
        (n.art || []).filter(a => a.slot === 'mark.glyph').forEach(a => { drawn++; const tone = a.variant.split('-')[1]; if (!tones.includes(tone) || !Array.isArray(T[tone])) wrongTone++; }); }); }
    C.info('marks drawn as art', drawn + ' (' + places + ' places held in text, some cut by an ellipsis)');
    C.ok('no text item draws a mark character', inText === 0, inText + ' texts');
    /* a label (one bold run, line factor 1.25) lays out on one line in the fonts it names: it never wraps out of its box */
    let labels = 0, wrapped = []; const core = W.JRViews.__core();
    for (const [k, c] of now) { if (c.failed) continue; c.L.nodes.forEach(n => n.items.forEach(it => { if (it[0] !== 'rich' || it[5] !== 1.25 || it[3].length !== 1 || !it[3][0].bold) return; labels++;
      const L = core.richLayout(it[3], { maxw: it[4], lineHeight: it[5], font: it[6], boldFont: it[7] }, it[1], it[2]); if (L.lines.length !== 1) wrapped.push(k + ' ' + n.key); })); }
    C.ok('every bold label lays out on one line (' + labels + ')', labels > 0 && wrapped.length === 0, wrapped.slice(0, 4).join('; '));
    C.ok('marks are drawn as Mark art, each in a tone the view tokens have', drawn > 0 && drawn <= places && wrongTone === 0, drawn + ' drawn, ' + wrongTone + ' in an unknown tone'); }

  /* pressed in the views (1.8.91): every view component declares pressed and both view packs draw it (as hover); JRViews
   * draws each view node's hover and pressed from its looks, as Home does */
  { const J = W.JRender, EV = J.EV; let pressable = 0, aliasOk = 0, hovers = 0; const bad = [], driven = {};
    for (const [k, c] of now) { if (c.failed) continue;
      c.L.nodes.forEach(n => { if (n.looks && n.looks.hover) hovers++; if (!n.looks || !n.looks.pressed) return; pressable++; if (JSON.stringify(n.looks.pressed) === JSON.stringify(n.looks.hover)) aliasOk++; });
      const n = c.L.nodes.find(q => q.looks && q.looks.pressed && q.hit); if (!n || (driven[c.look] || 0) >= 4) continue; driven[c.look] = (driven[c.look] || 0) + 1;
      const view = new W.JRViews.View(); view.s = { h: 1, dragThreshold() {}, patch() {} }; view.r = { draw() {} }; /* h: a loaded scene */
      view.L = c.L; view.byId = new Map(c.L.nodes.map(q => [q.id, q])); view._uxPose = () => {}; view.wire();
      const hit = kind => view.s.onevent({ kind, id: n.id }), seen = [], drawn = [];
      const look = () => { seen.push(view.artState(n)); drawn.push(view.itemsOf(n) === (view.artState(n) === n.rest ? n.items : n.looks[view.artState(n)])); };
      [EV.ENTER, EV.DOWN, EV.UP, EV.LEAVE, EV.ENTER, EV.DOWN, EV.CANCEL].forEach(e => { hit(e); look(); });
      const want = ['hover', 'pressed', 'hover', n.rest, 'hover', 'pressed', 'hover'];
      if (JSON.stringify(seen) !== JSON.stringify(want) || drawn.some(d => !d)) bad.push(k + ' ' + n.key + ': ' + seen.join(',')); }
    C.info('view nodes with a pressed look', pressable + ' (driven: ' + JSON.stringify(driven) + ')');
    C.ok('every view node that hovers has a pressed look, and presses as it hovers (the view packs write pressed as hover)', pressable > 0 && pressable === hovers && aliasOk === pressable, aliasOk + ' of ' + pressable + ' of ' + hovers);
    C.ok('JRViews draws a view node, in both looks, at hover, pressed, hover and rest, and a cancelled press back to hover', driven.budget > 0 && driven.exp7 > 0 && bad.length === 0, bad.slice(0, 3).join('; ')); }

  /* lost hits (1.8.161): the view motion, run alone with a stand-in view; a node hovered, then disabled by the next layout
   * (no hit), goes back at rest when the pointer enters another node, and a pressed node that lost its hit goes back at
   * rest when the press ends; neither throws (before 1.8.161 both read the missing hit) */
  { const vm = (W.__blocks.find(b => b.key === 'exp7-vm') || {}).code || '', m = /function Motion\(view\)[\s\S]*?(?=  Motion\.prototype\.settle)/.exec(vm);
    const EV = W.JRender.EV, out = ((fn) => { try { return { ok: true, value: fn() }; } catch (e) { return { ok: false, error: e }; } })(() => { if (!m) throw new Error('no motion code');
      const make = new Function('J', 'vmRd', 'MCFG', 'trMs', 'EASE', 'reduced', 'REST', 'requestAnimationFrame', m[0] + '\nreturn Motion;');
      const Motion = make(W.JRender, x => x, { element: { hover: { lift: 2 }, pressed: { scale: 0.97 } } }, (a, b, d) => d,
        { out: t => t, soft: t => t, lin: t => t }, () => true, [0, 0, 1], f => { f(performance.now() + 1000); return 0; });
      const node = id => ({ id, key: 'k' + id, vm: {}, mo: 'free', hit: [0, 0, 10, 10] }), a = node(1), b = node(2), c = node(3);
      const view = { byId: new Map([[1, a], [2, b], [3, c]]), s: { patch() {} }, r: { draw() {} }, L: { nodes: [a, b, c] }, hov: null }, mo = new Motion(view);
      mo.event({ kind: EV.ENTER }, a); const lifted = mo.cur.has(1) && mo.cur.get(1)[1] < 0;
      a.hit = null; mo.event({ kind: EV.ENTER }, b); const restA = !mo.cur.has(1) && !mo.tw.has(1);
      mo.event({ kind: EV.DOWN }, b); b.hit = null; mo.event({ kind: EV.UP }, c); const restB = !mo.cur.has(2) && !mo.tw.has(2) && mo.pressed === null;
      return { lifted, restA, restB }; });
    C.ok('the view motion puts a lifted node that lost its hit back at rest on the next enter, and throws nothing', out.ok && out.value.lifted && out.value.restA, out.ok ? JSON.stringify(out.value) : String(out.error));
    C.ok('the view motion puts a pressed node that lost its hit back at rest when the press ends, and throws nothing', out.ok && out.value.restB, out.ok ? JSON.stringify(out.value) : String(out.error)); }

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
    C.ok('an app with no pack lays out with no art, each slot recorded alone (ART_MISSING)', !r.failed && r.records.length > 0 && r.records.every(x => x.code === 'ART_MISSING' && x.context.startsWith('art.draw:no-such-app:')) && r.value.nodes.every(n => !n.art), JSON.stringify(r.records.slice(0, 3))); }
  for (const s of [stock, budget]) { const m = await s.model(); F.force('views.layout:' + m.app); const r = attempt(W, 'test.views', () => X.layout(m, 390)); F.unforce();
    C.ok('a forced failure of the ' + m.app + ' views fails the layout and returns FAIL', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); }
  { const m = await budget.model(); if (m.journalFull) { F.force('views.journal:budget'); const r = attempt(W, 'test.views', () => X.layout(m, 390)); F.unforce();
    C.ok('a forced failure of Budget\'s chevron and focus ring fails the whole layout', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); } }

  { const m = await stock.model(), m2 = { __vm: true, app: m.app, tokens: m.tokens, kids: [X.col('t', [X.text('x', 'Made-up \u2192 text', 'body', { color: 'fieldLine' })], { role: 'view' })] };
    const r = attempt(W, 'test.views', () => X.layout(m2, 390));
    C.ok('a mark in a colour no mark tone has fails with TOKEN_UNKNOWN', r.failed && r.records.some(x => x.code === 'TOKEN_UNKNOWN' && /mark/.test(x.detail)), JSON.stringify(r.records)); }
  { const m = await stock.model(), m2 = { __vm: true, app: m.app, tokens: m.tokens, kids: [X.col('t', [X.text('x', 'Made-up \u2298 text', 'body')], { role: 'view' })] };
    const r = attempt(W, 'test.views', () => X.layout(m2, 390));
    C.ok('a character the view font lacks (and no mark) fails with GLYPH_MISSING', r.failed && r.records.some(x => x.code === 'GLYPH_MISSING'), JSON.stringify(r.records)); }

  /* 1.8.106: the shared view model makes up no sizes or values. A grid with no columns or cell height, or a space with no
     height, is left out and the rest lays out; a minimum width not given is left out; every day has its risk ('none') */
  { const m = await stock.model(), lay = kids => attempt(W, 'test.views', () => X.layout({ __vm: true, app: m.app, tokens: m.tokens, kids: [X.col('t', kids, { role: 'view' })] }, 390));
    const g = lay([X.text('a', 'Kept'), { t: 'grid', k: 'g', kids: [{ t: 'pad', k: 'p' }] }]), keys = g.value && g.value.nodes ? g.value.nodes.map(n => n.key) : [];
    C.ok('a grid with no columns or cell height is left out, and the rest lays out', !g.failed && keys.some(k => /\/a:tx$/.test(k)) && !keys.some(k => /\/g\//.test(k)), keys.join(' '));
    const sp = lay([X.text('a', 'A'), { t: 'space', k: 's' }, X.text('b', 'B')]), s0 = lay([X.text('a', 'A'), { t: 'space', k: 's', h: 0 }, X.text('b', 'B')]);
    C.ok('a space with no height takes no room', !sp.failed && !s0.failed && sp.value.H === s0.value.H);
    const hitW = r => { const n = r.value.nodes.find(q => /\/b$/.test(q.key)); return n && n.hit ? n.hit[2] : -1; };
    const b1 = lay([X.row('r', [X.btn('b', 'Go', 'act:x', { minW: 200 })])]), b0 = lay([X.row('r', [X.btn('b', 'Go', 'act:x')])]);
    C.ok('a button keeps a minimum width it is given, and has none when it is not given', hitW(b1) >= 200 && hitW(b0) > 0 && hitW(b0) < 200, hitW(b1) + ' ' + hitW(b0));
    C.ok('the builders add nothing that was not given', JSON.stringify(Object.keys(X.col('c', []))) === '["t","k","kids"]' && X.text('k', 'x').s === undefined && JSON.stringify(Object.keys(X.btn('b', 'B', 'act:b'))) === '["t","k","label","act"]');
    const cal = states.find(s => / > stock > budget$/.test(s.key)) /* the test atlas's calendar */, cm = cal ? await cal.model() : null, days = [];
    (function walk(n) { if (!n || typeof n !== 'object') return; if (n.t === 'day') days.push(n); (Array.isArray(n.kids) ? n.kids : []).forEach(walk); })(cm ? { kids: cm.kids } : null);
    C.ok('every calendar day has its risk, none when it has no risk', days.length > 0 && days.every(d => typeof d.risk === 'string' && d.risk.length > 0), days.length + ' days'); }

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
