/* Layer screensdata (1.8.166, Matthew 2026-12-06: "You should be able to change everything, including the logic of things",
 * and, asked whether to move the layouts first, "2"; docs/design-system.md "Screens as data"):
 * - Exp7Screens.read takes exactly an exp7-screens/1 file { format, pieces, screens } and fails (APP_INVALID) on each kind of
 *   wrong file: another format, a key too many or too few, a piece that is not { args, parts }, a use of a piece that is not
 *   there or with other args, a piece that uses itself, a value or a condition that is not one, a part that is not one;
 * - Exp7Screens.parts fills a screen in from its scope: values, $t, $if (a prop with no else is left out), conditions (a path,
 *   not, and, or, eq, has), each (with index), if/else and use (a piece sees only its with); a path that is not there fails with
 *   DATA_MISSING, a path ending in ? reads null; a formatter the app does not give fails; a route the file does not have fails;
 * - Budget's screens (the screens-budget block) read with no failure, cover every one of Budget's 19 routes besides Home's,
 *   and every screen case of fixtures/screens.mjs, on each made-up atlas, gives the same parts as the previous release did
 *   when its screens were code (8793766, 1.8.164; EXP7_SCREENS_PREV or EXP7_SCREENS_PREV_REF pick another).
 * - an instance of Budget (1.8.167, Matthew 2026-12-06: "make it so that the platform apps can be opened and edited in the
 *   composer app, then saved as a new user app"): Exp7Journal.run takes Budget as it ships or an instance's own circuit and
 *   screens file, and refuses anything else; with an instance's run, its screens file is what the screens show and its
 *   circuit is what the changes come from; run back to Budget, Budget's own again.
 * - an instance's own art (1.8.169): its run carries its art pack, which Budget's screens draw; its gaps fail alone; with no
 *   art of its own (null, or not a pack) it has no pack at all, never Budget's; run back to Budget, Budget's art again.
 * - free boxes (1.8.170, Matthew 2026-12-06: "Free boxes", and "it should change every copy of budget"): an app's layout view
 *   puts each of Home's views in a box of its own; a box where the column puts it lays out the same views at the same places;
 *   a view in a narrower box is laid out at the column's width and shrunk to fit its box, turned about its centre; a view with
 *   no box is left out with nothing recorded; the views are drawn by depth; the boxes scale with the column; Exp7Journal.run
 *   takes the layout view (a composer view of the app's sections) and Home is laid out from it, a layout that is not one fails
 *   the run; Exp7Journal.preview lays Home out away from its page, as the composer draws an app's sections.
 * - a screen's facts (1.8.178): a one-column screen may be { parts, facts }, facts exactly { fn, args }; Exp7Screens.facts calls fn
 *   in the app's circuit with its args worked out in the scope and joins the record it gives to the scope (a name the scope has
 *   already fails, APP_INVALID; something other than a record or a failing function fails, CIRCUIT_FAILED); callsWhy says why a
 *   screens file's facts call a function the circuit does not have, one that is not <computes> or <reads>, or with other args;
 *   Budget's day actions screen takes its marks from Budget.Marks and gives the same parts as the code did for a choice, the
 *   preferred one, an unavailable one and an item that is no choice.
 * - the cash list's facts (1.8.179): Budget's cash list screen takes its rows from Budget.Cash, the asset board's items with an
 *   amount in the board's order by kind, and gives the same parts as the code did with cash, owned and unmarked items; Budget.Cash
 *   leaves out alone a bare id, an item that is not there or does not fit Budget's item, and one with no amount (a cost is not
 *   read), and fails when the atlas names no asset board.
 * - the monthly screen's facts (1.8.181): Budget's monthly screen takes its rows, groups and totals from Budget.Monthly for the
 *   ledger's month and day; on 60 seeded made-up boards it gives the same rows, groups and totals as the journal's ledger model
 *   (but an inactive requirement's row, which it leaves out); a day's rows are in the boards' order, not by name; an occurrence
 *   skipped, moved or with its own amount, an item on both boards, a resource, an asset and an item with nothing to show are
 *   as the code had them; it fails with no expense board or a month or day that is not one; 150 items fit its step bound.
 * Made-up data only. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadLean, leanPath, exposeEntries } from './lib/lean.mjs';
import { Checks, attempt } from './lib/check.mjs';
import { VARIANTS, HOME_STATES, homeCase, homeInput } from './fixtures/budget.mjs';
import { SCREEN_CASES, screenCase, screenCtx } from './fixtures/screens.mjs';
import { seeded, monthlyAtlas, ledgerRows } from './fixtures/monthly.mjs';

function prevPath() {
  if (process.env.EXP7_SCREENS_PREV) return path.resolve(process.env.EXP7_SCREENS_PREV);
  const repo = path.resolve(path.dirname(leanPath()), '..'), ref = process.env.EXP7_SCREENS_PREV_REF || '8793766';
  const out = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'exp7-screens-prev-')), 'lean.html');
  fs.writeFileSync(out, execFileSync('git', ['-C', repo, 'show', ref + ':exp7-platform/exp7-platform-lean.html'], { maxBuffer: 1 << 28 }));
  return out;
}
/* the monthly screen's rows of one day (1.8.181): the code put them by name, Budget.Monthly puts them in the boards' order (costs,
 * then pay), as the language orders numbers and not text; each run of rows with one act is taken in a fixed order, keys by place */
const oneDay = m => { const ps = m.parts.slice(), row = p => p && p.c === 'AmountRow';
  for (let i = 0; i < ps.length; i++) { if (!row(ps[i])) continue; let j = i; while (j < ps.length && row(ps[j]) && ps[j].act === ps[i].act) j++;
    const keys = ps.slice(i, j).map(p => p.key), run = ps.slice(i, j).map(p => JSON.stringify(Object.assign({}, p, { key: '' }))).sort();
    run.forEach((x, k) => { ps[i + k] = Object.assign(JSON.parse(x), { key: keys[k] }); }); i = j - 1; }
  return Object.assign({}, m, { parts: ps }); };
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
/* the cases fixtures/screens.mjs has no case for: plan-b and plan-switch-before (each shares its screen with another route), and a save's ask */
const MORE_CASES = [{ name: 'alternatives as plan-b', route: 'plan-b', day: '2026-08-14', ui: { step: 'drive' } },
  { name: 'the switch, before', route: 'plan-switch-before', day: '2026-08-14', ui: { step: 'drive', stepName: 'Drive to work', choice: 'item:bus', choiceName: 'Take the bus', reqs: { 'i.bus_pass': 'own' }, reqsFor: 'drive>item:bus' } },
  { name: 'add cash, with an ask', route: 'cash-entry', day: '2026-11-14', ui: { ask: { route: 'cash-entry', text: 'Enter an amount.' }, draft: { date: '2026-11-14', asOf: '2026-11-14', kind: 'cash' } } },
  /* the day actions screen's marks (1.8.178: from Budget.Marks in Budget's circuit, before from the screen's code): a choice that lists
   * itself, the preferred choice, one that is not a choice, and an unavailable one (the atlas changed before the screen is made) */
  { name: 'day item, the choices themselves', route: 'day-actions', day: '2026-11-14', entry: 'drive', ui: {} },
  { name: 'day item, the preferred choice', route: 'day-actions', day: '2026-11-14', entry: 'bus', ui: {} },
  { name: 'day item, not a choice', route: 'day-actions', day: '2026-11-14', entry: 'cash', ui: {} },
  { name: 'day item, preferred and unavailable', route: 'day-actions', day: '2026-11-14', entry: 'bus', ui: {}, tweak: A => { A.items.drive.alts.unavail = ['item:bus']; } },
  { name: 'day item, unavailable', route: 'day-actions', day: '2026-11-14', entry: 'drive', ui: {}, tweak: A => { A.items.drive.alts.unavail = ['item:drive']; } },
  /* the cash list (1.8.179: from Budget.Cash in Budget's circuit, before from the journal's cash model): cash, owned, an item with
   * no kind and no as-of day, and one with no amount, which both leave out (the atlas changed before the views are made) */
  { name: 'cash list, owned and needs a kind', route: 'cash-list', day: '2026-11-14', ui: {}, prep: A => { const b = A.components[A.meta.boardIds.asset].items;
    A.items.car = { id: 'car', name: 'Old car', values: { type: 'asset', assetKind: 'owned', amount: 3000, asOf: '2026-07-01', date: '2026-07-01' }, state: {} };
    A.items.box = { id: 'box', name: 'Shoebox of coins', values: { type: 'asset', amount: 40.5 }, state: {} };
    A.items.gone = { id: 'gone', name: 'Nothing yet', values: { type: 'asset', assetKind: 'cash' }, state: {} };
    b.push('item:box', 'item:gone', 'item:car'); } }];
