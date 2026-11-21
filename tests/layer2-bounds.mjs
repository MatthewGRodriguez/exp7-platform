/* Layer 2, bounds (docs/design-system.md 9.1): every Budget Home fixture, laid out at every width, with no GPU.
 * For each: no failure records; views don't overlap and fit in the page; component rects in a view either nest or don't
 * touch; every node a component drew stays inside it; every hit is at least the target size; every text stays inside its
 * box and the column; the narrow layout is the phone column and the wide one a centred single column; layout is
 * deterministic. */
import { Checks, attempt } from './lib/check.mjs';
import { VARIANTS, HOME_STATES, WIDTHS, homeCase, homeInput } from './fixtures/budget.mjs';

const EPS = 0.02;
const inside = (a, b) => a[0] >= b[0] - EPS && a[1] >= b[1] - EPS && a[0] + a[2] <= b[0] + b[2] + EPS && a[1] + a[3] <= b[1] + b[3] + EPS;
const overlap = (a, b) => a[0] < b[0] + b[2] - EPS && b[0] < a[0] + a[2] - EPS && a[1] < b[1] + b[3] - EPS && b[1] < a[1] + a[3] - EPS;
const show = r => '[' + r.map(v => Math.round(v * 100) / 100).join(',') + ']';
/* what the layout drew, for the determinism check */
export const fingerprint = L => JSON.stringify([L.H, L.colW, L.padX, L.positions, Object.keys(L.Ls).map(k => L.Ls[k].nodes.map(n => [n.id, n.items, n.hit, n.vm && n.vm.act]))]);

