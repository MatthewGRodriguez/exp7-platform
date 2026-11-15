/* Layer 5, journeys (docs/design-system.md 9.1, phase 2): a person's way through Budget, one tap at a time, on a Home with
 * no DOM (lib/home.mjs). Each tap must be on the screen that is showing; it must succeed, land on the expected route and
 * leave the draft as expected; and every screen on the way passes the layer-2 checks. Run at phone and wide widths on the
 * ordinary and stress fixtures. */
import { Checks } from './lib/check.mjs';
import { SCREEN_CASES } from './fixtures/screens.mjs';
import { homeOn, tapsOf } from './lib/home.mjs';
import { checkLayout } from './layer2-bounds.mjs';
import { HOME_CASE, tap } from './layer3-rollback.mjs';

const draft = W => W.__budgetUi.draft;
/* the field being typed in is laid out on the canvas: its LiveField covers the target that was tapped (1.8.89) */
const typing = (key, value) => (W, h) => !!h.live && h.live.key === key && (value === undefined || h.live.value === value) && !!h.built.live &&
  tapsOf(h).some(t => t.act === h.live.act && JSON.stringify(t.node.hit) === JSON.stringify(h.built.live.box));
/* steps: [act, route after, check(W, h) or undefined]. Besides taps: 'keys:<text>' types into the open field, 'enter' and
 * 'escape' close it as those keys do (Home.commitField, Home.cancelField) */
export const JOURNEYS = [
  { name: 'add an activity on a later date', steps: [['add:item', 'add-item-choose'], ['add:activity', 'add-item-form'],
    ['field:date', 'add-item-form', W => W.__budgetUi.picking === 'date'], ['month:1', 'add-item-form', W => W.__budgetUi.formPick === '2026-12'],
    ['budget:pickday:2026-12-03', 'add-item-form', W => draft(W).date === '2026-12-03' && W.__budgetUi.picking === ''],
    ['repeat:every', 'add-item-form', W => draft(W).repeat === 'every'], ['add:choose', 'add-item-choose'], ['nav:home', 'home']] },
  { name: 'pay with a fixed deduction', steps: [['add:item', 'add-item-choose'], ['add:pay', 'pay-entry', W => draft(W).repeat === 'every'],
    ['ded:add', 'pay-entry', W => draft(W).deductions.length === 1], ['ded:kind:0:fixed', 'pay-entry', W => draft(W).deductions[0].kind === 'fixed'],
    ['repeat:mdays', 'pay-entry', W => draft(W).repeat === 'mdays'], ['add:choose', 'add-item-choose'], ['nav:home', 'home']] },
  { name: 'a debt as of a picked day', steps: [['add:item', 'add-item-choose'], ['add:debt', 'debt-entry'],
    ['field:asOf', 'debt-entry', W => W.__budgetUi.picking === 'asOf'], ['budget:pickday:2026-11-20', 'debt-entry', W => draft(W).asOf === '2026-11-20'], ['add:choose', 'add-item-choose']] },
  { name: 'an owned item', steps: [['add:item', 'add-item-choose'], ['add:cash', 'cash-entry'], ['kind:owned', 'cash-entry', W => draft(W).kind === 'owned'], ['nav:agenda', 'schedule']] },
  { name: 'record a different cost', steps: [['entry:lunch11', 'day-actions'], ['entry:record', 'day-record'], ['rec:diff', 'day-record', W => draft(W).rec === 'diff'],
    ['scope:future', 'day-record', W => draft(W).recScope === 'future'], ['entry:actions', 'day-actions'], ['nav:agenda', 'schedule'], ['nav:home', 'home']] },
  { name: 'change one occurrence', steps: [['entry:lunch11', 'day-actions'], ['entry:change', 'schedule-editor'], ['scope:one', 'schedule-editor', W => draft(W).scope === 'one'], ['nav:agenda', 'schedule']] },
  { name: 'a first alternative for a day item', steps: [['entry:lunch11', 'day-actions'], ['entry:alts', 'add-alt-list', W => W.__budgetUi.step === 'lunch11'],
    ['add:alt', 'add-alt-category'], ['add-alt:form', 'add-alt-form'], ['pref:star', 'add-alt-form', W => draft(W).preferred === false], ['add-alt:list', 'add-alt-list']] },
  { name: 'switch the commute to the bus', steps: [['picker:drive', 'add-alt-list', W => W.__budgetUi.step === 'drive'], ['choose:item:bus', 'plan-c', W => W.__budgetUi.choice === 'item:bus'],
    ['req:i.bus_pass:reuse', 'plan-c', W => W.__budgetUi.reqs['i.bus_pass'] === 'reuse'], ['accept', 'plan-switch-after'], ['nav:plan-c', 'plan-c'],
    ['req:add', 'add-req-form'], ['nav:plan-c', 'plan-c'], ['accept', 'plan-switch-after'], ['keep', 'home']] },
  { name: 'pick another day, then its schedule', steps: [['budget:pickday:2026-11-20', 'add-item-home', W => W.__budgetUi.day === '2026-11-20'], ['budget:pickday:2026-11-20', 'schedule'], ['nav:home', 'home']] },
  { name: 'monthly expenses to a day', steps: [['nav:ledger', 'monthly'], ['date:2026-11-14', 'schedule'], ['nav:home', 'home']] },
  { name: 'cash and owned items', steps: [['nav:cash', 'cash-list'], ['nav:home', 'home']] },
  { name: 'type a name, an amount and a time', steps: [['add:item', 'add-item-choose'], ['add:activity', 'add-item-form'],
    ['field:name', 'add-item-form', typing('name', '')], ['keys:Lunch with Sam', 'add-item-form', typing('name', 'Lunch with Sam')],
    ['enter', 'add-item-form', (W, h) => draft(W).name === 'Lunch with Sam' && h.live === null && h.built.live === null],
    ['field:amount', 'add-item-form', typing('amount', '0.00')], ['keys:12.50', 'add-item-form'],
    ['field:time', 'add-item-form', (W, h) => draft(W).amount === '12.50' && W.__budgetUi.picking === 'time' && typing('time', '')(W, h)],
    ['keys:09:30', 'add-item-form'], ['enter', 'add-item-form', W => draft(W).time === '09:30' && W.__budgetUi.picking === ''],
    ['field:name', 'add-item-form', typing('name', 'Lunch with Sam')], ['keys:Dinner', 'add-item-form'],
    ['escape', 'add-item-form', (W, h) => draft(W).name === 'Lunch with Sam' && h.live === null], ['add:choose', 'add-item-choose']] },
  { name: 'name and size a deduction', steps: [['add:item', 'add-item-choose'], ['add:pay', 'pay-entry'], ['ded:add', 'pay-entry'],
    ['ded:value:0', 'pay-entry', typing('deduct:0', '0')], ['keys:150', 'pay-entry'],
    ['ded:name:0', 'pay-entry', (W, h) => draft(W).deductions[0].value === '150' && typing('deduct-name:0', 'New deduction')(W, h)],
    ['keys:Health insurance', 'pay-entry'], ['enter', 'pay-entry', W => draft(W).deductions[0].name === 'Health insurance'], ['add:choose', 'add-item-choose']] },
  { name: 'set a time', start: 'add an activity, time picker, no time', steps: [['time:min:30', 'add-item-form', W => draft(W).time === undefined || draft(W).time === ''],
    ['time:hour:09', 'add-item-form', W => draft(W).time === '09:00'], ['time:min:30', 'add-item-form', W => draft(W).time === '09:30']] }
];

