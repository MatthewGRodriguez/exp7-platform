/* Layer 5, art states (design system phase 5, 1.8.90): every state a component declares is drawn live from its art.
 * Checks, on Home and on every screen case (fixtures/screens.mjs) on the ordinary and stress fixtures at 390 and 1024:
 * - rest: every node with art rests in a state its component declares and is drawn in that state's drawing; the selected day,
 *   the hour and quarter that are set, the Toggle side that is on, a marked Choice that is on and an hour row that is on rest
 *   selected, an Accept band that can't be pressed rests disabled, every other node rests idle; a node put at rest in a state
 *   its component does not declare draws nothing, recorded alone with COMPONENT_INVALID (1.8.94);
 * - looks: a node keeps a look (n.looks) for exactly the states input puts it in (hover, pressed, focus) that its art draws
 *   with another drawing than its rest, and each look is its items with every slot's rest drawing replaced by that state's;
 *   every node whose art writes pressed as an alias of hover presses as it hovers;
 * - Home draws them live: on a Home with recorded scenes, entering a node draws its hover look, pressing it its pressed look,
 *   releasing it its hover look and leaving it its rest; a cancelled press draws the rest; the focused target draws its focus
 *   look and its rest again once the focus moves; pressed is drawn over hover, and hover over focus;
 * - art stays swappable: a screen's override with a pressed drawing of its own is drawn on press on that screen, and the pack's
 *   look comes back when it is cleared. */
import { Checks, attempt } from './lib/check.mjs';
import { SCREEN_CASES, screenCase, screenLayoutOf } from './fixtures/screens.mjs';
import { homeCase, homeInput, HOME_STATES } from './fixtures/budget.mjs';
import { homeOn } from './lib/home.mjs';
import { HOME_CASE } from './layer3-rollback.mjs';

