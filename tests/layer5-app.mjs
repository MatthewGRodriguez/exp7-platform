/* Layer app (docs/design-system.md section 10, phase 5): an Exp7 app is its atlas, its token sets, its art pack and its screens,
 * nothing else, checked when it opens (design-app, Exp7Apps), each part failing alone (1.8.94).
 * - design-app has no throw, try, catch, || default or literal colour, and its failure context has fail logic;
 * - Budget is defined and opened when the platform loads, with no failure: its two token sets are the checked journal and view
 *   sets, its pack is the assigned budget-journal pack and covers every component its screens draw, its routes are the screens
 *   the screens layer lays out, and its aliases lead to routes;
 * - strict fail and carry on (Matthew, 2026-11-16): only a definition not in the shape of its four parts keeps the app closed
 *   (a part missing or unknown, an atlas part without its functions, no token sets, routes that are not a list), failing with
 *   APP_INVALID; a failed open of an app that is open leaves the open app as it was;
 * - every other part fails alone: a token set that fails its check or is of no known kind, a missing pack block (the app opens
 *   with no pack), a pack that does not cover a component (the gap is recorded, the pack is assigned), a blank atlas that fails
 *   the app's own check (each atlas part alone), a route that is not a name or is named twice, an alias that is also a route or
 *   leads nowhere, a screen component not registered or not covered, a layout that is not a function: each is recorded in its
 *   own context and left out, and the app opens without it; reading a token set that was left out fails with TOKEN_MISSING,
 *   and Budget opened without its screens set draws no Home or screen while its views set still reads;
 * - Budget's atlas: a blank one passes its check and carries no view theme, a saved one is
 *   loaded as it was saved (no stale view theme; no board, membership, Budget mark or selection model filled in, 1.8.94), and an atlas missing its mark, its items, a board or the plan records that part
 *   alone (APP_INVALID, budget.atlas:part) and the check carries on with the rest;
 * - when Budget does not open, Home, every screen and the views fail with APP_INVALID and draw nothing;
 * - Budget's own page (budgetpkg) is cut down to storage, the shell's actions and the boot: no try or catch, no colours in its
 *   script, no default view styling or chrome-mode timers, and it makes, loads and checks its atlas through the opened app. */
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { fixtureAtlas } from './fixtures/budget.mjs';
import { SCREEN_CASES } from './fixtures/screens.mjs';

const clone = o => JSON.parse(JSON.stringify(o));
/* the code of the failure an attempt recorded first */
const code = r => (r.records[0] ? r.records[0].code : 'none');

