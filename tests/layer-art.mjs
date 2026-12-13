/* Art (design system phase 3, docs/design-system.md section 7): Budget's art pack and the art slots.
 * Checks:
 * - the pack embedded in the lean is exactly what tools/art compiles from its SVG sources (EXP7_ART, default the studies
 *   checkout next to this one: ../exp7-budget-studies/art/budget-journal), and it loads, passes the validator and covers
 *   every slot, variant and state of every registered component;
 * - the validator (7.6): every piece stays inside its slot at its smallest, largest and drawn sizes; a piece drawn outside
 *   its box fails with ART_OUTSIDE, a malformed piece with ART_INVALID, a missing state with ART_MISSING; fit pieces shrink
 *   evenly about their anchor and stretch pieces past their supports are scaled evenly and centred, never cut;
 * - swaps at each level change only what they name: the app's pack, one screen's slot, one instance's slot; an override piece
 *   missing a state is refused and leaves the art in force as it was;
 * - strict fail and carry on (1.8.94): a pack missing a piece is assigned with each gap recorded alone, a pack with a bad piece
 *   loads with the rest, and a slot whose piece is missing draws nothing while the rest of Home draws as it did;
 * - text over art keeps its contrast: a background swapped to a dark fill under dark text fails with CONTRAST_LOW;
 * - gradients (1.8.119): the compiler reads linear and radial gradients from a piece's <defs> (tests/fixtures/art-gradient) and
 *   refuses each way out of the subset; LinkRows drawn with them lay out Home as JRender paints, hover included, and a gradient
 *   with a dark stop under dark text fails with CONTRAST_LOW;
 * - the tile fit (1.8.120): a tile piece (tests/fixtures/art-tile) compiles and passes the validator, a fit the compiler does not
 *   know is refused, LinkRows drawn with it lay out Home as whole tiles filling each row, and dark tiles under dark text fail
 *   with CONTRAST_LOW;
 * - nothing changes on screen (the phase 3 gate): against the previous release (EXP7_ART_PREV, a lean path, or
 *   EXP7_ART_PREV_REF, a git ref in the exp7-platform checkout, default 1.8.79's 9affc0a), Budget Home in every state and
 *   width on the ordinary and stress fixtures, and every other screen at 320, 390 and 1024 on the ordinary fixture, encode
 *   to the same draw-list bytes, view by view, and every node's hover draws the same bytes as 1.8.79's recolour. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { HOME_STATES, WIDTHS, homeCase, homeInput } from './fixtures/budget.mjs';
import { SCREEN_CASES, screenCase, screenLayoutOf } from './fixtures/screens.mjs';
import { compilePack, leanPack, packText, parsePath } from '../tools/art/compile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
function artDir() { return process.env.EXP7_ART ? path.resolve(process.env.EXP7_ART) : path.resolve(HERE, '../../exp7-budget-studies/art/budget-journal'); }
function prevPath() {
  if (process.env.EXP7_ART_PREV) return path.resolve(process.env.EXP7_ART_PREV);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_ART_PREV_REF || '9affc0a';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-art-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
const hex = b => Buffer.from(b).toString('hex');
/* each view of a layout as draw-list bytes, the way JRViews loads it */
function dlOf(W, L) { const out = {}; Object.keys(L.Ls).forEach(k => { const V = L.Ls[k]; out[k] = hex(W.JRViews.fullDL(V, L.colW, V.H).bytes()); }); return out; }
/* one node's items as draw-list bytes */
function nodeBytes(W, n, items) { const d = new W.JRender.DL(); d.node(n.id, n.flags); W.JRViews.items(d, { items, hit: n.hit, flags: n.flags }); return hex(d.bytes()); }
/* 1.8.79's hover: item 0 recoloured to n.hov (a gradient re-emitted with its colour swapped) */
function oldHover(n) { const i0 = n.items[0].slice(); i0[i0[0] === 'stroke' ? 2 : i0.length - 1] = n.hov; return [i0].concat(n.items.slice(1)); }
const nodesOf = L => Object.keys(L.Ls).flatMap(k => L.Ls[k].nodes.map(n => Object.assign({ view: k }, { n })));
const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function layerArt(load) {
  const C = Checks('art');
  /* the pack: compiled from its sources, embedded, loaded */
  const dir = artDir(), lean = fs.readFileSync(leanPath(), 'utf8');
  C.info('art sources', dir);
  let compiled = null; try { compiled = compilePack(dir); } catch (e) { C.ok('the pack compiles from its SVG sources', false, e.message); }
  if (compiled) { C.ok('the pack compiles from its SVG sources', true);
    C.ok('the pack in the lean is exactly the compiled sources (' + compiled.pieces.length + ' pieces)', leanPack(lean, compiled.pack) === packText(compiled)); }
  const W = await load(), A = W.Exp7Art, F = W.Exp7Fail, D = W.Exp7Components;
  const pack = A.pack('budget');
  C.ok('Budget\'s pack is assigned when the lean loads', !!pack && pack.name === 'budget-journal', JSON.stringify(F.records()));
  const json = JSON.parse(W.document.getElementById('art-budget-journal').textContent);
  /* every slot of every component Budget draws is in the pack, in every variant and state (the platform chrome's components are
     in the exp7-chrome pack: layer4-chrome) */
  A.components('budget').forEach(name => { const def = D.get(name);
    Object.keys(def.slots).forEach(slot => { const p = pack.pieces.get(name + '/' + slot);
      C.ok(name + ' ' + slot + ': a piece in every variant it draws and every state it declares', !!p && def.slots[slot].every(v => p.variants[v] && def.states.every(st => p.variants[v][st] != null)),
        p ? 'variants ' + Object.keys(p.variants).join(',') : 'no piece'); }); });

  /* the compiler's path subset */
  C.ok('the compiler reads relative curves (q, c) as absolute Q and C', JSON.stringify(parsePath('M0 0 q 2 -2 4 0 c 1 1 2 1 3 0 Z', 'test', { line: 1 })) === JSON.stringify([['M', 0, 0], ['Q', 2, -2, 4, 0], ['C', 5, 1, 6, 1, 7, 0], ['Z']]));
  { let msg = ''; try { parsePath('M0 0 A 2 2 0 0 1 4 0', 'test', { line: 1 }); } catch (e) { msg = e.message; } C.ok('the compiler refuses arcs (A), which the renderer has no command for', /outside M L H V C Q Z/.test(msg), msg); }
  /* the validator */
  const piece = (component, slot) => JSON.parse(JSON.stringify(json.pieces.find(p => p.component === component && p.slot === slot)));
  const refused = (what, p, code) => { const r = attempt(W, 'test.art', () => A.check(p)); C.ok(what + ' fails with ' + code, r.failed && r.records.some(x => x.code === code), JSON.stringify(r.records)); };
  json.pieces.forEach(p => { const r = attempt(W, 'test.art', () => A.check(p)); C.ok(p.component + ' ' + p.slot + ' passes the validator at its smallest, largest and drawn sizes', !r.failed, JSON.stringify(r.records)); });
  { const p = piece('Divider', 'divider.rule'); p.variants.line.idle = [['rect', -4, 0, p.viewBox[2] + 8, p.viewBox[3], '#000000']]; refused('a piece drawn past its viewBox', p, 'ART_OUTSIDE'); }
  { const p = piece('LinkRow', 'link.chevron'); const st = p.variants.right; st.idle = [['stroke', [['M', -5, -5], ['L', 5, 0], ['L', -5, 5]], '#000000', { width: 4, join: 'miter', cap: 'butt', miterLimit: 10 }]];
    refused('a chevron whose miter tip leaves its box', p, 'ART_OUTSIDE'); }
  { const p = piece('LinkRow', 'link.chevron'); p.variants.right.idle = [['path', [['M', -4, -4], ['Q', 4, -4, 4, 0], ['C', 4, 2, 2, 4, -4, 4], ['Z']], '#000000']];
    const r = attempt(W, 'test.art', () => A.check(p)); C.ok('a piece drawn with curves (Q, C) passes the validator', !r.failed, JSON.stringify(r.records)); }
  { const p = piece('LinkRow', 'link.chevron'); p.variants.right.idle = [['path', [['M', -4, -4], ['Q', 9, 0, -4, 4], ['Z']], '#000000']];
    refused('a curve whose control point leaves its box', p, 'ART_OUTSIDE'); }
  { const p = piece('Page', 'page.edge'); p.variants.plain.idle = [['ellipse', 0, 0, 4, 4, '#000000']]; refused('an item kind the renderer has no command for', p, 'ART_INVALID'); }
  { const p = piece('Page', 'page.edge'); p.variants.plain.idle = [['rect', 0, 0, 4, 4, 'black']]; refused('a colour that is neither #rrggbb nor a colour token', p, 'ART_INVALID'); }
  { const p = piece('Page', 'page.edge'); p.variants.plain.idle = '=hover'; refused('a state aliased to a state the piece does not draw', p, 'ART_INVALID'); }
  { const p = piece('LinkRow', 'link.chevron'); p.viewBox = [0, 0, 12, 12]; refused('a fit piece whose viewBox is not centred on its anchor', p, 'ART_INVALID'); }
  /* shrink to fit, never cut */
  { const p = piece('LinkRow', 'link.chevron'), d = p.variants.right.idle, box = [100, 100, 6, 6], out = A.place(p, d, box), e = A.extent(out);
    C.ok('a fit piece in a box half its size is drawn at half size about the box centre', Math.abs(out[0][3].width - 0.7) < 1e-9 && e[0] >= box[0] - 1e-9 && e[2] <= box[0] + box[2] + 1e-9 && e[1] >= box[1] - 1e-9 && e[3] <= box[1] + box[3] + 1e-9, JSON.stringify(out)); }
  { const p = piece('Field', 'field.box'), d = p.variants.plain.idle, box = [0, 0, 4, 44], out = A.place(p, d, box), e = A.extent(out);
    C.ok('a nine piece in a box under its supports is scaled evenly and centred inside it, not cut', e[0] >= -1e-9 && e[2] <= 4 + 1e-9 && e[1] >= -1e-9 && e[3] <= 44 + 1e-9, JSON.stringify(e)); }
  { const p = piece('Field', 'field.box'), out = A.place(p, p.variants.plain.idle, [10, 20, 200, 44]);
    C.ok('a nine piece keeps its corners and stretches its middle', sameItems(out.map(it => it.slice(0, 6)), [['rect', 10, 20, 200, 44, out[0][5]], ['border', 10, 20, 200, 44, 4]]), JSON.stringify(out)); }

  /* swaps at each level */
  const H = await homeCase(load, 'ordinary', HOME_STATES[0]), HW = H.W, HA = HW.Exp7Art, HF = HW.Exp7Fail;
  const home = () => attempt(HW, 'test.home', () => HW.Exp7Journal.homeLayout(homeInput(HW, H.A, H.M, 390)));
  const base = home(); C.ok('Home lays out with the pack', !base.failed, JSON.stringify(base.records));
  const hjson = JSON.parse(HW.document.getElementById('art-budget-journal').textContent), hpiece = (c, s) => JSON.parse(JSON.stringify(hjson.pieces.find(p => p.component === c && p.slot === s)));
  const changed = (a, b) => nodesOf(a.value).filter((x, i) => !sameItems(x.n.items, nodesOf(b.value)[i].n.items)).map(x => x.n.key);
  const shortChevron = () => { const p = hpiece('LinkRow', 'link.chevron'); p.variants.right.idle[0][1] = [['M', -2, -4], ['L', 2, 0], ['L', -2, 4]]; return p; };
  const linkNodes = nodesOf(base.value).filter(x => x.n.art && x.n.art.some(s => s.slot === 'link.chevron')).map(x => x.n.key);
  C.ok('Home has LinkRows with chevrons to swap', linkNodes.length > 1, linkNodes.join(', '));
  { const r = attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, shortChevron())), after = home();
    C.ok('a screen-level swap applies', !r.failed && !after.failed, JSON.stringify(r.records.concat(after.records)));
    C.ok('a screen-level swap changes that slot on that screen only', sameItems(changed(base, after), linkNodes), changed(base, after).join(', '));
    HA.clear('budget', 'home'); C.ok('clearing it gives the pack\'s look back', changed(base, home()).length === 0); }
  { attempt(HW, 'test.swap', () => HA.override('budget', 'schedule', null, shortChevron()));
    C.ok('a swap on another screen leaves Home as it was', changed(base, home()).length === 0); HA.clear('budget', 'schedule'); }
  { const one = linkNodes[0], r = attempt(HW, 'test.swap', () => HA.override('budget', 'home', one, shortChevron())), after = home();
    C.ok('an instance-level swap changes that one node only', !r.failed && sameItems(changed(base, after), [one]), changed(base, after).join(', ')); HA.clear('budget', 'home', one); }
  { const next = JSON.parse(JSON.stringify(hjson)), i = next.pieces.findIndex(p => p.component === 'LinkRow' && p.slot === 'link.chevron'); next.pieces[i] = shortChevron(); next.pack = 'budget-test';
    const r = attempt(HW, 'test.swap', () => HA.assign('budget', HA.load(next), HA.components('budget'))), after = home();
    C.ok('an app-level swap (a new pack) changes only what the new pack draws differently', !r.failed && HA.pack('budget').name === 'budget-test' && sameItems(changed(base, after), linkNodes), changed(base, after).join(', '));
    attempt(HW, 'test.swap', () => HA.assign('budget', HA.load(hjson), HA.components('budget'))); C.ok('the first pack back gives the 1.8.79 look back', changed(base, home()).length === 0); }
  /* strict fail and carry on (1.8.94): a piece of art that is missing or bad fails alone, and the rest of the art draws */
  { const next = JSON.parse(JSON.stringify(hjson)); next.pieces = next.pieces.filter(p => !(p.component === 'Toggle')); next.pack = 'incomplete';
    const r = attempt(HW, 'test.swap', () => HA.assign('budget', HA.load(next), HA.components('budget')));
    C.ok('a pack missing a component\'s piece is assigned, each gap recorded alone with ART_MISSING', !r.failed && HA.pack('budget').name === 'incomplete' && r.records.length > 0 && r.records.every(x => x.code === 'ART_MISSING' && x.context.startsWith('art.assign:budget:Toggle/')), JSON.stringify(r.records.slice(0, 3)));
    C.ok('Home, which draws no Toggle, draws as it did', changed(base, home()).length === 0 && !home().failed); }
  { const next = JSON.parse(JSON.stringify(hjson)); next.pieces = next.pieces.filter(p => !(p.component === 'LinkRow' && p.slot === 'link.chevron')); next.pack = 'no-chevron';
    attempt(HW, 'test.swap', () => HA.assign('budget', HA.load(next), HA.components('budget'))); const after = home();
    C.ok('with the chevron piece missing, Home still lays out, each chevron recorded alone (ART_MISSING)', !after.failed && after.records.length === linkNodes.length && after.records.every(x => x.code === 'ART_MISSING' && x.context === 'art.draw:budget:LinkRow/link.chevron'), JSON.stringify(after.records.slice(0, 3)));
    C.ok('with the chevron piece missing, only the chevrons are left out: every other drawing is as it was', sameItems(changed(base, after), linkNodes) && nodesOf(after.value).filter(x => linkNodes.includes(x.n.key)).every(x => x.n.art.every(a => a.slot !== 'link.chevron')), changed(base, after).join(', ')); }
  { const next = JSON.parse(JSON.stringify(hjson)), i = next.pieces.findIndex(p => p.component === 'LinkRow' && p.slot === 'link.chevron'); next.pieces[i].variants.right.idle = [['ellipse', 0, 0, 4, 4, '#000000']]; next.pack = 'bad-chevron';
    const r = attempt(HW, 'test.swap', () => HA.load(next));
    C.ok('a pack with one bad piece loads with the rest, the bad piece recorded alone (ART_INVALID)', !r.failed && r.value.pieces.size === hjson.pieces.length - 1 && !r.value.pieces.has('LinkRow/link.chevron') && r.records.length === 1 && r.records[0].code === 'ART_INVALID' && r.records[0].context === 'art.load:bad-chevron:' + i, JSON.stringify(r.records)); }
  attempt(HW, 'test.swap', () => HA.assign('budget', HA.load(hjson), HA.components('budget'))); C.ok('the first pack back gives Home its look back', changed(base, home()).length === 0);
  { const p = shortChevron(); delete p.variants.right.hover; p.variants.right.pressed = '=idle';
    const r = attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, p));
    C.ok('a piece missing a state the component declares is refused with ART_MISSING and Home stays as it was', r.failed && r.records.some(x => x.code === 'ART_MISSING') && changed(base, home()).length === 0, JSON.stringify(r.records)); }
  { const p = hpiece('LinkRow', 'link.background'); p.variants.plain.idle = [['rect', 0, 0, p.viewBox[2], p.viewBox[3], '#222222']];
    attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, p)); const after = home();
    C.ok('dark art under dark text fails with CONTRAST_LOW, and the failure names the slot and the ratio', after.failed && after.records.some(x => x.code === 'CONTRAST_LOW' && x.slot === 'link.background' && x.offered < x.needed), JSON.stringify(after.records));
    HA.clear('budget', 'home'); C.ok('Home lays out again once the swap is cleared', !home().failed); }
  HF.clear();

  /* 1.8.119: gradients (7.3). The compiler reads a piece's <defs> gradients into { gradient, spread, p, stops }, refuses what is
     outside the subset, and a pack drawn with them lays out Home with each LinkRow's art as JRender paints. */
  { const gdir = path.join(HERE, 'fixtures', 'art-gradient'); let gp = null, gmsg = '';
    try { gp = compilePack(gdir); } catch (e) { gmsg = e.message; }
    C.ok('a test pack drawn with linear and radial gradients compiles', !!gp, gmsg);
    if (gp) {
      const bg = gp.pieces.find(p => p.slot === 'link.background'), ch = gp.pieces.find(p => p.slot === 'link.chevron');
      C.ok('a linear gradient compiles to its kind, spread, points and stops (a percentage offset read as 0..1, opacity kept)', sameItems(bg.variants.plain.idle[0][5], { gradient: 'linear', spread: 'pad', p: [0, 0, 390, 0], stops: [[0, { token: 'page' }, 1], [1, { token: 'wash' }, 0.5]] }), JSON.stringify(bg.variants.plain.idle[0][5]));
      C.ok('a radial gradient compiles with its focus first, and moves and scales with its shape\'s transform', sameItems(bg.variants.plain.hover[0][5], { gradient: 'radial', spread: 'reflect', p: [20, 22, 0, 20, 22, 40], stops: [[0, { token: 'wash' }, 1], [1, '#FFFFFF', 1]] }), JSON.stringify(bg.variants.plain.hover[0][5]));
      C.ok('a stroke can be a gradient too', ch.variants.right.idle[0][0] === 'stroke' && ch.variants.right.idle[0][2].gradient === 'linear', JSON.stringify(ch.variants.right.idle[0]));
      const r = gp.pieces.map(p => attempt(W, 'test.art', () => A.check(p)));
      C.ok('the gradient pieces pass the validator', r.every(x => !x.failed), JSON.stringify(r.map(x => x.records)));
    }
    /* each way out of the subset fails at compile time, naming the file and line */
    const src = fs.readFileSync(path.join(gdir, 'LinkRow', 'link.background.svg'), 'utf8');
    const refuse = (what, from, to, re) => { const d = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-art-grad-'));
      fs.mkdirSync(path.join(d, 'LinkRow')); fs.copyFileSync(path.join(gdir, 'manifest.json'), path.join(d, 'manifest.json'));
      fs.copyFileSync(path.join(gdir, 'LinkRow', 'link.chevron.svg'), path.join(d, 'LinkRow', 'link.chevron.svg'));
      if (!src.includes(from)) { C.ok('the compiler refuses ' + what, false, 'the fixture has no ' + from); return; }
      fs.writeFileSync(path.join(d, 'LinkRow', 'link.background.svg'), src.replace(from, to)); let msg = '';
      try { compilePack(d); } catch (e) { msg = e.message; }
      C.ok('the compiler refuses ' + what, re.test(msg) && /link\.background\.svg:\d+/.test(msg), msg || 'it compiled'); };
    refuse('a gradient without gradientUnits="userSpaceOnUse"', ' gradientUnits="userSpaceOnUse" x1', ' x1', /userSpaceOnUse/);
    refuse('a gradientTransform', 'spreadMethod="reflect"', 'spreadMethod="reflect" gradientTransform="rotate(10)"', /gradientTransform is outside the subset/);
    refuse('a gradient that inherits another (href)', 'spreadMethod="reflect"', 'spreadMethod="reflect" href="#band"', /href is outside the subset/);
    refuse('a fill naming no gradient', 'fill="url(#band)"', 'fill="url(#nope)"', /no gradient #nope/);
    refuse('a gradient no drawing uses', '</defs>', '<linearGradient id="spare" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#000000"/></linearGradient></defs>', /gradient #spare is used by no drawing/);
    refuse('a gradient with one stop', '<stop offset="1" stop-color="#FFFFFF"/>', '', /two or more stops/);
    refuse('stop offsets that go down', '<stop offset="1" stop-color="#FFFFFF"/>', '<stop offset="0.5" stop-color="#FFFFFF"/><stop offset="0.2" stop-color="#FFFFFF"/>', /must not go down/);
    refuse('a see-through stop colour (stop-opacity says that)', '<stop offset="1" stop-color="#FFFFFF"/>', '<stop offset="1" stop-color="#FFFFFF80"/>', /stop-opacity for see-through/);
    refuse('a stop opacity above 1', 'stop-opacity="0.5"', 'stop-opacity="1.5"', /outside 0\.\.1/);
    refuse('a shape with a gradient moved by more than a translate and an even scale', 'transform="scale(2)"', 'transform="scale(2 1)"', /translate and an even scale only/);
    refuse('a pattern in defs', '</defs>', '<pattern id="p"/></defs>', /only linearGradient, radialGradient and shared shapes/);
    refuse('a second defs', '</defs>', '</defs><defs/>', /one <defs> per svg/);

    /* drawn on Home: the LinkRows take the gradient pieces at screen level, and only they draw differently */
    if (gp) {
      const ov = gp.pieces.map(p => attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, JSON.parse(JSON.stringify(p))))), after = home();
      C.ok('Home lays out with the LinkRows drawn with gradients', ov.every(x => !x.failed) && !after.failed, JSON.stringify(ov.map(x => x.records).concat(after.records)));
      C.ok('only the LinkRows draw differently', sameItems(changed(base, after), linkNodes), changed(base, after).join(', '));
      const ln = nodesOf(after.value).filter(x => linkNodes.includes(x.n.key)).map(x => x.n), bgOf = n => n.art.find(a => a.slot === 'link.background'), chOf = n => n.art.find(a => a.slot === 'link.chevron');
      C.ok('each LinkRow\'s background is a linear paint spanning its row and its chevron a linear paint', ln.every(n => { const b = bgOf(n), it = b.drawn.idle[0], g = it[5], c = chOf(n).drawn.idle[0][2];
        return g && g.gradient === 1 && g.kind === 1 && Math.abs(g.p[0] - b.rect[0]) < 1e-9 && Math.abs(g.p[2] - (b.rect[0] + b.rect[2])) < 1e-9 && c && c.gradient === 1 && c.kind === 1; }), JSON.stringify(ln.length ? bgOf(ln[0]).drawn.idle[0] : null));
      C.ok('each LinkRow hovers with the radial paint, reflected', ln.every(n => { const h = n.looks && n.looks.hover, g = h && h.find(it => it[0] === 'rect' && it[5] && it[5].kind === 2); return !!g && g[5].spread === 2; }));
      C.ok('the LinkRows encode to draw-list bytes, hover included', ln.every(n => nodeBytes(HW, n, n.items).length > 0 && nodeBytes(HW, n, n.looks.hover).length > 0));
      HA.clear('budget', 'home'); C.ok('clearing the gradient pieces gives Home its look back', changed(base, home()).length === 0);
      /* text over a gradient keeps its contrast at every stop */
      const dark = JSON.parse(JSON.stringify(gp.pieces.find(p => p.slot === 'link.background'))); dark.variants.plain.idle[0][5].stops[1] = [1, '#222222', 1];
      attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, dark)); const low = home();
      C.ok('a gradient with one dark stop under dark text fails with CONTRAST_LOW, naming that stop', low.failed && low.records.some(x => x.code === 'CONTRAST_LOW' && x.slot === 'link.background' && / over #222222$/.test(x.detail)), JSON.stringify(low.records));
      HA.clear('budget', 'home'); C.ok('Home lays out again once that is cleared', !home().failed);
    }
    HF.clear(); }

  /* 1.8.120: the tile fit (7.4). A piece whose viewBox is one tile repeats whole tiles across its slot, row by row; the
     compiler takes fit tile and refuses a fit it does not know. Home with its LinkRow backgrounds tiled lays out with only the
     LinkRows changed, and text over tiled art keeps its contrast, checked item by item in every tile. */
  { const tdir = path.join(HERE, 'fixtures', 'art-tile'); let tp = null, tmsg = '';
    try { tp = compilePack(tdir); } catch (e) { tmsg = e.message; }
    C.ok('a test pack with a tile piece compiles', !!tp && tp.pieces[0].fit === 'tile', tmsg);
    if (tp) { const r = attempt(W, 'test.art', () => A.check(tp.pieces[0])); C.ok('the tile piece passes the validator', !r.failed, JSON.stringify(r.records)); }
    { const d = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-art-tile-')); fs.mkdirSync(path.join(d, 'LinkRow'));
      fs.copyFileSync(path.join(tdir, 'LinkRow', 'link.background.svg'), path.join(d, 'LinkRow', 'link.background.svg'));
      fs.writeFileSync(path.join(d, 'manifest.json'), fs.readFileSync(path.join(tdir, 'manifest.json'), 'utf8').replace('"fit": "tile"', '"fit": "wrap"')); let msg = '';
      try { compilePack(d); } catch (e) { msg = e.message; }
      C.ok('the compiler refuses a fit it does not know', /fit "wrap" is not one of stretch, nine, fit, tile/.test(msg), msg || 'it compiled'); }
    if (tp) {
      const ov = attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, JSON.parse(JSON.stringify(tp.pieces[0])))), after = home();
      C.ok('Home lays out with the LinkRow backgrounds tiled', !ov.failed && !after.failed, JSON.stringify(ov.records.concat(after.records)));
      C.ok('only the LinkRows draw differently', sameItems(changed(base, after), linkNodes), changed(base, after).join(', '));
      const ln = nodesOf(after.value).filter(x => linkNodes.includes(x.n.key)).map(x => x.n), bgOf = n => n.art.find(a => a.slot === 'link.background');
      C.ok('each LinkRow\'s background is whole tiles across its row: the nearest whole number each way, two items a tile, filling the row exactly', ln.length > 0 && ln.every(n => { const b = bgOf(n), it = b.drawn.idle,
          nx = Math.max(1, Math.round(b.rect[2] / 24)), ny = Math.max(1, Math.round(b.rect[3] / 22)), last = it[it.length - 2];
        return it.length === 2 * nx * ny && Math.abs(it[0][1] - b.rect[0]) < 1e-9 && Math.abs(it[0][2] - b.rect[1]) < 1e-9 && Math.abs(last[1] + last[3] - b.rect[0] - b.rect[2]) < 1e-6 && Math.abs(last[2] + last[4] - b.rect[1] - b.rect[3]) < 1e-6; }),
        JSON.stringify(ln.length ? [bgOf(ln[0]).rect, bgOf(ln[0]).drawn.idle.length] : null));
      C.ok('each LinkRow hovers with its tiles\' hover drawing, and encodes to draw-list bytes', ln.every(n => n.looks && n.looks.hover && nodeBytes(HW, n, n.items).length > 0 && nodeBytes(HW, n, n.looks.hover).length > 0));
      HA.clear('budget', 'home'); C.ok('clearing the tile piece gives Home its look back', changed(base, home()).length === 0);
      const dark = JSON.parse(JSON.stringify(tp.pieces[0])); dark.variants.plain.idle[0][5] = '#222222'; dark.variants.plain.idle[1][6] = '#222222';
      attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, dark)); const low = home();
      C.ok('dark tiles under dark text fail with CONTRAST_LOW', low.failed && low.records.some(x => x.code === 'CONTRAST_LOW' && x.slot === 'link.background' && / over #222222$/.test(x.detail)), JSON.stringify(low.records));
      HA.clear('budget', 'home'); C.ok('Home lays out again once that is cleared', !home().failed);
    }
    HF.clear(); }

  /* 1.8.121: looping art (7.5). The compiler turns a manifest loop's named parts (data-part in the SVG) into item indices, the
     same in every drawing, and refuses a part it can't find, one that differs between drawings, and a data-part no loop moves.
     Home with its LinkRow backgrounds looping lays out with only the LinkRows changed; each frame stays in its row and the loop
     closes. Home's player draws each looping row on every animation frame in the state it is in, stays still under reduced motion,
     and plays nothing on a screen where nothing loops. */
  { const ldir = path.join(HERE, 'fixtures', 'art-loop'); let lpk = null, lmsg = '';
    try { lpk = compilePack(ldir); } catch (e) { lmsg = e.message; }
    C.ok('a test pack with a looping piece compiles, its part named in the SVG turned into item 1 of every drawing', !!lpk && JSON.stringify(lpk.pieces[0].motion.loop.parts[0].items) === '[1]' && !('part' in lpk.pieces[0].motion.loop.parts[0]), lmsg || JSON.stringify(lpk && lpk.pieces[0].motion));
    if (lpk) { const r = attempt(W, 'test.art', () => A.check(lpk.pieces[0])); C.ok('the looping piece passes the validator', !r.failed, JSON.stringify(r.records)); }
    const variantOf = (edit) => { const d = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-art-loop-')); fs.mkdirSync(path.join(d, 'LinkRow'));
      const m = fs.readFileSync(path.join(ldir, 'manifest.json'), 'utf8'), s = fs.readFileSync(path.join(ldir, 'LinkRow', 'link.background.svg'), 'utf8'), e = edit(m, s);
      fs.writeFileSync(path.join(d, 'manifest.json'), e[0]); fs.writeFileSync(path.join(d, 'LinkRow', 'link.background.svg'), e[1]); let msg = '';
      try { compilePack(d); } catch (x) { msg = x.message; } return msg || 'it compiled'; };
    { const msg = variantOf((m, s) => [m.replace('"part": "dot"', '"part": "ring"'), s]);
      C.ok('the compiler refuses a loop part no drawing has', /has no data-part="ring"/.test(msg), msg); }
    { const msg = variantOf((m, s) => [m, s.replace('<rect x="0" y="0" width="390" height="44" fill="var(--wash)"/>\n    <g data-part="dot">', '<g data-part="dot">').replace('<circle cx="370" cy="22" r="3" fill="var(--page)"/></g>', '<circle cx="370" cy="22" r="3" fill="var(--page)"/></g>\n    <rect x="0" y="0" width="390" height="44" fill="var(--wash)"/>')]);
      C.ok('the compiler refuses a part that is other items in another drawing', /the same items in every drawing/.test(msg), msg); }
    { const msg = variantOf((m, s) => [m.replace(/"loop": \{[^\n]*\n/, '"loop": null,\n'), s]);
      C.ok('the compiler refuses a data-part with no loop to move it', /with no loop to move it/.test(msg), msg); }
    { const msg = variantOf((m, s) => [m, s.replace('<g data-part="dot"><circle cx="370" cy="22" r="3" fill="var(--wash)"/></g>', '<g data-part="dot"><g data-part="dot2"><circle cx="370" cy="22" r="3" fill="var(--wash)"/></g></g>')]);
      C.ok('the compiler refuses a data-part inside another', /is inside data-part="dot"/.test(msg), msg); }
    if (lpk) {
      const ov = attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, JSON.parse(JSON.stringify(lpk.pieces[0])))), after = home();
      C.ok('Home lays out with the LinkRow backgrounds looping', !ov.failed && !after.failed, JSON.stringify(ov.records.concat(after.records)));
      C.ok('only the LinkRows draw differently', sameItems(changed(base, after), linkNodes), changed(base, after).join(', '));
      const ln = nodesOf(after.value).filter(x => linkNodes.includes(x.n.key)).map(x => x.n);
      C.ok('each LinkRow loops; a row that does not stays as it is', ln.length > 0 && ln.every(n => HA.looping(n)) && nodesOf(after.value).filter(x => !linkNodes.includes(x.n.key)).every(x => !HA.looping(x.n)));
      const fr = n => ms => attempt(HW, 'test.loop', () => HA.frame(n, 'idle', ms)), dot = items => items.find(it => it[0] === 'rrect');
      C.ok('half way through the loop each row\'s dot is 1.6 times as big, about its centre, and fainter; at the end it is back as drawn', ln.every(n => { const a = fr(n)(0).value, h = fr(n)(800).value, e = fr(n)(1600).value, d0 = dot(a), dh = dot(h);
        return a && h && e && JSON.stringify(a) === JSON.stringify(n.items) && JSON.stringify(e) === JSON.stringify(n.items) && Math.abs(dh[3] - d0[3] * 1.6) < 1e-6 && Math.abs(dh[1] + dh[3] / 2 - d0[1] - d0[3] / 2) < 1e-6 && (dh[6] >>> 24) < (d0[6] >>> 24); }),
        JSON.stringify(ln.length ? [dot(fr(ln[0])(0).value), dot(fr(ln[0])(800).value)] : null));
      C.ok('every frame stays in its row', ln.every(n => { const b = n.art.find(a => a.slot === 'link.background').rect; return [0, 200, 400, 800, 1200, 1500].every(ms => fr(n)(ms).value.filter(it => it[0] === 'rrect' || it[0] === 'rect').every(it => it[1] >= b[0] - 1e-6 && it[2] >= b[1] - 1e-6 && it[1] + it[3] <= b[0] + b[2] + 1e-6 && it[2] + it[4] <= b[1] + b[3] + 1e-6)); }));
      /* Home's player, over a made-up clock and frames */
      const T = { t: 0, q: [], red: false, hid: false }, shim = () => { HW.matchMedia = () => ({ get matches() { return T.red; }, addEventListener() {}, removeEventListener() {} });
        HW.requestAnimationFrame = fn => { T.q.push(fn); return T.q.length; }; HW.cancelAnimationFrame = id => { T.q[id - 1] = null; }; HW.performance = { now: () => T.t }; HW.document.hidden = false; HW.document.removeEventListener = () => {}; },
        unshim = () => { delete HW.matchMedia; HW.requestAnimationFrame = f => setTimeout(f, 0); delete HW.cancelAnimationFrame; HW.performance = performance; delete HW.document.hidden; delete HW.document.removeEventListener; };
      /* 1.8.123: Home's scenes hold each looping row as a unit (JRViews.units, synced when painted): a frame is one patch of group
         poses per view (Patch.pose, op 0x2b), no item drawn again; a hover refills the unit's nodes and the loop plays on */
      const J0 = x => JSON.stringify(x), opsOf = b => { const u = new Uint32Array(b.buffer, b.byteOffset, b.byteLength >> 2), out = {}; for (let i = 2; i < u.length;) { const c = u[i] >>> 24; out[c] = (out[c] | 0) + 1; i += 1 + (u[i] & 0xffffff); } return out; };
      const JV = HW.JRViews, views = [...new Set(nodesOf(after.value).filter(x => ln.includes(x.n)).map(x => x.view))];
      const homeOf = L => { const h = Object.create(HW.Exp7Journal.Home.prototype), patched = [], draws = [0];
        Object.assign(h, { drawOrder: Object.keys(L.Ls), layouts: L.Ls, overlayNodes: [], focusKey: null, targets: [], r: { draw() { draws[0]++; } }, views: {} });
        Object.keys(L.Ls).forEach(k => { h.views[k] = { scene: { patch(p) { patched.push({ k, ops: opsOf(p instanceof Uint8Array ? p : p.bytes()) }); } } }; JV.units(h.views[k].scene).sync(L.Ls[k], true); });
        return { h, patched, draws }; };
      shim();
      { const { h, patched, draws } = homeOf(after.value);
        C.ok('painted, each view with looping rows poses them once at their still phase, in one patch of poses only', patched.length === views.length && patched.every(x => J0(Object.keys(x.ops)) === J0(['43']) && x.ops[43] === ln.filter(n => nodesOf(after.value).find(y => y.n === n).view === x.k).length),
          JSON.stringify(patched));
        patched.length = 0; h.loopPlay();
        C.ok('Home plays its looping rows when painted, and asks for a frame', !!h.loop && h.loop.playing() && patched.length === 0);
        T.t = 400; const q = T.q; T.q = []; q.forEach(f => f && f(T.t));
        C.ok('each animation frame sends one patch of group poses per view, one pose a row, draws no item again, then draws the canvas once',
          patched.length === views.length && patched.reduce((a, x) => a + x.ops[43], 0) === ln.length && patched.every(x => J0(Object.keys(x.ops)) === J0(['43'])) && draws[0] === 1 && T.q.length === 1,
          JSON.stringify([patched, ln.length, draws[0]]));
        const n0 = ln[0], k0 = nodesOf(after.value).find(x => x.n === n0).view, segs = JV.unitsOf(after.value.Ls[k0]).get(n0.id).ids.length; patched.length = 0; h.over = { n: n0 }; h.drawState(k0, n0);
        C.ok('a row the pointer moves over is drawn at once in its hover look: each node of its unit refilled, nothing re-made, and the loop plays on',
          patched.length === 1 && patched[0].ops[0x23] === segs && !patched[0].ops[0x21] && !patched[0].ops[0x20] && draws[0] === 2 && h.loop.playing(), JSON.stringify([patched, segs]));
        h.loop.stop(); C.ok('stopped, it asks for no more frames', !h.loop.playing()); }
      T.red = true; { const { h, patched, draws } = homeOf(after.value); patched.length = 0; h.loopPlay();
        C.ok('under reduced motion Home poses its looping rows once, still, and asks for no frames', !h.loop.playing() && patched.length === views.length && patched.every(x => J0(Object.keys(x.ops)) === J0(['43'])) && draws[0] === 1 && T.q.every(f => !f));
        h.loop.stop(); }
      unshim();
      /* 1.8.123 on a real scene (the jrender.wasm Core in the lean): the units load, each part group is posed as Exp7Art.unit says,
         a transform set on the looping node is folded into its parts' poses (the group table equals one built by setGroupPose
         from the composed map p -> N(s(p - o) + o + t)), a hover refill and a frame keep it, and a diff to Home with nothing
         looping removes every unit group and node */
      { const core = await JV.core(), G = s => Buffer.from(s.buf(1)).toString('hex'), approx = (a, b) => Math.abs(a - b) < 1e-6, gone = (s, g) => { try { s.groupOpacity(g); return false; } catch (e) { return true; } };
        for (const k of views) { const L = after.value.Ls[k], U = JV.unitsOf(L), s = core.createScene(L.W, L.VH, 1), ref = core.createScene(L.W, L.VH, 1);
          s.load(JV.fullDL(L, L.W, L.VH)); ref.load(JV.fullDL(L, L.W, L.VH)); const R = JV.units(s).sync(L, true);
          const parts = [...U.values()].flatMap(X => X.ids.map((d, i) => ({ X, d, i })).filter(z => z.d.group !== undefined));
          C.ok('view ' + k + ': its looping rows load as units on a real scene, every part group posed at the still phase', parts.length > 0 && R.size() === U.size && parts.every(z => approx(s.groupOpacity(z.d.group), z.X.u.at(0)[z.i].a)),
            JSON.stringify(parts.map(z => [s.groupOpacity(z.d.group), z.X.u.at(0)[z.i].a])));
          R.at(800); parts.forEach(z => { const q = z.X.u.at(800)[z.i]; ref.setGroupPose(z.d.group, [q.s, 0, 0, q.s], q.o, q.t, q.a); });
          C.ok('view ' + k + ': a frame 800 ms in poses every part as Exp7Art.unit says (group table equal to setGroupPose\'s)', G(s) === G(ref) && parts.some(z => z.X.u.at(800)[z.i].s !== 1));
          const X0 = parts[0].X, N = [1.25, 0, 0, 1.25, -3, 2]; s.patch(new HW.JRender.Patch().xform(X0.n.id, N));
          parts.filter(z => z.X === X0).forEach(z => { const q = z.X.u.at(800)[z.i], ox = (1 - q.s) * q.o[0] + q.t[0], oy = (1 - q.s) * q.o[1] + q.t[1];
            ref.setGroupPose(z.d.group, [N[0] * q.s, N[1] * q.s, N[2] * q.s, N[3] * q.s], [0, 0], [N[0] * ox + N[2] * oy + N[4], N[1] * ox + N[3] * oy + N[5]], q.a); });
          C.ok('view ' + k + ': a transform set on a looping row (a hover lift) is folded into its parts\' poses', G(s) === G(ref));
          R.at(1200); parts.forEach(z => { const q = z.X.u.at(1200)[z.i], Nz = z.X === X0 ? N : [1, 0, 0, 1, 0, 0], ox = (1 - q.s) * q.o[0] + q.t[0], oy = (1 - q.s) * q.o[1] + q.t[1];
            if (z.X === X0) ref.setGroupPose(z.d.group, [Nz[0] * q.s, Nz[1] * q.s, Nz[2] * q.s, Nz[3] * q.s], [0, 0], [Nz[0] * ox + Nz[2] * oy + Nz[4], Nz[1] * ox + Nz[3] * oy + Nz[5]], q.a); else ref.setGroupPose(z.d.group, [q.s, 0, 0, q.s], q.o, q.t, q.a); });
          C.ok('view ' + k + ': the next frame keeps the fold', G(s) === G(ref));
          let refill = ''; try { s.patch(JV.fillState(new HW.JRender.Patch(), L, X0.n, 'hover')); s.patch(JV.fillState(new HW.JRender.Patch(), L, X0.n, 'idle')); } catch (e) { refill = e.message; }
          C.ok('view ' + k + ': a hover refill and back is taken by the scene and leaves the poses as they were', !refill && G(s) === G(ref), refill);
          C.ok('view ' + k + ': the units are the ones Exp7Art draws', [...U.values()].every(X => HA.looping(X.n)));
          let dmsg = ''; const P0 = attempt(HW, 'test.clear', () => HA.clear('budget', 'home')), Lp = home().value.Ls[k];
          try { s.patch(JV.diff(L, Lp, Lp.W, Lp.VH).p); JV.units(s).sync(Lp, false); } catch (e) { dmsg = e.message; }
          C.ok('view ' + k + ': a diff to Home with nothing looping removes every unit group and node', !P0.failed && !dmsg && JV.units(s).size() === 0 && parts.every(z => gone(s, z.d.group)), dmsg);
          attempt(HW, 'test.swap', () => HA.override('budget', 'home', null, JSON.parse(JSON.stringify(lpk.pieces[0])))); } }
      HA.clear('budget', 'home');
      { const { h } = homeOf(home().value); h.loopPlay();
        C.ok('with nothing looping Home plays nothing, and needs no frames, clock or motion setting to do so', h.loop == null); }
      C.ok('clearing the looping piece gives Home its look back', changed(base, home()).length === 0);
    }
    HF.clear(); }

  /* 1.8.122: shared shapes (7.3). The <defs> holds shapes a drawing places with <use>; each use compiles to the shape's items
     placed there, so a pack with uses is the same plain items as one with the shapes written out, and nothing at runtime
     changes. The compiler refuses a use of nothing, of a gradient, a shape that uses itself, uses nested too deep, a fill on a
     use and a shared shape no drawing uses. */
  { const udir = path.join(HERE, 'fixtures', 'art-use'); let upk = null, out = null, umsg = '';
    try { upk = compilePack(udir); out = compilePack(path.join(HERE, 'fixtures', 'art-use-out')); } catch (e) { umsg = e.message; }
    C.ok('a test pack with shared shapes compiles, used three times in each drawing and once inside another', !!upk && upk.pieces[0].variants.plain.idle.length === 4, umsg);
    C.ok('it compiles to exactly the items of the same drawings with each shape written out where it is used', !!upk && !!out && JSON.stringify(upk.pieces[0].variants) === JSON.stringify(out.pieces[0].variants));
    if (upk) { const r = attempt(W, 'test.art', () => A.check(upk.pieces[0])); C.ok('the piece passes the validator', !r.failed, JSON.stringify(r.records)); }
    const svgOf = fs.readFileSync(path.join(udir, 'LinkRow', 'link.background.svg'), 'utf8');
    const refuse = (name, edit, re) => { const d = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-art-use-')); fs.mkdirSync(path.join(d, 'LinkRow'));
      fs.copyFileSync(path.join(udir, 'manifest.json'), path.join(d, 'manifest.json')); fs.writeFileSync(path.join(d, 'LinkRow', 'link.background.svg'), edit(svgOf)); let msg = '';
      try { compilePack(d); } catch (x) { msg = x.message; } C.ok('the compiler refuses ' + name, re.test(msg), msg || 'it compiled'); };
    refuse('a use of a shape that is not in <defs>', s => s.replace('<use href="#dots" x="340" y="22"/>', '<use href="#rings" x="340" y="22"/>'), /names no shared shape/);
    refuse('a use of a gradient', s => s.replace('<use href="#dots" x="340" y="22"/>', '<use href="#fade" x="340" y="22"/>'), /#fade is a gradient/);
    refuse('a shape that uses itself', s => s.replace('<g id="dot"><circle cx="0" cy="0" r="3" fill="url(#fade)"/></g>', '<g id="dot"><circle cx="0" cy="0" r="3" fill="url(#fade)"/><use href="#dots"/></g>'), /uses itself \(dots > dot > dots\)/);
    refuse('uses nested more than 8 deep', s => s.replace('<g id="dots">', [1, 2, 3, 4, 5, 6, 7, 8].map(i => '<g id="n' + i + '"><use href="#' + (i === 8 ? 'dots' : 'n' + (i + 1)) + '"/></g>').join('') + '<g id="dots">').replace('<use href="#dots" x="340" y="22"/>', '<use href="#n1" x="340" y="22"/>').replace('<use href="#dots" transform="translate(340 22)"/>', '<use href="#n1" transform="translate(340 22)"/>'), /more than 8 deep/);
    refuse('a fill on a use', s => s.replace('<use href="#dots" x="340" y="22"/>', '<use href="#dots" x="340" y="22" fill="#000000"/>'), /not on <use>/);
    refuse('xlink:href', s => s.replace('<use href="#dots" x="340" y="22"/>', '<use xlink:href="#dots" x="340" y="22"/>'), /\(write href\)/);
    refuse('a shared shape no drawing uses', s => s.replace('</defs>', '<rect id="spare" x="0" y="0" width="2" height="2" fill="var(--page)"/></defs>'), /shared shape #spare is used by no drawing/);
    refuse('two things in <defs> with one id', s => s.replace('<g id="dot">', '<rect id="fade" x="0" y="0" width="2" height="2" fill="var(--page)"/><g id="dot">'), /two things in <defs> with the id fade/);
    HF.clear(); }

  /* nothing changes on screen: draw-list bytes and hover against the previous release */
  const prev = prevPath(), loadPrev = () => loadLean(prev, { patch: exposeEntries });
  C.info('previous release lean', prev);
  let hoverNodes = 0;
  /* 1.8.99: Add pay with no gross pay entered shows no take-home pay (it was 0.00): an amount that is not a number shows nothing */
  const CHANGED = { 'add pay': ['screen:pay-entry:net:value gone'], 'add pay, date picker open': ['screen:pay-entry:net:value gone'] };
  const compare = (tag, PW, a, NW, b, allow) => {
    if (!C.ok(tag + ': both releases lay out', !a.failed && !b.failed, JSON.stringify(a.records.concat(b.records)))) return;
    C.ok(tag + ': the same view positions and heights', JSON.stringify([a.value.positions, a.value.H]) === JSON.stringify([b.value.positions, b.value.H]));
    const da = dlOf(PW, a.value), db = dlOf(NW, b.value), bad = Object.keys(da).filter(k => da[k] !== db[k]);
    if (allow && allow.length && bad.length) {
      /* a change made on purpose: only the named nodes may draw differently, every other node draws as before */
      const byKey = (L, W) => new Map(nodesOf(L).map(x => [x.n.key, nodeBytes(W, x.n, x.n.items)])), ma = byKey(a.value, PW), mb = byKey(b.value, NW), diff = [];
      ma.forEach((v, k) => { if (!mb.has(k)) diff.push(k + ' gone'); else if (mb.get(k) !== v) diff.push(k); });
      mb.forEach((v, k) => { if (!ma.has(k)) diff.push(k + ' new'); });
      C.ok(tag + ': only ' + allow.join(', ') + ' differs, on purpose; every other node encodes to the same bytes', diff.length > 0 && diff.every(k => allow.includes(k)), diff.join(', '));
    } else C.ok(tag + ': every view encodes to the same draw-list bytes', bad.length === 0 && Object.keys(da).length === Object.keys(db).length, bad.join(', '));
    const na = nodesOf(a.value), nb = nodesOf(b.value), wrong = [];
    na.forEach((x, i) => { const o = x.n, n = nb[i] && nb[i].n; if (!n) return;
      /* 1.8.79 gave a selected cell or row (already wash) a wash hover, which drew nothing new; its art has no hover drawing */
      const hovered = o.hov != null && o.hov !== o.base;
      const nh = n.looks && n.looks.hover ? n.looks.hover : null; /* 1.8.91: a node's hover is its look (n.looks.hover) */
      if (hovered !== !!nh) { wrong.push(o.key + (hovered ? ' lost its hover' : ' gained a hover')); return; }
      if (!hovered) return; hoverNodes++;
      if (nodeBytes(PW, o, oldHover(o)) !== nodeBytes(NW, n, nh)) wrong.push(o.key + ' hovers differently'); });
    C.ok(tag + ': every node hovers as before, drawn from its art', wrong.length === 0, wrong.slice(0, 4).join('; '));
  };
  for (const variant of ['ordinary', 'stress']) for (const state of HOME_STATES) {
    const a = await homeCase(loadPrev, variant, state), b = await homeCase(load, variant, state);
    for (const width of WIDTHS) compare('Home ' + variant + ' / ' + state.name + ' / ' + width, a.W,
      attempt(a.W, 'test.home', () => a.W.Exp7Journal.homeLayout(homeInput(a.W, a.A, a.M, width))), b.W,
      attempt(b.W, 'test.home', () => b.W.Exp7Journal.homeLayout(homeInput(b.W, b.A, b.M, width))));
  }
  /* 1.8.181: the monthly screen's rows come from Budget.Monthly, which keeps the boards' order on one day where the JavaScript
   * sorted them by name (the language can't order text). tests/layer-screens-data.mjs checks that order and that the rows are
   * the same; here the new release's rows are put back in the old order so the drawing itself is held to the same bytes. */
  const byDate = (a, b) => { if (a.date !== b.date) { if (!a.date) return 1; if (!b.date) return -1; return a.date.localeCompare(b.date); } return a.name.localeCompare(b.name); };
  const loadNameOrder = async () => { const W = await load(), S = W.Exp7Screens, f = S.facts;
    /* Exp7Screens is frozen: the window gets a copy whose facts sorts the monthly groups' rows */
    W.Exp7Screens = Object.freeze(Object.assign({}, S, { facts(app, file, route) { const r = f.apply(S, arguments);
      if (route !== 'monthly' || !r || !Array.isArray(r.groups)) return r;
      return Object.assign({}, r, { groups: r.groups.map(g => Object.assign({}, g, { rows: g.rows.slice().sort(byDate) })) }); } }));
    if (W.Exp7Screens === S) throw new Error('the window kept its Exp7Screens');
    return W; };
  for (const c of SCREEN_CASES) {
    const a = await screenCase(loadPrev, 'ordinary', c), b = await screenCase(c.route === 'monthly' ? loadNameOrder : load, 'ordinary', c);
    for (const width of [320, 390, 1024]) compare(c.name + ' / ' + width, a.W, attempt(a.W, 'test.screen', () => screenLayoutOf(a.W, a.A, a.M, c.route, width)), b.W,
      attempt(b.W, 'test.screen', () => screenLayoutOf(b.W, b.A, b.M, c.route, width)), CHANGED[c.name]);
  }
  C.info('hovering nodes compared', hoverNodes);
  return C;
}
