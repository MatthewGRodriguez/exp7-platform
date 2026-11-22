/* The platform chrome: the top bar and the Apps picker (design system phase 4, part 2; docs/design-system.md section 10).
 * Checks:
 * - the exp7-chrome pack in the lean is exactly what tools/art compiles from its SVG sources, and it is assigned to app
 *   platform for every chrome component; every chrome component's fixtures lay out with the platform's pack;
 * - design-chrome has no throw, try, catch, || default or literal colour, and every failure context in it has fail logic;
 *   PlatformChromeJR builds no HTML and catches nothing;
 * - nothing changes on screen (the phase 4 gate): against 1.8.80's capture (fixtures/chrome-1.8.80.json: the bar at 320,
 *   390 and 1024 with initials, a photo and a photo pending; the picker at the same widths with no app, Budget and Exp7 open),
 *   Exp7Chrome.layout gives the same height and, node by node, the same items, hit box, hover and edge, so the same draw-list
 *   and hover bytes. The differences are listed: a selected card's resting fill (n.base) is its own gold; and (1.8.87) the
 *   text draws in the chrome tokens' font, the one it is measured in, where 1.8.80 drew it in the journal's font;
 * - every node says what it does and which slab it is on; controls carry their pose and their pressed fill and ring, the ones
 *   the state-table pass used in 1.8.80; the runtime poses a design node from them (jrviews-ux-states);
 * - shrink to fit: the bar's title and a card's lines get smaller when there is no room, with no smallest size;
 * - fail first: a model with no chrome token set, a token set with an unknown key or a wrong type, a bar too narrow for back
 *   and the avatar, a picker with no room inside its inset, and a forced failure each fail with the right code; an avatar mode its art does not draw is
 *   left undrawn and recorded alone (1.8.94);
 * - swaps: a screen-level card face changes only card faces, and clearing it gives the pack's look back. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leanPath } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { compilePack, leanPack, packText } from '../tools/art/compile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WIDTHS = [320, 390, 1024], MODES = ['initials', 'photo', 'pending'], OPEN = ['none', 'budget', 'exp7'];
/* made-up data: the two apps as the platform lists them, and made-up initials */
const APPS = [{ id: 'budget', label: 'Budget', hint: 'Calendar · Board · Plan (local atlas)' }, { id: 'exp7', label: 'Exp7', hint: 'Planner / atlas (lean v17)' }];
function artRoot() { return process.env.EXP7_ART ? path.resolve(process.env.EXP7_ART, '..') : path.resolve(HERE, '../../exp7-budget-studies/art'); }
const hex = b => Buffer.from(b).toString('hex');
const u32 = v => typeof v === 'number' ? v >>> 0 : v;
/* a number list compared exactly; colours as unsigned (1.8.80 wrote some as signed) */
function same(a, b) { if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && typeof a === 'object') return !!b && typeof b === 'object' && Object.keys(b).every(k => same(a[k], b[k]));
  if (typeof a === 'number' && typeof b === 'number') return a === b || (Number.isInteger(a) && Number.isInteger(b) && u32(a) === u32(b));
  return a === b; }