const LIVE = ['hover', 'pressed', 'focus'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const nodesOf = L => Object.keys(L.Ls).flatMap(k => L.Ls[k].nodes.map(n => ({ view: k, n })));
/* the state a node should rest in, read from the variants its art draws (the data the component drew it from) */
function restOf(n) {
  const v = slot => (n.art.find(s => s.slot === slot) || {}).variant;
  if (n.art.some(s => s.slot === 'day.selected')) return 'selected';
  if (v('time.cell') === 'on' || v('toggle.segment') === 'on' || (n.art.some(s => s.slot === 'row.background' && s.variant === 'on'))) return 'selected';
  if (/-on$/.test(v('choice.mark') || '')) return 'selected';
  if (v('primary.background') === 'disabled') return 'disabled';
  return 'idle';
}
/* the node's items with each slot's rest drawing replaced by its drawing in state st */
function lookOf(n, st) {
  const at = n.art.map(s => ({ s, i: n.items.indexOf(s.drawn[n.rest][0]) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  const out = []; let i = 0;
  at.forEach(({ s, i: k }) => { out.push(...n.items.slice(i, k), ...(has(s.drawn, st) ? s.drawn[st] : s.drawn[n.rest])); i = k + s.drawn[n.rest].length; });
  return out.concat(n.items.slice(i));
}

/* the rest, looks and pressed checks for every node with art in a laid-out screen; counts what was seen */
function checkNodes(C, tag, L, seen) {
  const wrong = { rest: [], drawn: [], looks: [], items: [], pressed: [] };
  nodesOf(L).forEach(({ n }) => { if (!n.art) return;
    const want = restOf(n); seen[n.rest] = (seen[n.rest] || 0) + 1;
    if (n.rest !== want || !n.art.every(s => has(s.shows, n.rest))) wrong.rest.push(n.key + ' rests ' + n.rest + ', its data says ' + want);
    if (!n.art.every(s => { const k = n.items.indexOf(s.drawn[n.rest][0]); return k >= 0 && same(n.items.slice(k, k + s.drawn[n.rest].length), s.drawn[n.rest]); })) wrong.drawn.push(n.key);
    const states = LIVE.filter(st => n.art.some(s => has(s.shows, st) && s.shows[st] !== s.shows[n.rest])), got = n.looks ? Object.keys(n.looks) : [];
    if (!same(states.slice().sort(), got.slice().sort())) wrong.looks.push(n.key + ' has ' + got.join('+') + ', its art draws ' + states.join('+'));
    got.forEach(st => { if (!same(n.looks[st], lookOf(n, st))) wrong.items.push(n.key + ' ' + st); });
    if (n.looks && n.looks.hover) { seen.hovers = (seen.hovers || 0) + 1;
      if (n.art.every(s => !has(s.shows, 'pressed') || s.shows.pressed === s.shows.hover)) { if (!same(n.looks.pressed, n.looks.hover)) wrong.pressed.push(n.key); else seen.pressesAsHover = (seen.pressesAsHover || 0) + 1; } }
    if (n.looks && n.looks.pressed) seen.presses = (seen.presses || 0) + 1; });
  C.ok(tag + ': every node with art rests in the state its data says, one its component declares', wrong.rest.length === 0, wrong.rest.slice(0, 4).join('; '));
  C.ok(tag + ': every node with art is drawn in its rest state\'s drawing', wrong.drawn.length === 0, wrong.drawn.slice(0, 4).join(', '));
  C.ok(tag + ': every node keeps a look for exactly the input states its art draws differently from its rest', wrong.looks.length === 0, wrong.looks.slice(0, 4).join('; '));
  C.ok(tag + ': every look is the node with each slot drawn in that state', wrong.items.length === 0, wrong.items.slice(0, 4).join(', '));
  C.ok(tag + ': every node whose art presses as it hovers ("=hover") is drawn pressed as it is hovered', wrong.pressed.length === 0, wrong.pressed.slice(0, 4).join(', '));
}

/* a Home whose scenes count the patches Home makes (each patch re-draws one node as Home.itemsOf says) */
function recorded(h) {
  const count = { n: 0 };
  Object.keys(h.built.Ls).forEach(k => { h.views[k] = { scene: { patch() { count.n++; } } }; });
  h.r = { draw() {} }; h.layouts = h.built.Ls; // 1.8.123: drawState reads the painted layouts (Home.paint sets them)
  return count;
}

export async function layer5states(load) {
  const C = Checks('5 states'), seen = {};
  /* rest, looks, pressed: Home in every state, every screen case */
  for (const variant of ['ordinary', 'stress']) for (const width of [390, 1024]) {
    for (const state of HOME_STATES) { const H = await homeCase(load, variant, state), r = attempt(H.W, 'test.home', () => H.W.Exp7Journal.homeLayout(homeInput(H.W, H.A, H.M, width)));
      if (C.ok('Home ' + variant + ' / ' + state.name + ' / ' + width + ': lays out', !r.failed, JSON.stringify(r.records))) checkNodes(C, 'Home ' + variant + ' / ' + state.name + ' / ' + width, r.value, seen); }
    for (const c of SCREEN_CASES) { const S = await screenCase(load, variant, c), r = attempt(S.W, 'test.screen', () => screenLayoutOf(S.W, S.A, S.M, c.route, width));
      if (C.ok(c.name + ' ' + variant + ' / ' + width + ': lays out', !r.failed, JSON.stringify(r.records))) checkNodes(C, c.name + ' ' + variant + ' / ' + width, r.value, seen); }
  }
  C.info('nodes seen at rest', JSON.stringify(seen));
  C.ok('selected rests are drawn (a day, an hour, a quarter, a toggle side, a choice, an hour row)', seen.selected > 0);
  C.ok('disabled rests are drawn (an Accept band that can\'t be pressed)', seen.disabled > 0);
  C.ok('pressed is drawn: nodes press as their art says', seen.presses > 0 && seen.pressesAsHover > 0);

  /* a node put at rest in a state its component does not declare */
  { const W = await load(), B = W.Exp7Bounds, A = W.Exp7Art, T = W.Exp7Tokens, budget = attempt(W, 'tokens', () => T.check('budget', T.BUDGET_JOURNAL)).value;
    attempt(W, 'art', () => W.Exp7Journal.budgetApp());
    const fonts = W.Exp7Journal.fonts(), ids = {}; ids[budget.font] = fonts[0]; ids[budget.fontStrong] = fonts[1];
    const r = attempt(W, 'test.rest', () => { const S = B.session({ core: W.JRViews.__core(), tokens: budget, fonts: ids, app: 'budget', screen: 'fixture' }), V = new B.View(S, 'test', 390), n = V.node('x');
      n.rest = 'selected'; return A.draw(S, n, 'LinkRow', 'link.background', 'plain', [0, 0, 390, 44]); });
    C.ok('a node put at rest in a state its component does not declare (a LinkRow selected) draws nothing, recorded alone with COMPONENT_INVALID (1.8.94)', !r.failed && Array.isArray(r.value) && r.value.length === 0 && r.records.length === 1 && r.records[0].code === 'COMPONENT_INVALID' && r.records[0].state === 'selected' && r.records[0].context === 'art.draw:budget:LinkRow/link.background', JSON.stringify(r.records)); }

  /* Home draws them live */
  for (const width of [390, 1024]) for (const c of [HOME_CASE].concat(SCREEN_CASES.filter(x => x.route === 'add-item-form' || x.route === 'pay-entry' || x.route === 'plan-c'))) {
    const { W, h, first } = await homeOn(load, 'ordinary', c, width), EV = W.JRender.EV, tag0 = c.name + ' / ' + width;
    if (!C.ok(tag0 + ': opens', first === true, JSON.stringify(W.Exp7Fail.records()))) continue;
    h.views = {}; h.targets = Object.keys(h.built.Ls).flatMap(k => h.built.Ls[k].nodes.filter(n => n.hit && n.vm && n.vm.act).map(n => ({ key: n.key, node: n, kind: k })));
    const count = recorded(h), live = h.targets.filter(t => t.node.looks && t.node.looks.hover);
    if (!C.ok(tag0 + ': has targets that hover', live.length > 1)) continue;
    const bad = [];
    live.forEach(t => { const n = t.node, k = t.kind, press = n.looks.pressed ? n.looks.pressed : n.items;
      const step = (kind, st, want, what) => { const c0 = count.n; h.pointer(k, n, kind); if (count.n !== c0 + 1 || h.artState(n) !== st || !same(h.itemsOf(n), want)) bad.push(n.key + ' ' + what); };
      step(EV.ENTER, 'hover', n.looks.hover, 'enter'); step(EV.DOWN, 'pressed', press, 'down'); step(EV.UP, 'hover', n.looks.hover, 'up'); step(EV.LEAVE, n.rest, n.items, 'leave');
      step(EV.DOWN, 'pressed', press, 'down again'); step(EV.CANCEL, n.rest, n.items, 'cancel'); if (h.down || h.over) bad.push(n.key + ' still held'); });
    C.ok(tag0 + ': each of ' + live.length + ' targets is drawn hover on enter, pressed on down, hover on up, at rest on leave and on a cancelled press', bad.length === 0, bad.slice(0, 4).join(', '));
    /* focus: the art's focus look while the keyboard focus is on a target, its rest once the focus moves on */
    const t0 = live[0], t1 = live[1], focusLook = n => n.looks.focus ? n.looks.focus : n.items;
    h.focusKey = t0.key; C.ok(tag0 + ': the focused target is drawn in its focus state', h.artState(t0.node) === 'focus' && same(h.itemsOf(t0.node), focusLook(t0.node)));
    h.focusKey = t1.key; C.ok(tag0 + ': once the focus moves on, the first target is drawn at its rest and the next one in focus', h.artState(t0.node) === t0.node.rest && same(h.itemsOf(t0.node), t0.node.items) && h.artState(t1.node) === 'focus');
    /* pressed beats hover beats focus */
    h.pointer(t1.kind, t1.node, EV.ENTER); C.ok(tag0 + ': a focused target under the pointer is drawn hover', h.artState(t1.node) === 'hover');
    h.pointer(t1.kind, t1.node, EV.DOWN); C.ok(tag0 + ': and pressed while the pointer is down on it', h.artState(t1.node) === 'pressed');
    h.pointer(t1.kind, t1.node, EV.LEAVE); C.ok(tag0 + ': and in focus again once the pointer leaves', h.artState(t1.node) === 'focus' && !h.down && !h.over);
  }

  /* art stays swappable: a screen's pressed drawing of its own is drawn on press there */
  { const H = await homeCase(load, 'ordinary', HOME_STATES[0]), W = H.W, A = W.Exp7Art, home = () => W.Exp7Journal.homeLayout(homeInput(W, H.A, H.M, 390));
    const json = JSON.parse(W.document.getElementById('art-budget-journal').textContent), p = JSON.parse(JSON.stringify(json.pieces.find(x => x.component === 'LinkRow' && x.slot === 'link.background')));
    p.variants.plain.pressed = p.variants.plain.idle.map(it => it.slice(0, -1).concat(['#C0C0C0']));
    const links = L => nodesOf(L).filter(x => x.n.art && x.n.art.some(s => s.slot === 'link.background')).map(x => x.n);
    const lb = links(home()), o = attempt(W, 'test.swap', () => A.override('budget', 'home', null, p)), la = links(home()), grey = W.JRender.hex('#C0C0C0');
    C.ok('Home\'s LinkRow background swapped for one with a pressed drawing of its own applies', !o.failed && la.length > 1 && la.length === lb.length, JSON.stringify(o.records));
    C.ok('its LinkRows are drawn pressed in that drawing, and hover and rest as before', la.every((n, i) => n.looks.pressed.some(it => it[it.length - 1] === grey) && same(n.looks.hover, lb[i].looks.hover) && same(n.items, lb[i].items)));
    A.clear('budget', 'home'); const back = links(home());
    C.ok('clearing the swap gives the pack\'s pressed look back (as it hovers)', back.every((n, i) => same(n.looks.pressed, lb[i].looks.pressed) && same(n.looks.pressed, n.looks.hover))); }
  return C;
}
