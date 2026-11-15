/* Layer app (docs/design-system.md section 10, phase 5): an Exp7 app is its atlas, its token sets, its art pack and its screens,
 * nothing else, checked whole when it opens (design-app, Exp7Apps).
 * - design-app has no throw, try, catch, || default or literal colour, and its failure context has fail logic;
 * - Budget is defined and opened when the platform loads, with no failure: its two token sets are the checked journal and view
 *   sets, its pack is the assigned budget-journal pack and covers every component its screens draw, its routes are the screens
 *   the screens layer lays out, and its aliases lead to routes;
 * - a definition with a part missing or unknown, a token set that fails its check, a token set of no known kind, a missing pack
 *   block, a pack that does not cover its components, a screen component not registered or not covered, a route named twice,
 *   an alias that leads nowhere, or a blank atlas that fails the app's own check does not open, and fails with its own code;
 *   a failed open of an app that is open leaves the open app as it was;
 * - Budget's atlas: a blank one passes its check and carries no view theme, a saved one is
 *   brought up to date the same way twice, and an atlas missing its mark, a board or the plan fails with APP_INVALID;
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
    C.ok('design-app: its failure context has fail logic (' + calls + ')', calls === 1 && logic === 1); }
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
    const jv = W.__blocks.find(b => b.key === 'journal-views').code, model = (/function screenModel\(route, ctx\)\{[\s\S]*?\n  \}\n/.exec(jv) || [''])[0];
    C.ok('every route is Home\'s or a screen screenModel builds', routes.every(r => home.includes(r) || model.includes("route==='" + r + "'")), routes.filter(r => !home.includes(r) && !model.includes("route==='" + r + "'")).join(', '));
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
  const broken = [
    ['the definition as given', d => d, null],
    ['no pack part', d => { delete d.pack; }, 'APP_INVALID'],
    ['an unknown part', d => { d.theme = {}; }, 'APP_INVALID'],
    ['an atlas part without check', d => { d.atlas = { make: app.atlas.make, load: app.atlas.load }; }, 'APP_INVALID'],
    ['no token sets', d => { d.tokens = {}; }, 'APP_INVALID'],
    ['a journal set with body under 17', d => { d.tokens.screens = { kind: 'journal', set: Object.assign({}, T.BUDGET_JOURNAL, { body: 16 }) }; }, 'TOKEN_FLOOR'],
    ['a journal set missing a key', d => { const s = Object.assign({}, T.BUDGET_JOURNAL); delete s.ink; d.tokens.screens = { kind: 'journal', set: s }; }, 'TOKEN_MISSING'],
    ['a views set with a colour that is not #rrggbb', d => { d.tokens.views = { kind: 'views', set: Object.assign({}, T.VIEW_JOURNAL, { ink: 'black' }) }; }, 'TOKEN_TYPE'],
    ['a token set of no known kind', d => { d.tokens.views.kind = 'skin'; }, 'APP_INVALID'],
    ['a pack block that is not in the lean', d => { d.pack.block = 'art-nowhere'; }, 'ART_MISSING'],
    ['a pack that does not cover a component', d => { d.pack.components = d.pack.components.concat(['TopBar']); }, 'ART_MISSING'],
    ['a screen component that is not registered', d => { d.screens.components = d.screens.components.concat(['Nowhere']); }, 'COMPONENT_INVALID'],
    ['a screen component the pack is not checked to cover', d => { d.pack.components = VC.views.slice(); }, 'APP_INVALID'],
    ['a route named twice', d => { d.screens.routes.push('monthly'); }, 'APP_INVALID'],
    ['an alias that leads to no route', d => { d.screens.aliases.ledger = 'nowhere'; }, 'APP_INVALID'],
    ['an alias that is also a route', d => { d.screens.aliases.monthly = 'home'; }, 'APP_INVALID'],
    ['a layout that is not a function', d => { d.screens.layout.home = 'homeLayout'; }, 'APP_INVALID'],
    ['a blank atlas that fails the app\'s own check', d => { d.atlas = Object.assign({}, app.atlas, { make: () => ({ meta: {} }) }); }, 'APP_INVALID']];
  broken.forEach(([what, edit, want], i) => { const d = base(), id = 'test' + i; edit(d); AP.define(id, d); F.clear();
    const r = AP.open(id), recs = F.records(), rec = recs[0];
    if (want === null) C.ok('an app defined as Budget opens', r !== F.FAIL && AP.opened().includes(id), JSON.stringify(F.records()));
    else C.ok('an app with ' + what + ' does not open (' + want + ')', r === F.FAIL && !AP.opened().includes(id) && rec && rec.code === want && recs.some(x => x.context === 'app.open:' + id), JSON.stringify(recs)); });
  { const d = base(); d.tokens.screens = { kind: 'journal', set: Object.assign({}, T.BUDGET_JOURNAL, { body: 16 }) }; AP.define('budget', d); F.clear();
    const r = AP.open('budget'), now = attempt(W, 'g', () => AP.get('budget')).value;
    C.ok('a failed open of Budget leaves the open Budget as it was', r === F.FAIL && now === app && A.pack('budget') === app.pack); }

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
    C.ok('loading moves the selection model on (a preferred choice in use is the accepted one)', once.meta.selModel === 2 && once.items.drive.state.userPick === 'item:bus');
    const bad = [['no Budget mark', a => { delete a.meta.budget; }], ['no expense board', a => { delete a.components[a.meta.boardIds.expense]; }],
      ['a board without its items', a => { delete a.components[a.meta.boardIds.asset].items; }], ['no plan', a => { delete a.components.reqs; a.meta.planId = 'nowhere'; }], ['no items', a => { delete a.items; }]];
    bad.forEach(([what, edit]) => { const a = clone(once); edit(a); const x = attempt(W, 'a', () => app.atlas.check(a));
      C.ok('an atlas with ' + what + ' fails Budget\'s check (APP_INVALID)', x.failed && code(x) === 'APP_INVALID', JSON.stringify(x.records)); }); }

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
