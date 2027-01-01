/* The universal Calendar, Board and Plan views (design system phase 4): every view state the tests lay out.
 * For each fixture variant, in Budget's look (a Budget atlas) and in the stock Exp7 look (the same atlas without its budget
 * mark), every component of the atlas is built by views-host's buildModel, then each tap the view offers is made once on a
 * fresh copy (the host's own action handlers, with no DOM), and the taps a form or a selection offers after that are made
 * once more. A state is { key, model() }: model() rebuilds the view model from scratch, so a state never sees another's
 * changes. Made-up data only (docs/design-system.md 9.2). */
import { fixtureAtlas } from './budget.mjs';

export const VIEW_WIDTHS = [320, 390, 1024];
export const LOOKS = ['budget', 'stock'];

function fresh(W, variant, look, comp) {
  const A = fixtureAtlas(W, variant);
  if (look === 'stock') { A.meta = Object.assign({}, A.meta); delete A.meta.budget; }
  /* 1.8.102: the Budget app holds its screen state (window.__budgetUi) before any view of its opens, and Budget's own view
   * code reads it with no default. A view state opens on the Calendar tab with no month or day chosen (today's month). */
  W.__budgetUi = { tab: 'cal', boardTab: 'expense', pick: '' };
  const S = { s: A };
  const V = { id: 'v-' + comp, root: ['comp:' + comp], atlasW: A, open: {}, n: 0, sess: S, queue: () => Promise.resolve(), view: {}, clicks: 0, cb: null };
  V.plan = comp === 'reqs';
  return { A, S, V };
}
/* the model the platform shows for a view (views-host buildModel gives a Budget atlas the journal's look itself) */
export function modelOf(W, look, V, S) { return W.buildModel(V, S); }
/* one tap, as the host's onact routes it (views-host setView), without the DOM */
async function tap(W, V, n) {
  const vm = n.vm;
  if (vm.t === 'day') { W.hostDayClick(V, vm.day, {}); return; }
  const a = vm.act || ''; if (!a) return;
  if (a.startsWith('budget:') || a.startsWith('plat:')) throw new Error('chrome tap');
  if (W.BudgetFlows && W.BudgetFlows.handles(a)) { W.BudgetFlows.act(V, a); return; }
  if (a === 'act:new') { V.form = { kind: 'newitem', name: '', jreq: '', reqOpen: false, usesIds: {} }; V.formFocus = 'name'; return; }
  if (a === 'reqrow') { V.sel = vm.item; return; }
  if (a.startsWith('cal:')) W.hostCalAct(V, a);
  else if (/^(use|res|alt|brd):/.test(a)) W.hostBoardAct(V, a);
  else if (/^(form|pick):/.test(a)) W.hostFormAct(V, a);
  else await W.planAct(V, a);
}
const tapsOf = L => L.nodes.filter(n => n.vm && (n.flags & 1) && (n.vm.act || n.vm.t === 'day'));
const tapKey = n => n.vm.t === 'day' ? 'day:' + n.vm.day : n.vm.act;

/* every state: [{ key, variant, look, comp, taps, model }] (a state is replayed from its taps on a fresh atlas) */
export async function viewStates(W, variants) {
  const out = [], layout = m => W.Exp7VM.layout(m, 390);
  async function replay(variant, look, comp, taps) {
    const f = fresh(W, variant, look, comp);
    for (const k of taps) { const L = layout(modelOf(W, look, f.V, f.S)), n = tapsOf(L).find(q => tapKey(q) === k); if (!n) return null; await tap(W, f.V, n); }
    return f;
  }
  for (const variant of variants) for (const look of LOOKS) {
    const comps = Object.keys(fixtureAtlas(W, variant).components);
    for (const comp of comps) {
      const seen = new Set();
      const add = async taps => { let f; try { f = await replay(variant, look, comp, taps); } catch (e) { return null; } if (!f) return null;
        let L; try { L = layout(modelOf(W, look, f.V, f.S)); } catch (e) { return null; }
        const sig = JSON.stringify(L.nodes.map(n => [n.key, n.items])); if (seen.has(sig)) return null; seen.add(sig);
        const key = [variant, look, comp].concat(taps).join(' > ');
        out.push({ key, variant, look, comp, taps, model: async () => { const g = await replay(variant, look, comp, taps); return modelOf(W, look, g.V, g.S); } });
        return L; };
      const L0 = await add([]); if (!L0) continue;
      const first = [...new Set(tapsOf(L0).map(tapKey))];
      for (const k of first) { const L1 = await add([k]); if (!L1) continue;
        if (!/^(cal:openday|act:new|cal:add|alt:add|res:add|day:)/.test(k)) continue;
        const second = [...new Set(tapsOf(L1).map(tapKey))].filter(k2 => first.indexOf(k2) < 0).slice(0, 12);
        for (const k2 of second) await add([k, k2]); }
    }
  }
  return out;
}