export async function layerApp(load) {
  const C = Checks('app'), W = await load(), F = W.Exp7Fail, AP = W.Exp7Apps, T = W.Exp7Tokens, A = W.Exp7Art, D = W.Exp7Components, VC = W.Exp7ViewComponents;

  /* lint */
  const src = (W.__blocks.find(b => b.key === 'design-app') || {}).code || '', cs = codeOnly(src);
  C.ok('design-app is in the lean', !!src);
  C.ok('design-app: no throw, try or catch', !/\b(throw|try|catch)\b/.test(cs));
  C.ok('design-app: no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(cs));
  C.ok('design-app: no literal colours', !/#[0-9a-fA-F]{6}\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
  { const calls = (cs.match(/\bF\.context\(/g) || []).length, logic = (cs.match(/\}, function \(failure\) \{ F\.record\(failure\); \}\);/g) || []).length;
    C.ok('design-app: its two failure contexts (the open, and each part alone) have fail logic (' + calls + ')', calls === 2 && logic === 1 && /function alone\(id, part, check\) \{ return F\.context\('app\.open:' \+ id \+ ':' \+ part, check, function \(failure\) \{ F\.record\(failure\); \}\); \}/.test(src)); }
  C.ok('APP_INVALID is a failure code', F.CODES.includes('APP_INVALID'));

  /* Budget opened at load */
  C.ok('Budget is defined and opened when the platform loads', AP.defined().includes('budget') && AP.opened().includes('budget'));
  C.ok('opening Budget recorded no failure', F.records().length === 0, JSON.stringify(F.records()));
  const app = attempt(W, 'get', () => AP.get('budget')).value;
  C.ok('Budget has its four parts and nothing else', app && ['atlas', 'tokens', 'pack', 'screens'].every(k => app[k]) && Object.keys(app).sort().join() === 'atlas,id,pack,screens,tokens');
  { const j = attempt(W, 't', () => T.check('budget', T.BUDGET_JOURNAL)).value, v = attempt(W, 't', () => T.views('budget', T.VIEW_JOURNAL)).value;
    C.ok('its screens token set is the checked journal set', JSON.stringify(app.tokens.screens) === JSON.stringify(j));
    C.ok('its views token set is the checked view set in Budget\'s look', JSON.stringify(app.tokens.views) === JSON.stringify(v));
    C.ok('both token sets are frozen', Object.isFrozen(app.tokens.screens) && Object.isFrozen(app.tokens.views)); }
  C.ok('its pack is the assigned budget-journal pack', app.pack === A.pack('budget') && app.pack.name === 'budget-journal');
  { const covered = A.components('budget'), want = D.budget.concat(VC.views, VC.journal);
    C.ok('the pack is assigned for Budget\'s components and the views\' components', want.every(n => covered.includes(n)) && covered.length === want.length);
    C.ok('every component its screens draw is registered and covered', app.screens.components.every(n => D.get(n) && covered.includes(n))); }
  { const routes = app.screens.routes, cases = new Set(SCREEN_CASES.map(c => c.route)), home = ['home', 'add-item-home', 'date-picker-open', 'date-picker-closed'];
    C.ok('its routes are named once each', new Set(routes).size === routes.length);
    const screensFile = JSON.parse(W.document.getElementById('screens-budget').textContent), built = Object.keys(screensFile.screens); /* 1.8.166: Budget's screens are data (the screens-budget block) */
    C.ok('every route is Home\'s or a screen of Budget\'s screens file', routes.every(r => home.includes(r) || built.includes(r)), routes.filter(r => !home.includes(r) && !built.includes(r)).join(', '));
    C.ok('...and the screens file has no screen that is not a route', built.every(r => routes.includes(r)), built.filter(r => !routes.includes(r)).join(', '));
    C.ok('every screen the screens layer lays out is a route of the app', [...cases].every(r => routes.includes(r)), [...cases].filter(r => !routes.includes(r)).join(', '));
    C.ok('every alias leads to a route', Object.entries(app.screens.aliases).every(([k, v]) => !routes.includes(k) && routes.includes(v)));
    C.ok('a route resolves to itself and an alias to its route', attempt(W, 'r', () => AP.route(app, 'monthly')).value === 'monthly' && attempt(W, 'r', () => AP.route(app, 'ledger')).value === 'monthly');
    const r = attempt(W, 'r', () => AP.route(app, 'nowhere')); C.ok('an unknown route fails with APP_INVALID', r.failed && code(r) === 'APP_INVALID');
    const m = attempt(W, 'm', () => W.Exp7Journal.screenModel('nowhere', {})); C.ok('screenModel refuses a route the app does not have (APP_INVALID)', m.failed && code(m) === 'APP_INVALID'); }
  { const r = attempt(W, 'g', () => AP.get('nope')); C.ok('getting an app that never opened fails with APP_INVALID', r.failed && code(r) === 'APP_INVALID'); }

  /* broken definitions, each under its own id, then over Budget itself */
  const base = () => ({ atlas: app.atlas, tokens: { screens: { kind: 'journal', set: T.BUDGET_JOURNAL }, views: { kind: 'views', set: T.VIEW_JOURNAL } },
    pack: { block: 'art-budget-journal', components: D.budget.concat(VC.views, VC.journal) },
    screens: { routes: app.screens.routes.slice(), aliases: Object.assign({}, app.screens.aliases), components: D.budget.slice(), layout: Object.assign({}, app.screens.layout) } });
  /* what the app is drawn from: any of it failing keeps the app closed */
  const closed = [
    ['no pack part', d => { delete d.pack; }, 'APP_INVALID'],
    ['an unknown part', d => { d.theme = {}; }, 'APP_INVALID'],
    ['an atlas part without check', d => { d.atlas = { make: app.atlas.make, load: app.atlas.load }; }, 'APP_INVALID'],
    ['no token sets', d => { d.tokens = {}; }, 'APP_INVALID'],
    ['routes that are not a list', d => { d.screens.routes = 'home'; }, 'APP_INVALID']];
  { const d = base(); AP.define('test-ok', d); F.clear(); const r = AP.open('test-ok');
    C.ok('an app defined as Budget opens with nothing left out', r !== F.FAIL && AP.opened().includes('test-ok') && F.records().length === 0 && JSON.stringify(r.screens.routes) === JSON.stringify(app.screens.routes) && Object.keys(r.tokens).sort().join() === 'screens,views', JSON.stringify(F.records())); }
  closed.forEach(([what, edit, want], i) => { const d = base(), id = 'closed' + i; edit(d); AP.define(id, d); F.clear();
    const r = AP.open(id), recs = F.records(), rec = recs[0];
    C.ok('an app with ' + what + ' does not open (' + want + ')', r === F.FAIL && !AP.opened().includes(id) && rec && rec.code === want && recs.some(x => x.context === 'app.open:' + id), JSON.stringify(recs)); });
  /* each other part alone: recorded in its own context, left out, and the app opens without it */
  const alone = [
    ['a journal set with body under 17', d => { d.tokens.screens = { kind: 'journal', set: Object.assign({}, T.BUDGET_JOURNAL, { body: 16 }) }; }, 'TOKEN_FLOOR', 'tokens.screens', o => !('screens' in o.tokens) && 'views' in o.tokens],
    ['a journal set missing a key', d => { const s = Object.assign({}, T.BUDGET_JOURNAL); delete s.ink; d.tokens.screens = { kind: 'journal', set: s }; }, 'TOKEN_MISSING', 'tokens.screens', o => !('screens' in o.tokens) && 'views' in o.tokens],
    ['a views set with a colour that is not #rrggbb', d => { d.tokens.views = { kind: 'views', set: Object.assign({}, T.VIEW_JOURNAL, { ink: 'black' }) }; }, 'TOKEN_TYPE', 'tokens.views', o => !('views' in o.tokens) && 'screens' in o.tokens],
    ['a token set of no known kind', d => { d.tokens.views.kind = 'skin'; }, 'APP_INVALID', 'tokens.views', o => !('views' in o.tokens) && 'screens' in o.tokens],
    ['a screen component that is not registered', d => { d.screens.components = d.screens.components.concat(['Nowhere']); }, 'COMPONENT_INVALID', 'component.' + D.budget.length, o => JSON.stringify(o.screens.components) === JSON.stringify(D.budget)],
    ['screen components the pack is not checked to cover', d => { d.pack.components = VC.views.slice(); }, 'APP_INVALID', 'component.0', o => o.screens.components.length === 0],
    ['a route named twice', d => { d.screens.routes.push('monthly'); }, 'APP_INVALID', 'route.' + app.screens.routes.length, o => JSON.stringify(o.screens.routes) === JSON.stringify(app.screens.routes)],
    ['a route that is not a name', d => { d.screens.routes.push(42); }, 'APP_INVALID', 'route.' + app.screens.routes.length, o => JSON.stringify(o.screens.routes) === JSON.stringify(app.screens.routes)],
    ['an alias that leads to no route', d => { d.screens.aliases.ledger = 'nowhere'; }, 'APP_INVALID', 'alias.ledger', o => !('ledger' in o.screens.aliases) && attempt(W, 'r', () => AP.route(o, 'ledger')).failed],
    ['an alias that is also a route', d => { d.screens.aliases.monthly = 'home'; }, 'APP_INVALID', 'alias.monthly', o => !('monthly' in o.screens.aliases) && attempt(W, 'r', () => AP.route(o, 'monthly')).value === 'monthly'],
    ['a layout that is not a function', d => { d.screens.layout.home = 'homeLayout'; }, 'APP_INVALID', 'layout.home', o => !('home' in o.screens.layout) && Object.keys(o.screens.layout).length === Object.keys(app.screens.layout).length - 1],
    ['a pack block that is not in the lean', d => { d.pack.block = 'art-nowhere'; }, 'ART_MISSING', 'pack', o => o.pack === null && Object.keys(o.tokens).length === 2]];
  /* the pack and the atlas: their gaps fail alone inside Exp7Art and the app's atlas check */
  { const d = base(); d.pack.components = d.pack.components.concat(['TopBar']); AP.define('gap', d); F.clear(); const r = AP.open('gap'), recs = F.records();
    C.ok('an app whose pack does not cover a component opens, each gap recorded alone (ART_MISSING) and the pack assigned', r !== F.FAIL && r.pack && A.pack('gap') === r.pack && recs.length > 0 && recs.every(x => x.code === 'ART_MISSING' && x.context.startsWith('art.assign:gap:TopBar/')), JSON.stringify(recs.slice(0, 3))); }
  { const d = base(); d.atlas = Object.assign({}, app.atlas, { make: () => ({ meta: {} }) }); AP.define('blank', d); F.clear(); const r = AP.open('blank'), recs = F.records();
    C.ok('an app whose blank atlas fails its own check opens, each atlas part recorded alone', r !== F.FAIL && ['mark', 'items', 'components'].every(k => recs.some(x => x.code === 'APP_INVALID' && x.context === 'budget.atlas:' + k)), JSON.stringify(recs)); }
  alone.forEach(([what, edit, want, part, left], i) => { const d = base(), id = 'alone' + i; edit(d); AP.define(id, d); F.clear();
    const r = AP.open(id), recs = F.records(), rec = recs[0];
    C.ok('an app with ' + what + ' opens without it, the failure recorded alone (' + want + ')', r !== F.FAIL && AP.opened().includes(id) && rec && rec.code === want && rec.context === 'app.open:' + id + ':' + part && !recs.some(x => x.context === 'app.open:' + id), JSON.stringify(recs));
    C.ok('an app with ' + what + ': that part is left out and the rest is kept', r !== F.FAIL && left(r) && !!r.atlas && (part === 'pack' || !!r.pack)); });
  { const r = attempt(W, 't', () => AP.tokens(AP.get('alone0'), 'screens'));
    C.ok('reading a token set that was left out fails with TOKEN_MISSING', r.failed && code(r) === 'TOKEN_MISSING');
    C.ok('the token set that passed still reads', attempt(W, 't', () => AP.tokens(AP.get('alone0'), 'views')).value === AP.get('alone0').tokens.views); }
  { const d = base(); delete d.pack; AP.define('budget', d); F.clear();
    const r = AP.open('budget'), now = attempt(W, 'g', () => AP.get('budget')).value;
    C.ok('a failed open of Budget leaves the open Budget as it was', r === F.FAIL && now === app && A.pack('budget') === app.pack); }
  /* Budget opened without its screens token set: Home and the screens fail alone, the views still read their set */
  { const d = base(); d.tokens.screens = { kind: 'journal', set: Object.assign({}, T.BUDGET_JOURNAL, { body: 16 }) }; AP.define('budget', d); F.clear();
    const r = AP.open('budget'), J = W.Exp7Journal;
    C.ok('Budget opens without a screens token set that fails its check', r !== F.FAIL && AP.get('budget') === r && !('screens' in r.tokens) && F.records().length === 1 && F.records()[0].context === 'app.open:budget:tokens.screens', JSON.stringify(F.records()));
    [['Home', () => J.homeLayout({})], ['a screen', () => J.screenLayout({ hostW: 390, core: W.JRViews.__core(), fonts: [0, 1], model: { route: 'monthly', parts: [] }, live: '' })]]
      .forEach(([what, fn]) => { const x = attempt(W, 'x', fn); C.ok('without its screens token set, ' + what + ' fails with TOKEN_MISSING', x.failed && code(x) === 'TOKEN_MISSING', JSON.stringify(x.records)); });
    AP.define('budget', base()); F.clear(); const back = AP.open('budget');
    C.ok('Budget opened again with its definition has every part back', back !== F.FAIL && F.records().length === 0 && Object.keys(back.tokens).sort().join() === 'screens,views' && JSON.stringify(back.screens.routes) === JSON.stringify(app.screens.routes)); }

  /* Budget's atlas */
  { const blank = app.atlas.make(), r = attempt(W, 'a', () => app.atlas.check(blank));
    C.ok('a blank Budget atlas passes Budget\'s check', !r.failed, JSON.stringify(r.records));
    C.ok('a blank Budget atlas has the four type boards and the plan, all empty', ['expense', 'income', 'debt', 'asset'].every(t => blank.components[blank.meta.boardIds[t]].items.length === 0) && blank.components.reqs.items.length === 0);
    const views = Object.values(blank.components).filter(c => c && c.view);
    C.ok('a blank Budget atlas carries no view theme: Budget\'s look is its token sets', views.length > 0 && views.every(c => !c.view.theme));
    const saved = fixtureAtlas(W, 'ordinary'), once = app.atlas.load(clone(saved)), twice = app.atlas.load(clone(once));
    const rs = attempt(W, 'a', () => app.atlas.check(once));
    C.ok('a saved atlas, loaded, passes Budget\'s check', !rs.failed, JSON.stringify(rs.records));
    C.ok('loading a loaded atlas changes nothing', JSON.stringify(once) === JSON.stringify(twice));
    C.ok('loading keeps every item', Object.keys(once.items).sort().join() === Object.keys(saved.items).sort().join());
    C.ok('a saved atlas, loaded, carries no view theme', Object.values(once.components).every(c => !c || !c.view || !c.view.theme));
    { const old = clone(saved); delete old.meta.selModel; delete old.items.drive.state.userPick; const l = app.atlas.load(old);
      C.ok('loading leaves the selection as it was saved: a pick from before 1.8.57 is not moved on (Matthew, "Yes, stop both")', !('selModel' in l.meta) && !('userPick' in l.items.drive.state) && once.items.drive.state.userPick === 'item:bus'); }
    { const a = clone(saved); delete a.components[a.meta.boardIds.expense]; delete a.meta.budget; const l = app.atlas.load(a);
      C.ok('loading does not rebuild a missing board or mark the atlas as Budget\'s', !l.components[l.meta.boardIds.expense] && !('budget' in l.meta)); }
    { const a = clone(saved), cal = a.components[a.meta.calId], ref = cal.items[0], b = a.meta.boardIds; Object.values(b).forEach(id => { if (a.components[id]) a.components[id].items = a.components[id].items.filter(r => r !== ref); });
      const l = app.atlas.load(a); C.ok('loading does not put a calendar entry missing from its board back on it', ref && Object.values(b).every(id => !l.components[id] || !l.components[id].items.includes(ref))); }
    const bad = [['no Budget mark', a => { delete a.meta.budget; }, 'mark'], ['no expense board', a => { delete a.components[a.meta.boardIds.expense]; }, 'expense board'],
      ['a board without its items', a => { delete a.components[a.meta.boardIds.asset].items; }, 'asset board'], ['no plan', a => { delete a.components.reqs; a.meta.planId = 'nowhere'; }, 'plan'], ['no items', a => { delete a.items; }, 'items']];
    bad.forEach(([what, edit, part]) => { const a = clone(once); edit(a); const x = attempt(W, 'a', () => app.atlas.check(a));
      C.ok('an atlas with ' + what + ' records that part alone (APP_INVALID) and the check carries on', !x.failed && x.records.length === 1 && code(x) === 'APP_INVALID' && x.records[0].context === 'budget.atlas:' + part, JSON.stringify(x.records)); }); }

  /* Budget not open: nothing of Budget's lays out */
  { const V = await load({ patch: s => s.replace("root.Exp7Apps.open('budget');", "root.Exp7Fail.force('app.open:budget');root.Exp7Apps.open('budget');root.Exp7Fail.unforce();") });
    const FV = V.Exp7Fail, J = V.Exp7Journal, recs = FV.records();
    C.ok('a forced failure of Budget\'s open is recorded and Budget is not open', !V.Exp7Apps.opened().includes('budget') && recs.some(r => r.code === 'FORCED' && r.context === 'app.open:budget'), JSON.stringify(recs));
    C.ok('with Budget not open, its pack is not assigned', !V.Exp7Art.pack('budget'));
    const tries = [['Home', () => J.homeLayout({})], ['a screen', () => J.screenLayout({ hostW: 390, core: V.JRViews.__core(), fonts: [0, 1], model: { route: 'monthly', parts: [] }, live: '' })],
      ['a screen model', () => J.screenModel('monthly', {})], ['the views', () => J.viewLayout({}, 390)], ['the fonts', () => J.fonts()]];
    tries.forEach(([what, fn]) => { const r = attempt(V, 'x', fn); C.ok('with Budget not open, ' + what + ' fails with APP_INVALID', r.failed && code(r) === 'APP_INVALID', JSON.stringify(r.records)); }); }

  /* Budget's own page */
  { const b = W.__blocks.find(x => x.id === 'budgetpkg'), html = Buffer.from(b.code.trim(), 'base64').toString('utf8');
    const script = (/<script>([\s\S]*?)<\/script>/.exec(html) || ['', ''])[1], sc = codeOnly(script);
    C.ok('Budget\'s page has one script', !!script && (html.match(/<script>/g) || []).length === 1);
    C.ok('Budget\'s page: no try or catch statements', !/\btry\s*\{|\}\s*catch\b/.test(sc), (sc.match(/.{0,40}(\btry\s*\{|\}\s*catch\b).{0,40}/) || [''])[0]);
    C.ok('Budget\'s page: no colours in its script', !/#[0-9a-fA-F]{6}\b/.test(script.replace(/\/\*[\s\S]*?\*\//g, '')));
    ['RISK_COL', 'DEFAULT_THEME', 'DEFAULT_CRIT_STATES', 'applyDefaultViewStyling', 'scheduleChromeMode', 'refreshChromeMode', 'jr-chrome', 'jrerr', 'mkBudgetAtlas', 'healMembership', 'migrateSelection', 'surface', 'handles']
      .forEach(n => C.ok('Budget\'s page no longer has ' + n, !new RegExp('\\b' + n + '\\b').test(html)));
    C.ok('Budget\'s page opens through the app and checks its atlas', /Exp7Apps\.get\('budget'\)/.test(script) && /APP\.atlas\.make\(\)/.test(script) && /APP\.atlas\.load\(/.test(script) && /APP\.atlas\.check\(/.test(script));
    C.ok('Budget\'s page tells the shell when boot fails', /boot\(\)\.catch\(bootFailed\)/.test(script) && /budget-app-error/.test(script)); }
  return C;
}