export const BUDGET_SCREEN_ROUTES = ['home', 'schedule', 'monthly', 'cash-list', 'day-actions', 'add-item-choose', 'add-alt-list', 'plan-b', 'plan-c', 'plan-switch-before', 'plan-switch-after',
  'pay-entry', 'debt-entry', 'add-item-form', 'schedule-editor', 'day-record', 'add-alt-form', 'add-req-form', 'add-alt-category', 'cash-entry'];

export async function layerScreensData(load) {
  const C = Checks('screensdata'), W = await load(), S = W.Exp7Screens, F = W.Exp7Fail;
  const file = (pieces, screens) => ({ format: 'exp7-screens/1', pieces: pieces || {}, screens: screens || {} });
  const one = parts => file({}, { s: { parts } });
  const read = v => attempt(W, 'test.screens', () => S.read('t', v));
  const fails = (v, re) => { const r = read(v); return r.failed && r.records.some(x => x.code === 'APP_INVALID' && (!re || re.test(x.detail))); };

  /* read */
  C.ok('a screens file with a piece and a screen reads', !read(file({ p: { args: ['a'], parts: [{ c: 'Note', key: { $: 'a' } }] } }, { s: { parts: [{ use: 'p', with: { a: 'x' } }] } })).failed);
  C.ok('another format fails', fails(Object.assign(file(), { format: 'exp7-screens/2' }), /exp7-screens\/1/));
  C.ok('a key too many or too few fails', fails(Object.assign(file(), { extra: 1 }), /exactly/) && fails({ format: 'exp7-screens/1', screens: {} }, /exactly/));
  C.ok('a piece that is not { args, parts }, or names an arg twice, fails', fails(file({ p: { parts: [] } }), /piece p/) && fails(file({ p: { args: ['a', 'a'], parts: [] } }), /piece p/));
  C.ok('a use of a piece that is not there fails', fails(one([{ use: 'q', with: {} }]), /not a piece/));
  C.ok('a use with other args than the piece has fails', fails(file({ p: { args: ['a'], parts: [] } }, { s: { parts: [{ use: 'p', with: { b: 1 } }] } }), /takes exactly a/));
  C.ok('a piece that uses itself, however far down, fails', fails(file({ p: { args: [], parts: [{ use: 'q', with: {} }] }, q: { args: [], parts: [{ if: 'x', then: [{ use: 'p', with: {} }] }] } }), /uses itself/));
  C.ok('a screen that is not exactly { parts } fails', fails(file({}, { s: { parts: [], at: 1 } }), /screen s/));
  C.ok('a component with no key fails', fails(one([{ c: 'Note' }]), /no key/));
  C.ok('an object value that is not $, $t or $if fails', fails(one([{ c: 'Note', key: 'k', text: { a: 1 } }]), /not \$, \$t or \$if/));
  C.ok('a path that is not a path fails', fails(one([{ c: 'Note', key: 'k', text: { $: 'a..b' } }]), /not a path/));
  C.ok('a $if with no else fails as a key or inside a value (only a prop other than key may leave out else)', fails(one([{ c: 'Note', key: { $if: 'a', then: 'x' } }]), /\$if/)
    && fails(one([{ c: 'Note', key: 'k', text: { $t: [{ $if: 'a', then: 'x' }] } }]), /\$if/) && !read(one([{ c: 'Note', key: 'k', text: { $if: 'a', then: 'x' } }])).failed);
  C.ok('a condition that is not one fails', fails(one([{ if: { xor: [] }, then: [] }]), /condition/) && fails(one([{ if: { eq: [1] }, then: [] }]), /eq takes two/));
  C.ok('a part that is not a component, gap, each, if or use fails', fails(one([{ text: 'x' }]), /not a component/));
  C.ok('each needs as, and as and index are two names', fails(one([{ each: 'l', parts: [] }]), /each has/) && fails(one([{ each: 'l', as: 'x', index: 'x', parts: [] }]), /two names/));

  /* screens with views */
  const vs = (views, place, extra) => file({}, { s: Object.assign({ views, place, height: 10, paper: 'a' }, extra || {}) });
  const va = { name: 'a', key: 'ka', parts: [] }, vb = { name: 'b', key: 'kb', when: 'x', start: { $tok: 'pageTop' }, parts: [{ c: 'N', key: 'n' }, { atLeast: { $add: [{ $tok: 'lineHeight.secondary' }, 2] } }] };
  C.ok('a screen with views, places, a height and its paper reads', !read(vs([va, vb], [{ view: 'a', y: 0 }, { view: 'b', y: { $if: 'x', then: { $max: [{ $h: 'a' }, 3] }, else: { $y: 'a' } } }])).failed);
  C.ok('a screen with both parts and views fails', fails(file({}, { s: { parts: [], views: [va], place: [], height: 1, paper: 'a' } }), /exactly \{ parts \}, \{ parts, facts \} or \{ views/));
  C.ok('a view with no key, or two views with one name, fails', fails(vs([{ name: 'a', parts: [] }], []), /a view is exactly/) && fails(vs([va, va], []), /a name of its own/));
  C.ok('a place that names no view, or a view twice, fails', fails(vs([va], [{ view: 'z', y: 0 }]), /each place names a view/) && fails(vs([va], [{ view: 'a', y: 0 }, { view: 'a', y: 1 }]), /each place names a view/));
  C.ok('paper that names no view fails', fails(vs([va], [], { paper: 'z' }), /paper names a view/));
  C.ok('a number that is not one fails ($tok, $h, $add, $if)', fails(vs([va], [{ view: 'a', y: { $tok: 'a.b.c' } }]), /\$tok/) && fails(vs([va], [{ view: 'a', y: { $h: 1 } }]), /\$h takes/)
    && fails(vs([va], [{ view: 'a', y: { $add: [] } }]), /\$add and \$max/) && fails(vs([va], [{ view: 'a', y: { $if: 'x', then: 1 } }]), /\$if number/));
  C.ok('atLeast takes only a number', fails(one([{ atLeast: 1, x: 2 }]), /atLeast has only/));
  { const r = attempt(W, 'test.screens', () => { const f = S.read('t', one([{ c: 'N', key: 'n' }, { atLeast: 4 }])); return f === F.FAIL ? F.FAIL : S.parts('t', f, 's', {}, {}); });
    C.ok('atLeast in a one-column screen fails when it is filled in (APP_INVALID)', r.failed && r.records.some(x => x.code === 'APP_INVALID' && /atLeast is for the parts of a view/.test(x.detail))); }
  { const r = attempt(W, 'test.screens', () => { const f = S.read('t', vs([va], [{ view: 'a', y: 0 }])); return f === F.FAIL ? F.FAIL : S.parts('t', f, 's', {}, {}); });
    C.ok('parts of a screen with views fails (DATA_MISSING): lay lays it out', r.failed && r.records.some(x => x.code === 'DATA_MISSING' && /of one column/.test(x.detail))); }

  /* parts */
  const parts = (f, scope, fmt, route) => attempt(W, 'test.screens', () => { const r = S.read('t', f); return r === F.FAIL ? F.FAIL : S.parts('t', r, route || 's', scope, fmt || {}); });
  const p1 = parts(one([{ c: 'Row', key: { $t: ['r', { $: 'n' }] }, name: { $: 'who', fmt: 'up' }, on: { $if: { eq: [{ $: 'n' }, 2] }, then: true, else: false }, sub: { $if: 'sub?', then: { $: 'sub' } } },
    { gap: 'g' }, { each: 'list', as: 'x', index: 'i', parts: [{ c: 'Item', key: { $t: ['i', { $: 'i' }] }, text: { $: 'x.t' } }] },
    { if: { and: ['list', { not: 'none' }] }, then: [{ c: 'Yes', key: 'y' }], else: [{ c: 'No', key: 'n' }] }, { if: { or: [{ has: 'missing' }, { has: 'n' }] }, then: [{ c: 'Has', key: 'h', len: { $: 'list.length' } }] }]),
    { n: 2, who: 'ann', list: [{ t: 'a' }, { t: 'b' }], none: '' }, { up: s => s.toUpperCase() });
  C.ok('values, $t, formatters, $if, a prop left out, each with index, if/else and has fill a screen in', !p1.failed && JSON.stringify(p1.value) === JSON.stringify([{ c: 'Row', key: 'r2', name: 'ANN', on: true },
    { gap: 'g' }, { c: 'Item', key: 'i0', text: 'a' }, { c: 'Item', key: 'i1', text: 'b' }, { c: 'Yes', key: 'y' }, { c: 'Has', key: 'h', len: 2 }]), JSON.stringify(p1));
  const p2 = parts(file({ p: { args: ['a'], parts: [{ c: 'P', key: { $: 'a' }, seen: { $: 'outer?' } }] } }, { s: { parts: [{ use: 'p', with: { a: { $: 'v' } } }] } }), { v: 'k', outer: 'no' });
  C.ok('a piece sees only its with', !p2.failed && JSON.stringify(p2.value) === JSON.stringify([{ c: 'P', key: 'k', seen: null }]), JSON.stringify(p2));
  const miss = (f, scope, fmt, re, route) => { const r = parts(f, scope, fmt, route); return r.failed && r.records.some(x => x.code === 'DATA_MISSING' && re.test(x.detail)); };
  C.ok('a path that is not there fails with DATA_MISSING', miss(one([{ c: 'N', key: { $: 'a.b' } }]), { a: {} }, {}, /^a\.b$/));
  C.ok('a formatter the app does not give fails', miss(one([{ c: 'N', key: { $: 'a', fmt: 'f' } }]), { a: 1 }, {}, /formatter f/));
  C.ok('each over something that is not a list fails', miss(one([{ each: 'a', as: 'x', parts: [] }]), { a: 1 }, {}, /not a list/));
  C.ok('$t joins only text and numbers', miss(one([{ c: 'N', key: { $t: [{ $: 'a' }] } }]), { a: {} }, {}, /\$t joins/));
  C.ok('a route the file does not have fails', miss(one([]), {}, {}, /no screen other/, 'other'));

  /* Budget's screens */
  const BF = attempt(W, 'test.screens', () => S.read('budget', JSON.parse(W.document.getElementById('screens-budget').textContent)));
  C.ok('Budget\'s screens-budget block reads with no failure', !BF.failed, JSON.stringify(BF.records));
  C.ok('...and has Home and a screen for each of Budget\'s 19 other routes, and no other', !BF.failed && Object.keys(BF.value.screens).sort().join() === BUDGET_SCREEN_ROUTES.slice().sort().join(), Object.keys(BF.value.screens || {}).join());
  /* a screen's facts from the app's circuit (1.8.178, Matthew 2026-12-13: "keep going" toward the composer making Budget) */
  C.ok('a one-column screen with facts { fn, args } reads', !read(file({}, { s: { parts: [], facts: { fn: 'M.Name', args: { Item: { $: 'ui.entry' }, N: 2 } } } })).failed);
  C.ok('facts that are not exactly { fn, args }, name no function, have args that are not an object, a name that is not a parameter or a value that is not one fail',
    fails(file({}, { s: { parts: [], facts: { fn: 'F' } } }), /facts is exactly \{ fn, args \}/) && fails(file({}, { s: { parts: [], facts: { fn: 'F', args: {}, x: 1 } } }), /facts is exactly/)
    && fails(file({}, { s: { parts: [], facts: { fn: 'f', args: {} } } }), /facts name a function/) && fails(file({}, { s: { parts: [], facts: { fn: 'A.B.C', args: {} } } }), /facts name a function/)
    && fails(file({}, { s: { parts: [], facts: { fn: 'F', args: [] } } }), /facts args is an object/) && fails(file({}, { s: { parts: [], facts: { fn: 'F', args: { 'a.b': 1 } } } }), /facts args are parameter names: a\.b/)
    && fails(file({}, { s: { parts: [], facts: { fn: 'F', args: { X: { $: 'a..b' } } } } }), /facts arg X: a path that is not a path/));
  C.ok('a screen with views can\'t have facts yet', fails(file({}, { s: { views: [va], place: [{ view: 'a', y: 0 }], height: 1, paper: 'a', facts: { fn: 'F', args: {} } } }), /screen s is exactly/));
  { await W.Exp7Lang.ready;
    const src = 'rec := struct{x:int, n:int}\nRec(N:int)<computes>:rec = rec{x := N, n := N + 1}\nNum(N:int)<computes>:int = N\nBig(N:int)<computes><decides>:rec =\n  N > 100\n  rec{x := N, n := 0}\n'
      + 'Two(A:int, B:int)<reads><decides>:rec = rec{x := A + Atlas.a, n := B}\nPay()<transacts><decides>:void = { set Atlas.a = 1 }\natlas := struct{a:int}';
    const T = W.Exp7Lang.load('t', src, [], ['a'], []);
    C.ok('the facts circuit loads whole', T !== F.FAIL && T.invalid.length === 0, T === F.FAIL ? JSON.stringify(F.records()) : JSON.stringify(T.invalid));
    const ff = fn => file({}, { s: { parts: [{ c: 'N', key: { $t: ['k', { $: 'x' }] } }], facts: { fn, args: fn === 'Two' ? { A: { $: 'm' }, B: 7 } : { N: { $: 'm' } } } }, plain: { parts: [] } });
    const got = (fn, scope, route) => attempt(W, 'test.facts', () => { const f = S.read('t', ff(fn)); return f === F.FAIL ? F.FAIL : S.facts('t', f, route || 's', scope, {}, T, { a: 5 }); });
    const g1 = got('Rec', { m: 3, keep: 'y' });
    C.ok('the record the function gives joins the scope, its args worked out there', !g1.failed && JSON.stringify(g1.value) === '{"m":3,"keep":"y","x":3,"n":4}', JSON.stringify(g1));
    const g2 = got('Two', { m: 1 });
    C.ok('a <reads> function reads the atlas it is given, and a plain value is an arg too', !g2.failed && JSON.stringify(g2.value) === '{"m":1,"x":6,"n":7}', JSON.stringify(g2));
    { const sc = { m: 3 }, g = got('Rec', sc, 'plain'); C.ok('a screen with no facts gives back the same scope', !g.failed && g.value === sc); }
    const g3 = got('Rec', { m: 3, n: 0 });
    C.ok('a record with a name the scope already has fails the screen (APP_INVALID)', g3.failed && g3.records.some(x => x.code === 'APP_INVALID' && /^Rec gives n, which the screen has already$/.test(x.detail) && x.screen === 's'), JSON.stringify(g3.records));
    const g4 = got('Num', { m: 3 });
    C.ok('a function that gives something other than a record fails the screen (CIRCUIT_FAILED)', g4.failed && g4.records.some(x => x.code === 'CIRCUIT_FAILED' && /^Num gave 3, not a record of facts$/.test(x.detail)), JSON.stringify(g4.records));
    const g5 = got('Big', { m: 3 });
    C.ok('a function that fails fails the screen (CIRCUIT_FAILED)', g5.failed && g5.records.some(x => x.code === 'CIRCUIT_FAILED'), JSON.stringify(g5.records));
    const g6 = got('Rec', {});
    C.ok('an arg whose path is not in the scope fails the screen (DATA_MISSING) and calls nothing', g6.failed && g6.records.some(x => x.code === 'DATA_MISSING' && /^m$/.test(x.detail)), JSON.stringify(g6.records));
    const cw = fn => S.callsWhy(ff(fn), T.decls), cwArgs = args => S.callsWhy(file({}, { s: { parts: [], facts: { fn: 'Two', args } } }), T.decls);
    C.ok('callsWhy passes facts that call a <computes> or <reads> function with exactly its parameters', cw('Rec') === '' && cw('Two') === '' && cw('Big') === '' && S.callsWhy(file({}, { s: { parts: [] } }), T.decls) === '');
    C.ok('...and says why for a function the circuit does not have, one that is not <computes> or <reads>, and other args', /^screen s: its facts call Gone, which the circuit does not have$/.test(cw('Gone'))
      && /^screen s: its facts call Pay, which is not <computes> or <reads>$/.test(S.callsWhy(file({}, { s: { parts: [], facts: { fn: 'Pay', args: {} } } }), T.decls))
      && /^screen s: Two takes A, B, and its facts give A$/.test(cwArgs({ A: 1 })) && /^screen s: Two takes A, B, and its facts give A, B, C$/.test(cwArgs({ A: 1, B: 2, C: 3 })), cwArgs({ A: 1 }));
    const apps = W.Exp7AtlasApps.load({ builtIn: JSON.parse(W.document.getElementById('builtin-apps').textContent).apps, atlas: [] });
    C.ok('Budget\'s day actions screen takes its marks from Budget.Marks, and every facts call of Budget\'s screens is one its circuit has',
      !BF.failed && apps !== F.FAIL && JSON.stringify(BF.value.screens['day-actions'].facts) === '{"fn":"Budget.Marks","args":{"Item":{"$":"ui.entry"}}}' && S.callsWhy(BF.value, apps.apps.budget.circuit.decls) === '',
      apps === F.FAIL ? JSON.stringify(F.records()) : S.callsWhy(BF.value, apps.apps.budget.circuit.decls));
    const bc = apps.apps.budget.circuit, marks = (at, id) => { const v = W.Exp7Lang.score(bc, 'Budget.Marks', { Item: id }, at); return v === F.FAIL ? 'FAIL' : [v.marked, v.pref, v.off].map(b => b ? 1 : 0).join(''); };
    const at = { items: { cat: { name: 'Fun', alts: { members: ['item:cat', 'item:a', 'item:b', 'c'], pref: 'item:a', unavail: ['item:b', 'item:cat'] } }, a: { name: 'A' }, b: { name: 'B' }, c: { name: 'C' }, d: { name: 'D' },
      own: { name: 'O', alts: { members: ['item:own'], pref: 'item:own' } }, odd: { name: 'Odd', jreq: [] } }, components: {}, meta: { calId: 'cal', boardIds: {} } };
    C.ok('Budget.Marks: marked, preferred and unavailable among the choices an item is one of, or its own; a bare id, an item that is no choice or is not there has none',
      ['cat', 'a', 'b', 'c', 'd', 'own', 'nope'].map(id => id + ':' + marks(at, id)).join() === 'cat:101,a:110,b:101,c:000,d:000,own:110,nope:000', ['cat', 'a', 'b', 'c', 'd', 'own', 'nope'].map(id => id + ':' + marks(at, id)).join());
    at.items.cat.alts.members.push('item:odd');
    C.ok('...an item whose saved fields are not Budget\'s (a requirement saved as a list) is not there to the circuit, so it has no marks', marks(at, 'odd') === '000' && marks(at, 'a') === '110', marks(at, 'odd'));
    at.items.a.alts = null;
    C.ok('...nor one with alts: null (null fits no option), while the rest keep theirs', marks(at, 'a') === '000' && marks(at, 'cat') === '101', marks(at, 'a'));
    /* Budget.Cash (1.8.179) on a made-up atlas */
    C.ok('Budget\'s cash list screen takes its rows from Budget.Cash', !BF.failed && JSON.stringify(BF.value.screens['cash-list'].facts) === '{"fn":"Budget.Cash","args":{}}');
    const cashOf = a => { F.clear(); const v = W.Exp7Lang.score(bc, 'Budget.Cash', {}, a); return v === F.FAIL ? 'FAIL' : ['cash', 'owned', 'unmarked'].map(k => k + ':' + v.cash.rows[k].map(r => r.id + '=' + r.amount + '@' + r.asOf).join('/')).join(' '); };
    const ca = { items: { wallet: { name: 'Wallet', values: { assetKind: 'cash', amount: 120.5, asOf: '2026-11-01' } }, bank: { name: 'Bank', values: { assetKind: 'cash', amount: 2400 } },
      bike: { name: 'Bike', values: { assetKind: 'owned', amount: 640, asOf: '2026-10-02' } }, jar: { name: 'Jar', values: { amount: 15 } }, odd: { name: 'Odd kind', values: { assetKind: 'gold', amount: 9 } },
      none: { name: 'No amount', values: { assetKind: 'cash' } }, bare: { name: 'Bare', values: { assetKind: 'cash', amount: 1 } }, novals: { name: 'No values' },
      cost: { name: 'Old cost', values: { assetKind: 'cash', cost: 30 } }, text: { name: 'Text amount', values: { assetKind: 'cash', amount: '30' } }, nul: { name: 'Null alts', alts: null, values: { assetKind: 'owned', amount: 5 } } },
      components: { assets: { items: ['item:bank', 'item:bike', 'item:jar', 'item:odd', 'item:none', 'bare', 'item:novals', 'item:cost', 'item:text', 'item:nul', 'item:ghost', 'item:wallet'] }, cal: { items: [] } },
      meta: { calId: 'cal', boardIds: { asset: 'assets' } } };
    C.ok('Budget.Cash: the asset board\'s items with an amount, in the board\'s order, as cash, owned or neither, as of their day or ""',
      cashOf(ca) === 'cash:bank=2400@/wallet=120.5@2026-11-01 owned:bike=640@2026-10-02 unmarked:jar=15@/odd=9@', cashOf(ca));
    C.ok('...leaving out alone a bare id, an item that is not there, has no values or no amount, has only a cost, an amount saved as text, or alts: null', !/bare|ghost|none|novals|cost|text|nul=/.test(cashOf(ca)));
    C.ok('...an empty board gives three empty lists', cashOf(Object.assign({}, ca, { components: { assets: { items: [] }, cal: { items: [] } } })) === 'cash: owned: unmarked:');
    C.ok('...and it fails when the atlas names no asset board, or the board is not there', cashOf(Object.assign({}, ca, { meta: { calId: 'cal', boardIds: {} } })) === 'FAIL'
      && cashOf(Object.assign({}, ca, { meta: { calId: 'cal', boardIds: { asset: 'nope' } } })) === 'FAIL');
    /* Budget.Monthly (1.8.181) on made-up atlases */
    C.ok('Budget\'s monthly screen takes its rows from Budget.Monthly, for the ledger\'s month and day', !BF.failed
      && JSON.stringify(BF.value.screens.monthly.facts) === '{"fn":"Budget.Monthly","args":{"Month":{"$":"ledgerMonth"},"Through":{"$":"ledgerDay"}}}');
    const monthly = (a, m = '2026-12', t = '2026-12-13') => { F.clear(); const v = W.Exp7Lang.score(bc, 'Budget.Monthly', { Month: m, Through: t }, a); return v === F.FAIL ? null : v; };
    const rowsOf = v => [].concat(...v.groups.map(g => g.rows.map(r => ({ gi: g.gi, id: r.id, date: r.date, income: r.income, amount: r.amount }))));
    const canonRows = l => l.map(r => r.date + '|' + r.id + '|' + (r.income ? 'in' : 'out') + '|' + r.amount.toFixed(6)).sort().join('\n');
    const cents = x => Math.round(x * 100) / 100;
    { const rnd = seeded(181); let rb = 0, gb = 0, ob = 0, first = '';
      for (let t = 0; t < 60; t++) { const A = monthlyAtlas(rnd), want = ledgerRows(W, A, '2026-12', '2026-12-13'), v = monthly(A);
        if (!v) { rb++; gb++; if (!first) first = t + ' FAIL ' + JSON.stringify(F.records()); continue; }
        const got = rowsOf(v);
        if (canonRows(got) !== canonRows(want)) { rb++; if (!first) first = t + ' rows'; }
        const kind = r => !r.date ? 3 : r.scheduled ? 2 : r.income ? 0 : 1;
        const wg = [0, 1, 2, 3].map(gi => want.filter(r => kind(r) === gi)).map((l, gi) => { if (!l.length) return null;
          const mixed = gi < 3 && l.some(r => r.income) && l.some(r => !r.income), net = l.reduce((s, r) => s + (r.income ? r.amount : -Math.abs(r.amount)), 0);
          return gi + ':' + l.length + ':' + (gi === 3 ? 0 : cents(mixed || l[0].income ? net : net)) + (mixed ? 'm' : ''); }).filter(Boolean);
        const dated = want.filter(r => r.date), gg = v.groups.map(g => g.gi + ':' + g.rows.length + ':' + cents(g.total) + (g.mixed ? 'm' : ''));
        if (wg.join() !== gg.join() || v.dated !== dated.length > 0 || cents(v.monthTotal) !== cents(dated.reduce((s, r) => s + (r.income ? r.amount : -Math.abs(r.amount)), 0))) { gb++; if (!first) first = t + ' groups ' + wg.join() + ' | ' + gg.join(); }
        if (v.groups.some(g => g.gi < 3 && g.rows.some((r, i) => i > 0 && g.rows[i - 1].date > r.date))) { ob++; if (!first) first = t + ' order'; } }
      C.ok('Budget.Monthly: the same rows as the journal\'s ledger model on 60 made-up boards (every kind of schedule, choices, requirements)', rb === 0, first);
      C.ok('...in the same four groups, with the same counts, totals (pay less costs when a group has both) and month total', gb === 0, first);
      C.ok('...each dated group by day', ob === 0, first); }
    const mi = { items: {
        rent: { name: 'Rent', values: { date: '2026-12-01', repeat: 'monthly', charge: 'per', amount: 900 } },
        pay: { name: 'Pay', values: { date: '2026-12-01', repeat: 'every', every: 14, charge: 'per', amount: 1500 } },
        gym: { name: 'Gym', values: { date: '2026-12-01', repeat: 'weekly', on: [1, 4], charge: 'per', amount: 5, ex: { '2026-12-03': { skip: true }, '2026-12-07': { moved: '2026-12-20' }, '2026-12-10': { amount: 8 } } } },
        bus: { name: 'Bus', values: { date: '2026-12-14', repeat: 'once', charge: 'per', amount: 2.5 } },
        gift: { name: 'Gift', values: { amount: 30 } }, idea: { name: 'Idea', values: {} },
        water: { name: 'Water', values: { kind: 'resource', date: '2026-12-02', repeat: 'daily', charge: 'per', amount: 3 } },
        cash: { name: 'Cash', values: { type: 'asset', assetKind: 'cash', amount: 50, date: '2026-12-01', charge: 'per' } } },
      components: { exp: { items: ['item:gym', 'item:rent', 'item:bus', 'item:gift', 'item:idea', 'item:water', 'item:cash'] }, inc: { items: ['item:pay'] }, cal: { items: [] } },
      meta: { calId: 'cal', boardIds: { expense: 'exp', income: 'inc' } } };
    const shown = v => v ? v.groups.map(g => g.gi + '[' + g.rows.map(r => r.id + '@' + r.date.slice(8) + '=' + r.amount).join(' ') + ']' + g.total + (g.mixed ? 'm' : '')).join(' ') + ' total ' + v.monthTotal : 'FAIL';
    C.ok('Budget.Monthly: through the 13th, costs and pay dated so far, the rest of the month, and the items with an amount and no date; on one day, board order',
      shown(monthly(mi)) === '0[pay@01=1500]1500 1[gym@01=5 rent@01=900 gym@10=8]-913 2[gym@14=5 bus@14=2.5 pay@15=1500 gym@17=5 gym@20=5 gym@21=5 gym@24=5 gym@28=5 pay@29=1500 gym@31=5]2962.5m 3[gift@=30]0 total 3549.5', shown(monthly(mi)));
    C.ok('...an occurrence skipped, moved or with its own amount as the item\'s changes say; a resource, an asset and an item with no amount and no date are left out',
      !/water|cash|idea/.test(shown(monthly(mi))) && !/gym@03|gym@07/.test(shown(monthly(mi))));
    { const both = Object.assign({}, mi, { components: Object.assign({}, mi.components, { exp: { items: ['item:pay', 'item:rent'] } }) });
      C.ok('...an item on both boards is listed once, as the expense board has it', shown(monthly(both)) === '1[pay@01=1500 rent@01=900]-2400 2[pay@15=1500 pay@29=1500]-3000 total -5400', shown(monthly(both))); }
    C.ok('...through the month\'s last day, everything dated is through today; pay on its own board', shown(monthly(Object.assign({}, mi, { components: Object.assign({}, mi.components, { exp: { items: ['item:rent'] } }) }), '2026-12', '2026-12-31'))
      === '0[pay@01=1500 pay@15=1500 pay@29=1500]4500 1[rent@01=900]-900 total 3600', shown(monthly(Object.assign({}, mi, { components: Object.assign({}, mi.components, { exp: { items: ['item:rent'] } }) }), '2026-12', '2026-12-31')));
    C.ok('...and fails when the atlas names no expense board, or the month or the day is not one', monthly(Object.assign({}, mi, { meta: { calId: 'cal', boardIds: { income: 'inc' } } })) === null
      && monthly(mi, '2026-13') === null && monthly(mi, '2026-12', 'soon') === null);
    { const items = {}, exp = [], inc = [];
      for (let i = 0; i < 150; i++) { const id = 'i' + i; items[id] = { name: 'N' + i, values: { date: '2026-11-0' + (1 + i % 9), repeat: ['daily', 'weekly', 'monthly', 'weekdays', 'once'][i % 5], charge: 'per', amount: 1 + i, ex: { '2026-12-05': { skip: true } } } }; (i % 4 ? exp : inc).push('item:' + id); }
      for (let c = 0; c < 7; c++) { const m = ['item:i' + c, 'item:i' + (c + 1)]; items['c' + c] = { name: 'C', values: {}, alts: { members: m }, state: { userPick: m[1], prev: m[0] } }; exp.push('item:c' + c); }
      const v = monthly({ items, components: { exp: { items: exp }, inc: { items: inc }, cal: { items: [] } }, meta: { calId: 'cal', boardIds: { expense: 'exp', income: 'inc' } } });
      C.ok('Budget.Monthly: 150 items, 1,700 rows of a month, within the language\'s step bound', v !== null && rowsOf(v).length > 1600, v ? String(rowsOf(v).length) : JSON.stringify(F.records())); } }

  const prev = prevPath(); C.info('previous release lean', prev);
  const loadPrev = () => loadLean(prev, { patch: s => exposeEntries(s) });
  let n = 0;
  for (const variant of VARIANTS) for (const c of SCREEN_CASES.concat(MORE_CASES)) {
    const out = [];
    for (const L of [load, loadPrev]) { const { W: X, A, M } = await screenCase(L, variant, c); if (c.tweak) c.tweak(A);
      const r = attempt(X, 'test.screen', () => X.Exp7Journal.screenModel(c.route, screenCtx(X, A, M, c.route)));
      out.push(r.failed ? 'FAIL ' + JSON.stringify(r.records) : JSON.stringify(canon(c.route === 'monthly' ? oneDay(r.value) : r.value))); }
    n++; C.ok(variant + ' / ' + c.name + ': the same parts as when the screens were code', out[0] === out[1] && !out[0].startsWith('FAIL'), out[0].slice(0, 300) + ' | ' + out[1].slice(0, 300));
  }
  C.info('screen cases compared', n);
  /* Home: the same views, places, height and rects as when it was code */
  const ser = h => JSON.stringify({ H: h.H, colW: h.colW, padX: h.padX, positions: h.positions,
    Ls: Object.fromEntries(Object.keys(h.Ls).map(k => [k, { H: h.Ls[k].H, W: h.Ls[k].W, glyphs: h.Ls[k].glyphs, hits: h.Ls[k].hits, texts: h.Ls[k].texts, nodes: h.Ls[k].nodes }])),
    table: Array.from(h.table.rects.entries()) }, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v);
  let hn = 0;
  for (const variant of VARIANTS) for (const st of HOME_STATES) for (const width of [320, 390, 1024]) {
    const out = [];
    for (const L of [load, loadPrev]) { const { W: X, A, M } = await homeCase(L, variant, st);
      const r = attempt(X, 'test.home', () => X.Exp7Journal.homeLayout(homeInput(X, A, M, width)));
      out.push(r.failed ? 'FAIL ' + JSON.stringify(r.records) : ser(r.value)); }
    hn++; C.ok(variant + ' / Home ' + st.name + ' at ' + width + ': the same layout as when Home was code', out[0] === out[1] && !out[0].startsWith('FAIL'), out[0].slice(0, 200) + ' | ' + out[1].slice(0, 200));
  }
  C.info('Home cases compared', hn);

  /* an instance of Budget (1.8.167): its own screens file and circuit */
  { const c = SCREEN_CASES[0], { W: X, A, M } = await screenCase(load, VARIANTS[0], c), J = X.Exp7Journal, FX = X.Exp7Fail;
    const block = JSON.parse(X.document.getElementById('screens-budget').textContent), mine = JSON.parse(JSON.stringify(block));
    const changed = 'Tap an item to change it or record what happened.', at = JSON.stringify(mine.screens[c.route]);
    mine.screens[c.route] = JSON.parse(at.split(JSON.stringify(changed)).join(JSON.stringify('Changed in the instance')));
    const model = () => attempt(X, 'test.instance', () => J.screenModel(c.route, screenCtx(X, A, M, c.route)));
    const circ = X.Exp7AtlasApps.load({ builtIn: JSON.parse(X.document.getElementById('builtin-apps').textContent).apps, atlas: [{ format: 'exp7-app/3', id: 'app5', name: 'Mine', language: X.Exp7Lang.version(), owns: ['items'], using: [], uses: [], views: [],
      circuit: 'atlas := struct{items:[string]int}\nPut(Item:string)<transacts><decides>:void = { set Atlas.items[Item] = 7 }\nNewCost.Subscribe(Put)\n', base: { app: 'budget', as: 'instance' } }] });
    C.ok('the test instance loads (made-up circuit, the instance owning items of its own atlas)', circ !== FX.FAIL && !!circ.apps.app5, JSON.stringify(FX.records()));
    const art = JSON.parse(X.document.getElementById('art-budget-journal').textContent), AR = X.Exp7Art, budgetPack = AR.pack('budget');
    const ships = model(), bad = [null, {}, { app: 'budget', circuit: 1 }, { app: 'app5', circuit: circ.apps.app5.circuit }, { app: 'budget', circuit: circ.apps.app5.circuit, screens: mine, art: art },
      { app: '1x', circuit: circ.apps.app5.circuit, screens: mine, art: art }, { app: 'app5', circuit: circ.apps.app5.circuit, screens: mine }, { app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: [] }, { app: 'budget' }, { app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: art }];
    C.ok('run refuses anything but { app: \'budget\', layout } or an instance\'s { app, circuit, screens, art, layout } (APP_INVALID), and the run stays', bad.every(r => { const x = attempt(X, 'test.instance', () => J.run(r)); return x.failed && x.records.some(f => f.code === 'APP_INVALID'); }) && J.running() === 'budget');
    C.ok('Budget as it ships shows its own text (' + changed + ')', !!changed && !ships.failed && JSON.stringify(ships.value).includes(JSON.stringify(changed)) && !JSON.stringify(ships.value).includes('Changed in the instance'), JSON.stringify(ships.records));
    /* the instance's own art (1.8.169): a made-up pack name on a copy of Budget's art */
    const mineArt = JSON.parse(JSON.stringify(art)); mineArt.pack = 'made-up-instance';
    const r1 = attempt(X, 'test.instance', () => J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: mineArt, layout: null, packs: {} }));
    const inst = model(), made = attempt(X, 'test.instance', () => J.budgetChange({ items: {} }, 'NewCost', { Item: 'x' }));
    C.ok('with the instance\'s run, its screens file is what the screen shows', !r1.failed && J.running() === 'app5' && !inst.failed && JSON.stringify(inst.value).includes('Changed in the instance'), JSON.stringify(inst.records));
    C.ok('...its art is what Budget\'s screens draw, assigned whole with nothing recorded', !r1.failed && r1.records.length === 0 && AR.pack('budget') !== budgetPack && AR.pack('budget').name === 'made-up-instance', JSON.stringify(r1.records));
    C.ok('...and its circuit is what a change comes from', !made.failed && JSON.stringify(made.value) === JSON.stringify([{ path: 'items/x', op: 'set', value: 7 }]), JSON.stringify(made));
    const gap = JSON.parse(JSON.stringify(mineArt)); gap.pieces.pop();
    const rg = attempt(X, 'test.instance', () => J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: gap, layout: null, packs: {} }));
    C.ok('an instance whose art leaves a slot undrawn runs, each gap recorded alone (ART_MISSING), never filled from Budget\'s art', !rg.failed && rg.records.length > 0 && rg.records.every(f => f.code === 'ART_MISSING' && /^art\.assign:budget:/.test(f.context))
      && AR.pack('budget').name === 'made-up-instance' && AR.pack('budget').pieces.size === art.pieces.length - 1, JSON.stringify(rg.records.slice(0, 2)));
    const rn = attempt(X, 'test.instance', () => J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: null, layout: null, packs: {} }));
    C.ok('an instance with no art of its own runs with no pack at all (ART_MISSING, in context art.run:app5): Budget\'s art is not drawn in its place', !rn.failed && AR.pack('budget') === null
      && rn.records.length === 1 && rn.records[0].code === 'ART_MISSING' && rn.records[0].context === 'art.run:app5', JSON.stringify(rn.records));
    const rx = attempt(X, 'test.instance', () => J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: mine, art: { format: 'exp7-art-pack/2' }, layout: null, packs: {} }));
    C.ok('...and so does one whose art is not a pack', !rx.failed && AR.pack('budget') === null && rx.records.some(f => f.context === 'art.run:app5'), JSON.stringify(rx.records));
    const badFile = attempt(X, 'test.instance', () => { J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: { format: 'exp7-screens/2' }, art: mineArt, layout: null, packs: {} }); return J.screenModel(c.route, screenCtx(X, A, M, c.route)); });
    C.ok('an instance whose screens file is not one fails its screens alone (APP_INVALID, in context budget:screens:app5)', badFile.failed && badFile.records.some(f => f.code === 'APP_INVALID' && /budget:screens:app5/.test(f.context)), JSON.stringify(badFile.records));
    /* 1.8.176: a part with a prop its component does not take fails its view; in free boxes that view is left out alone and the
       rest of Home draws as if it were not there, in the column (where the views below are placed from it) Home fails with the
       reason recorded. align on a Heading draws. */
    const homeAt = sections => attempt(X, 'test.instance', () => J.homeLayout(Object.assign(homeInput(X, A, M, 390), sections === undefined ? {} : { sections })));
    const withHeading = extra => { const f = JSON.parse(JSON.stringify(block)); Object.assign(f.screens.home.views.find(v => v.name === 'agenda').parts.find(q => q.c === 'Heading'), extra);
      return attempt(X, 'test.instance', () => J.run({ app: 'app5', circuit: circ.apps.app5.circuit, screens: f, art: mineArt, layout: null, packs: {} })); };
    const rc = withHeading({ align: 'center' }), hc = homeAt();
    C.ok('an instance with align center on its agenda Heading draws Home whole, nothing recorded (1.8.176)', !rc.failed && !hc.failed && hc.records.length === 0 && Object.keys(hc.value.positions).join() === 'page,calendar,agenda,plan,links', JSON.stringify([rc.records, hc.records]));
    const boxes = {}; Object.keys(hc.value.positions).forEach((k, n) => { const q = hc.value.positions[k]; boxes[k] = { box: { x: q[0], y: q[1], w: q[2], h: q[3], turn: 0 }, depth: n + 1 }; });
    const hcb = homeAt(boxes);
    const ro = withHeading({ colour: 'red' }), ho = homeAt(), hb = homeAt(boxes);
    C.ok('...with a prop Heading does not take, in free boxes agenda is left out alone (screens.view:budget:agenda, which prop) and the other views draw where they did', !ro.failed && !hcb.failed && !hb.failed
      && Object.keys(hb.value.positions).join() === 'page,calendar,plan,links' && ['page', 'calendar', 'plan', 'links'].every(k => JSON.stringify(hb.value.positions[k]) === JSON.stringify(hcb.value.positions[k]))
      && hb.records.length === 1 && hb.records[0].code === 'COMPONENT_INVALID' && hb.records[0].context === 'screens.view:budget:agenda' && hb.records[0].detail === 'takes no prop colour', JSON.stringify([ro.records, hb.records, hb.value && Object.keys(hb.value.positions)]));
    C.ok('...and in the column Home fails, saying which prop', ho.failed && ho.records.length === 1 && ho.records[0].code === 'COMPONENT_INVALID' && ho.records[0].detail === 'takes no prop colour', JSON.stringify(ho.records));
    const rb = attempt(X, 'test.instance', () => J.run({ app: 'budget', layout: null, packs: {} })), back = model();
    C.ok('run back to Budget shows Budget\'s own screens again', J.running() === 'budget' && !back.failed && JSON.stringify(canon(back.value)) === JSON.stringify(canon(ships.value)));
    C.ok('...and draws Budget\'s own art again, with nothing recorded', !rb.failed && rb.records.length === 0 && AR.pack('budget').name === art.pack && AR.pack('budget').pieces.size === art.pieces.length, JSON.stringify(rb.records)); }

  /* free boxes (1.8.170): an app's sections in boxes of their own */
  { const { W: X, A, M } = await homeCase(load, VARIANTS[0], HOME_STATES[0]), J = X.Exp7Journal, FX = X.Exp7Fail, SC = X.Exp7Screens;
    const home = (w, sections) => attempt(X, 'test.boxes', () => J.homeLayout(Object.assign(homeInput(X, A, M, w), sections === undefined ? {} : { sections })));
    const col = home(390, null);
    C.ok('with no layout (sections null) Home is the column: the views at their places, drawn in place order', !col.failed && col.value.order === null && Object.keys(col.value.positions).join() === 'page,calendar,agenda,plan,links', JSON.stringify(col.records));
    const BX = (x, y, w, h, turn) => ({ x, y, w, h, turn });
    const asColumn = {}; Object.keys(col.value.positions).forEach((k, i) => { const q = col.value.positions[k]; asColumn[k] = { box: BX(q[0], q[1], q[2], q[3], 0), depth: i + 1 }; });
    const same = home(390, asColumn);
    C.ok('a box for each view where the column puts it lays out the same views at the same places, each only moved', !same.failed && JSON.stringify(same.value.positions) === JSON.stringify(col.value.positions)
      && Object.keys(same.value.Ls).every(k => same.value.Ls[k].W === col.value.Ls[k].W && same.value.Ls[k].H === col.value.Ls[k].H && same.value.xf[k].slice(0, 4).join() === '1,0,0,1'), JSON.stringify(same.records));
    const lowest = Math.max(...Object.values(col.value.positions).map(q => q[1] + q[3]));
    /* viewPad is 8 in Budget's journal tokens; the column's page ends at the screens file's height instead */
    C.ok('...and the page ends viewPad below the lowest box', !same.failed && same.value.H === Math.ceil(lowest + 8), same.value && [same.value.H, lowest].join());
    const free = { page: { box: BX(0, 0, 390, 76, 0), depth: 1 }, calendar: { box: BX(20, 100, 200, 220, 10), depth: 3 }, links: { box: BX(0, 400, 390, 175, 0), depth: 2 } };
    const fr = home(390, free), cal = fr.value && fr.value.Ls.calendar, M0 = fr.value && fr.value.xf.calendar, k0 = cal ? Math.min(200 / cal.W, 220 / cal.H) : 0;
    C.ok('a view with no box is left out, with nothing recorded', !fr.failed && fr.records.length === 0 && Object.keys(fr.value.Ls).sort().join() === 'calendar,links,page', JSON.stringify(fr.records));
    C.ok('a view in a box narrower than the column is laid out at the column\'s width and shrunk to fit its box, wide and high (never grown)', !fr.failed && cal.W === 390 && Math.abs(Math.hypot(M0[0], M0[1]) - k0) < 1e-9 && k0 < 1
      && Math.abs(Math.atan2(M0[1], M0[0]) * 180 / Math.PI - 10) < 1e-9, JSON.stringify(M0));
    const ctr = [M0[0] * cal.W / 2 + M0[2] * cal.H / 2 + M0[4], M0[1] * cal.W / 2 + M0[3] * cal.H / 2 + M0[5]];
    C.ok('...centred across its box and turned about the box\'s centre', Math.abs(ctr[0] - 120) < 1e-6 && Math.abs(ctr[1] - (100 + cal.H * k0 / 2)) < 1e-6, JSON.stringify(ctr));
    C.ok('...its place on the page is the bounds of its turned box, and its hits are mapped with it', JSON.stringify(fr.value.positions.calendar) === JSON.stringify(SC.mapRect(M0, [0, 0, cal.W, cal.H])));
    C.ok('the views are drawn by depth, lowest first', !fr.failed && fr.value.order.join() === 'page,links,calendar', fr.value && fr.value.order.join());
    const wide = home(1440, free);
    C.ok('the boxes scale with the column: at 1440 the column is wider, and so is every box', !wide.failed && wide.value.colW > 390 && Math.abs(wide.value.positions.links[2] - wide.value.colW) < 1e-9 && wide.value.positions.links[0] === wide.value.padX, JSON.stringify(wide.value && wide.value.positions.links));
    /* the run takes the layout view */
    const CO = X.Exp7Composer, view = (layers) => ({ format: CO.REPO.format, id: 'budget', name: 'Budget (every copy)', layers });
    const lv = view([{ id: 'calendar', name: 'Calendar', box: BX(20, 100, 200, 220, 10), depth: 3, section: 'calendar' }, { id: 'links', name: 'Links', box: BX(0, 400, 390, 175, 0), depth: 2, section: 'links' }, { id: 'page', name: 'Page', box: BX(0, 0, 390, 76, 0), depth: 1, section: 'page' }]);
    const rl = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: lv, packs: {} })), byRun = home(390);
    C.ok('a run with a layout lays Home out in its boxes', !rl.failed && rl.records.length === 0 && !byRun.failed && JSON.stringify(byRun.value.positions) === JSON.stringify(fr.value.positions) && byRun.value.order.join() === 'page,links,calendar', JSON.stringify(rl.records.concat(byRun.records)));
    const art = { id: 'sky', name: 'Sky', box: BX(0, 0, 10, 10, 0), depth: 4, art: [{ name: 'sky.json', sha256: 'a'.repeat(64) }] };
    const badRuns = [view([]), { format: 'exp7-view/4', id: 'budget', name: 'x', layers: lv.layers }, 'layout'];
    C.ok('a layout that is not a view, or has no layers, fails the run, and the run stays', badRuns.every(b => { const x = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: b, packs: {} })); return x.failed; })
      && JSON.stringify(home(390).value.positions) === JSON.stringify(fr.value.positions));
    const back = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: null, packs: {} })), colAgain = home(390);
    /* 1.8.172 (Matthew 2026-12-06: "it's missing the add layer button and title"): a layout holds the person's own art layers
       too, drawn by depth among the sections, each its own fail point */
    const skyPack = { format: 'exp7-art-pack/1', pack: 'sky', version: 1, pieces: [{ component: 'Layer', slot: 'layer.art', pack: 'sky', version: 1, viewBox: [0, 0, 10, 10], fit: 'stretch', supports: { w: [1, 100000], h: [1, 100000] },
      variants: { layer: { idle: [['rect', 0, 0, 10, 10, '#336699']] } }, motion: { loop: null, transitions: 'state-table' }, references: ['made-up test art'], source: 'sky.svg' }] };
    const skyPiece = CO.pieceOf(skyPack), sky = { box: BX(240, 100, 120, 60, 0), depth: 2 };
    const withSky = attempt(X, 'test.boxes', () => J.homeLayout(Object.assign(homeInput(X, A, M, 390), { sections: free, layers: { sky: Object.assign({ piece: skyPiece }, sky) } })));
    const skyL = withSky.value && withSky.value.Ls['layer:sky'];
    C.ok('an art layer in a layout is drawn as a view of its own, layer:ID, by depth among the sections (beside Links on depth 2)', !withSky.failed && withSky.records.length === 0 && withSky.value.order.join() === 'page,links,layer:sky,calendar'
      && !!skyL && skyL.nodes.length === 1 && skyL.nodes[0].items.length === 1, JSON.stringify(withSky.records) + (withSky.value ? withSky.value.order.join() : ''));
    C.ok('...in its box, and the sections stay where they were', !withSky.failed && ['page', 'links', 'calendar'].every(k => JSON.stringify(withSky.value.positions[k]) === JSON.stringify(fr.value.positions[k]))
      && withSky.value.positions['layer:sky'][2] > 0 && withSky.value.positions['layer:sky'][0] > withSky.value.positions.calendar[0], JSON.stringify(withSky.value && withSky.value.positions['layer:sky']));
    const noDraw = Object.assign({}, skyPiece, { variants: { other: skyPiece.variants.layer } });
    const oneBad = attempt(X, 'test.boxes', () => J.homeLayout(Object.assign(homeInput(X, A, M, 390), { sections: free, layers: { sky: Object.assign({ piece: skyPiece }, sky), dim: { box: BX(0, 600, 50, 50, 0), depth: 1, piece: noDraw } } })));
    C.ok('an art layer that does not draw fails alone (screens.layer:budget:ID), recorded, and the rest is laid out', !oneBad.failed && oneBad.value.order.join() === 'page,links,layer:sky,calendar'
      && oneBad.records.length === 1 && oneBad.records[0].context === 'screens.layer:budget:dim' && oneBad.records[0].code === 'ART_MISSING', JSON.stringify(oneBad.records));
    const noLayers = attempt(X, 'test.boxes', () => J.homeLayout(Object.assign(homeInput(X, A, M, 390), { sections: free, layers: null })));
    C.ok('free boxes need their art layers by id ({} for none): none implied', noLayers.failed, JSON.stringify(noLayers.records));
    const skyLayer = { id: 'sky', name: 'Sky', box: sky.box, depth: 2, art: [{ name: 'sky.json', sha256: 'a'.repeat(64) }] };
    const lvSky = view([lv.layers[0], skyLayer, lv.layers[1], lv.layers[2]]);
    const rs = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: lvSky, packs: { sky: { value: skyPack } } })), bySky = home(390);
    C.ok('a run whose layout has an art layer and its pack draws it, by depth', !rs.failed && rs.records.length === 0 && !bySky.failed && bySky.value.order.join() === 'page,links,layer:sky,calendar', JSON.stringify(rs.records.concat(bySky.records)));
    const missing = [[{}, 'its art pack was not read'], [{ sky: { why: 'made-up read failure' } }, 'made-up read failure'], [{ sky: { value: { format: 'exp7-art-pack/1', pack: 'sky', version: 1, pieces: [] } } }, 'no Layer / layer.art piece']];
    C.ok('an art layer with no pack, an unread one or one with no Layer piece fails alone (budget.layer:budget:sky), recorded, and the app runs without it', missing.every(([packs, why]) => {
      const x = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: lvSky, packs })), h = home(390);
      return !x.failed && x.records.length === 1 && x.records[0].context === 'budget.layer:budget:sky' && x.records[0].detail.includes(why) && !h.failed && h.value.order.join() === 'page,links,calendar'
        && JSON.stringify(h.value.positions) === JSON.stringify(fr.value.positions); }));
    const lvGroup = view([lv.layers[0], { id: 'g1', name: 'Copy', box: sky.box, depth: 2, group: 'stars' }, lv.layers[1], lv.layers[2]]);
    const rgp = attempt(X, 'test.boxes', () => J.run({ app: 'budget', layout: lvGroup, packs: {} })), byG = home(390);
    C.ok('a copy of a group in an app\'s layout fails alone, and the sections run', !rgp.failed && rgp.records.length === 1 && rgp.records[0].context === 'budget.layer:budget:g1' && !byG.failed && byG.value.order.join() === 'page,links,calendar', JSON.stringify(rgp.records));
    const noPacks = [{ app: 'budget', layout: null }, { app: 'budget', layout: null, packs: [] }, { app: 'budget', layout: null, packs: null }];
    C.ok('a run with no packs (or packs that are not by layer id) is refused (APP_INVALID)', noPacks.every(r => { const x = attempt(X, 'test.boxes', () => J.run(r)); return x.failed && x.records.some(f => f.code === 'APP_INVALID'); }));
    C.ok('run with no layout: the column again', !back.failed && !colAgain.failed && colAgain.value.order === null && JSON.stringify(colAgain.value.positions) === JSON.stringify(col.value.positions));
    /* the preview the composer draws */
    FX.clear(); const pv = await J.preview({ atlas: A, file: null, sections: free, layers: {}, hostW: 390, day: HOME_STATES[0].day });
    C.ok('preview lays Home out away from its page, in the boxes given, as the page would', pv !== FX.FAIL && JSON.stringify(pv.positions) === JSON.stringify(fr.value.positions) && pv.order.join() === 'page,links,calendar', JSON.stringify(FX.records()));
    const pc = await J.preview({ atlas: A, file: null, sections: null, layers: {}, hostW: 390, day: HOME_STATES[0].day });
    const pvSky = await J.preview({ atlas: A, file: null, sections: free, layers: { sky: Object.assign({ piece: skyPiece }, sky) }, hostW: 390, day: HOME_STATES[0].day });
    C.ok('preview draws the layout\'s art layers by depth among the sections, as the page does (1.8.172)', pvSky !== FX.FAIL && pvSky.order.join() === 'page,links,layer:sky,calendar' && JSON.stringify(pvSky.positions) === JSON.stringify(withSky.value.positions), JSON.stringify(FX.records()));
    C.ok('...and with no sections, the column as it ships', pc !== FX.FAIL && JSON.stringify(pc.positions) === JSON.stringify(col.value.positions));
    /* 1.8.175: the renderer turns any group, child groups (every view's scroll group) and their clips included: a section turned
       10 degrees draws, and its taps land where it is drawn; a place that is not finite still fails alone (poseView) */
    const JV = X.JRViews, core = await JV.core(), L0 = fr.value.Ls.calendar, sc = core.createScene(L0.W, L0.H, 1); sc.load(JV.fullDL(L0, L0.W, L0.H));
    const pose = (m, t) => attempt(X, 'test.pose', () => JV.poseView(sc, m, t, { app: 'budget', component: 'calendar' }));
    const pq = pose([0.5, 0, 0, 0.5], [10, 20]), ph = pose([-1, 0, 0, -1], [L0.W, L0.H]);
    C.ok('poseView scales, moves and half-turns a whole view', !pq.failed && pq.value === true && !ph.failed && ph.value === true, JSON.stringify([pq.records, ph.records]));
    const p1 = pose([1, 0, 0, 1], [0, 0]); let tap = null;
    for (let y = 4; y < L0.H && !tap; y += 6) for (let x = 4; x < L0.W && !tap; x += 6) { const id = sc.hit(x, y); if (id !== null) tap = [x, y, id]; }
    const pt = pose([M0[0], M0[1], M0[2], M0[3]], [40, 30]), at = tap && [M0[0] * tap[0] + M0[2] * tap[1] + 40, M0[1] * tap[0] + M0[3] * tap[1] + 30];
    C.ok('...a view turned 10 degrees draws (no failure recorded), and a tap lands on the same part where the turn put it', !p1.failed && !pt.failed && pt.value === true && pt.records.length === 0
      && tap !== null && sc.hit(at[0], at[1]) === tap[2], JSON.stringify([pt.records, tap, at && sc.hit(at[0], at[1])]));
    const pn = pose([NaN, 0, 0, 1], [0, 0]);
    C.ok('...and a place that is not finite fails as its section\'s own failure (COMPONENT_INVALID), changing nothing', pn.failed && pn.records.length === 1
      && pn.records[0].code === 'COMPONENT_INVALID' && pn.records[0].component === 'calendar' && sc.hit(at[0], at[1]) === tap[2], JSON.stringify(pn.records));
    sc.free(); }
  return C;
}