export async function layer4chrome(load) {
  const C = Checks('chrome'), W = await load(), F = W.Exp7Fail, FAIL = F.FAIL, A = W.Exp7Art, X = W.Exp7Chrome, T = W.Exp7Tokens, D = W.Exp7Components, J = W.JRender;
  const lean = fs.readFileSync(leanPath(), 'utf8'), COMPS = W.Exp7ChromeComponents;
  C.ok('nothing failed while the lean loaded', F.records().length === 0, JSON.stringify(F.records()));

  /* the pack and the components */
  { const src = path.join(artRoot(), 'exp7-chrome');
    if (!fs.existsSync(src)) C.ok('art sources found for exp7-chrome (' + src + ')', false);
    else { const compiled = compilePack(src);
      C.ok('exp7-chrome: the pack in the lean is exactly the compiled sources (' + compiled.pieces.length + ' pieces)', leanPack(lean, compiled.pack) === packText(compiled)); } }
  C.ok('the platform\'s pack is exp7-chrome, assigned for every chrome component', !!A.pack('platform') && A.pack('platform').name === 'exp7-chrome' && same(A.components('platform'), COMPS), JSON.stringify(A.components('platform')));
  C.ok('the chrome components are TopBar, ChromeButton, Avatar, AppsPanel and AppCard', same(COMPS, ['TopBar', 'ChromeButton', 'Avatar', 'AppsPanel', 'AppCard']));
  const core = W.JRViews.__core(), session = () => W.Exp7Bounds.session({ core, tokens: X.tokens(), fonts: {}, app: 'platform', screen: 'fixture' });
  for (const n of COMPS) { const d = D.get(n); C.ok('chrome component registered: ' + n, !!d && !!d.bounds && !!d.slots && d.fixtures.length > 0);
    if (d) for (const [fi, fx] of d.fixtures.entries()) for (const w of [320, 390]) { const r = attempt(W, 'fixture', () => D.measure(n, session(), fx, { maxW: w }));
      C.ok(n + ' fixture ' + (fi + 1) + ' (' + fx.key + ') lays out at ' + w + ' with the platform\'s pack', !r.failed && r.records.length === 0, JSON.stringify(r.records)); } }
  const tk = attempt(W, 'tokens', () => T.chrome('platform', {}));
  C.ok('the chrome token set is complete', !tk.failed && tk.value.__chrome === true, JSON.stringify(tk.records));

  /* the scripts */
  const dc = (W.__blocks.find(b => b.key === 'design-chrome') || {}).code || '', code = codeOnly(dc);
  C.ok('design-chrome is in the lean', !!dc);
  C.ok('design-chrome: no throw, try or catch', !/\b(throw|try|catch)\b/.test(code));
  C.ok('design-chrome: no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(code));
  C.ok('design-chrome: no literal colours', !/#[0-9a-fA-F]{6}\b/.test(dc.replace(/\/\*[\s\S]*?\*\//g, '')));
  { const calls = (code.match(/\bF\.context\(/g) || []).length, handled = (dc.match(/F\.context\([^]*?\}, function \((failure)?\) \{/g) || []).length;
    C.ok('design-chrome: every failure context has fail logic (' + calls + ')', calls === 3 && handled === 3); }
  const pc = (W.__blocks.find(b => !b.key && !b.type && /root\.PlatformChromeJR\s*=/.test(b.code)) || {}).code || '';
  C.ok('PlatformChromeJR is in the lean', !!pc);
  C.ok('PlatformChromeJR builds no HTML: its bar and picker are models for Exp7Chrome', !!pc && !/<button|<div|DOMParser|data-jv-act/.test(codeOnly(pc)) && /surface: 'bar'/.test(pc) && /surface: 'apps'/.test(pc));
  C.ok('PlatformChromeJR: no try or catch, no stand-in widths or app lists', !!pc && !/\b(try|catch)\b/.test(codeOnly(pc)) && !/\|\|\s*(root\.innerWidth|360)\b|Planner \/ atlas/.test(pc));
  const jv = (W.__blocks.find(b => b.key === 'jrviews') || {}).code || '';
  C.ok('JRViews picks a document\'s layout in one place, with no stand-in', /function layoutFor\(doc\)\{ return doc\.__chrome\?window\.Exp7Chrome\.layout:doc\.__vm\?window\.Exp7VM\.layout:window\.JRViews\.layout; \}/.test(jv)
    && (jv.match(/useLayout=layoutFor\(root\)/g) || []).length === 2 && !/JRViews\.layout\)\|\|layout/.test(jv));

  /* nothing changes on screen: 1.8.80's capture */
  const O = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'chrome-1.8.80.json'), 'utf8')), TK = X.tokens();
  const bar = (w, mode) => X.layout({ __chrome: true, surface: 'bar', tokens: TK, title: 'Exp7', avatar: { mode, label: mode === 'initials' ? 'FX' : '' } }, w);
  const apps = (w, open) => X.layout({ __chrome: true, surface: 'apps', tokens: TK, title: 'Apps', apps: APPS, current: open === 'none' ? null : open }, w);
  const hoverItems = n => n.looks && n.looks.hover ? n.looks.hover : null; /* 1.8.91: a control's hover is its art's look (n.looks), drawn by JRViews */
  /* 1.8.87: a text item names the font it was measured in (text it[7], tbox it[8], rich it[6] and it[7]); 1.8.80's capture has
     none, because its text drew in whatever font the journal had loaded. The gate compares the items without their fonts, and
     the bytes with 1.8.80's items given the fonts the new items name, so only the font may differ, and that is listed. */
  const FONTAT = { text: 7, tbox: 8, rich: 6 };
  const bare = items => items.map(it => FONTAT[it[0]] != null ? it.slice(0, FONTAT[it[0]]) : it);
  const withFonts = (old, now) => old.map((it, i) => FONTAT[it[0]] != null && now[i] && now[i][0] === it[0] ? it.concat(now[i].slice(FONTAT[it[0]])) : it);
  const nodeDL = (n, items) => { const d = new J.DL(); d.node(n.id, n.flags); W.JRViews.items(d, { items, hit: n.hit, flags: n.flags }); return hex(d.bytes()); };
  /* 1.8.80's pressed wash and pressed ring (its jrviews-ux-states tables, out of the lean since 1.8.114) */
  const WASH = { pressed: [36, 88, 166, 56] }, RING = { pressed: [36, 88, 166, 200] };
  const over = (fg, c) => { const b = [c & 255, (c >>> 8) & 255, (c >>> 16) & 255], a = fg[3] / 255; return (Math.round(fg[0] * a + b[0] * (1 - a)) | Math.round(fg[1] * a + b[1] * (1 - a)) << 8 | Math.round(fg[2] * a + b[2] * (1 - a)) << 16 | 255 << 24) >>> 0; };
  const pack = a => (a[0] | a[1] << 8 | a[2] << 16 | a[3] << 24) >>> 0;
  let cases = 0, matched = 0, layouts = {};
  const compare = (name, L, o) => { cases++; F.clear();
    if (L === FAIL) { C.ok(name + ': laid out', false, JSON.stringify(F.records())); return; }
    layouts[name] = L;
    const was = o.nodes.filter(n => n.items.length), now = L.nodes.filter(n => n.items.length), bad = [];
    if (L.H !== o.H) bad.push('height ' + L.H + ' was ' + o.H);
    if (was.length !== now.length) bad.push(now.length + ' drawn nodes, were ' + was.length);
    was.forEach((p, i) => { const n = now[i]; if (!n) return;
      if (!same(bare(n.items), p.items)) bad.push(n.key + ' items');
      if (!same(n.hit, p.hit)) bad.push(n.key + ' hit');
      if (nodeDL(n, n.items) !== nodeDL(n, withFonts(p.items, n.items))) bad.push(n.key + ' draw-list bytes');
      const hp = p.hov == null ? null : [p.items[0].slice(0, -1).concat([p.hov])].concat(p.items.slice(1)), hn = hoverItems(n);
      if ((hp == null) !== (hn == null) || (hp && nodeDL(n, hn) !== nodeDL(n, withFonts(hp, hn)))) bad.push(n.key + ' hover bytes');
      const selected = p._state === 'selected';
      /* pressing: 1.8.80 put the pressed wash over its fill and the pressed ring on its edge; from 1.8.91 that is the control's
         pressed look (n.looks.pressed, its art's pressed drawing), drawn by JRViews; the avatar never moved */
      if (p._jv && p._jv !== 'plat:avatar') { const pr = n.looks && n.looks.pressed, lc = it => it[it.length - 1];
        if (!pr || u32(lc(pr[0])) !== over(WASH.pressed, p.base) || (p.uxBorderAt != null && p.uxBorderAt >= 0 && u32(lc(pr[p.uxBorderAt])) !== pack(RING.pressed))) bad.push(n.key + ' pressed look');
        if (!n.pose || n.pose.kind !== 'free' || n.pose.rest !== (selected ? W.JRViews.UX_LIFT.selected : 0)) bad.push(n.key + ' pose'); }
      if (p._jv === 'plat:avatar' && n.pose) bad.push(n.key + ' the avatar does not move');
      if (n.base != null || n.hov != null || n.press || n.uxBorderAt != null || n.baseBorder != null) bad.push(n.key + ' still carries fills for the runtime to swap');
      if (p._jv && (n.act !== p._jv || !n.vm || n.vm.act !== p._jv)) bad.push(n.key + ' act');
      if (p.uxGroundFor != null && n.uxGroundFor !== now[i + 1].id) bad.push(n.key + ' ground owner'); });
    if (bad.length) C.ok(name + ': the same as 1.8.80', false, bad.join('; ')); else matched++; };
  for (const w of WIDTHS) { for (const m of MODES) compare('bar ' + w + ' ' + m, bar(w, m), O.bar[w + '/' + m]); for (const o of OPEN) compare('apps ' + w + ' ' + o, apps(w, o), O.apps[w + '/' + o]); }
  C.ok('the bar and the picker lay out the same as 1.8.80 in every captured case (' + matched + ' of ' + cases + ')', matched === cases && cases === 18);
  { const FI = W.JRViews.fontIds(), want = [FI[TK.font], FI[TK.fontStrong]], off = [];
    Object.entries(layouts).forEach(([k, L]) => L.nodes.forEach(n => n.items.forEach(it => { const at = FONTAT[it[0]]; if (at == null) return;
      const f = it[0] === 'rich' ? [it[6], it[7]] : [it[at]]; if (f.some((x, i) => x !== want[it[0] === 'rich' ? i : 0])) off.push(k + ' ' + n.key); })));
    C.ok('the chrome measures and draws its text in its tokens\' fonts (' + TK.font + ', ' + TK.fontStrong + ')', off.length === 0 && Object.keys(layouts).length > 0, off.slice(0, 4).join('; '));
    C.info('listed change', 'the chrome\'s text draws in ' + TK.font + ', the font it is measured in (1.8.80 drew it in Source Sans 3)'); }
  C.ok('no failure records while laying out', F.records().length === 0, JSON.stringify(F.records()));

  /* slabs and acts */
  { const L = layouts['bar 390 initials'], by = k => L && L.nodes.find(n => n.key === k);
    C.ok('the bar is the outer slab; back, the avatar and the title are on it', !!L && by('bar').slabKind === 'outer' && by('bar').slabKey === 'bar' && ['bar/back', 'bar/avatar', 'bar:title'].every(k => by(k).slabOwner === 'bar' && !!by(k).vm)); }
  { const L = layouts['apps 390 budget'], by = k => L && L.nodes.find(n => n.key === k);
    C.ok('the picker is the outer slab with its title on it; each card is an inner slab; a ground shadow goes with its card', !!L && by('apps').slabKind === 'outer' && by('apps:title').slabOwner === 'apps'
      && ['apps/card:budget', 'apps/card:exp7'].every(k => by(k).slabKind === 'inner' && by(k).slabKey === k) && by('apps/card:budget/ground').uxGroundFor === by('apps/card:budget').id); }
  { const ids = Object.values(layouts).flatMap(L => L.nodes.map(n => n.id)), band = ids.filter(id => [1, 2, 4, 5, 6, 7].includes(id >>> 28));
    C.ok('no node id is in a reserved band (text fields, slabs)', band.length === 0, band.join(' ')); }

  /* the runtime poses a design node from n.pose and only moves it (jrviews-ux-states); JRViews draws it in each state from its
     looks (1.8.91): hover under the pointer, pressed while held, its rest after */
  { const L = layouts['apps 390 budget'], EV = J.EV, view = new W.JRViews.View(), log = [];
    view.s = { h: 1, dragThreshold() {}, patch() {} }; view.r = { draw() {} }; /* h: a loaded scene, as the views' state layer passes events on only for one */ view.L = L; view.byId = new Map(L.nodes.map(n => [n.id, n]));
    view._uxPose = function (n, scale, lift) { log.push([n.key, scale, lift, arguments.length]); }; view.wire();
    const card = L.nodes.find(n => n.key === 'apps/card:exp7'), sel = L.nodes.find(n => n.key === 'apps/card:budget'), hit = (n, kind) => view.s.onevent({ kind, id: n.id });
    const states = []; [EV.ENTER, EV.DOWN, EV.UP, EV.LEAVE].forEach(k => { hit(card, k); states.push(view.artState(card) + (view.itemsOf(card) === (view.artState(card) === card.rest ? card.items : card.looks[view.artState(card)]) ? '' : '?')); }); hit(sel, EV.ENTER);
    /* a pose is (node, scale, lift, ms): it carries no colour (1.8.114) */
    const want = [['apps/card:exp7', 1, W.JRViews.UX_LIFT.hover, 4], ['apps/card:exp7', W.JRViews.UX_GEO.pressed.scale, 0, 4],
      ['apps/card:exp7', 1, W.JRViews.UX_LIFT.hover, 4], ['apps/card:exp7', 1, 0, 4]];
    C.ok('a card rises on hover, sinks when pressed and comes back, its pose only moving it; a raised card does not rise again', same(log, want), JSON.stringify(log));
    C.ok('JRViews draws the card hover, pressed, hover and at rest from its looks', same(states, ['hover', 'pressed', 'hover', card.rest]) && !!card.looks.pressed, JSON.stringify(states)); }

  /* shrink to fit, with no smallest size */
  { const L = bar(110, 'initials'), t = L === FAIL ? null : L.nodes.find(n => n.key === 'bar:title').items[0];
    C.ok('the bar\'s title shrinks to the room it has', !!t && t[3] < TK.text && core.measure(t[7], t[3], t[5]) <= 110 - TK.barPad - 88 + 1e-6, JSON.stringify(t));
    const L2 = bar(92, 'initials'); C.ok('with no room the bar has no title', L2 !== FAIL && L2.nodes.find(n => n.key === 'bar:title').items.length === 0); }
  { const L = apps(240, 'budget'), n = L === FAIL ? null : L.nodes.find(k => k.key === 'apps/card:budget'), ts = n ? n.items.filter(i => i[0] === 'text') : [];
    C.ok('a card\'s lines shrink to its width', ts.length === 2 && ts.every(t => core.measure(t[7], t[3], t[5]) <= t[6] + 1e-6) && ts[1][3] < TK.hintText, JSON.stringify(ts.map(t => t[3]))); }

  /* fail first */
  const fails = (what, fn, code) => { const r = attempt(W, 'test.chrome', fn); C.ok(what + ' fails with ' + code, r.failed && r.records.some(x => x.code === code), JSON.stringify(r.records)); };
  fails('a chrome model with no token set', () => X.layout({ __chrome: true, surface: 'bar', title: 'Exp7', avatar: { mode: 'initials', label: 'FX' } }, 390), 'TOKEN_MISSING');
  fails('a chrome token set with an unknown key', () => T.chrome('test', { glow: 2 }), 'TOKEN_UNKNOWN');
  fails('a chrome token set with a size that is not a number', () => T.chrome('test', { text: '13px' }), 'TOKEN_TYPE');
  fails('a bar too narrow for back and the avatar', () => bar(80, 'initials'), 'BOUNDS_UNSAT');
  fails('a picker with no room inside its inset', () => apps(30, 'none'), 'BOUNDS_UNSAT');
  { const r = attempt(W, 'test.chrome', () => bar(390, 'loading'));
    C.ok('an avatar with a mode its art does not draw is left undrawn, recorded alone with COMPONENT_INVALID, and the bar lays out (1.8.94)', !r.failed && r.records.length === 1 && r.records[0].code === 'COMPONENT_INVALID' && r.records[0].context === 'art.draw:platform:Avatar/avatar.disc', JSON.stringify(r.records)); }
  for (const s of ['bar', 'apps']) { F.force('chrome.layout:' + s); const r = attempt(W, 'test.chrome', () => s === 'bar' ? bar(390, 'initials') : apps(390, 'none')); F.unforce();
    C.ok('a forced failure of the ' + s + ' fails its layout and returns FAIL', r.failed && r.records.some(x => x.code === 'FORCED'), JSON.stringify(r.records)); }

  /* swaps: a screen-level card face for the picker */
  { const L0 = apps(390, 'budget'), face = JSON.parse(JSON.stringify(A.pack('platform').pieces.get('AppCard/card.face')));
    const shade = it => { const o = it.slice(); o[o.length - 1] = '#336699'; return o; };
    Object.keys(face.variants).forEach(v => { const d = face.variants[v]; Object.keys(d).forEach(st => { if (Array.isArray(d[st])) d[st] = d[st].map(shade); }); });
    const r = attempt(W, 'test.chrome', () => A.override('platform', 'apps', null, face)), L1 = apps(390, 'budget');
    const changed = L1.nodes.filter((n, i) => JSON.stringify(n.items) !== JSON.stringify(L0.nodes[i].items)), wrong = changed.filter(n => !(n.art || []).some(a => a.slot === 'card.face'));
    C.ok('a screen-level card face changes only the cards', !r.failed && changed.length === 2 && wrong.length === 0, JSON.stringify(r.records) + ' ' + changed.map(n => n.key).join(' '));
    A.clear('platform', 'apps'); const L2 = apps(390, 'budget');
    C.ok('clearing it gives the pack\'s look back', L2.nodes.every((n, i) => JSON.stringify(n.items) === JSON.stringify(L0.nodes[i].items))); }
  return C;
}
