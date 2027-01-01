/* Layer 3, rollback (docs/design-system.md 9.1, phase 2): every action is a failure context. On Home and on every screen
 * case, each tap is made twice: once with the layout forced to fail, once without. Forced, the action fails, its fail logic
 * runs (Home.lastFailure is FORCED), nothing is repainted, and every piece of state it may change (route, open field,
 * window.__budgetUi, the plan session) is byte-equal to before. Unforced, it succeeds; an action that repaints when it
 * succeeds must have failed when forced. Taps that reach past the screen (saving, the month popup) are counted and
 * skipped; a text field's tap opens its LiveField and is made like any other (1.8.89). */
import { Checks } from './lib/check.mjs';
import { SCREEN_CASES } from './fixtures/screens.mjs';
import { homeOn, tapsOf, stateOf, reachesPast } from './lib/home.mjs';

export const HOME_CASE = { name: 'home', route: 'home', day: '2026-11-14', ui: {} };
const LAYOUTS = ['budget.home.layout', 'budget.screen.layout'];

/* make one tap; awaits the async handler so a throw surfaces */
export async function tap(h, t) { let r = h.act(t.act, 'tap', t.node); if (r && typeof r.then === 'function') r = await r; return r; }

export async function layer3(load) {
  const C = Checks(3); let skipped = 0, made = 0;
  for (const c of [HOME_CASE].concat(SCREEN_CASES)) {
    const { W, h, first } = await homeOn(load, 'ordinary', c, 390), F = W.Exp7Fail;
    if (!C.ok(c.name + ': opens', first === true && h.painted, JSON.stringify(F.records()))) continue;
    const seen = new Set(), taps = tapsOf(h).filter(t => { if (seen.has(t.act)) return false; seen.add(t.act); return true; });
    for (const t of taps) {
      if (reachesPast(h.route, t.act)) { skipped++; continue; }
      made++;
      const tag = c.name + ': ' + t.act, snap = h.snapshot(), before = stateOf(W, h), built = h.built, paints = h.paints;
      h.lastFailure = null; F.clear(); LAYOUTS.forEach(n => F.force(n));
      let forced, fe = null; try { forced = await tap(h, t); } catch (e) { fe = e; } F.unforce();
      C.ok(tag + ': forced, it throws nothing', !fe, fe && fe.stack);
      C.ok(tag + ': forced, the state is as before', stateOf(W, h) === before, stateOf(W, h).slice(0, 300) + ' vs ' + before.slice(0, 300));
      C.ok(tag + ': forced, nothing is repainted', h.built === built && h.paints === paints);
      if (forced === F.FAIL) C.ok(tag + ': forced, its fail logic ran', h.lastFailure && h.lastFailure.code === 'FORCED' && F.records().some(x => x.code === 'FORCED'), JSON.stringify(h.lastFailure));
      F.clear();
      let done, de = null; try { done = await tap(h, t); } catch (e) { de = e; }
      C.ok(tag + ': unforced, it succeeds', done !== F.FAIL && !de, de ? de.stack : JSON.stringify(F.records()));
      if (h.paints > paints) C.ok(tag + ': an action that repaints fails as a whole when its layout fails', forced === F.FAIL);
      h.restore(snap); h.dateTarget = snap.dateTarget; if (h.render() !== true) C.ok(c.name + ': reopens after ' + t.act, false);
    }
  }
  /* 1.8.102: Dismiss under Home's open date picker closes it, and does nothing when it is closed */
  { const { W, h } = await homeOn(load, 'ordinary', Object.assign({}, HOME_CASE, { ui: { pick: '2026-11' } }), 390), paints = h.paints;
    const dm = tapsOf(h).find(t => t.act === 'budget:date');
    C.ok('home: the open date picker has Dismiss', !!dm);
    if (dm) { const r = await tap(h, dm);
      C.ok('home: Dismiss closes the date picker and repaints', r !== W.Exp7Fail.FAIL && W.__budgetUi.pick === '' && h.paints === paints + 1, JSON.stringify(W.__budgetUi.pick));
      C.ok('home: with the picker closed there is no Dismiss', !tapsOf(h).some(t => t.act === 'budget:date'));
      const p2 = h.paints; await h.act('budget:date');
      C.ok('home: Dismiss with the picker closed changes nothing', h.paints === p2 && W.__budgetUi.pick === ''); } }
  C.info('taps made twice', made); C.info('taps skipped (save, the month popup)', skipped);
  return C;
}