/* the layer-2 checks on one laid-out page: Home's views or one of Budget's other screens (phase 2) */
export function checkLayout(C, tag, L, width, T) {
  const pos = L.positions, keys = Object.keys(pos), table = L.table;
  /* the column */
  if (width <= T.phoneMax) C.ok(tag + ': the phone column is the screen width', L.colW === width && L.padX === 0, 'colW ' + L.colW);
  else C.ok(tag + ': one centred column between columnMin and columnMax', L.colW >= T.columnMin && L.colW <= T.columnMax && Math.abs(L.padX * 2 + L.colW - width) <= 1, 'colW ' + L.colW + ' padX ' + L.padX);
  /* views */
  const page = [0, 0, width, L.H], blocks = keys.filter(k => k !== 'page');
  keys.forEach(k => C.ok(tag + ': view ' + k + ' is inside the page', inside(pos[k], page), show(pos[k]) + ' in ' + show(page)));
  if (pos.page) C.ok(tag + ': the page view is the page height or less', pos.page[3] <= L.H + EPS);
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++)
    C.ok(tag + ': views ' + blocks[i] + ' and ' + blocks[j] + ' do not overlap', !overlap(pos[blocks[i]], pos[blocks[j]]), show(pos[blocks[i]]) + ' ' + show(pos[blocks[j]]));
  /* components: nest or stay apart; their nodes stay inside them */
  const byView = {}; table.ids().forEach(id => { const e = table.rects.get(id); (byView[e.view] = byView[e.view] || []).push({ id, e }); });
  const nodeById = {}; keys.forEach(k => L.Ls[k].nodes.forEach(n => { nodeById[n.id] = { n, k }; }));
  let pairs = 0, partial = [];
  Object.values(byView).forEach(list => { const comps = list.filter(c => !c.e.bounds || c.e.rect[3] < L.H - EPS || c.e.rect[2] !== L.colW || c.e.rect[1] !== 0);
    for (let i = 0; i < comps.length; i++) for (let j = i + 1; j < comps.length; j++) { const a = comps[i].e.rect, b = comps[j].e.rect; pairs++;
      if (overlap(a, b) && !inside(a, b) && !inside(b, a)) partial.push(show(a) + ' x ' + show(b)); } });
  C.ok(tag + ': component rects nest or stay apart (' + pairs + ' pairs)', partial.length === 0, partial.slice(0, 4).join('; '));
  let outside = [], small = [];
  table.ids().forEach(id => { const e = table.rects.get(id); e.kids.forEach(kid => { const hit = nodeById[kid]; if (!hit || !hit.n.hit) return;
    const k = hit.k, h = hit.n.hit, abs = [h[0] + pos[k][0], h[1] + pos[k][1], h[2], h[3]];
    if (!inside(abs, e.rect)) outside.push(hit.n.key + ' ' + show(abs) + ' outside ' + show(e.rect)); }); });
  keys.forEach(k => L.Ls[k].nodes.forEach(n => { if (n.hit && (n.hit[2] < T.target - EPS || n.hit[3] < T.target - EPS)) small.push(n.key + ' ' + show(n.hit)); }));
  C.ok(tag + ': every tap target stays inside its component', outside.length === 0, outside.slice(0, 4).join('; '));
  C.ok(tag + ': every tap target is at least ' + T.target + ' px', small.length === 0, small.slice(0, 4).join('; '));
  /* text */
  let loose = [], wide = [], low = [];
  keys.forEach(k => { const Lk = L.Ls[k]; Lk.texts.forEach(t => { const b = t.box;
    if (t.x < b[0] - EPS || t.x + t.width > b[0] + b[2] + EPS) loose.push(k + ' ' + JSON.stringify(t.text) + ' ' + show([t.x, t.width]) + ' box ' + show(b));
    if (b[0] < -EPS || b[0] + b[2] > L.colW + EPS) wide.push(k + ' ' + JSON.stringify(t.text) + ' box ' + show(b));
    if (t.top < -EPS || t.bottom > Lk.H + EPS) low.push(k + ' ' + JSON.stringify(t.text) + ' ' + show([t.top, t.bottom]) + ' view H ' + Lk.H); }); });
  C.ok(tag + ': every text stays inside its box', loose.length === 0, loose.slice(0, 4).join('; '));
  C.ok(tag + ': every text box stays inside the column', wide.length === 0, wide.slice(0, 4).join('; '));
  C.ok(tag + ': every text stays inside its view', low.length === 0, low.slice(0, 4).join('; '));
}
export async function layer2(load) {
  const C = Checks(2);
  for (const variant of VARIANTS) for (const state of HOME_STATES) {
    const { W, A, M } = await homeCase(load, variant, state), T = W.Exp7Tokens.BUDGET_JOURNAL, J = W.Exp7Journal;
    for (const width of WIDTHS) {
      const tag = variant + ' / ' + state.name + ' / ' + width;
      const run = () => attempt(W, 'test.home', () => J.homeLayout(homeInput(W, A, M, width)));
      const r = run();
      if (!C.ok(tag + ': lays out with no failure', !r.failed && r.records.length === 0, JSON.stringify(r.records))) continue;
      checkLayout(C, tag, r.value, width, T);
      /* determinism */
      const again = run(); C.ok(tag + ': lays out the same twice', !again.failed && fingerprint(again.value) === fingerprint(r.value));
    }
    /* fault injection: a forced failure in Home's layout leaves nothing drawn and records the failure (spec 8.3) */
    if (variant === 'ordinary' && state.name === 'today') {
      W.Exp7Fail.force('test.home'); const f = attempt(W, 'test.home', () => J.homeLayout(homeInput(W, A, M, 390))); W.Exp7Fail.unforce();
      C.ok('a forced failure in Home\'s layout returns nothing and is recorded', f.failed && f.value === null && f.records.some(x => x.code === 'FORCED'));
      const before = attempt(W, 'test.home', () => J.homeLayout(Object.assign(homeInput(W, A, M, 390), { entries: undefined })));
      C.ok('Home with its entries missing fails with DATA_MISSING', before.failed && before.records.some(x => x.code === 'DATA_MISSING'), JSON.stringify(before.records));
      const nofont = attempt(W, 'test.home', () => J.homeLayout(Object.assign(homeInput(W, A, M, 390), { fonts: [-1, -1] })));
      C.ok('Home without its font fails with FONT_MISSING', nofont.failed && nofont.records.some(x => x.code === 'FONT_MISSING'), JSON.stringify(nofont.records));
      /* 1.8.100: a Budget without meta.riskHT has no day risk; Home leaves out the legend and lays out */
      const norisk = attempt(W, 'test.home', () => J.homeLayout(Object.assign(homeInput(W, A, M, 390), { risk: {} })));
      const said = L => Object.keys(L.Ls).flatMap(k => L.Ls[k].texts.map(t => t.text)).join(' | ');
      C.ok('Home with no day risk lays out with no legend and no reason', !norisk.failed && norisk.records.length === 0 && !/Green: a surprise|unexpected cost/.test(said(norisk.value)), JSON.stringify(norisk.records));
      if (!norisk.failed) checkLayout(C, 'ordinary / today / 390 / no day risk', norisk.value, 390, T);
      const withRisk = attempt(W, 'test.home', () => J.homeLayout(homeInput(W, A, M, 390)));
      C.ok('Home with day risk still has its legend', !withRisk.failed && /Green: a surprise/.test(said(withRisk.value)));
    }
  }
  return C;
}
