/* Budget's other screens (design system phase 2): the cases the tests lay out, on the made-up fixtures of budget.mjs.
 * Each case is a route, the selected day and the screen state the shell would hold (window.__budgetUi) when it opens:
 * the form's draft as the action that opened it left it, the field whose picker is open, the plan step and choice. */
import { fixtureAtlas, models, journalOf, riskOf } from './budget.mjs';

const DEDUCTIONS = [{ name: 'Federal tax withholding', kind: 'percent', value: '12' }, { name: 'Health plan with a long name that wraps', kind: 'fixed', value: '85.50' }];
/* ui: window.__budgetUi over { day, month }; entry: the item draftEntry fills the item page's draft from */
export const SCREEN_CASES = [
  { name: 'schedule today', route: 'schedule', day: '2026-11-14', ui: {} },
  { name: 'schedule, twenty items', route: 'schedule', day: '2026-08-20', ui: {} },
  { name: 'schedule, nothing that day', route: 'schedule', day: '2026-11-25', ui: {} },
  { name: 'schedule, an item selected', route: 'schedule', day: '2026-11-14', entry: 'lunch11', ui: {} },
  { name: 'monthly expenses', route: 'monthly', day: '2026-11-14', ui: {} },
  { name: 'monthly expenses, August', route: 'monthly', day: '2026-08-14', ui: {} },
  { name: 'cash and owned items', route: 'cash-list', day: '2026-11-14', ui: {} },
  { name: 'day item', route: 'day-actions', day: '2026-11-14', entry: 'lunch11', ui: {} },
  { name: 'add an item', route: 'add-item-choose', day: '2026-11-14', ui: {} },
  { name: 'add cash', route: 'cash-entry', day: '2026-11-14', ui: { draft: { date: '2026-11-14', asOf: '2026-11-14', kind: 'cash' } } },
  { name: 'add owned, named', route: 'cash-entry', day: '2026-11-14', ui: { draft: { date: '2026-11-14', asOf: '2026-11-14', kind: 'owned', name: 'Bicycle', amount: '640' } } },
  { name: 'add pay', route: 'pay-entry', day: '2026-11-14', ui: { draft: { date: '2026-11-14', repeat: 'every', every: '14' } } },
  { name: 'add pay, deductions', route: 'pay-entry', day: '2026-11-14', ui: { draft: { payee: 'Paycheck', date: '2026-11-14', repeat: 'mdays', mdays: '1, 15', every: '14', gross: '2000', deductions: DEDUCTIONS } } },
  { name: 'add pay, date picker open', route: 'pay-entry', day: '2026-11-14', ui: { picking: 'date', draft: { date: '2026-11-14', repeat: 'every', every: '14' } } },
  { name: 'add a debt', route: 'debt-entry', day: '2026-11-14', ui: { draft: { date: '2026-11-14', asOf: '2026-11-14', every: '30' } } },
  { name: 'add a debt, calculated', route: 'debt-entry', day: '2026-11-14', ui: { draft: { creditor: 'Credit union', purpose: 'Car loan', balance: '5000', asOf: '2026-11-14', apr: '19.9', terms: '36', every: '30' } } },
  { name: 'add an activity', route: 'add-item-form', day: '2026-11-14', ui: { draft: { date: '2026-11-14', repeat: 'none', every: '14' } } },
  { name: 'add an activity, date picker on August', route: 'add-item-form', day: '2026-11-14', ui: { picking: 'date', formPick: '2026-08', draft: { date: '2026-11-14', repeat: 'none', every: '14' } } },
  { name: 'add an activity, time picker, no time', route: 'add-item-form', day: '2026-11-14', ui: { picking: 'time', draft: { date: '2026-11-14', repeat: 'every', every: '14' } } },
  { name: 'add an activity, time picker at 23:45', route: 'add-item-form', day: '2026-11-14', ui: { picking: 'time', draft: { name: 'Night bus', date: '2026-11-14', time: '23:45', repeat: 'mdays', mdays: '14', amount: '3.50' } } },
  { name: 'edit a scheduled item', route: 'schedule-editor', day: '2026-11-14', entry: 'groceries11', ui: {} },
  { name: 'record what happened', route: 'day-record', day: '2026-11-14', entry: 'lunch11', ui: {} },
  { name: 'record a different cost', route: 'day-record', day: '2026-11-14', entry: 'lunch11', ui: { draftOver: { rec: 'diff', actual: '14.20' } } },
  { name: 'alternatives', route: 'add-alt-list', day: '2026-08-14', ui: { step: 'drive' } },
  { name: 'name the category', route: 'add-alt-category', day: '2026-08-14', ui: { step: 'drive', draft: { category: '' } } },
  { name: 'new alternative', route: 'add-alt-form', day: '2026-08-14', ui: { step: 'drive', draft: { date: '2026-08-14', cname: 'Commute' } } },
  { name: 'new alternative, time picker', route: 'add-alt-form', day: '2026-08-14', ui: { step: 'drive', picking: 'time', draft: { aname: 'Bike', date: '2026-08-14', time: '07:15', cname: 'Commute' } } },
  { name: 'new requirement', route: 'add-req-form', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:bus', choiceName: 'Take the bus', draft: { date: '2026-08-14' } } },
  { name: 'requirements', route: 'plan-c', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:bus', choiceName: 'Take the bus' } },
  { name: 'requirements answered', route: 'plan-c', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:bus', choiceName: 'Take the bus', reqs: { 'i.bus_pass': 'reuse' }, reqsFor: 'drive>item:bus' } },
  { name: 'review the switch', route: 'plan-switch-after', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:bus', choiceName: 'Take the bus', reqs: { 'i.bus_pass': 'own' }, reqsFor: 'drive>item:bus' } }
];
/* a fresh lean window for a variant and a case: the atlas, the view models and window.__budgetUi as the shell holds them */
export async function screenCase(load, variant, c) {
  const W = await load(), J = W.Exp7Journal;
  W.__budgetUi = Object.assign({ tab: 'home', month: c.day.slice(0, 7), day: c.day, pick: '' }, JSON.parse(JSON.stringify(c.ui)));
  delete W.__budgetUi.draftOver; delete W.__budgetPlanSession;
  const A = fixtureAtlas(W, variant); if (c.prep) c.prep(A); /* 1.8.179: a case may change the atlas before the views are made */
  const M = await models(W, A);
  if (c.entry) { const h = Object.create(J.Home.prototype); h.atlas = A; h.draftEntry(c.entry); }
  if (c.ui.draftOver) Object.assign(W.__budgetUi.draft, c.ui.draftOver);
  W.__budgetUi.atlas = A;
  return { W, A, M };
}
/* the input Home.render gives screenModel */
export function screenCtx(W, A, M, route) {
  const J = W.Exp7Journal, ui = W.__budgetUi, day = W.budgetDateKey();
  return { day, today: W.budgetTodayKey(), ui, atlas: A, plan: journalOf(M.plan), agenda: journalOf(M.agenda), ledger: journalOf(M.ledger), cash: journalOf(M.cash),
    risk: riskOf(M), draft: J.screenDraft(route, day, ui) };
}
/* screenModel then screenLayout, as Home.render runs them; live is the act of the field being typed in ('' when none) */
export function screenLayoutOf(W, A, M, route, hostW, live = '') {
  const J = W.Exp7Journal, F = W.Exp7Fail, m = J.screenModel(route, screenCtx(W, A, M, route));
  return m === F.FAIL ? F.FAIL : J.screenLayout({ hostW, core: W.JRViews.__core(), fonts: J.fonts(), model: m, live });
}
