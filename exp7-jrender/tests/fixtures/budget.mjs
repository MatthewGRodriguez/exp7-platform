/* Budget fixtures: made-up data, never Matthew's real data (docs/design-system.md 9.2).
 * ordinary: a normal month, used for the parity check against the last release.
 * stress: the cases that broke before: very long item and step names, seven-digit amounts, 24-hour times, a day with twenty
 * items, a day with none. August 2026 is the month of 31 days that starts on a Saturday.
 * accents: the ordinary month with every name in Latin-1 and Latin Extended-A letters (1.8.78, the fuller journal font). */
export const VARIANTS = ['ordinary', 'stress', 'accents'];
/* made-up names for the accents fixture: capitals with marks above (Å, É, Ž), marks below (Ç, Ş, Ą), ligatures and
 * letters that are not a base letter with a mark (Æ, Ø, Œ, ß, Ł, Đ, Ħ, ı), and one long enough to wrap at 320 */
export const ACCENT_NAMES = {
  pay: 'Paycheck from Café Ñandú', rent: 'Rent to Señora Łucja Żółć', groceries: 'Groceries at Ærøskøbing Købmand',
  lunch: 'Crème brûlée with Zoë and Đorđe at the crêperie on Šafaříkova', cash: 'Compte chèque Ålesund',
  busPass: 'Měsíční jízdenka', drive: 'Drive to Ŝtupel via Çeşme', commute: 'Œuvre du matin, Straße und Ħamrun',
  bus: 'Take the bus to Ísafjörður'
};
export function fixtureAtlas(W, variant) {
  const EV = W.Exp7Views, J = W.Exp7Journal, stress = variant === 'stress', N = variant === 'accents' ? ACCENT_NAMES : null;
  const A = EV.blankMoneyAtlas('Budget'); EV.normalizeDemoViews(A); EV.ensureBudgetBoards(A);
  const R = EV.rootsFor(A), ids = (A.meta && A.meta.boardIds) || {};
  A.joys = A.joys || {};
  A.joys.priority_pool = { id: 'priority_pool', name: 'Priority pool', value: 0, jtype: 'ranking', rangeMin: 0, rangeMax: 100, inv: false };
  A.joys.attention_pool = { id: 'attention_pool', name: 'Attention pool', value: 0, jtype: 'ranking', rangeMin: 0, rangeMax: 10, inv: false };
  /* saved as Budget saves it since 1.8.57: the selection model is 2 and a choice in use is the accepted one (state.userPick);
     from 1.8.94 load moves nothing on, so the fixture is the atlas as saved; from 1.8.100 a Budget is made with its day risk
     limits (meta.riskHT), the values earlier releases used as defaults, so the fixture draws the same in both */
  A.meta = Object.assign({}, A.meta, { budget: 1, label: 'fixture', calId: R.calId, planId: 'reqs', riskHT: { hc: 500, hm: 1500, big: 200, delay: 3 }, viewsModule: EV.MODULE_ID, selModel: 2 });
  const ops = [], exp = ids.expense || 'board_expense';
  /* 1.8.179: an item is saved as Budget saves one: no alts or jreq when it has none (before, alts: null and jreq: [], which fit
     no field of Budget's item, so to its circuit the item was not there) */
  function item(id, name, values, board, extra) {
    ops.push({ path: 'items/' + id, op: 'add', value: Object.assign({ id, name, values, state: {}, blueprint: null }, extra || {}) });
    if (board) ops.push({ path: 'components/' + board + '/items', op: 'add', value: 'item:' + id });
    ops.push({ path: 'components/' + R.calId + '/items', op: 'add', value: 'item:' + id });
  }
  for (const month of ['2026-08', '2026-11']) {
    const d = n => month + '-' + String(n).padStart(2, '0'), m = month.slice(5);
    item('pay' + m, N ? N.pay : 'Paycheck', { type: 'income', flow: 'in', charge: 'each', amount: stress ? 1800000 : 1800, gross: 2000, deductions: [], date: d(1), repeat: 'every', every: 14, allDay: true }, ids.income || 'board_income');
    item('rent' + m, N ? N.rent : 'Rent', { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -1200, date: d(1), repeat: 'monthdays', on: [1], allDay: true }, exp);
    item('groceries' + m, N ? N.groceries : 'Groceries', { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -90, date: d(2), repeat: 'every', every: 7, time: '17:30', allDay: false }, exp);
    item('lunch' + m, stress ? 'Lunch out with a very long name that keeps going past the edge of a phone' : N ? N.lunch : 'Lunch out',
      { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: stress ? -1234567 : -12.5, date: d(14), repeat: 'once', time: '12:30', allDay: false }, exp);
    if (stress) for (let i = 0; i < 20; i++) item('busy' + m + i, 'Errand ' + (i + 1) + (i % 3 ? '' : ' with a longer name than most'),
      { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -(i + 1) * 1111.11, date: d(20), repeat: 'once', time: String(i).padStart(2, '0') + ':' + (i % 2 ? '45' : '05'), allDay: false }, exp);
  }
  item('cash', N ? N.cash : 'Checking account', { type: 'asset', assetKind: 'cash', amount: 2400, asOf: '2026-08-01', date: '2026-08-01' }, ids.asset || 'board_asset');
  item('bus_pass', N ? N.busPass : 'Monthly bus pass', { type: 'expense', flow: 'out', charge: 'each', amount: -50, date: '2026-08-01', repeat: 'monthdays', on: [1], allDay: true }, null);
  item('drive', stress ? 'Drive to work along the long way round every weekday' : N ? N.drive : 'Drive to work', { type: 'expense', flow: 'out', consume: true, charge: 'per', amount: -60, date: '2026-08-03', repeat: 'every', every: 7, allDay: true }, exp,
    { jreq: 'item:bus_pass', state: { userPick: 'item:bus' }, alts: { name: stress ? 'Commute to the office every weekday morning and evening' : N ? N.commute : 'Commute', members: ['item:drive', 'item:bus'], pref: 'item:bus' } });
  item('bus', N ? N.bus : 'Take the bus', { type: 'expense', flow: 'out', charge: 'each', amount: -25, date: '2026-08-03', repeat: 'every', every: 7, allDay: true }, null);
  ops.push({ path: 'components/reqs/items', op: 'add', value: 'item:drive' });
  J.journalApplyOps(ops, A); A.rev = (A.rev || 0) + 1; return A;
}
/* the view models Home.update builds */
export async function models(W, A) {
  const EV = W.Exp7Views, J = W.Exp7Journal, R = EV.rootsFor(A), ids = (A.meta || {}).boardIds || {};
  const roots = { calendar: R.calendar, agenda: R.calendar, plan: R.plan, ledger: ['comp:' + (ids.expense || R.boardId)], cash: ['comp:' + (ids.asset || 'board_asset')] };
  const V = { id: 'h', atlasW: A, root: R.plan, plan: true, open: {}, vmInfo: {}, journalDay: W.budgetDateKey(), journalMonth: W.budgetMonthKey() };
  const S = W.startRuntime(A, [].concat(R.calendar, R.plan, roots.ledger), null, function () {}, W.livePins(A)); await S.ready;
  if (S.errs.length) throw Error('Atlas evaluation: ' + S.errs.join('; '));
  const out = {};
  Object.keys(roots).forEach(k => { const v = Object.assign({}, V, { root: roots[k], plan: k === 'plan', vmInfo: {}, journalSources: k === 'ledger' && A.meta.boardIds && A.meta.boardIds.income ? [{ root: 'comp:' + A.meta.boardIds.income, role: 'income' }] : [] }); out[k] = J.model(v, S, k); });
  S.dispose(); return out;
}
export const journalOf = m => { if (!m) return m; if (m.t === 'journal' || m.kind) return m; if (m.__vm || m.kids) return (m.kids || []).find(n => n && n.t === 'journal') || m; return m; };
export function riskOf(M) { return (M.calendar && M.calendar.kids && M.calendar.kids[0] && M.calendar.kids[0].risk) || (M.calendar && M.calendar.risk) || {}; }
/* the input Home.render gives homeLayout */
export function homeInput(W, A, M, hostW) {
  const J = W.Exp7Journal, calJ = journalOf(M.calendar), agJ = journalOf(M.agenda), plJ = journalOf(M.plan), day = W.budgetDateKey();
  return { hostW, core: W.JRViews.__core(), fonts: J.fonts(), day, today: W.budgetTodayKey(), pick: W.budgetPickMonth() || '', risk: riskOf(M), calendar: calJ,
    entries: J.__entriesForDay(A, day, agJ.entries), plan: plJ, start: W.BudgetFlows.startLinks(A), keys: { calendar: calJ.k, agenda: agJ.k, plan: plJ.k } };
}
/* the Home states the tests draw: day, picker month */
export const HOME_STATES = [
  { name: 'today', day: '2026-11-14', pick: '' },
  { name: 'empty day', day: '2026-11-25', pick: '' },
  { name: 'August, 31 days from a Saturday', day: '2026-08-14', pick: '' },
  { name: 'twenty items', day: '2026-08-20', pick: '' },
  { name: 'picker open', day: '2026-11-03', pick: '2026-12' },
  { name: 'picker on August', day: '2026-08-20', pick: '2026-08' }
];
export const WIDTHS = [320, 375, 390, 430, 768, 1024, 1440];
/* a fresh lean window per variant and state: the shell's selected day and month live in window.__budgetUi */
export async function homeCase(load, variant, state) {
  const W = await load();
  W.__budgetUi = { tab: 'home', month: state.day.slice(0, 7), day: state.day, pick: state.pick };
  const A = fixtureAtlas(W, variant), M = await models(W, A);
  return { W, A, M };
}