export async function layer5(load) {
  const C = Checks(5);
  for (const variant of ['ordinary', 'stress']) for (const width of [390, 1024]) for (const j of JOURNEYS) {
    const start = j.start ? SCREEN_CASES.find(c => c.name === j.start) : HOME_CASE, { W, h, first } = await homeOn(load, variant, start, width), T = W.Exp7Tokens.BUDGET_JOURNAL;
    const tag0 = variant + ' / ' + width + ' / ' + j.name;
    if (!C.ok(tag0 + ': opens', first === true, JSON.stringify(W.Exp7Fail.records()))) continue;
    for (let i = 0; i < j.steps.length; i++) {
      const [act, route, check] = j.steps[i], tag = tag0 + ' / ' + (i + 1) + ' ' + act, key = act.indexOf('keys:') === 0 || act === 'enter' || act === 'escape';
      const t = key ? null : tapsOf(h).find(x => x.act === act);
      if (key ? !C.ok(tag + ': a field is open', !!h.live) : !C.ok(tag + ': is on the screen', t, h.route + ' offers ' + [...new Set(tapsOf(h).map(x => x.act))].slice(0, 12).join(' '))) break;
      W.Exp7Fail.clear(); let r, e0 = null;
      try { if (act.indexOf('keys:') === 0) { h.live.value = act.slice(5); r = true; } else if (act === 'enter') r = h.commitField(); else if (act === 'escape') r = h.cancelField(); else r = await tap(h, t); } catch (e) { e0 = e; }
      if (!C.ok(tag + ': succeeds', r !== W.Exp7Fail.FAIL && !e0, e0 ? e0.stack : JSON.stringify(W.Exp7Fail.records()))) break;
      C.ok(tag + ': lands on ' + route, h.route === route && h.paintedRoute === route, h.route + ' painted ' + h.paintedRoute);
      if (check) C.ok(tag + ': the draft is as expected', check(W, h), JSON.stringify(draft(W)) + ' live ' + JSON.stringify(h.live));
      checkLayout(C, tag, h.built, width, T);
    }
  }
  return C;
}
