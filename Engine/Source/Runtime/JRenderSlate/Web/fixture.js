/* Made-up Budget data, from exp7-jrender tests/fixtures/budget.mjs (never anyone's real data). */
globalThis.Exp7Fixture = (function () {
const ACCENT_NAMES = {
  pay: 'Paycheck from Café Ñandú', rent: 'Rent to Señora Łucja Żółć', groceries: 'Groceries at Ærøskøbing Købmand',
  lunch: 'Crème brûlée with Zoë and Đorđe at the crêperie on Šafaříkova', cash: 'Compte chèque Ålesund',
  busPass: 'Měsíční jízdenka', drive: 'Drive to Ŝtupel via Çeşme', commute: 'Œuvre du matin, Straße und Ħamrun',
  bus: 'Take the bus to Ísafjörður'
};
function fixtureAtlas(W, variant) {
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
return { fixtureAtlas };
})();
