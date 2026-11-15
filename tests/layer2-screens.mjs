/* Layer 2, bounds, for Budget's other screens (design system phase 2): every screen case of fixtures/screens.mjs, laid out
 * by screenModel and screenLayout at every width, gets the same checks as Home (checkLayout in layer2-bounds.mjs) and
 * must lay out the same twice. Every route has a case; an unknown route, a missing font or a forced failure records why
 * and draws nothing. */
import { Checks, attempt } from './lib/check.mjs';
import { VARIANTS, WIDTHS } from './fixtures/budget.mjs';
import { SCREEN_CASES, screenCase, screenLayoutOf, screenCtx } from './fixtures/screens.mjs';
import { checkLayout, fingerprint } from './layer2-bounds.mjs';

/* every route screenModel builds (the screens the spec's phase 2 lists) */
export const SCREEN_ROUTES = ['schedule', 'monthly', 'cash-list', 'day-actions', 'add-item-choose', 'cash-entry', 'pay-entry', 'debt-entry', 'add-item-form',
  'schedule-editor', 'day-record', 'add-alt-list', 'add-alt-category', 'add-alt-form', 'add-req-form', 'plan-c', 'plan-switch-after'];

export async function layer2screens(load) {
  const C = Checks('2 screens'), have = new Set(SCREEN_CASES.map(c => c.route));
  SCREEN_ROUTES.forEach(r => C.ok('route ' + r + ' has a screen case', have.has(r)));
  for (const variant of VARIANTS) for (const c of SCREEN_CASES) {
    const { W, A, M } = await screenCase(load, variant, c), T = W.Exp7Tokens.BUDGET_JOURNAL;
    for (const width of WIDTHS) {
      const tag = variant + ' / ' + c.name + ' / ' + width, run = () => attempt(W, 'test.screen', () => screenLayoutOf(W, A, M, c.route, width));
      const r = run();
      if (!C.ok(tag + ': lays out with no failure', !r.failed && r.records.length === 0, JSON.stringify(r.records))) continue;
      C.ok(tag + ': one view, the screen', Object.keys(r.value.positions).join() === 'screen');
      checkLayout(C, tag, r.value, width, T);
      const again = run(); C.ok(tag + ': lays out the same twice', !again.failed && fingerprint(again.value) === fingerprint(r.value));
    }
    if (variant === 'ordinary' && c.route === 'pay-entry' && c.ui.picking === 'date') {
      const J = W.Exp7Journal, F = W.Exp7Fail;
      F.force('test.screen'); const f = attempt(W, 'test.screen', () => screenLayoutOf(W, A, M, c.route, 390)); F.unforce();
      C.ok('a forced failure in a screen\'s layout returns nothing and is recorded', f.failed && f.value === null && f.records.some(x => x.code === 'FORCED'));
      ['plan', 'day-comparison', 'no-such-screen'].forEach(route => { const u = attempt(W, 'test.screen', () => J.screenModel(route, screenCtx(W, A, M, route)));
        /* 1.8.88: a route Budget's definition does not have fails before any screen is built (APP_INVALID, layer app) */
        C.ok('route ' + route + ' has no screen and fails with APP_INVALID, as it is not one of Budget\'s routes', u.failed && u.records.some(x => x.code === 'APP_INVALID'), JSON.stringify(u.records)); });
      const m = J.screenModel(c.route, screenCtx(W, A, M, c.route));
      const nofont = attempt(W, 'test.screen', () => J.screenLayout({ hostW: 390, core: W.JRViews.__core(), fonts: [-1, -1], model: m }));
      C.ok('a screen without its font fails with FONT_MISSING', nofont.failed && nofont.records.some(x => x.code === 'FONT_MISSING'), JSON.stringify(nofont.records));
    }
  }
  return C;
}
