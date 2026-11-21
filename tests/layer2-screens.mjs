/* Layer 2, bounds, for Budget's other screens (design system phase 2): every screen case of fixtures/screens.mjs, laid out
 * by screenModel and screenLayout at every width, gets the same checks as Home (checkLayout in layer2-bounds.mjs) and
 * must lay out the same twice. Every route has a case; an unknown route, a missing font or a forced failure records why
 * and draws nothing. Every text field of every screen is also laid out open for typing (1.8.89): its LiveField covers its
 * target, on top, and the typed text's style is Budget's tokens. */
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
      C.ok(tag + ': no field is being typed in, no LiveField', r.value.live === null);
      /* 1.8.89: every text field of the screen, opened for typing, lays out with its LiveField over its target, drawn after
         every other piece of the screen and before nothing else, the typed text styled from Budget's tokens */
      const fields = [...new Set(r.value.Ls.screen.nodes.filter(n => n.hit && n.vm && /^(field:|ded:value:|ded:name:)/.test(n.vm.act) && n.vm.act !== 'field:preferred').map(n => n.vm.act))];
      for (const act of fields) { const lt = tag + ' / typing in ' + act, o = attempt(W, 'test.screen', () => screenLayoutOf(W, A, M, c.route, width, act));
        if (!C.ok(lt + ': lays out with no failure', !o.failed && o.records.length === 0, JSON.stringify(o.records))) continue;
        const L = o.value.Ls.screen, at = L.nodes.find(n => n.hit && n.vm && n.vm.act === act), box = L.nodes.find(n => n.live);
        C.ok(lt + ': its LiveField covers the tapped target', !!at && !!box && JSON.stringify(box.live) === JSON.stringify(at.hit) && JSON.stringify(o.value.live.box) === JSON.stringify(at.hit));
        C.ok(lt + ': its LiveField is drawn on top', L.nodes.indexOf(box) === L.nodes.length - 1);
        const st = o.value.live.style, J = W.JRender;
        C.ok(lt + ': the typed text is Budget\'s body type, ink and selection, the box its art', st.size === T.body && st.pad === T.fieldPad && st.color === J.hex(T.ink) &&
          st.caretColor === J.hex(T.ink) && st.placeholderColor === J.hex(T.captionInk) && st.selColor === J.hex(T.selection) && st.font === W.Exp7Journal.fonts()[0] &&
          st.bg === J.rgba(0, 0, 0, 0) && st.border === st.bg && st.focusBorder === st.bg && st.radius === 0);
        checkLayout(C, lt, o.value, width, T); }
      if (fields.length) { const off = attempt(W, 'test.screen', () => screenLayoutOf(W, A, M, c.route, width, 'field:not-on-this-screen'));
        C.ok(tag + ': an open field the screen does not have fails with DATA_MISSING', off.failed && off.records.some(x => x.code === 'DATA_MISSING')); }
    }
    if (variant === 'ordinary' && c.route === 'pay-entry' && c.ui.picking === 'date') {
      const J = W.Exp7Journal, F = W.Exp7Fail;
      F.force('test.screen'); const f = attempt(W, 'test.screen', () => screenLayoutOf(W, A, M, c.route, 390)); F.unforce();
      C.ok('a forced failure in a screen\'s layout returns nothing and is recorded', f.failed && f.value === null && f.records.some(x => x.code === 'FORCED'));
      ['plan', 'day-comparison', 'no-such-screen'].forEach(route => { const u = attempt(W, 'test.screen', () => J.screenModel(route, screenCtx(W, A, M, route)));
        /* 1.8.88: a route Budget's definition does not have fails before any screen is built (APP_INVALID, layer app) */
        C.ok('route ' + route + ' has no screen and fails with APP_INVALID, as it is not one of Budget\'s routes', u.failed && u.records.some(x => x.code === 'APP_INVALID'), JSON.stringify(u.records)); });
      const m = J.screenModel(c.route, screenCtx(W, A, M, c.route));
      const nofont = attempt(W, 'test.screen', () => J.screenLayout({ hostW: 390, core: W.JRViews.__core(), fonts: [-1, -1], model: m, live: '' }));
      const nolive = attempt(W, 'test.screen', () => J.screenLayout({ hostW: 390, core: W.JRViews.__core(), fonts: J.fonts(), model: m }));
      C.ok('a screen laid out without saying which field is open (live) fails with DATA_MISSING', nolive.failed && nolive.records.some(x => x.code === 'DATA_MISSING'), JSON.stringify(nolive.records));
      C.ok('a screen without its font fails with FONT_MISSING', nofont.failed && nofont.records.some(x => x.code === 'FONT_MISSING'), JSON.stringify(nofont.records));
      /* 1.8.99: with no gross pay entered there is no take-home pay to show, so it shows nothing (it was 0.00) */
      const net = (m.parts || []).find(p => p && p.key === 'net');
      C.ok('Add pay with no gross pay shows no take-home pay, not 0.00', !!net && net.right === '', JSON.stringify(net));
      /* 1.8.99: what a save asked for shows under the form's title, on that form only */
      const ac = screenCtx(W, A, M, c.route); ac.ui = Object.assign({}, ac.ui, { ask: { route: c.route, text: 'Enter an amount of 0 or more.' } });
      const am = J.screenModel(c.route, ac), ti = am.parts.findIndex(p => p && p.c === 'Title'), askPart = am.parts[ti + 1];
      C.ok('a save\'s ask shows as a note right under the form\'s title', !!askPart && askPart.c === 'Note' && askPart.key === 'ask' && askPart.text === 'Enter an amount of 0 or more.', JSON.stringify(askPart));
      const oc = screenCtx(W, A, M, c.route); oc.ui = Object.assign({}, oc.ui, { ask: { route: 'cash-entry', text: 'Enter a name.' } });
      C.ok('an ask from another form does not show here', !J.screenModel(c.route, oc).parts.some(p => p && p.key === 'ask'));
      const lay = attempt(W, 'test.screen', () => J.screenLayout({ hostW: 390, core: W.JRViews.__core(), fonts: J.fonts(), model: am, live: '' }));
      C.ok('the form with its ask lays out', !lay.failed, JSON.stringify(lay.records));
    }
  }
  return C;
}
