/* Layer userapps: a person's own apps, and the views of the atlas repo they show (Exp7Composer, the shell's userApp functions). Until
 * 1.8.222 these checks were part of layer composer, whose editor went with the platform's composer app (Matthew 2026-12-29: "let's
 * remove the composer app from the platform, since the composer is now a mcp app"); what draws and runs stays, and so do its checks.
 * - the composer this platform had till 1.8.222 is gone: no bridge, no built-in app, no editor in the block; with nothing to open the Apps list shows. The one it has since 1.8.242 is in layer composerapp;
 * - a view file (exp7-view/6), a group file (exp7-group/1) and an art pack each read whole or fail alone, saying why;
 * - an app shows its views, a copy's group, a tab for each of several views, and says why one shows nothing;
 * - an app with a circuit runs: its parts, Fields, Buttons, Lines, dates and money, its data stored and backed up sealed.
 * Made-up data only. */
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { leanPath } from './lib/lean.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export async function layerUserApps(load) {
  const leanDir = (() => { const p = leanPath(); return p.slice(0, p.lastIndexOf('/') + 1); })();
  const C = Checks('userapps'), W = await load(), F = W.Exp7Fail, L = W.Exp7Lang, AP = W.Exp7Apps, A = W.Exp7AtlasApps, CO = W.Exp7Composer;
  const B0 = { x: 0, y: 0, w: 1200, h: 2600, turn: 0 }, BD = { w: 9, h: 19.5 }; /* 1.8.216: a view's artboard, phone portrait */
  /* each layer on its own depth, the top one highest (B0 boxes overlap, so no two can share one) */
  const dep = ls => ls.map((l, i) => Object.assign({}, l, { depth: ls.length - i }));
  await L.ready;

  /* lint */
  const src = (W.__blocks.find(b => b.key === 'composer') || {}).code || '', cs = codeOnly(src);
  C.ok('the composer block is in the lean', src.length > 0 && !!CO);
  C.ok('composer: no throw, try or catch', !/\b(throw|try|catch)\b/.test(cs));
  C.ok('composer: no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(cs));
  C.ok('composer: no literal colours', !/#[0-9a-fA-F]{3,8}\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
  C.ok('loading the platform recorded no failure', F.records().length === 0, JSON.stringify(F.records()));

  /* 1.8.223: the composer app of then is gone. 1.8.242: the one that is here is the MCP server's own (block composer-kept), and has none of it */
  const text = readFileSync(leanPath(), 'utf8'), shell = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
  C.ok('nothing of the composer of before is left: no bridge block, no built-in app composer', !W.__blocks.some(b => b.key === 'composer-bridge') && !JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps.some(a => a.id === 'composer'));
  C.ok('...and no editor in its block: nothing there starts, acts, links to a bridge or writes a view', ['start', 'act', 'link', 'take', 'toPush', 'steps', 'script', 'BRIDGE', 'grab'].every(k => !Object.prototype.hasOwnProperty.call(CO, k)) && !/47807/.test(text));
  C.ok('the shell has none of its functions left', !/\b(composer(Draw|Act|Push|Pull|Link|Repo|Groups|Levels|AppTry)|bridgeAsk|tryDb)\b/.test(shell));
  C.ok('with no app opened before, or the last one gone, the Apps list shows', /const DEFAULT_APP_ID=null;/.test(shell) && /why:"no app to open: the Apps list"\}\);return showAppsOverlay\(\)/.test(shell));
  C.ok('views are still drawn as an Exp7 app of their own: the platform\'s view tokens, the exp7-views pack, no screens', AP.opened().includes('composer') && (a => a.pack.name === 'exp7-views' && a.screens.routes.length === 0)(attempt(W, 'get', () => AP.get('composer')).value));

  /* view files */
  const texts = L0 => L0.nodes.filter(n => n.vm && n.vm.t === 'text').map(n => n.vm.text);
  const sha = t => createHash('sha256').update(t).digest('hex'), AR = i => [{ name: i + '.svg', sha256: sha(i) }];
  const vf = (id, name, ls) => ({ format: 'exp7-view/6', id, name, board: BD, layers: ls.map(([i, n], k) => ({ id: i, name: n, box: B0, depth: ls.length - k, art: AR(i) })) });
  C.ok('a box is exactly { x, y, w, h, turn }: in bounds it passes, anything else says why', CO.boxWhy(B0) === null && CO.boxWhy({ x: -100000, y: 100000, w: 100000, h: 0.5, turn: 180 }) === null
    && [null, [], {}, { x: 0, y: 0, w: 1, h: 1 }, Object.assign({ z: 1 }, B0), Object.assign({}, B0, { w: 0 }), Object.assign({}, B0, { h: -1 }), Object.assign({}, B0, { x: 100001 }),
      Object.assign({}, B0, { turn: -180 }), Object.assign({}, B0, { turn: 181 }), Object.assign({}, B0, { y: '0' }), Object.assign({}, B0, { w: Infinity })].every(b => typeof CO.boxWhy(b) === 'string'));
  const B320 = { x: 0, y: 0, w: 320, h: 320, turn: 0 };
  C.ok('the stage shrinks the view to fit, never grows it, and centres it', JSON.stringify(CO.frameOf({ layers: [{ box: B320 }] }, [0, 0, 1000, 1000])) === JSON.stringify({ s: 1, ox: 340, oy: 340 })
    && Math.abs(CO.frameOf({ layers: [{ box: B320 }] }, [0, 0, 200, 600]).s - (200 - 48) / 320) < 1e-9 && CO.frameOf({ layers: [] }, [0, 0, 100, 100]) === null);
  C.ok('1.8.216: with an artboard it frames the whole artboard, layers or none, shrunk to fit', Math.abs(CO.frameOf({ layers: [], board: BD }, [0, 0, 1000, 1000]).s - (1000 - 48) / 2600) < 1e-9
    && JSON.stringify(CO.frameOf({ layers: [{ box: B320 }], board: BD }, [0, 0, 1000, 1000])) === JSON.stringify(CO.frameOf({ layers: [], board: BD }, [0, 0, 1000, 1000])));
  const pack = (pieces) => ({ format: 'exp7-art-pack/1', pack: 'sky', version: 1, pieces });
  const piece = (o) => Object.assign({ component: 'Layer', slot: 'layer.art', pack: 'sky', version: 1, viewBox: [0, 0, 10, 10], fit: 'stretch', supports: { w: [1, 100000], h: [1, 100000] },
    variants: { layer: { idle: [['rect', 0, 0, 10, 10, { token: 'accent' }]] } }, motion: { loop: null, transitions: 'state-table' }, references: ['test'], source: 'sky.svg' }, o || {});
  const JS = i => [{ name: i + '.json', sha256: sha(i + 'json') }];
  C.ok('moved(): a rect becomes a path through the transform, a border a stroke, a gradient takes the transform', (() => {
    const M = [0, 1, -1, 0, 10, 20], out = CO.moved([['rect', 0, 0, 2, 1, 1], ['border', 0, 0, 4, 4, 0, 2, 1], ['rect', 0, 0, 1, 1, { gradient: 1, kind: 0, spread: 0, p: [0, 0, 1, 0, 0, 0], stops: [] }]], M, 2);
    return out[0][0] === 'path' && JSON.stringify(out[0][1][0]) === '["M",10,20]' && JSON.stringify(out[0][1][1]) === '["L",10,22]' && out[1][0] === 'stroke' && out[1][3].width === 4
      && JSON.stringify(out[2][2].m) === JSON.stringify(M); })());
  C.ok('a repo file that is not exp7-view/6 is refused, exp7-view/5 (composer 12, with no artboard), exp7-view/3 and exp7-view/1 too (no upgrade)', CO.fromRepo('home', { format: 'exp7-view-draft/1', id: 'home', name: 'Home', layers: [] }) === F.FAIL && CO.fromRepo('away', vf('home', 'Home', [])) === F.FAIL
    && CO.fromRepo('home', { format: 'exp7-view/1', id: 'home', name: 'Home', layers: [{ id: 'a', name: 'A', box: B0 }] }) === F.FAIL
    && CO.fromRepo('home', { format: 'exp7-view/3', id: 'home', name: 'Home', layers: [{ id: 'a', name: 'A', box: B0, art: AR('a') }] }) === F.FAIL
    && CO.fromRepo('home', Object.assign(vf('home', 'Home', [['a', 'A']]), { format: 'exp7-view/5' })) === F.FAIL && CO.fromRepo('home', (o => { delete o.board; o.format = 'exp7-view/5'; return o; })(vf('home', 'Home', [['a', 'A']]))) === F.FAIL
    && CO.fromRepo('home', (o => { delete o.board; return o; })(vf('home', 'Home', [['a', 'A']]))) === F.FAIL
    && JSON.stringify(attempt(W, 'r', () => CO.fromRepo('home', vf('home', 'Home', [['a', 'A']]))).value) === JSON.stringify({ name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: B0, depth: 1, art: AR('a') }] }));
  const vx = arts => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: B0, depth: 1, art: arts }] });
  const artBads = { 'no art': [], 'a .blend file': [{ name: 'a.blend', sha256: sha('a') }], 'a file outside its folder': [{ name: '../a.svg', sha256: sha('a') }], 'a name twice': AR('a').concat(AR('a')),
    'a hash that is not a sha256': [{ name: 'a.svg', sha256: 'abc' }], '33 files': Array.from({ length: 33 }, (_, i) => ({ name: i + '.svg', sha256: sha('a') })), 'a key more': [{ name: 'a.svg', sha256: sha('a'), size: 1 }] };
  for (const [what, a] of Object.entries(artBads)) C.ok('a repo layer with ' + what + ' as its art is refused', CO.fromRepo('home', vx(a)) === F.FAIL);
  C.ok('a repo view never carries a run', CO.fromRepo('home', { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1, art: AR('sky'), run: {} }] }) === F.FAIL);

  /* a view saved as an app of the person's own (1.8.164, Matthew 2026-12-06: "make it so we can save a view as a user app") */
  F.clear();
  const ar = (id, more) => Object.assign({ format: 'exp7-app/3', id, name: id, language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null }, more);
  const old = { format: 'exp7-app/1', id: 'oldapp', name: 'Old', language: L.version(), owns: [], using: [], uses: [], circuit: '' };
  const ga = A.load({ builtIn: [], atlas: [ar('app1'), old, Object.assign({}, old, { id: 'old1', views: ['home'] }), ar('nov', { views: undefined }), ar('twice', { views: ['a', 'a'] }), ar('many', { views: Array.from({ length: 65 }, (_, i) => 'v' + i) }), ar('odd', { views: ['1x'] }), Object.assign(ar('two'), { format: 'exp7-app/2' }), (() => { const x = ar('nobase'); delete x.base; return x; })()] });
  const gctx = F.records().map(r => r.context + ':' + r.detail);
  C.ok('apps are exp7-app/3: each lists the views it shows; exp7-app/1 and /2 records fail with no hint, and views that are not a list of ids, each once, at most 64, fail',
    Object.keys(ga.apps).join() === 'app1' && ga.apps.app1.views.join() === 'home' && ga.apps.app1.base === null && A.FORMAT === 'exp7-app/3' && A.MAX_VIEWS === 64
    && gctx.includes('apps:oldapp:missing views') && gctx.includes('apps:old1:missing base') && gctx.includes('apps:nobase:missing base') && gctx.includes('apps:two:format is not exp7-app/3') && ['nov', 'twice', 'many', 'odd'].every(id => gctx.some(c => c.indexOf('apps:' + id + ':') === 0)), JSON.stringify(gctx));
  C.ok('the built-in apps list no views (they draw their own screens)', JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps.every(r => r.format === 'exp7-app/3' && r.base === null && Array.isArray(r.views) && r.views.length === 0));
  const homeFile = () => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: B0, depth: 2, art: JS('a') }, { id: 'b', name: 'B', box: Object.assign({}, B0, { x: 40 }), depth: 1, art: AR('b') }] });
  const hv = CO.fromRepo('home', homeFile()), va = CO.viewArt('home', hv);
  C.ok('its view\'s live views come from the repo\'s art folder: a layer with one pack is read, one with none says why',
    va.length === 2 && va[0].layer === 'a' && va[0].path === 'art/' + sha('ajson') + '.json' && va[0].sha256 === sha('ajson') && va[1].layer === 'b' && va[1].why === 'its art has no .json art pack', JSON.stringify(va));
  const pc = CO.pieceOf(pack([piece()])), nopc = F.context('t', () => CO.pieceOf(pack([piece({ slot: 'other' })])), () => {});
  C.ok('pieceOf takes a pack\'s Layer piece, and fails for a pack without one', pc !== F.FAIL && pc.slot === 'layer.art' && nopc === F.FAIL);
  const u = { id: 'app2', name: 'My scene', views: ['home'], names: { home: 'Home' }, view: 'home', v: hv, why: null, art: { a: { key: 'k', piece: pc }, b: { key: 'k2', why: 'its art has no .json art pack' } } };
  const show = async (u, w) => { F.clear(); const m = CO.show(u); if (m === F.FAIL) return { failed: true, records: F.records() };
    const out = await new W.JRViews.View().show({}, m, w, { displayListOnly: true });
    return { failed: out.mode === 'failed', L: out.L, records: F.records(), hits: out.L ? out.L.nodes.filter(n => n.hit && n.vm && n.vm.act).map(n => n.vm.act) : [] }; };
  for (const w of [390, 1240]) { const sh = await show(u, w), stg = sh.L && sh.L.nodes.find(n => Array.isArray(n.stage));
    C.ok('the app shows its view at ' + w + ': its name, the live views drawn on a stage, and a layer with none says why', !sh.failed && sh.records.length === 0 && texts(sh.L).includes('My scene')
      && !!stg && stg.items.filter(it => it[0] === 'path').length >= 1 && texts(sh.L).includes('B shows nothing: its art has no .json art pack.'), JSON.stringify(sh.records)); }
  const sh2 = await show(Object.assign({}, u, { views: ['home', 'park'], names: { home: 'Home' } }), 390);
  C.ok('an app with two views has a tab for each, by the repo\'s name where it has one', !sh2.failed && sh2.hits.includes('userapp:view:home') && sh2.hits.includes('userapp:view:park') && sh2.L.nodes.some(n => n.vm && n.vm.label === 'Home'));
  const sh3 = await show(Object.assign({}, u, { v: null, why: 'Its view home is not in your atlas repo.' }), 390);
  C.ok('an app whose view is gone shows its name and says why, with no stage', !sh3.failed && sh3.records.length === 0 && texts(sh3.L).includes('Its view home is not in your atlas repo.') && !sh3.L.nodes.some(n => Array.isArray(n.stage)));

  /* groups (1.8.165, Matthew 2026-12-06: "we need to be able to save groups in a way where we ca copy them or simply copy
   * them, we need a way to group layers") */
  const BX = (x, y, w, h) => ({ x, y, w, h, turn: 0 });
  const gfile = (o) => Object.assign({ format: 'exp7-group/1', id: 'group1', name: 'Pair', w: 200, h: 100, layers: [{ id: 'a', name: 'A', box: BX(0, 0, 100, 50), depth: 2, art: JS('a') }, { id: 'b', name: 'B', box: BX(120, 60, 80, 40), depth: 1, art: AR('b') }] }, o || {});
  F.clear();
  const gbad = { 'a key more': gfile({ more: 1 }), 'another format': gfile({ format: 'exp7-group/0' }), 'another id': gfile({ id: 'group2' }), 'no room': gfile({ w: 0 }), 'no layers': gfile({ layers: [] }),
    'a copy in it': gfile({ layers: [{ id: 'a', name: 'A', box: BX(0, 0, 10, 10), depth: 1, group: 'group9' }] }), 'a layer with no art': gfile({ layers: [{ id: 'a', name: 'A', box: BX(0, 0, 10, 10), depth: 1 }] }) };
  const gbadOut = Object.keys(gbad).filter(k => F.context('t', () => CO.fromGroup('group1', gbad[k]), () => {}) !== F.FAIL);
  const g1 = CO.fromGroup('group1', gfile());
  C.ok('a group file is exactly { format, id, name, w, h, layers }, exp7-group/1, its id its file\'s name, art layers only; each wrong one fails',
    g1 !== F.FAIL && g1.name === 'Pair' && g1.w === 200 && g1.layers.map(l => l.id).join() === 'a,b' && CO.REPO.groups === 'groups' && CO.REPO.group === 'exp7-group/1' && gbadOut.length === 0, gbadOut.join());
  F.clear();
  const rg = CO.readGroups([{ id: 'group1', value: gfile() }, { id: 'group2', value: gfile({ id: 'group2', extra: 1 }) }, { id: 'group3', why: 'could not be read (network/CORS failure)' }]);
  C.ok('each group file is its own fail point: one that fails is kept with why', rg.taken.join() === 'group1' && rg.left.map(x => x.id).join() === 'group2,group3' && !!rg.groups.group1.layers
    && /exactly/.test(rg.groups.group2.why) && rg.groups.group3.why === 'could not be read (network/CORS failure)' && F.records().some(x => x.context === 'composer:group:group2'), JSON.stringify(rg.left));

  /* a person's app shows copies */
  const iv = CO.fromRepo('home', { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'i', name: 'Pair', box: BX(0, 0, 200, 100), depth: 2, group: 'group1' }, { id: 'c', name: 'C', box: BX(300, 0, 50, 50), depth: 1, art: JS('c') }] });
  const ia = CO.viewArt('home', iv, rg.groups), ia0 = CO.viewArt('home', iv, null), ia1 = CO.viewArt('home', iv, {});
  C.ok('an app reads a copy\'s group\'s live views as COPY:LAYER; with the groups not read, or the group gone, the copy says why',
    ia.map(w => w.layer).join() === 'i:a,i:b,c' && ia[0].path === 'art/' + sha('ajson') + '.json' && ia[1].why === 'its art has no .json art pack'
    && ia0[0].layer === 'i' && /groups are not read yet/.test(ia0[0].why) && /group group1 is not in your atlas repo/.test(ia1[0].why), JSON.stringify([ia, ia0, ia1]));
  const ui = { id: 'app2', name: 'My scene', views: ['home'], names: {}, view: 'home', v: iv, why: null, art: { 'i:a': { key: 'k', piece: pc }, 'i:b': { key: 'k2', why: 'its art has no .json art pack' } }, groups: rg.groups };
  const ush = await show(ui, 760), ustg = ush.L && ush.L.nodes.find(n => Array.isArray(n.stage));
  C.ok('the app draws the copy\'s group on its stage, and says why a group layer shows nothing', !ush.failed && ush.records.length === 0 && ustg.items.filter(it => it[0] === 'path').length >= 1
    && texts(ush.L).includes('Pair\'s B shows nothing: its art has no .json art pack.'), JSON.stringify(ush.records));

  /* 1.8.175: a copy or an instance that stays mounted picks up its layout's changes. The shell's own open, layout and views code,
   * run alone with stand-ins (made-up apps, a made-up repo): before 1.8.175 a copy reopened from its tile showed the layout it
   * mounted with until the page reloaded */
  { const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m.index), e = /\n(?=(?:async )?function |\/\*|const |let )/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const out = await (async () => { try {
      const names = ['layoutOf', 'layoutChanged', 'openApp', 'readAtlasViews'], src = names.map(fn).join('\n');
      const apps = { app1: { id: 'app1', name: 'Test copy', base: { as: 'copy' } }, app2: { id: 'app2', name: 'Test instance', base: { as: 'instance' } } };
      const log = [], mk = new Function('UI', 'S', 'RV', 'gh', 'baseOf', 'persistLiveApp', 'rec', 'clearSlot', 'mountAppFresh', 'availableApps', 'slotFor', 'hideAppsOverlay', '$', 'showOnlySlot',
        'rememberAppForUser', 'layoutReservedChrome', 'revealAppViews', 'dbgPush', 'LAUNCH', 'defaultAppId', 'window', 'requestAnimationFrame', 'encodeURIComponent',
        src + '\nreturn {' + names.join(',') + '};');
      const env = () => { const UI = { appsOpen: false, mountedAppId: null, budgetRun: null, mounting: false, slots: { budget: { mounted: false }, user: { mounted: false } } };
        const L = { owner: 'tester', repo: 'atlas', branch: 'main', tok: 'made-up' }, S = { cfg: L }, RV = { key: null, files: {}, list: [], shas: {}, gen: 0, reading: false, read: false };
        const repo = { 'budget.json': { sha: 'b1', text: '{"v":1}' } };
        const gh = async u => { const m = /contents\/views\/([^?]+)\?/.exec(u); if (m) { const f = repo[decodeURIComponent(m[1])]; return f ? { ok: true, data: f.text } : { ok: false, status: 404 }; }
          return { ok: true, data: Object.keys(repo).map(n => ({ type: 'file', name: n, sha: repo[n].sha, size: repo[n].text.length })) }; };
        const win = { Exp7Composer: { REPO: { folder: 'views', MAX_FILE: 1 << 20 }, MAX: 64 }, dispatchEvent() {} };
        const f = mk(UI, S, RV, gh, id => { const m = /^user:(.+)$/.exec(id || ''); return m ? apps[m[1]] || null : null; }, async a => { log.push('persist:' + a); }, () => {},
          a => { log.push('clear:' + a); }, async a => { log.push('mount:' + a); const sl = a === 'user:mine' ? 'user' : 'budget'; UI.slots[sl] = { mounted: true }; if (sl === 'budget') UI.budgetRun = a; UI.mountedAppId = sl; },
          () => [{ id: 'budget' }, { id: 'user:app1' }, { id: 'user:app2' }, { id: 'user:mine' }], a => (a === 'user:mine' ? 'user' : 'budget'), () => {}, () => null,
          a => { log.push('show:' + a); }, async () => {}, () => {}, () => {}, () => {}, null, () => 'budget', win, r => r(), encodeURIComponent);
        return { f, UI, L, S, RV, repo, log }; };
      const tick = () => new Promise(r => setTimeout(r, 0)), r = {};
      { const e = env(); r.of = [e.f.layoutOf('budget'), e.f.layoutOf('user:app1'), e.f.layoutOf('user:app2'), e.f.layoutOf('user:gone'), e.f.layoutOf(null)]; }
      /* a copy mounted, an app of the person's own showing: a change read to every copy's layout (views/budget.json) makes it stale; its next open mounts it */
      { const e = env(); await e.f.readAtlasViews(e.L); await e.f.openApp('user:app1'); e.UI.mountedAppId = 'user'; e.log.length = 0;
        await e.f.openApp('user:mine'); e.log.length = 0;
        await e.f.openApp('user:app1'); r.reused = e.log.slice(); e.UI.mountedAppId = 'user'; e.log.length = 0;
        e.repo['app2.json'] = { sha: 'x2', text: '{"v":2}' }; await e.f.readAtlasViews(e.L); await tick(); r.other = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []);
        e.repo['budget.json'] = { sha: 'b2', text: '{"v":2}' }; await e.f.readAtlasViews(e.L); await tick(); r.pushed = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []); e.log.length = 0;
        await e.f.openApp('user:app1'); r.reopen = e.log.slice(); r.fresh = !e.UI.slots.budget.stale; }
      /* an instance showing: its own layout read changed from the atlas repo (another computer) mounts it again now; Budget is untouched */
      { const e = env(); await e.f.readAtlasViews(e.L); await e.f.openApp('user:app2'); e.log.length = 0;
        e.repo['app2.json'] = { sha: 'i1', text: '{"v":1}' }; await e.f.readAtlasViews(e.L); await tick(); r.inst = e.log.slice();
        e.log.length = 0; e.repo['budget.json'] = { sha: 'b9', text: '{"v":9}' }; await e.f.readAtlasViews(e.L); await tick(); r.instOther = e.log.slice();
        await e.f.openApp('budget'); e.log.length = 0; e.repo['budget.json'] = { sha: 'b10', text: '{"v":10}' }; await e.f.readAtlasViews(e.L); await tick(); r.budget = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []); }
      return { ok: true, value: r }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    const v = out.value || {};
    C.ok('the shell\'s layoutOf: a copy is laid out by views/budget.json, an instance by its own; Budget and a gone app by none', out.ok && JSON.stringify(v.of) === JSON.stringify([null, 'budget', 'app2', null, null]), out.error || JSON.stringify(v.of));
    C.ok('...a copy opened again with its layout unchanged is shown as it is, not mounted again', out.ok && JSON.stringify(v.reused) === JSON.stringify(['show:budget']), JSON.stringify(v.reused));
    C.ok('...a change read to another view leaves the mounted copy as it is', out.ok && v.other.length === 0, JSON.stringify(v.other));
    C.ok('...a change read to every copy\'s layout saves the copy\'s data and marks it stale, without mounting it while another app shows', out.ok && JSON.stringify(v.pushed) === JSON.stringify(['persist:budget', 'stale']), JSON.stringify(v.pushed));
    C.ok('...and opening the copy from its tile then mounts it again, with the new layout', out.ok && JSON.stringify(v.reopen) === JSON.stringify(['persist:user', 'mount:user:app1']) && v.fresh, JSON.stringify(v.reopen));
    C.ok('an instance that is showing is mounted again at once when its own layout is read changed from the atlas repo', out.ok && JSON.stringify(v.inst) === JSON.stringify(['persist:budget', 'clear:budget', 'mount:user:app2']), JSON.stringify(v.inst));
    C.ok('...a change to every copy\'s layout leaves the instance as it is', out.ok && v.instOther.length === 0, JSON.stringify(v.instOther));
    C.ok('...and Budget itself runs as it ships, whatever views/budget.json says', out.ok && v.budget.length === 0, JSON.stringify(v.budget)); }

  /* 1.8.187 (Matthew 2026-12-14: "pause on the old apps and only keep the composer itself that does mean all platform apps will
   * disappear from this point on for now", then "also remove the other app like the demo app"): the shell's own app list, open,
   * mount and launch code, run alone with stand-ins (made-up apps). Budget, the Exp7 demo, and Budget's copies, instances and
   * trials are paused: listed, opened, mounted and launched nowhere. 1.8.223: the composer is not here either, so with nothing of the person's own to
   * open, or a saved last app that is paused or gone (the composer too), the Apps list shows */
  { const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m.index), e = /\n(?=(?:async )?function |\/\*|const |let )/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const cst = n => { const m = new RegExp('^const ' + n + '=.*$', 'm').exec(sh); if (!m) throw new Error('no const ' + n + ' in the shell'); return m[0]; };
    C.ok('the shell pauses Budget and the Exp7 demo, and there is no default app', /^const PAUSED_APPS=Object\.freeze\(\["budget","exp7"\]\);$/m.test(sh) && /^const DEFAULT_APP_ID=null;$/m.test(sh));
    const out = await (async () => { try {
      const names = ['pausedApp', 'slotFor', 'baseOf', 'availableApps', 'defaultAppId', 'resolveLastAppId', 'mountAppFresh', 'openApp'];
      const src = [cst('PAUSED_APPS'), cst('DEFAULT_APP_ID'), cst('LAUNCH')].join('\n') + '\n' + names.map(fn).join('\n');
      const apps = { mine: { id: 'mine', name: 'Mine', builtIn: false, views: ['home'], base: null }, cp: { id: 'cp', name: 'Test copy', builtIn: false, views: [], base: { app: 'budget', as: 'copy' } },
        inst: { id: 'inst', name: 'Test instance', builtIn: false, views: [], base: { app: 'budget', as: 'instance' } } };
      const mk = o0 => new Function('window', 'UI', 'S', 'AA', 'rec', 'userApps', 'baseApps', 'kvGet', 'lc', 'userAppMount', 'budgetRunFor', 'pkgState', 'hideAppsOverlay', 'showAppsOverlay',
        '$', 'showOnlySlot', 'rememberAppForUser', 'layoutReservedChrome', 'revealAppViews', 'dbgPush', 'persistLiveApp', 'requestAnimationFrame',
        /* 1.8.219: no layout apps here (layer-layouts.mjs has them) */
        'const layoutApps=()=>[],layoutAppMount=async()=>{},LA={list:LIST},CA={run:null},composerLeave=()=>{},composerMount=async()=>{rec("composer","mount",{})};\n'.replace('LIST', o0.known ? '[]' : 'null') + src + '\nreturn {LAUNCH,' + names.join(',') + '};');
      const env = o => { o = o || {}; const log = [], recs = [], UI = { appsOpen: false, mountedAppId: null, budgetRun: null, mounting: false, slots: {} }, AA = { result: { apps: Object.assign({}, apps) } };
        const win = { __exp7Launch: o.launch };
        const f = mk(o)(win, UI, { login: null, token: o.token }, AA, (k, s, d) => recs.push([k, s, d]),
          () => [apps.mine], () => [apps.cp, apps.inst], async () => o.saved || null, x => x,
          async id => { log.push('mount:user:' + id); },
          async id => { log.push('run:' + id); return { why: 'stand-in' }; }, async () => { log.push('pkg'); return { active: { label: 'x' } }; }, () => {}, () => { log.push('picker'); },
          () => null, () => {}, async () => {}, () => {}, () => {}, () => {}, async () => {}, r => r());
        return { f, log, recs, win, UI }; };
      const r = {};
      { const on = env({ token: 'made-up', known: true }), early = env({ token: 'made-up' }); r.composer = [on.f.availableApps().map(a => a.id).join(), early.f.availableApps().map(a => a.id).join()]; await on.f.openApp('composer'); r.composerOpen = on.recs.map(x => x[0] + ':' + x[1]).join(); }
      { const e = env(); r.list = e.f.availableApps().map(a => a.id); r.def = e.f.defaultAppId(); r.launch = e.f.LAUNCH;
        r.paused = ['budget', 'exp7', 'user:cp', 'user:inst', 'composer', 'user:mine'].map(id => e.f.pausedApp(id)); }
      for (const app of ['budget', 'exp7']) { const e = env({ launch: { app, only: true } }); r['launch_' + app] = { launch: e.f.LAUNCH, ack: e.win.__exp7LaunchAck === undefined ? null : e.win.__exp7LaunchAck, list: e.f.availableApps().map(a => a.id) }; }
      { const e = env(); for (const id of ['budget', 'exp7', 'user:cp', 'user:inst']) await e.f.mountAppFresh(id); r.mount = { log: e.log, recs: e.recs.map(x => x[0] + ':' + x[1] + ':' + x[2].appId + ':' + x[2].paused), mounting: e.UI.mounting }; }
      { const e = env(); await e.f.openApp('budget'); r.open = { log: e.log.slice(), recs: e.recs.map(x => x[0] + ':' + x[1]) }; e.log.length = 0; await e.f.openApp('exp7'); r.openDemo = e.log.slice(); }
      { const e = env({ saved: 'budget' }); r.last = await e.f.resolveLastAppId(); r.lastRec = e.recs.map(x => x[0] + ':' + x[1] + ':' + x[2].fallback + ':' + x[2].saved); }
      { const e = env({ saved: 'composer' }); r.gone = await e.f.resolveLastAppId(); await e.f.openApp(r.gone); r.goneLog = e.log; }
      { const e = env({ saved: 'user:mine' }); r.mine = await e.f.resolveLastAppId(); await e.f.openApp(r.mine); r.mineLog = e.log; }
      return { ok: true, value: r }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    const v = out.value || {};
    C.ok('1.8.242: the composer is listed once someone is signed in and their apps are known, and opens by itself', out.ok && v.composer.join('|') === 'composer,user:mine|user:mine' && v.composerOpen === 'composer:mount', out.error || JSON.stringify([v.composer, v.composerOpen]));
    C.ok('with nobody signed in the platform lists the apps made from views, and nothing else: not the composer, Budget, the demo, or a copy or an instance of Budget',
      out.ok && JSON.stringify(v.list) === JSON.stringify(['user:mine']) && v.def === null && v.launch === null, out.error || JSON.stringify(v.list));
    C.ok('...Budget, the demo, a copy and an instance are paused; an app made from views is not', out.ok && JSON.stringify(v.paused) === JSON.stringify([true, true, true, true, false, false]), JSON.stringify(v.paused));
    C.ok('a Budget or demo launcher gets no launch and no acknowledgement, so it closes the platform as it does any it was not confirmed by',
      out.ok && ['budget', 'exp7'].every(a => v['launch_' + a].launch === null && v['launch_' + a].ack === null && v['launch_' + a].list.join() === 'user:mine'), JSON.stringify([v.launch_budget, v.launch_exp7]));
    C.ok('mounting a paused app is refused at the mount, recorded as app_boundary with paused, and runs nothing of it',
      out.ok && v.mount.log.length === 0 && v.mount.mounting === false && v.mount.recs.length === 4 && v.mount.recs.every(x => /^app_boundary:rejected:(budget|exp7|user:cp|user:inst):true$/.test(x)), JSON.stringify(v.mount));
    C.ok('opening Budget or the demo shows the Apps list, recorded, and mounts nothing', out.ok && JSON.stringify(v.open.log) === '["picker"]' && v.open.recs.join() === 'app_boundary:rejected,open_app:info,open_app:info'
      && JSON.stringify(v.openDemo) === '["picker"]', JSON.stringify(v.open));
    C.ok('a saved last app that is paused opens nothing, recorded, and reading it writes nothing', out.ok && v.last === null && v.lastRec.join() === 'last_app:info:null:budget', JSON.stringify(v.lastRec));
    C.ok('a computer whose last app was the composer starts on the Apps list; one whose last app is still there starts on it', out.ok && v.gone === null && JSON.stringify(v.goneLog) === '["picker"]' && v.mine === 'user:mine' && JSON.stringify(v.mineLog) === '["mount:user:mine"]', JSON.stringify([v.gone, v.goneLog, v.mine, v.mineLog])); }

  /* 1.8.191 (Matthew 2026-12-14: "only work from the composer and try making a new app only using the composer, improving the
   * composer to be able to do so"; a test app, "Water", showed only its art): a person's app runs. Its circuit runs on its own
   * data (the parts it owns, a record), its screens file (screens/ID.json, exp7-screens/1, a screen for each view) gives its
   * parts, Heading, Note and Button only, and a Button fires an event of its circuit. Made-up app, made-up data. */
  { const built = JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps;
    const water = `atlas := struct{glasses:?int}
facts := struct{count:int, said:string}
Count()<reads>:int =
  if (G := Atlas.glasses?):
    G
  else:
    0
Facts()<reads>:facts = facts{count := Count(), said := "{Count()} glasses so far"}
AddGlass()<transacts><decides>:void = { set Atlas.glasses = option{Count() + 1} }
Add.Subscribe(AddGlass)
Broken()<transacts><decides>:void =
  G := Atlas.glasses?
  set Atlas.glasses = option{G + 1}
Break.Subscribe(Broken)
`;
    const rec = { format: 'exp7-app/3', id: 'water', name: 'Water', language: L.version(), owns: ['glasses'], using: [], uses: [], views: ['view1', 'view2'], circuit: water, base: null };
    F.clear(); const ld = A.load({ builtIn: built, atlas: [rec] }), wa = ld === F.FAIL ? null : ld.apps.water;
    C.ok('a made-up app with a circuit, owning its glasses, loads beside the built-ins with nothing left out', !!wa && wa.circuit.invalid.length === 0 && ld.owners.glasses === 'water' && F.records().length === 0, JSON.stringify(F.records()));
    const scr = { format: 'exp7-screens/1', pieces: { row: { args: ['t'], parts: [{ c: 'Note', key: 'r', text: { $: 't' } }] } }, screens: {
      view1: { facts: { fn: 'Facts', args: {} }, parts: [{ c: 'Heading', key: 'h', text: 'Water' }, { c: 'Note', key: 'n', text: { $: 'said' } }, { c: 'Note', key: 'gone', text: { $: 'nothere' } },
        { c: 'Note', key: 'c', text: { $: 'count' } }, { use: 'row', with: { t: 'from a piece' } }, { c: 'Button', key: 'b', label: 'Add a glass', fires: 'Add' }] },
      view2: { parts: [{ c: 'Note', key: 'x', text: 'No facts here' }] }, view4: { facts: { fn: 'Nope', args: {} }, parts: [{ c: 'Note', key: 'y', text: 'never' }] } } };
    F.clear(); const file = CO.appScreens('water', scr);
    C.ok('its screens file reads: one column a view, Heading, Note and Button, a piece', file !== F.FAIL && F.records().length === 0, JSON.stringify(F.records()));
    const parts = at => file === F.FAIL || !wa ? null : CO.appParts('water', wa.circuit, file, 'view1', at);
    F.clear(); const p0 = parts({});
    C.ok('before it has set anything its data is {}, and its parts read its circuit\'s facts: the count is 0', JSON.stringify(p0) === JSON.stringify([{ c: 'Heading', key: 'h', text: 'Water' }, { c: 'Note', key: 'n', text: '0 glasses so far' },
      { c: 'Note', key: 'c', text: 0 }, { c: 'Note', key: 'r', text: 'from a piece' }, { c: 'Button', key: 'b', label: 'Add a glass', fires: 'Add' }]), JSON.stringify(p0));
    const fr = F.records();
    C.ok('...a part whose path is not there is left out alone, recorded in its own context (userapp:water:view1:gone)', fr.length === 1 && fr[0].context === 'userapp:water:view1:gone' && fr[0].code === 'DATA_MISSING', JSON.stringify(fr));
    F.clear(); const pr = L.propose(wa.circuit, 'Add', {}, {}); const at = {}, put = L.apply(at), applied = pr.ops.every(o => put(o));
    C.ok('pressing Add fires its circuit\'s Add: one handler, one op, and the data becomes { glasses: 1 }', pr.done === 1 && applied && JSON.stringify(at) === '{"glasses":1}', JSON.stringify(pr));
    F.clear(); const p1 = parts({ glasses: 3 });
    C.ok('...the parts read the data as it is: 3 glasses so far', p1 && p1[1].text === '3 glasses so far' && p1[2].text === 3, JSON.stringify(p1));
    F.clear(); const pv2 = CO.appParts('water', wa.circuit, file, 'view2', {}), pv3 = CO.appParts('water', wa.circuit, file, 'view3', {});
    C.ok('a screen with no facts shows its parts; a view the file has no screen for shows none', JSON.stringify(pv2) === JSON.stringify([{ c: 'Note', key: 'x', text: 'No facts here' }]) && JSON.stringify(pv3) === '[]' && F.records().length === 0, JSON.stringify([pv2, pv3]));
    F.clear(); const p2 = CO.appParts('water', wa.circuit, file, 'view4', {});
    C.ok('facts that fail (a function its circuit does not have) show no part of that screen, recorded in userapp:water:view4:facts', JSON.stringify(p2) === '[]' && F.records().length === 1 && F.records()[0].context === 'userapp:water:view4:facts', JSON.stringify(F.records()));
    /* a screens file an app does not show */
    const one = (parts2, extra) => Object.assign({ format: 'exp7-screens/1', pieces: {}, screens: { view1: { parts: parts2 } } }, extra || {});
    const why = v => { F.clear(); const f = CO.appScreens('water', v); const r = F.records(); return f === F.FAIL && r.length === 1 && r[0].code === 'APP_INVALID' ? r[0].detail : 'read: ' + JSON.stringify(f); };
    const bads = [[one([{ c: 'Title', key: 't', text: 'x' }]), /not Heading, Note, Button, Field or Line/], [one([{ c: 'Note', key: 'n', text: 'x', size: 'big' }]), /takes no prop size/],
      [one([{ c: 'Button', key: 'b', label: 'x' }]), /has no fires/], [one([{ c: 'Button', key: 'b', label: 'x', fires: 'add' }]), /fires an event/], [one([{ c: 'Button', key: 'b', label: 'x', fires: { $: 'e' } }]), /fires an event/],
      [one([{ c: 'Note', text: 'x' }]), /no key/], [one([{ gap: 'g' }]), /gap part/], [one([{ c: 'Note', key: 'n', text: 'x' }], { screens: { 'not-a-view': { parts: [] } } }), /not named by a view id/],
      [{ format: 'exp7-screens/1', pieces: {}, screens: { view1: { views: [], place: [], height: 1, paper: 'p' } } }, /views/], [{ format: 'exp7-screens/1', pieces: { p: { args: [], parts: [{ c: 'Field', key: 'f' }] } }, screens: {} }, /piece p: a Field/],
      [{ format: 'exp7-screens/2', pieces: {}, screens: {} }, /exp7-screens\/1/]];
    const whys = bads.map(([v, re]) => [why(v), re]);
    C.ok('a screens file with a part an app does not show, a prop it does not take, a Button with no event written out, a gap, a view screen or a wrong format fails whole, saying why',
      whys.every(([w, re]) => re.test(w)), JSON.stringify(whys.map(x => x[0])));
    /* a part that comes to something it cannot draw is left out alone */
    F.clear(); const f3 = CO.appScreens('water', { format: 'exp7-screens/1', pieces: {}, screens: { view1: { facts: { fn: 'Facts', args: {} }, parts: [{ c: 'Note', key: 'a', text: { $: 'said' } }, { c: 'Note', key: 'b', text: { $: 'count' } }, { c: 'Button', key: 'c', label: '', fires: 'Add' }, { if: 'count', then: [{ c: 'Note', key: 'd', text: 'some' }], else: [{ c: 'Note', key: 'd', text: 'none yet' }] }] } } });
    const p3 = f3 === F.FAIL ? null : CO.appParts('water', wa.circuit, f3, 'view1', {});
    C.ok('a Button with an empty label is left out alone, recorded; the parts beside it show, and an if picks its parts by the facts',
      JSON.stringify(p3) === JSON.stringify([{ c: 'Note', key: 'a', text: '0 glasses so far' }, { c: 'Note', key: 'b', text: 0 }, { c: 'Note', key: 'd', text: 'none yet' }]) && F.records().length === 1 && F.records()[0].context === 'userapp:water:view1:c', JSON.stringify([p3, F.records()]));
    /* show draws them under the art, a Button as userapp:fire:EVENT */
    F.clear(); const m = CO.show({ id: 'water', name: 'Water', views: ['view1'], names: {}, view: 'view1', v: null, why: 'Its view view1 is not in your atlas repo.', art: {}, groups: null, parts: p0, partsWhy: undefined });
    const flat = n => n ? [n].concat((n.kids || []).flatMap(flat)) : [], nodes = m === F.FAIL ? [] : flat(m.kids[0]);
    const btn = nodes.find(n => n.t === 'btn' && n.k === 'part4:b');
    C.ok('the app\'s screen shows its parts in order under its view, a Heading as a heading and each Note as text', m !== F.FAIL && nodes.filter(n => n.t === 'text' && /^part/.test(n.k)).map(n => n.text + '|' + n.s).join() === 'Water|h,0 glasses so far|body,0|body,from a piece|body', JSON.stringify(nodes.map(n => n.k)));
    C.ok('...and its Button is the act userapp:fire:Add', !!btn && btn.label === 'Add a glass' && btn.act === 'userapp:fire:Add', JSON.stringify(btn));
    const m2 = CO.show({ id: 'water', name: 'Water', views: ['view1'], names: {}, view: 'view1', v: null, why: 'x', art: {}, groups: null, parts: [], partsWhy: 'Its parts show nothing: why.' });
    C.ok('...and says why its parts show nothing when they cannot', m2 !== F.FAIL && flat(m2.kids[0]).some(n => n.k === 'partsWhy' && n.text === 'Its parts show nothing: why.' && n.s === 'muted'));

    /* the shell: a press fires the event, applies its ops to a copy and keeps the copy, all or none; one press at a time */
    const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m3) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const out = await (async () => { try {
      const names = ['userAppAct', 'userAppFire', 'userAppPartsOf', 'userAppScreensOf', 'userAppKept'], src = names.map(fn).join('\n');
      const mk = new Function('window', 'UA', 'AA', 'rec', 'userAppKeep', 'userAppDraw', 'var ubQueue = function (id) { (UA.__q = UA.__q || []).push(id); };\n' + src + '\nreturn {' + names.join(',') + '};');
      const env = o => { o = o || {}; const log = [], recs = [], kept = [], UA = { id: 'water', view: 'view1', atlas: o.atlas === undefined ? {} : o.atlas, dataWhy: o.dataWhy || null, firing: false, screens: o.screens === undefined ? { file } : o.screens, k: null, rev: 0 };
        const f = mk({ Exp7Fail: F, Exp7Lang: L, Exp7Composer: CO }, UA, { result: ld }, (k, s, d) => recs.push([k, s, d]), async (id, a) => { kept.push(JSON.stringify(a)); return o.keep !== false; }, () => { log.push('draw'); });
        return { f, UA, log, recs, kept }; };
      const r = {};
      { const e = env(); F.clear(); await e.f.userAppAct('userapp:fire:Add'); await e.f.userAppAct('userapp:fire:Add'); r.two = { atlas: e.UA.atlas, kept: e.kept, log: e.log, recs: e.recs.map(x => x[0] + ':' + x[1]), fails: F.records().length }; }
      { const e = env({ atlas: { glasses: 2 } }); F.clear(); await e.f.userAppFire('Nobody', {}); r.none = { atlas: e.UA.atlas, kept: e.kept, recs: e.recs.map(x => x[0] + ':' + x[1]), fails: F.records().map(x => x.context + ':' + x.detail) }; }
      { const e = env({ atlas: {} }); F.clear(); await e.f.userAppFire('Break', {}); r.broke = { atlas: e.UA.atlas, kept: e.kept, recs: e.recs.map(x => x[0] + ':' + x[1]), fails: F.records().map(x => x.context) }; }
      { const e = env({ keep: false }); F.clear(); await e.f.userAppFire('Add', {}); r.notKept = { atlas: e.UA.atlas, log: e.log, recs: e.recs.map(x => x[0] + ':' + x[1] + ':' + (x[2].why || '')), fails: F.records().map(x => x.context) }; }
      { const e = env({ atlas: null, dataWhy: 'its database on this computer could not be opened' }); await e.f.userAppFire('Add', {}); r.noData = { kept: e.kept, recs: e.recs.map(x => x[0] + ':' + x[1] + ':' + x[2].why) }; }
      { const e = env(); e.UA.firing = true; await e.f.userAppFire('Add', {}); r.busy = { kept: e.kept, recs: e.recs.map(x => x[0] + ':' + x[1]) }; }
      { const e = env(); const p = e.f.userAppFire('Add', {}), q = e.f.userAppFire('Add', {}); await Promise.all([p, q]); r.race = { atlas: e.UA.atlas, kept: e.kept.length }; }
      { const e = env(); const u = { view: 'view1' }; e.f.userAppPartsOf(wa, u); r.parts = u.parts.map(x => x.key);
        const e2 = env({ screens: null }); const u2 = { view: 'view1' }; e2.f.userAppPartsOf(wa, u2); r.noFile = [u2.parts.length, u2.partsWhy === undefined];
        const e3 = env({ screens: { why: 'its screens file screens/water.json is not JSON' } }); const u3 = { view: 'view1' }; e3.f.userAppPartsOf(wa, u3); r.badFile = [u3.parts.length, u3.partsWhy];
        const e4 = env({ atlas: null, dataWhy: 'its data on this computer is not a record' }); const u4 = { view: 'view1' }; e4.f.userAppPartsOf(wa, u4); r.badData = [u4.parts.length, u4.partsWhy];
        F.clear(); r.of = [JSON.stringify(Object.keys(e.f.userAppScreensOf('water', scr))), e.f.userAppScreensOf('water', { format: 'x' }).why]; }
      return { ok: true, value: r }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    const v = out.value || {};
    C.ok('the shell: two presses of Add each fire it, keep the new data and draw again: { glasses: 2 }, recorded as passes, no failure',
      out.ok && JSON.stringify(v.two.atlas) === '{"glasses":2}' && JSON.stringify(v.two.kept) === JSON.stringify(['{"glasses":1}', '{"glasses":2}']) && v.two.log.join() === 'draw,draw' && v.two.recs.join() === 'userapp_fire:pass,userapp_fire:pass' && v.two.fails === 0, out.error || JSON.stringify(v.two));
    C.ok('...an event no handler takes changes nothing and keeps nothing, recorded', out.ok && JSON.stringify(v.none.atlas) === '{"glasses":2}' && v.none.kept.length === 0 && v.none.recs.join() === 'userapp_fire:fail'
      && v.none.fails.some(x => /^userapp:water:fire:Nobody:no handler of its circuit takes Nobody$/.test(x)), JSON.stringify(v.none));
    C.ok('...a handler that fails (it reads glasses before there are any) proposes nothing: nothing changes or is kept, recorded', out.ok && JSON.stringify(v.broke.atlas) === '{}' && v.broke.kept.length === 0 && v.broke.recs.join() === 'userapp_fire:fail', JSON.stringify(v.broke));
    C.ok('...data that is not kept on this computer changes nothing on screen (rolled back), recorded, and (1.8.208) is drawn once, only to say why', out.ok && JSON.stringify(v.notKept.atlas) === '{}' && v.notKept.log.length === 1
      && v.notKept.recs.join() === 'userapp_fire:fail:its data was not kept on this computer, so nothing changed' && v.notKept.fails.includes('userapp:water:keep'), JSON.stringify(v.notKept));
    C.ok('...with its data unread a press fires nothing and says why; a second press while one is being kept fires nothing', out.ok && v.noData.kept.length === 0 && v.noData.recs.join() === 'userapp_fire:fail:its database on this computer could not be opened'
      && v.busy.kept.length === 0 && v.busy.recs.join() === 'userapp_fire:fail', JSON.stringify([v.noData, v.busy]));
    C.ok('...two presses at once: only the first is taken', out.ok && JSON.stringify(v.race.atlas) === '{"glasses":1}' && v.race.kept === 1, JSON.stringify(v.race));
    C.ok('the shell gives the view its parts; an app with no screens file shows only its art, saying nothing; a file or data that failed says why its parts show nothing',
      out.ok && v.parts.join() === 'h,n,c,r,b' && JSON.stringify(v.noFile) === '[0,true]' && JSON.stringify(v.badFile) === JSON.stringify([0, 'Its parts show nothing: its screens file screens/water.json is not JSON.'])
      && JSON.stringify(v.badData) === JSON.stringify([0, 'Its parts show nothing: its data on this computer is not a record.']), JSON.stringify([v.parts, v.noFile, v.badFile, v.badData]));
    C.ok('...a screens file is read with appScreens: one that is not an app\'s gives why', out.ok && v.of[0] === '["file"]' && /is not one of an app's screens files/.test(v.of[1]), JSON.stringify(v.of));
  }
  /* 1.8.193 (Matthew 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means
   * we can have pages where each page is a overlapping layer that just hides or shows, not just layers but groups"): hidden is
   * saved in the view. Any layer (art, a copy of a group, a section) and a group file's layers can be hidden: hidden is true, or
   * the key is left out. Hide and Show are the composer's circuit's (Layers.Hide, Layers.Show); the eye fires them. Nothing
   * draws a hidden layer: the stage, a person's app, a copy's group layers, the viewer (and so the levels made from it). An
   * established view sends Hide and Show at once; merge takes hidden as a field of its own. Made-up views. */
  { const hfile = (o) => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [Object.assign({ id: 'a', name: 'A', box: B0, depth: 2, art: JS('a') }, o || {}), { id: 'b', name: 'B', box: Object.assign({}, B0, { x: 40 }), depth: 1, art: AR('b') }] });
    F.clear(); 
    /* the circuit: Hide and Show refuse a layer already so */
    /* files: hidden is true, or left out */
    F.clear(); 
    const bad = [false, 'yes', 1, null].filter(x => F.context('t', () => CO.fromRepo('home', hfile({ hidden: x })), () => {}) !== F.FAIL), okr = CO.fromRepo('home', hfile({ hidden: true }));
    C.ok('a repo view takes hidden: true on a layer; false or anything else fails the file, with why', bad.length === 0 && okr !== F.FAIL && okr.layers[0].hidden === true && F.records().some(r => /hidden is true, or left out/.test(r.detail)), JSON.stringify(bad));
    const cpv = { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'cp', name: 'Pair', box: BX(0, 0, 200, 100), depth: 2, group: 'group1', hidden: true }, { id: 'sc', name: 'Agenda', box: BX(0, 120, 50, 50), depth: 1, section: 'agenda', hidden: true }] };
    const cpr = CO.fromRepo('home', cpv);
    C.ok('...a copy of a group and a section can be hidden too', cpr !== F.FAIL && cpr.layers.every(l => l.hidden === true), JSON.stringify(F.records()));
    /* drawing: a person's app leaves a hidden layer out, and a copy leaves its group's hidden layers out */
    const paths = async (uu) => { const sh = await show(uu, 760), stg = sh.L && sh.L.nodes.find(n => Array.isArray(n.stage)); return sh.failed || !stg ? -1 : stg.items.filter(it => it[0] === 'path').length; };
    const uh = Object.assign({}, u, { art: { a: { key: 'k', piece: pc } } });
    const n0 = await paths(Object.assign({}, uh, { v: CO.fromRepo('home', hfile()) })), n1 = await paths(Object.assign({}, uh, { v: CO.fromRepo('home', hfile({ hidden: true })) }));
    C.ok('a person\'s app draws a shown layer and leaves a hidden one out', n0 > 0 && n1 === 0, JSON.stringify([n0, n1]));
    const gh2 = (hid) => CO.readGroups([{ id: 'group1', value: gfile({ layers: [Object.assign({ id: 'a', name: 'A', box: BX(0, 0, 100, 50), depth: 2, art: JS('a') }, hid ? { hidden: true } : {}), { id: 'b', name: 'B', box: BX(120, 60, 80, 40), depth: 1, art: JS('b') }] }) }]).groups;
    const cpv2 = { name: 'Home', layers: [{ id: 'cp', name: 'Pair', box: BX(0, 0, 200, 100), depth: 1, group: 'group1' }] }, gart = { 'cp:a': { key: 'k', piece: pc }, 'cp:b': { key: 'k2', piece: pc } };
    const g0 = await paths(Object.assign({}, u, { v: cpv2, art: gart, groups: gh2(false) })), g1h = await paths(Object.assign({}, u, { v: cpv2, art: gart, groups: gh2(true) })),
      g2 = await paths(Object.assign({}, u, { v: { name: 'Home', layers: [Object.assign({}, cpv2.layers[0], { hidden: true })] }, art: gart, groups: gh2(false) }));
    C.ok('...a copy of a group draws only its group\'s shown layers, and a hidden copy draws none of them', g0 > 0 && g1h > 0 && g1h < g0 && g2 === 0, JSON.stringify([g0, g1h, g2]));
    /* the viewer (and the levels it makes) leaves a hidden layer out */
    const vb = W.__blocks.find(b => /function viewerParseView\(/.test(b.code || '')), vsrc = vb ? vb.code : '';
    const vm = /^function viewerParseView\(id,raw\)\{[\s\S]*?\n return raw\.format==="exp7-view\/6"\?\{name:raw\.name,layers:layers,board:\{w:raw\.board\.w,h:raw\.board\.h\}\}:\{name:raw\.name,layers:layers\}\}/m.exec(vsrc), vp = vm ? new Function('window', vm[0] + '\nreturn viewerParseView;')(W) : null;
    const v1 = vp && vp('home', hfile({ hidden: true })), v2 = vp && vp('home', hfile({ hidden: false }));
    C.ok('the viewer leaves a hidden layer out (so its stored levels of detail do too); hidden that is not true says why', !!vp && v1.layers.map(l => l.id).join() === 'b' && v2.why === 'layer a: hidden is true, or left out', JSON.stringify([v1, v2]));
  }

  /* 1.8.195 (Matthew 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means
   * we can have pages where each page is a overlapping layer that just hides or shows, not just layers but groups"; 2026-12-20,
   * "Start it"): a screen's shows names layers of its view, each with a condition worked out in the screen's scope. While the
   * app runs, each is drawn when its condition holds and left out when not; the others as the view says. Made-up two-page app. */
  { const PC = 'atlas := struct{page:?int}\nfacts := struct{page:int}\nPage()<reads>:int =\n  if (P := Atlas.page?):\n    P\n  else:\n    1\n'
      + 'Facts()<reads>:facts = facts{page := Page()}\nToTwo()<transacts><decides>:void = { set Atlas.page = option{2} }\nToOne()<transacts><decides>:void = { set Atlas.page = option{1} }\nNext.Subscribe(ToTwo)\nBack.Subscribe(ToOne)\n';
    const on = n => ({ eq: [{ $: 'page' }, n] });
    const pscr = () => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, shows: { one: on(1), two: on(2) },
      parts: [{ if: { eq: [{ $: 'page' }, 1] }, then: [{ c: 'Button', key: 'next', label: 'Next page', fires: 'Next' }], else: [{ c: 'Button', key: 'back', label: 'Back', fires: 'Back' }] }] } } });
    F.clear(); const pf = CO.appScreens('pages', pscr());
    C.ok('1.8.195: an app\'s screen may have shows, { LAYER: condition }; it is taken out of the screen and kept beside it', pf !== F.FAIL && JSON.stringify(pf.shows) === JSON.stringify({ home: { one: on(1), two: on(2) } }) && !('shows' in pf.screens.home) && F.records().length === 0, JSON.stringify(F.records()));
    const sBad = [x => { x.screens.home.shows = []; }, x => { x.screens.home.shows = { '1x': 'page' }; }, x => { x.screens.home.shows = { one: { maybe: 'page' } }; }, x => { x.screens.home.shows = { one: 'no path' }; },
      x => { x.screens.home.shows = Object.fromEntries(Array.from({ length: 65 }, (_, i) => ['l' + i, 'page'])); }];
    C.ok('...shows that is not an object of layer ids with conditions, or names more than 64 layers, fails the file alone and says why', sBad.every(f => { const x = pscr(); f(x); F.clear(); const r = CO.appScreens('pages', x); return r === F.FAIL && F.records().some(q => q.code === 'APP_INVALID' && /screens\/pages\.json: screen home: shows/.test(q.detail)); }));
    const ld = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'pages', name: 'Pages', language: L.version(), owns: ['page'], using: [], uses: [], views: ['home'], circuit: PC, base: null }] }), pcirc = ld.apps.pages.circuit;
    F.clear(); const o1 = CO.appOn('pages', pcirc, pf, 'home', {}), o2 = CO.appOn('pages', pcirc, pf, 'home', { page: 2 });
    C.ok('the app\'s data picks the page: page 1 shows one and leaves two out, page 2 the other way; the parts follow the same facts', JSON.stringify(o1.shown) === '{"one":true,"two":false}' && JSON.stringify(o2.shown) === '{"one":false,"two":true}'
      && o1.parts.map(p => p.label).join() === 'Next page' && o2.parts.map(p => p.label).join() === 'Back' && F.records().length === 0 && JSON.stringify(CO.appParts('pages', pcirc, pf, 'home', {})) === JSON.stringify(o1.parts), JSON.stringify([o1, o2, F.records()]));
    const pf2 = CO.appScreens('pages', (() => { const x = pscr(); x.screens.home.shows.two = 'nothere'; return x; })());
    F.clear(); const o3 = CO.appOn('pages', pcirc, pf2, 'home', {});
    C.ok('a condition that fails leaves its layer out, recorded, and the rest carries on', JSON.stringify(o3.shown) === '{"one":true,"two":false}' && F.records().length === 1 && F.records()[0].context === 'userapp:pages:home:shows:two' && o3.parts.length === 1, JSON.stringify(F.records()));
    const pf3 = CO.appScreens('pages', (() => { const x = pscr(); x.screens.home.facts.fn = 'Gone'; return x; })());
    F.clear(); const o4 = CO.appOn('pages', pcirc, pf3, 'home', {});
    C.ok('...facts that fail leave every layer shows names out, and no part shows', JSON.stringify(o4.shown) === '{"one":false,"two":false}' && o4.parts.length === 0 && F.records().some(r => r.context === 'userapp:pages:home:facts'), JSON.stringify([o4, F.records()]));
    const pv = { name: 'Home', layers: [{ id: 'one', name: 'Page one', box: B0, depth: 1, art: JS('a'), hidden: true }, { id: 'two', name: 'Page two', box: B0, depth: 1, art: JS('a') }, { id: 'frame', name: 'Frame', box: Object.assign({}, B0, { x: 400 }), depth: 1, art: JS('a'), hidden: true }] };
    F.clear(); const sv1 = CO.shownView('pages', 'home', pv, o1.shown), sv2 = CO.shownView('pages', 'home', pv, Object.assign({ ghost: true }, o2.shown));
    C.ok('shownView: a layer shows names is drawn or left out whatever the view says, the others stay as the view says, and the view is not changed', sv1.layers.map(l => l.id + ':' + (l.hidden === true)).join() === 'one:false,two:true,frame:true'
      && sv2.layers.map(l => l.id + ':' + (l.hidden === true)).join() === 'one:true,two:false,frame:true' && pv.layers[0].hidden === true && !('hidden' in pv.layers[1]) && CO.shownView('pages', 'home', pv, {}) === pv
      && F.records().length === 1 && F.records()[0].context === 'userapp:pages:home:shows:ghost' && /shows ghost, which is not a layer of home/.test(F.records()[0].detail), JSON.stringify(F.records()));
    const uu = { id: 'pages', name: 'Pages', views: ['home'], names: { home: 'Home' }, view: 'home', why: null, art: { one: { key: 'k1', piece: pc }, two: { key: 'k2', piece: pc }, frame: { key: 'k3', piece: pc } }, groups: null, parts: [] };
    const np = async v => { const sh = await show(Object.assign({}, uu, { v }), 760), stg = sh.L && sh.L.nodes.find(n => Array.isArray(n.stage)); return sh.failed || !stg ? -1 : stg.items.filter(it => it[0] === 'path').length; };
    const d1 = await np(sv1), d2 = await np(sv2), dAll = await np({ name: 'Home', layers: pv.layers.map(l => { const c = Object.assign({}, l); delete c.hidden; return c; }) });
    C.ok('...so the app draws one page at a time: page 1, then page 2, each fewer paths than every layer drawn', d1 > 0 && d2 > 0 && d1 < dAll && d2 < dAll, JSON.stringify([d1, d2, dAll]));
    /* the composer checks the layers a result's shows names against the view */
    const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    C.ok('the shell draws a person\'s app with the layers its data shows (and so does Try it)', /const on=C\.appOn\(a\.id,K,UA\.screens\.file,u\.view,UA\.atlas\);u\.parts=on\.parts;/.test(sh) && /if\(u\.v\)u\.v=C\.shownView\(a\.id,u\.view,u\.v,on\.shown\)/.test(sh)); }

  /* 1.8.196 (Matthew 2026-12-20: "Do each one like you did before as a individual test for features for the composer"; the first
   * gap the cash list made in the composer showed: nothing to type into): Field { key, label, value, kind, fires, arg }, a box to
   * type into. Enter fires its event with one argument, arg: a text as it is, a number as a float. Made-up app, made-up data. */
  { const FC = 'atlas := struct{name:?string, saved:?float}\nfacts := struct{name:string, hello:string, saved:float}\nName()<reads>:string =\n  if (N := Atlas.name?):\n    N\n  else:\n    ""\n'
      + 'Saved()<reads>:float =\n  if (S := Atlas.saved?):\n    S\n  else:\n    0.0\nFacts()<reads>:facts = facts{name := Name(), hello := "Hello, {Name()}", saved := Saved()}\n'
      + 'SetName(Text:string)<transacts><decides>:void = { set Atlas.name = option{Text} }\nSetSaved(Amount:float)<transacts><decides>:void = { set Atlas.saved = option{Amount} }\nNamed.Subscribe(SetName)\nSaving.Subscribe(SetSaved)\n';
    const fld = (o) => Object.assign({ c: 'Field', key: 'name', label: 'Your name', value: { $: 'name' }, kind: 'text', fires: 'Named', arg: 'Text' }, o || {});
    const fscr = (extra) => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: [fld(), { c: 'Note', key: 'hi', text: { $: 'hello' } },
      fld({ key: 'saved', label: 'Saved', value: { $: 'saved' }, kind: 'number', fires: 'Saving', arg: 'Amount' })].concat(extra || []) } } });
    F.clear(); const ff = CO.appScreens('fields', fscr());
    C.ok('1.8.196: a Field { key, label, value, kind, fires, arg } is one of an app\'s parts; its screens file reads', ff !== F.FAIL && F.records().length === 0 && CO.PARTS.Field.join() === 'label,value,kind,fires,arg', JSON.stringify(F.records()));
    const fwhy = v => { F.clear(); const f = CO.appScreens('fields', v); const r = F.records(); return f === F.FAIL && r.length === 1 && r[0].code === 'APP_INVALID' ? r[0].detail : 'read: ' + JSON.stringify(f); };
    const fone = o => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { parts: [o] } } });
    const fbad = [[fld({ kind: 'when' }), /a Field's kind is text, number or date, written out: "when"/], [fld({ kind: { $: 'k' } }), /kind is text, number or date/], [fld({ arg: 'text' }), /a Field's arg names a parameter of its handler, written out: "text"/],
      [fld({ fires: 'named' }), /a Field fires an event of the app's circuit, written out/], [(() => { const x = fld(); delete x.value; return x; })(), /a Field has no value/], [fld({ size: 3 }), /a Field takes no prop size/]];
    const fws = fbad.map(([o, re]) => [fwhy(fone(o)), re]);
    C.ok('...a Field whose kind or arg is not written out, whose event is not, with a prop missing or one it does not take, fails the file whole and says why', fws.every(([w, re]) => re.test(w)), JSON.stringify(fws.map(x => x[0])));
    const fl = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'fields', name: 'Fields', language: L.version(), owns: ['name', 'saved'], using: [], uses: [], views: ['home'], circuit: FC, base: null }] }), fcirc = fl.apps.fields.circuit;
    F.clear(); const fp = CO.appParts('fields', fcirc, ff, 'home', { name: 'Ann', saved: 12.5 });
    C.ok('...its label and kind as written, its value worked out from the facts: what the app\'s data holds', JSON.stringify(fp) === JSON.stringify([{ c: 'Field', key: 'name', label: 'Your name', value: 'Ann', kind: 'text', fires: 'Named', arg: 'Text' }, { c: 'Note', key: 'hi', text: 'Hello, Ann' },
      { c: 'Field', key: 'saved', label: 'Saved', value: 12.5, kind: 'number', fires: 'Saving', arg: 'Amount' }]) && F.records().length === 0, JSON.stringify([fp, F.records()]));
    const ff2 = CO.appScreens('fields', fscr([fld({ key: 'e', label: '' }), fld({ key: 'v', value: { $: 'nothere' } }), fld({ key: 'w', value: 'x'.repeat(201) })]));
    F.clear(); const fp2 = CO.appParts('fields', fcirc, ff2, 'home', { name: 'Ann' }), fr2 = F.records();
    C.ok('...a Field with an empty label, a value whose path is not there or a value past 200 characters is left out alone, recorded; the rest show', fp2.length === 3 && fr2.length === 3
      && ['userapp:fields:home:e', 'userapp:fields:home:v', 'userapp:fields:home:w'].every(c => fr2.some(r => r.context === c)) && fr2.some(r => /a Field holds at most 200 characters, and its value has 201/.test(r.detail)), JSON.stringify(fr2));
    const ty = [CO.typed(fp[0], 'Bo'), CO.typed(fp[0], ''), CO.typed(fp[2], ' 40.25 '), CO.typed(fp[2], '-3'), CO.typed(fp[2], '12a'), CO.typed(fp[2], '1e3'), CO.typed(fp[2], ''), CO.typed(fp[0], 'y'.repeat(201))];
    C.ok('typed: a text Field gives what was typed as it is, a number Field a float (a number written out, spaces round it dropped); anything else gives why and nothing to fire',
      JSON.stringify(ty.slice(0, 4)) === JSON.stringify([{ args: { Text: 'Bo' } }, { args: { Text: '' } }, { args: { Amount: 40.25 } }, { args: { Amount: -3 } }])
      && ty[4].why === 'Saved takes a number written out, like 12.50: "12a" is not one' && /"1e3" is not one/.test(ty[5].why) && /"" is not one/.test(ty[6].why) && ty[7].why === 'Your name takes at most 200 characters', JSON.stringify(ty));
    /* what was typed changes the app's data through its circuit, and the Field shows it */
    const fput = (atlas, ev, args) => { const p = L.propose(fcirc, ev, args, atlas); const n = JSON.parse(JSON.stringify(atlas)), put = L.apply(n); p.ops.forEach(o => put(o)); return n; };
    F.clear(); const a1 = fput({}, 'Named', CO.typed(fp[0], 'Bo').args), a2 = fput(a1, 'Saving', CO.typed(fp[2], '40.25').args), fp3 = CO.appParts('fields', fcirc, ff, 'home', a2);
    C.ok('...Enter in Your name, then in Saved: the circuit keeps both, and the parts show Bo, Hello, Bo and 40.25', JSON.stringify(a2) === '{"name":"Bo","saved":40.25}' && fp3[0].value === 'Bo' && fp3[1].text === 'Hello, Bo' && fp3[2].value === 40.25 && F.records().length === 0, JSON.stringify([a2, fp3, F.records()]));
    /* drawn: its label and a box named uf + its place, and why typed text fired nothing */
    const fsh = await show({ id: 'fields', name: 'Fields', views: ['home'], names: { home: 'Home' }, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null, parts: fp, said: ty[4].why }, 390);
    const fnodes = fsh.failed ? [] : fsh.L.nodes, fbox = fnodes.filter(n => n.tf === 'uf0' || n.tf === 'uf2');
    C.ok('...a Field draws its label and a box to type into (uf0, uf2: its place among the parts), at 390 with no failure, and a muted line says why typed text fired nothing',
      !fsh.failed && fbox.length === 2 && fbox.every(n => Array.isArray(n.hit) && n.hit[2] > 40) && fnodes.some(n => n.vm && n.vm.t === 'text' && n.vm.text === 'Saved takes a number written out, like 12.50: "12a" is not one'), JSON.stringify(fsh.failed ? fsh.records : fbox.map(n => [n.tf, n.hit])));
    /* the composer checks each Field's event and its handlers' parameter */
    const fshell = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    C.ok('the shell lays a live text field over each Field\'s box; Enter gives what was typed to Exp7Composer.typed and fires its event with those args, or says why and fires nothing; a Button fires with none',
      /function userAppFields\(u\)\{/.test(fshell) && /userAppFields\(u\);if\(u\.v\)userAppArt/.test(fshell) && /const t=C\.typed\(p,UA\.typed\[f\]\)/.test(fshell) && /userAppFire\(p\.fires,t\.args(,p\.label)?\)/.test(fshell)
      && /if\(t\.why\)\{UA\.said=t\.why;/.test(fshell) && /if\(f\)return userAppFire\(f\[1\],\{\}\)/.test(fshell) && /const p=K\.propose\(ev,args\)/.test(fshell)); }

  /* 1.8.197 (the second gap the cash list made in the composer showed: Buttons pass no values): a Button may have with, a list
   * of [ARG, value] pairs worked out in its scope (so a Button in an each says which row it is), and takes, the keys of Fields of
   * its screen, each giving its arg what was typed. A Field may leave fires out: a box of a form. Made-up list app. */
  { const LC = 'thing := struct{id:int, name:string, amount:float}\natlas := struct{things:?[]thing, next:?int}\nrow := struct{id:int, line:string}\nfacts := struct{rows:[]row, count:int}\n'
      + 'Things()<reads>:[]thing =\n  if (L := Atlas.things?):\n    L\n  else:\n    array{}\nNext()<reads>:int =\n  if (N := Atlas.next?):\n    N\n  else:\n    1\n'
      + 'Facts()<reads>:facts = facts{rows := for (T : Things()) { row{id := T.id, line := "{T.name}: {T.amount}"} }, count := Things().Length}\n'
      + 'AddThing(Name:string, Amount:float)<transacts><decides>:void =\n  T := thing{id := Next(), name := Name, amount := Amount}\n  set Atlas.things = option{Things() + array{T}}\n  set Atlas.next = option{Next() + 1}\n'
      + 'RemoveThing(Id:int)<transacts><decides>:void =\n  set Atlas.things = option{for (T : Things(), T.id <> Id) { T }}\nAdd.Subscribe(AddThing)\nRemove.Subscribe(RemoveThing)\n';
    const lparts = (o) => [{ c: 'Field', key: 'name', label: 'Name', value: '', kind: 'text', arg: 'Name' }, { c: 'Field', key: 'amount', label: 'Amount', value: '', kind: 'number', arg: 'Amount' },
      Object.assign({ c: 'Button', key: 'add', label: 'Add', fires: 'Add', takes: ['name', 'amount'] }, o || {}),
      { each: 'rows', as: 'r', index: 'i', parts: [{ c: 'Note', key: 'line', text: { $: 'r.line' } }, { c: 'Button', key: 'remove', label: 'Remove', fires: 'Remove', with: [['Id', { $: 'r.id' }]] }] }];
    const lscr = (ps) => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: ps || lparts() } } });
    F.clear(); const lf = CO.appScreens('list', lscr());
    C.ok('1.8.197: a Button may have with and takes, and a Field may leave fires out (a box of a form); the list app\'s screens file reads', lf !== F.FAIL && F.records().length === 0
      && CO.LEFT_OUT.Button.join().startsWith('with,takes') && CO.LEFT_OUT.Field.join().startsWith('fires'), JSON.stringify(F.records()));
    const lwhy = v => { F.clear(); const f = CO.appScreens('list', v); const r = F.records(); return f === F.FAIL && r.length === 1 && r[0].code === 'APP_INVALID' ? r[0].detail : 'read: ' + JSON.stringify(f); };
    const B = o => ({ c: 'Button', key: 'b', label: 'B', fires: 'Add', ...o });
    const lbad = [[lscr(lparts({ takes: [] })), /a Button's takes is a list of the keys of 1 to 16 Fields/], [lscr(lparts({ takes: ['gone'] })), /a Button takes "gone", which is not the key of a Field of its screen/],
      [lscr(lparts().concat([B({ with: [['id', 1]] })])), /a Button's with is a list of \[ARG, value\] pairs, ARG a parameter name written out: \["id",1\]/],
      [lscr(lparts().concat([B({ with: [] })])), /a Button's with is a list of 1 to 16 \[ARG, value\] pairs/], [lscr(lparts().concat([B({ with: [['Name', 'x']], takes: ['name'] })])), /a Button gives Name twice/],
      [lscr(lparts().concat([{ each: 'rows', as: 'r', parts: [{ c: 'Field', key: 'name', label: 'N', value: '', kind: 'text', arg: 'X' }] }])), /a Button takes name, and its screen has more than one Field name/],
      [{ format: 'exp7-screens/1', pieces: { p: { args: [], parts: [B({ takes: ['name'] })] } }, screens: { home: { parts: lparts() } } }, /piece p: a Button in a piece takes no Fields/],
      [lscr(lparts().concat([B({ size: 2 })])), /a Button takes no prop size/], [lscr(lparts().concat([{ c: 'Field', key: 'f', label: 'F', value: '', kind: 'text' }])), /a Field has no arg/]];
    const lws = lbad.map(([v, re]) => [lwhy(v), re]);
    C.ok('...takes that names no Field of the screen, one an each makes or one there twice, with that is not [ARG, value] pairs, an ARG given twice, takes in a piece, a prop a Button does not take, or a Field with no arg fails the file whole and says why',
      lws.every(([w, re]) => re.test(w)), JSON.stringify(lws.map(x => x[0])));
    const ll = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'list', name: 'List', language: L.version(), owns: ['things', 'next'], using: [], uses: [], views: ['home'], circuit: LC, base: null }] }), lcirc = ll.apps.list.circuit;
    const lput = (atlas, ev, args) => { const p = L.propose(lcirc, ev, args, atlas), n = JSON.parse(JSON.stringify(atlas)), ap = L.apply(n); p.ops.forEach(o => ap(o)); return n; };
    F.clear(); let lp = CO.appParts('list', lcirc, lf, 'home', {}), la = {};
    const t1 = CO.pressArgs(lp[2], lp, { name: 'Tea', amount: ' 3.5 ' }); la = lput(la, 'Add', t1.args);
    const t2 = CO.pressArgs(lp[2], lp, { name: 'Bread', amount: '2' }); la = lput(la, 'Add', t2.args);
    const lp2 = CO.appParts('list', lcirc, lf, 'home', la);
    C.ok('pressArgs: Add sends what was typed into the Fields it takes, each to its arg as its kind; each row\'s Remove has its own Id', JSON.stringify(t1) === '{"args":{"Name":"Tea","Amount":3.5}}'
      && JSON.stringify(lp2.filter(p => p.c === 'Button' && p.key === 'remove').map(p => p.with)) === '[[["Id",1]],[["Id",2]]]' && lp2.filter(p => p.c === 'Note').map(p => p.text).join('|') === 'Tea: 3.5|Bread: 2.0' && F.records().length === 0, JSON.stringify([t1, lp2, F.records()]));
    const t3 = CO.pressArgs(lp2[4], lp2, {}), la2 = lput(la, 'Remove', t3.args);
    C.ok('...Remove on the first row sends Id 1, and only that row goes', JSON.stringify(t3) === '{"args":{"Id":1}}' && JSON.stringify(la2) === '{"things":[{"id":2,"name":"Bread","amount":2}],"next":3}', JSON.stringify([t3, la2]));
    const t4 = CO.pressArgs(lp[2], lp, { name: 'x', amount: 'abc' }), t5 = CO.pressArgs(lp[2], lp.filter(p => p.key !== 'amount'), { name: 'x' }), t6 = CO.pressArgs(lp[2], lp, {});
    C.ok('...a taken Field\'s text that is not its kind, or a taken Field that is not shown, gives why and nothing to fire; a Field not typed into sends what it shows',
      t4.why === 'Amount takes a number written out, like 12.50: "abc" is not one' && t5.why === 'Add takes amount, which is not shown' && /"" is not one/.test(t6.why), JSON.stringify([t4, t5, t6]));
    const lf2 = CO.appScreens('list', lscr(lparts().concat([B({ key: 'odd', with: [['Name', { $: 'rows' }]] }), B({ key: 'gone', with: [['Name', { $: 'nothere' }]] })])));
    F.clear(); const lp3 = CO.appParts('list', lcirc, lf2, 'home', la), lr3 = F.records();
    C.ok('...a Button whose with gives something that is not a string, a number, true or false, or a path that is not there, is left out alone, recorded',
      !lp3.some(p => p.key === 'odd' || p.key === 'gone') && lp3.length === 7 && lr3.length === 2 && lr3.some(r => r.context === 'userapp:list:home:odd' && /a Button gives Name \[/.test(r.detail)) && lr3.some(r => r.context === 'userapp:list:home:gone'), JSON.stringify(lr3));
    const lsh = await show({ id: 'list', name: 'List', views: ['home'], names: { home: 'Home' }, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null, parts: lp2 }, 390);
    C.ok('...drawn at 390: a Button that sends values is the act userapp:press: its place; one that sends none stays userapp:fire:EVENT; the form\'s boxes are uf0 and uf1',
      !lsh.failed && JSON.stringify(lsh.hits.filter(h => /^userapp:/.test(h))) === '["userapp:press:2","userapp:press:4","userapp:press:6"]' && lsh.L.nodes.filter(n => n.tf === 'uf0' || n.tf === 'uf1').length === 2, JSON.stringify(lsh.failed ? lsh.records : lsh.hits));
    /* the composer checks what each Button sends against its handlers */
    const lsh2 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    C.ok('the shell: userapp:press:N presses the Button at that place, sends what Exp7Composer.pressArgs gives or says why; a Field with no fires does nothing on Enter',
      /const b=\/\^userapp:press:\(\[0-9\]\{1,4\}\)\$\/\.exec\(a\);if\(b\)return userAppPress\(\+b\[1\]\);/.test(lsh2) && /function userAppPress\(i\)\{/.test(lsh2) && /const t=C\.pressArgs\(p,UA\.parts,texts\);/.test(lsh2)
      && /return userAppFire\(p\.fires,t\.args(,p\.label)?\)\}/.test(lsh2) && /onsubmit:\(\)=>\{if\(!Object\.prototype\.hasOwnProperty\.call\(p,"fires"\)\)return;/.test(lsh2)); }

  /* 1.8.241 (Matthew 2026-12-31: "rename the branch from ue6-main to main"): every launcher reads exp7-platform/release.json on
   * main; from 1.8.198 to 1.8.240 it was ue6-main. The launchers sit beside the lean
   * (../launcher), as in the platform repo. */
  { const ldir = leanDir ? leanDir.replace(/exp7-platform\/?$/, '') + 'launcher/' : null, srcs = {};
    for (const f of ['exp7-launcher.html']) {
      const t = ldir && existsSync(ldir + f) ? readFileSync(ldir + f, 'utf8') : '', m = /SRC=Object\.freeze\((\{[^}]*\})\)/.exec(t); srcs[f] = m ? JSON.parse(m[1]) : null; }
    C.ok('1.8.241: each launcher reads its release from exp7-platform/release.json on main, and from nothing else', Object.values(srcs).every(v => v && JSON.stringify(v) === '{"owner":"MatthewGRodriguez","repo":"exp7-platform","ref":"main","path":"exp7-platform/release.json"}'), JSON.stringify(srcs));
    }

  /* 1.8.199 (Matthew 2026-12-20: "Start gap 3"; the third gap the cash list made in the composer showed: parts stacked under the
   * art in the platform's look, with no row whose amount sits at its end): Line { start, end }, and on, a part placed on a layer
   * of its view and drawn over that layer's art, shrunk to fit its box; align and quiet. Made-up cash app, made-up data. */
  { const CC = 'thing := struct{name:string, amount:string}\natlas := struct{things:?[]thing}\nfacts := struct{rows:[]thing, count:int}\n'
      + 'Things()<reads>:[]thing =\n  if (L := Atlas.things?):\n    L\n  else:\n    array{}\nFacts()<reads>:facts = facts{rows := Things(), count := Things().Length}\n'
      + 'AddOne()<transacts><decides>:void = { set Atlas.things = option{Things() + array{thing{name := "Coin jar", amount := "$12.50"}}} }\nAdd.Subscribe(AddOne)\n';
    const cparts = (extra) => [{ c: 'Heading', key: 'title', text: 'Cash', on: 'top', align: 'start' }, { c: 'Note', key: 'asof', text: 'Made-up figures', on: 'top', align: 'end', quiet: true },
      { each: 'rows', as: 'r', parts: [{ c: 'Line', key: 'row', start: { $: 'r.name' }, end: { $: 'r.amount' }, on: 'rows' }] },
      { c: 'Button', key: 'add', label: 'Add a sample', fires: 'Add', on: 'btn' }, { c: 'Note', key: 'under', text: 'Under the art' }].concat(extra || []);
    const cscr = (ps) => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: ps || cparts() } } });
    F.clear(); const cf = CO.appScreens('cash', cscr());
    C.ok('1.8.199: Line { start, end } is one of an app\'s parts; Heading, Note, Line and Button may have on, Heading and Note align, Note and Line quiet; the cash app\'s screens file reads',
      cf !== F.FAIL && F.records().length === 0 && CO.PARTS.Line.join() === 'start,end' && CO.LEFT_OUT.Button.join() === 'with,takes,on' && CO.LEFT_OUT.Heading.join() === 'on,align'
      && CO.LEFT_OUT.Note.join() === 'on,align,quiet' && CO.LEFT_OUT.Line.join() === 'on,quiet' && CO.LEFT_OUT.Field.join().startsWith('fires'), JSON.stringify(F.records()));
    const cwhy = v => { F.clear(); const f = CO.appScreens('cash', v); const r = F.records(); return f === F.FAIL && r.length === 1 && r[0].code === 'APP_INVALID' ? r[0].detail : 'read: ' + JSON.stringify(f); };
    const N = o => Object.assign({ c: 'Note', key: 'n', text: 'x' }, o);
    const cbad = [[N({ on: { $: 'r.name' } }), /a Note's on is the id of a layer of its view, written out: \{"\$":"r.name"\}/], [N({ on: '1top' }), /a Note's on is the id of a layer of its view, written out: "1top"/],
      [N({ align: 'right' }), /a Note's align is start, center or end, written out: "right"/], [N({ quiet: 'yes' }), /a Note's quiet is true or false, written out: "yes"/],
      [{ c: 'Field', key: 'f', label: 'F', value: '', kind: 'text', arg: 'X', on: 'top', align: 'end' }, /a Field takes no prop align/], [{ c: 'Line', key: 'l', start: 'a' }, /a Line has no end/],
      [{ c: 'Heading', key: 'h', text: 'x', quiet: true }, /a Heading takes no prop quiet/], [{ c: 'Line', key: 'l', start: 'a', end: 'b', align: 'end' }, /a Line takes no prop align/],
      [{ c: 'Button', key: 'b', label: 'B', fires: 'Add', align: 'end' }, /a Button takes no prop align/], [{ c: 'Title', key: 't', text: 'x' }, /a Title, which is not Heading, Note, Button, Field or Line/]];
    const cws = cbad.map(([o, re]) => [cwhy(cscr(cparts([o]))), re]);
    C.ok('...an on that is not a layer id written out, an align that is not start, center or end, a quiet that is not true or false, a placed Field, a Line with no end, or a prop a part does not take fails the file whole and says why',
      cws.every(([w, re]) => re.test(w)), JSON.stringify(cws.map(x => x[0])));
    const cl = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: ['things'], using: [], uses: [], views: ['home'], circuit: CC, base: null }] }), ccirc = cl.apps.cash.circuit;
    const cdata = { things: [{ name: 'Wallet', amount: '$40.00' }, { name: 'Checking', amount: '$1,238.50' }] };
    F.clear(); const cp = CO.appParts('cash', ccirc, cf, 'home', cdata);
    C.ok('...its parts are worked out with on, align and quiet as written, and each row of the each is a Line with its own name and amount', F.records().length === 0
      && JSON.stringify(cp) === JSON.stringify([{ c: 'Heading', key: 'title', text: 'Cash', on: 'top', align: 'start' }, { c: 'Note', key: 'asof', text: 'Made-up figures', on: 'top', align: 'end', quiet: true },
        { c: 'Line', key: 'row', start: 'Wallet', end: '$40.00', on: 'rows' }, { c: 'Line', key: 'row', start: 'Checking', end: '$1,238.50', on: 'rows' },
        { c: 'Button', key: 'add', label: 'Add a sample', fires: 'Add', on: 'btn' }, { c: 'Note', key: 'under', text: 'Under the art' }]), JSON.stringify([cp, F.records()]));
    F.clear(); const cpL = CO.appParts('cash', ccirc, CO.appScreens('cash', cscr(cparts([{ c: 'Line', key: 'bad', start: { $: 'count' }, end: { $: 'rows' } }]))), 'home', cdata), crL = F.records();
    C.ok('...a Line whose start or end is not text or a number is left out alone, recorded; the rest show', cpL.length === 6 && crL.length === 1 && crL[0].context === 'userapp:cash:home:bad' && /a Line's start and end are text or numbers/.test(crL[0].detail), JSON.stringify([cpL.length, cpL.map(p => p.key)]));
    /* drawn on the art: a view with a top band, a rows box, a button layer, a turned layer and a hidden one */
    const LB = (id, x, y, w, h, o) => Object.assign({ id: id, name: id[0].toUpperCase() + id.slice(1), box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) }, o || {});
    const cv = { name: 'Home', layers: [LB('top', 0, 0, 300, 60), LB('rows', 0, 60, 300, 200), LB('btn', 90, 280, 120, 40), LB('tilt', 0, 330, 100, 30, { box: { x: 0, y: 330, w: 100, h: 30, turn: 15 } }), LB('gone', 200, 330, 100, 30, { hidden: true })] };
    const cu = (parts) => ({ id: 'cash', name: 'Cash', views: ['home'], names: { home: 'Home' }, view: 'home', v: cv, why: null, art: {}, groups: null, parts: parts });
    const core = await W.JRViews.core(), wOf = it => it[0] === 'text' ? core.measure(it[7], it[3], it[5]) : core.measure(it[7], it[3][0].size, it[3][0].text);
    const xs = it => it[0] === 'text' ? it[1] : it[1], ends = it => xs(it) + wOf(it);
    const cpx = cp.concat([{ c: 'Note', key: 'tilted', text: 'On a turned layer', on: 'tilt' }, { c: 'Note', key: 'lost', text: 'On no layer', on: 'nope' }, { c: 'Note', key: 'hid', text: 'On a hidden layer', on: 'gone' }]);
    for (const w of [390, 1240]) {
      const csh = await show(cu(cpx), w), cn = csh.failed ? [] : csh.L.nodes, stg = cn.find(n => Array.isArray(n.stage)), S = stg ? stg.stage : [0, 0, 0, 0];
      const nodeOf = k => cn.find(n => n.vm && n.vm.k === k), itemsOf = k => { const n = nodeOf(k); return n ? n.items : []; };
      const head = itemsOf('part0:title')[0], asof = itemsOf('part1:asof')[0], r1 = itemsOf('part2:row'), r2 = itemsOf('part3:row'), add = nodeOf('part4:add');
      const inStage = it => it && xs(it) >= S[0] - 0.5 && ends(it) <= S[0] + S[2] + 0.5 && it[2] >= S[1] && it[2] <= S[1] + S[3];
      const left = head ? xs(head) : NaN, right = asof ? ends(asof) : NaN, bw = right - left, k = bw / 300;
      C.ok('...at ' + w + ': the placed parts draw on the stage over their layers, with no failure: the heading at the top band\'s start, the quiet as-of at its end, each row\'s name at the rows box\'s start and its amount at its end',
        !csh.failed && !!stg && !!head && !!asof && r1.length === 2 && r2.length === 2 && [head, asof].concat(r1, r2).every(inStage) && Math.abs(xs(r1[0]) - left) < 0.5 && Math.abs(xs(r2[0]) - left) < 0.5
        && Math.abs(ends(r1[1]) - right) < 0.75 && Math.abs(ends(r2[1]) - right) < 0.75 && asof[0] === 'text' && head[0] === 'rich' && r1[0][2] > head[2] && r2[0][2] > r1[0][2], JSON.stringify(csh.failed ? csh.records : [S, head, asof, r1, r2]));
      C.ok('...at ' + w + ': a layer whose only part is a Button is that Button: the whole layer box is pressed (userapp:fire:Add), its label centred; nothing else is drawn behind it',
        !!add && add.vm.act === 'userapp:fire:Add' && Array.isArray(add.hit) && Math.abs(add.hit[2] / add.hit[3] - 3) < 0.01 && Math.abs(add.hit[2] - 120 * k) < 0.75 && Math.abs(add.hit[0] - (left + 90 * k)) < 0.75
        && add.items.length === 1 && Math.abs((xs(add.items[0]) + ends(add.items[0])) / 2 - (add.hit[0] + add.hit[2] / 2)) < 0.75 && csh.hits.includes('userapp:fire:Add'), JSON.stringify(add ? [add.hit, add.items, k, left] : null));
      const tx = texts(csh.L);
      C.ok('...at ' + w + ': a part placed on a turned layer, or on one the view does not have, is left out, recorded, and a muted line says why; one on a hidden layer is left out with it; a part with no on still draws under the art',
        tx.includes('Note tilted is placed on Tilt, which is turned; a part sits only on a layer that is not turned.') && tx.includes('Note lost is placed on nope, which is not a layer of Home.')
        && !nodeOf('part7:hid') && !tx.some(t => /hidden/.test(t)) && tx.includes('Under the art') && csh.records.length === 2 && ['composer.app:cash:on:tilted', 'composer.app:cash:on:lost'].every(c => csh.records.some(r => r.context === c)), JSON.stringify([tx, csh.records]));
    }
    /* shrink to fit: forty rows on the rows box all fit inside it, smaller than body text; a long name and amount shrink to fit its width */
    const many = Array.from({ length: 40 }, (_, i) => ({ c: 'Line', key: 'row', start: 'Item ' + i, end: '$' + i + '.00', on: 'rows' })).concat([{ c: 'Line', key: 'long', start: 'A very long made-up account name that goes on and on', end: '$123,456,789.00', on: 'top' }]);
    const msh = await show(cu(many), 390), mn = msh.failed ? [] : msh.L.nodes, mst = mn.find(n => Array.isArray(n.stage)), rowsN = mn.filter(n => n.vm && /^part[0-9]+:row$/.test(n.vm.k)), longN = mn.find(n => n.vm && n.vm.k === 'part40:long');
    const ys = rowsN.map(n => n.items[0][2]), top0 = Math.min.apply(null, ys), bot0 = Math.max.apply(null, ys), sz = rowsN.length ? rowsN[0].items[0][3] : 99;
    const lsk = longN ? ends(longN.items[1]) - xs(longN.items[0]) : 0, bsh = await show(cu([{ c: 'Note', key: 'b', text: 'Body' }]), 390), bn = bsh.failed ? null : bsh.L.nodes.find(n => n.vm && n.vm.text === 'Body');
    const FSz = bn ? bn.items[0][3] : 0;
    C.ok('...forty rows on one layer all draw inside its box, one under the other, shrunk by one factor (smaller than body text); a line too long for its box shrinks to fit its width, its end at the box\'s end',
      !msh.failed && rowsN.length === 40 && rowsN.every((n, i) => i === 0 || n.items[0][2] > rowsN[i - 1].items[0][2]) && rowsN.every(n => n.items[0][3] === sz) && sz < FSz && (bot0 - top0) < (200 / 300) * lsk + 0.5
      && !!longN && longN.items.length === 2 && longN.items[0][3] < FSz && Math.abs(xs(longN.items[0]) - xs(rowsN[0].items[0])) < 0.5 && FSz > 0, JSON.stringify(msh.failed ? msh.records : [sz, top0, bot0, lsk, FSz]));
    /* a Line, an aligned Note and a quiet Note under the art */
    const fsh2 = await show({ id: 'cash', name: 'Cash', views: ['home'], names: {}, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null,
      parts: [{ c: 'Line', key: 'l', start: 'Wallet', end: '$40.00' }, { c: 'Note', key: 'c', text: 'In the middle', align: 'center' }, { c: 'Note', key: 'q', text: 'Quiet', quiet: true }, { c: 'Note', key: 'e', text: 'At the end', align: 'end' }] }, 390);
    const fn2 = fsh2.failed ? [] : fsh2.L.nodes, tOf = t => fn2.find(n => n.vm && n.vm.t === 'text' && n.vm.text === t), wl = tOf('Wallet'), am = tOf('$40.00'), mid = tOf('In the middle'), q = tOf('Quiet'), en = tOf('At the end');
    C.ok('...under the art: a Line\'s end sits at the column\'s end, a Note aligned center or end moves, and a quiet Note is muted text', !fsh2.failed && !!wl && !!am && !!mid && !!q && !!en && q.vm.s === 'muted'
      && Math.abs(ends(am.items[0]) - ends(en.items[0])) < 0.75 && xs(am.items[0]) > xs(wl.items[0]) + 100 && Math.abs((xs(mid.items[0]) + ends(mid.items[0])) / 2 - (xs(wl.items[0]) + ends(en.items[0])) / 2) < 1, JSON.stringify(fsh2.failed ? fsh2.records : null));
    }
  /* 1.8.200 (Matthew 2026-12-20, his brief's step 2): an app's data is stored as E7C2 (Exp7Codec.stored, exp7-store/userapp) and
   * read in any form by its magic; its presses and draws run on a kept atlas (Exp7Lang.keep). The real shell text runs here on a
   * stand-in IndexedDB [MOCK]. Made-up data. */
  { const sh0 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn0 = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh0); if (!m3) throw new Error('no ' + n + ' in the shell');
      const rest = sh0.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const K7 = W.Exp7Codec, S = K7.stored, recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    const mkDb = store => ({ close() {}, transaction() { const tx = { objectStore: () => ({ get: k => { const q = {}; setTimeout(() => { q.result = store.has(k) ? store.get(k) : undefined; q.onsuccess && q.onsuccess(); }, 0); return q; },
      put: (v, k) => { const q = {}; setTimeout(() => { store.set(k, v); q.onsuccess && q.onsuccess(); tx.oncomplete && tx.oncomplete(); }, 0); return q; } }) }; return tx; } });
    const store = new Map(), sn = ['userAppAtlas', 'userAppUnstored', 'userAppBig', 'userAppKeep'];
    const st = new Function('window', 'userAppDb', sn.map(fn0).join('\n') + '\nreturn {' + sn.join(',') + '};')({ Exp7Codec: K7, Exp7Fail: F }, async () => mkDb(store));
    const eq = (a, b) => JSON.stringify(a, (k, v) => typeof v === 'bigint' ? 'big:' + v.toString() : v) === JSON.stringify(b, (k, v) => typeof v === 'bigint' ? 'big:' + v.toString() : v);
    const rec1 = { glasses: 3, things: [{ id: 1, name: 'Tea', amount: 3.5 }, { id: 2, name: 'Bread', amount: -2.25 }], next: 3, note: 'made-up', on: true, nested: { a: { b: [1, 2, 3] } }, edge: 9007199254740991 };
    F.clear(); const k1 = await st.userAppKeep('a', rec1), raw1 = store.get('atlas'), r1 = await st.userAppAtlas('a');
    C.ok('1.8.200: a save is stored as E7C2 bytes and reads back exactly (lists, nested records, true, negative floats, 2^53 - 1 as a number), with nothing recorded',
      k1 === true && S.isE7C2(raw1) && !!r1.atlas && eq(r1.atlas, rec1) && typeof r1.atlas.edge === 'number' && r1.atlas.edge === 9007199254740991 && F.records().length === 0, JSON.stringify([k1, r1, recs()]));
    const legacy = { glasses: 7, list: ['x'] }; store.set('atlas', legacy); F.clear(); const r2 = await st.userAppAtlas('a');
    C.ok('...a plain record 1.8.191 to 1.8.199 kept reads as it is, and a read writes nothing (no migration on reading)', r2.atlas === legacy && store.get('atlas') === legacy && F.records().length === 0, JSON.stringify(r2));
    await st.userAppKeep('a', r2.atlas);
    C.ok('...the app\'s next save writes it as E7C2', S.isE7C2(store.get('atlas')) && eq((await st.userAppAtlas('a')).atlas, legacy));
    store.set('atlas', K7.encode('exp7-store/userapp', Object.keys(rec1).map(k => [k, rec1[k]]))); F.clear(); const r3 = await st.userAppAtlas('a');
    C.ok('...an E7C1 record reads too, and stays E7C1 until a save', S.isE7C1(store.get('atlas')) && eq(r3.atlas, rec1) && F.records().length === 0, JSON.stringify(r3));
    const offsets = bytes => { let i = 4; const rv = () => { let x = 0, m = 1, b; do { b = bytes[i++]; x += (b & 127) * m; m *= 128; } while (b & 128); return x; };
      const sl = rv(); i += sl; i++; const nv = rv(), nk = rv(); for (let s = 0; s < nv + nk; s++) rv(); const bl = rv(); i += bl;
      const nsh = rv(), shapeKeys = []; for (let h = 0; h < nsh; h++) { const kl = rv(); shapeKeys.push(kl); for (let q = 0; q < kl; q++) rv(); }
      const nty = rv(); for (let y = 0; y < nty; y++) { const bs = rv(); for (let q = 0; q < shapeKeys[bs]; q++) { if (bytes[i++] === 5) rv(); } }
      const ne = rv(), lens = []; for (let e = 0; e < ne; e++) { lens.push(rv()); rv(); } const starts = []; for (const l of lens) { starts.push(i); i += l; } return { starts }; };
    const good = S.pack('userapp', rec1), dmg = good.slice(); dmg[offsets(dmg).starts[1]] = 99; store.set('atlas', dmg); F.clear(); const r4 = await st.userAppAtlas('a');
    const cut = good.slice(0, Math.floor(good.length / 2)); store.set('atlas', cut); F.clear(); const r5 = await st.userAppAtlas('a'), r5r = recs();
    C.ok('...a stored record with one entry damaged (an unknown tag), or cut short, is not the app\'s data: it says why, recorded, and nothing of it is used',
      !r4.atlas && r4.why === 'its data on this computer did not read whole (recorded)' && !r5.atlas && r5.why === 'its data on this computer did not read whole (recorded)' && r5r.length > 0, JSON.stringify([r4, r5, r5r]));
    const flip = good.slice(); flip[good.length - 3] ^= 0xff; store.set('atlas', flip); F.clear(); const r4b = await st.userAppAtlas('a');
    C.ok('[OPEN] ...but a byte flipped inside a stored number is not seen: E7C2 has no checksum, so it reads as another number (edge 9007199254740991 read as ' + (r4b.atlas ? r4b.atlas.edge : '?') + ')',
      !!r4b.atlas && r4b.atlas.edge !== rec1.edge && F.records().length === 0, JSON.stringify(r4b));
    store.set('atlas', good); const before = store.get('atlas'); F.clear(); const k6 = await st.userAppKeep('a', { glasses: 1, f: function () {} }), r6r = recs();
    C.ok('...a save E7C2 cannot hold is not written (DATA_MISSING, recorded), and the stored record is as it was', k6 === false && store.get('atlas') === before && r6r.some(x => /^DATA_MISSING codec:exp7-store\/userapp/.test(x) && /not written/.test(x)), JSON.stringify(r6r));
    F.clear(); const k7 = await st.userAppKeep('a', [1, 2]);
    C.ok('...a value that is not a record is not written either, recorded', k7 === false && store.get('atlas') === before && recs().some(x => /only a record/.test(x)));
    const big = { count: 2n ** 53n + 1n, deep: { list: [1, -(2n ** 70n)] } }, bb = S.pack('userapp', big), bu = S.unpack('userapp', bb);
    store.set('atlas', bb); F.clear(); const r8 = await st.userAppAtlas('a');
    store.set('atlas', S.pack('userapp', { deep: { list: [1, -(2n ** 70n)] } })); const r9 = await st.userAppAtlas('a');
    C.ok('...a whole number past 2^53 is kept exactly by E7C2 (2^53 + 1 and -2^70 read back as BigInts), but the app\'s data holding one says why, naming where, since its circuit cannot take it; nothing throws',
      bu !== F.FAIL && bu.value.count === 2n ** 53n + 1n && bu.value.deep.list[1] === -(2n ** 70n) && !r8.atlas && r8.why === 'its data on this computer holds a whole number past 2^53 at count, which its circuit cannot take'
      && !r9.atlas && /at deep\/list\/1,/.test(r9.why), JSON.stringify([r8, r9]));
    /* 1.8.201 (Matthew's brief, step 3): exp7-app-backup/1 keeps the 2^53 guard; it is enforced when the app's data is written too */
    { const ver = +(/SHELL_VERSION="1\.8\.(\d+)"/.exec(sh0) || [])[1];
      if (ver >= 201) { store.set('atlas', good); const before2 = store.get('atlas'); F.clear(); const k10 = await st.userAppKeep('a', { glasses: 1, deep: { n: [1, 2n ** 60n] } }), r10 = recs();
        C.ok('1.8.201: a save holding a whole number past 2^53 is not written (DATA_MISSING, naming where), so the app\'s data never holds what its circuit and its backup refuse; the stored record is as it was',
          k10 === false && store.get('atlas') === before2 && r10.length === 1 && /^DATA_MISSING userapp\.keep:a a whole number past 2\^53 at deep\/n\/1 is not written: its circuit and its backup do not take one$/.test(r10[0]), JSON.stringify(r10));
        C.ok('...and the backup is not sealed from one either: ubSeal says why before anything is written', /^async function ubSeal\(id,atlas\)\{const big=userAppBig\(atlas,""\);if\(big\)throw new Error\("its data holds a whole number past 2\^53 at "\+big\+", which a backup does not take, so the backup was not changed"\);/.test(fn0('ubSeal'))); } }
    C.ok('the shell reads and writes an app\'s data only through these: userAppAtlas unstores by magic, userAppKeep packs it (Exp7Codec.stored, exp7-store/userapp)',
      /res\(userAppUnstored\(v\)\)/.test(fn0('userAppAtlas')) && (/const pk=window\.Exp7Codec\.stored\.pack\("userapp",atlas\);if\(pk===window\.Exp7Fail\.FAIL\)return false;/.test(fn0('userAppKeep')) || /const pk=window\.Exp7Codec\.stored\.pack\("userapp",atlas\);if\(pk===F\.FAIL\)return false;/.test(fn0('userAppKeep'))) && /put\(pk,"atlas"\)/.test(fn0('userAppKeep')));
    /* the kept atlas: a press and a draw send their call, not the atlas, and give what the whole-atlas path gives */
    const CC = 'thing := struct{name:string, amount:string}\natlas := struct{things:?[]thing}\nfacts := struct{rows:[]thing, count:int}\n'
      + 'Things()<reads>:[]thing =\n  if (L := Atlas.things?):\n    L\n  else:\n    array{}\nFacts()<reads>:facts = facts{rows := Things(), count := Things().Length}\n'
      + 'AddOne()<transacts><decides>:void = { set Atlas.things = option{Things() + array{thing{name := "Coin jar", amount := "$12.50"}}} }\nAdd.Subscribe(AddOne)\n';
    const crec = { format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: ['things'], using: [], uses: [], views: ['home'], circuit: CC, base: null };
    const cld = A.load({ builtIn: [], atlas: [crec] }), cfile = CO.appScreens('cash', { format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: [{ each: 'rows', as: 'r', parts: [{ c: 'Line', key: 'row', start: { $: 'r.name' }, end: { $: 'r.amount' } }] }, { c: 'Note', key: 'n', text: { $: 'count' } }] } } });
    const kn = ['userAppFire', 'userAppKept', 'userAppPartsOf'], kmk = new Function('window', 'UA', 'AA', 'rec', 'userAppKeep', 'userAppDraw', 'var ubQueue = function (id) { (UA.__q = UA.__q || []).push(id); };\n' + kn.map(fn0).join('\n') + '\nreturn {' + kn.join(',') + '};');
    const start = () => ({ things: [{ name: 'Wallet', amount: '$40.00' }] });
    const kv = await (async () => { try {
      const kept = [], recs2 = [], UA = { id: 'cash', view: 'home', atlas: start(), dataWhy: null, firing: false, screens: { file: cfile }, trial: null, k: null, rev: 0 };
      const f = kmk({ Exp7Fail: F, Exp7Lang: L, Exp7Composer: CO }, UA, { result: cld }, (k, s, d) => recs2.push(k + ':' + s), async (id, a) => { kept.push(JSON.stringify(a)); return true; }, () => {});
      F.clear(); const u1 = { view: 'home' }; f.userAppPartsOf(cld.apps.cash, u1); const K0 = UA.k;
      await f.userAppFire('Add', {}); await f.userAppFire('Add', {}); const u2 = { view: 'home' }; f.userAppPartsOf(cld.apps.cash, u2);
      const same = UA.k === K0, stats = UA.k.stats(), check = UA.k.check(), atlas = JSON.parse(JSON.stringify(UA.atlas));
      /* the whole-atlas path, on a twin */
      let twin = start(); for (let i = 0; i < 2; i++) { const p = L.propose(cld.apps.cash.circuit, 'Add', {}, twin), n = JSON.parse(JSON.stringify(twin)), put = L.apply(n); p.ops.forEach(o => put(o)); twin = n; }
      const whole = CO.appParts('cash', cld.apps.cash.circuit, cfile, 'home', twin);
      /* a remount (a new atlas read): a new kept atlas, never the old one */
      UA.atlas = start(); const u3 = { view: 'home' }; f.userAppPartsOf(cld.apps.cash, u3);
      /* a press whose keep lands after a remount does not take the old data */
      const UB = { id: 'cash', view: 'home', atlas: start(), dataWhy: null, firing: false, screens: { file: cfile }, trial: null, k: null, rev: 0 };
      const g = kmk({ Exp7Fail: F, Exp7Lang: L, Exp7Composer: CO }, UB, { result: cld }, () => {}, async () => { UB.rev++; return true; }, () => {}); const ub0 = UB.atlas; await g.userAppFire('Add', {});
      return { ok: true, u1: u1.parts.map(p => p.text || p.start).join('|'), u2: u2.parts.map(p => p.text || p.start).join('|'), same, stats, check, atlas, twin, whole: whole.map(p => p.text || p.start).join('|'), kept, recs2, fails: F.records().length,
        newK: UA.k !== K0 && UA.k.atlas() === UA.atlas && u3.parts.length === 2, stale: UB.atlas === ub0 };
    } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    C.ok('kept atlas: two presses and two draws give exactly what the whole-atlas path gives (the same data and parts), with the atlas sent whole once; the kept copy equals the shown data',
      kv.ok && kv.u1 === 'Wallet|1' && kv.u2 === 'Wallet|Coin jar|Coin jar|3' && kv.whole === kv.u2 && JSON.stringify(kv.atlas) === JSON.stringify(kv.twin) && kv.same && kv.stats.sends === 1 && kv.check === true
      && kv.kept.length === 2 && kv.recs2.join() === 'userapp_fire:pass,userapp_fire:pass' && kv.fails === 0, kv.error || JSON.stringify(kv));
    C.ok('...a new read of the app\'s data gets a kept atlas of its own; a press whose save lands after the app was opened again does not take its data', kv.ok && kv.newK && kv.stale, JSON.stringify([kv.newK, kv.stale]));
    F.clear(); const KK = L.keep(cld.apps.cash.circuit, start()), fx = W.Exp7Screens.facts('cash', cfile, 'home', {}, {}, KK, start()), fxr = recs();
    C.ok('...Exp7Screens.facts given a kept atlas scores only the very atlas it keeps: another one (even an equal copy) fails, recorded',
      fx === F.FAIL && fxr.some(x => /the kept atlas is not the one being shown/.test(x)) && W.Exp7Screens.facts('cash', cfile, 'home', {}, {}, KK, KK.atlas()).count === 1, JSON.stringify(fxr));
    C.ok('...the shell: a press proposes on the kept atlas and, once its data is kept, the kept copy adopts the new data with the same ops; the parts score their facts on it',
      /const p=K\.propose\(ev,args\)/.test(fn0('userAppFire')) && /if\(UA\.id!==id\|\|UA\.rev!==rev\)return;UA\.atlas=next;UA\.rev\+\+;UA\.none=false;F\.context\("userapp:"\+id\+":kept",\(\)=>K\.adopt\(next,got\.ops\)/.test(fn0('userAppFire'))
      && /C\.appOn\(a\.id,K,UA\.screens\.file,u\.view,UA\.atlas\)/.test(fn0('userAppPartsOf')));
    C.ok('...the lean says 1.8.200 or later', /const SHELL_VERSION="1\.8\.(2\d\d)"/.test(sh0) && +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh0)[1] >= 200); }
  /* 1.8.200, the updated brief's step 2: a Field may be placed on a layer (on), and each app of the person's own has a sealed
   * backup in their atlas repo (exp7-app-v1/apps/ID/atlas.sealed.json). Made-up apps and data; GitHub and IndexedDB are
   * stand-ins [MOCK]. */
  { const sh1 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn1 = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh1); if (!m3) throw new Error('no ' + n + ' in the shell');
      const rest = sh1.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    /* a placed Field */
    const FC2 = 'atlas := struct{name:?string}\nfacts := struct{name:string}\nName()<reads>:string =\n  if (N := Atlas.name?):\n    N\n  else:\n    ""\nFacts()<reads>:facts = facts{name := Name()}\n'
      + 'SetName(Text:string)<transacts><decides>:void = { set Atlas.name = option{Text} }\nNamed.Subscribe(SetName)\n';
    const fpart = o => Object.assign({ c: 'Field', key: 'name', label: 'Your name', value: { $: 'name' }, kind: 'text', fires: 'Named', arg: 'Text' }, o || {});
    const fscr2 = ps => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: ps } } });
    F.clear(); const ff2 = CO.appScreens('form', fscr2([fpart({ on: 'box' }), { c: 'Note', key: 'n', text: 'Name', on: 'pair' }, fpart({ key: 'two', on: 'pair' }), fpart({ key: 'tilt', on: 'tilt' }), fpart({ key: 'hid', on: 'gone' })]));
    const fl2 = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'form', name: 'Form', language: L.version(), owns: ['name'], using: [], uses: [], views: ['home'], circuit: FC2, base: null }] });
    const fp2 = CO.appParts('form', fl2.apps.form.circuit, ff2, 'home', { name: 'Ann' });
    C.ok('1.8.200: a Field may have on (a layer id written out); one with align still fails the file, saying why', ff2 !== F.FAIL && fp2.length === 5 && fp2[0].on === 'box' && F.records().length === 0
      && /a Field takes no prop align/.test((() => { F.clear(); CO.appScreens('form', fscr2([fpart({ on: 'box', align: 'end' })])); return recs().join(); })()), JSON.stringify([fp2, recs()]));
    const LB2 = (id, x, y, w, h, o) => Object.assign({ id: id, name: id[0].toUpperCase() + id.slice(1), box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) }, o || {});
    const fv = { name: 'Home', layers: [LB2('box', 20, 20, 300, 40), LB2('pair', 20, 80, 300, 30), LB2('tilt', 20, 140, 200, 30, { box: { x: 20, y: 140, w: 200, h: 30, turn: 10 } }), LB2('gone', 20, 200, 200, 30, { hidden: true })] };
    for (const w of [390, 1240]) {
      const fs3 = await show({ id: 'form', name: 'Form', views: ['home'], names: {}, view: 'home', v: fv, why: null, art: {}, groups: null, parts: fp2 }, w), fn3 = fs3.failed ? [] : fs3.L.nodes;
      const one = fn3.find(n => n.tf === 'uf0'), two = fn3.find(n => n.tf === 'uf2'), note = fn3.find(n => n.vm && n.vm.k === 'part1:n'), stg = fn3.find(n => Array.isArray(n.stage));
      const k = one ? one.hit[2] / 300 : 0, fsz = (() => { const b = fn3.find(n => n.vm && n.vm.t === 'field'); return b ? null : null; })();
      C.ok('...at ' + w + ': a Field alone on its layer is a box to type into filling the layer\'s box (uf0), its live field sized to it and drawing no box of its own (nothing is drawn under the live field, which shows the value)',
        !fs3.failed && !!one && Math.abs(one.hit[3] / one.hit[2] - 40 / 300) < 0.01 && one.tfArt === true && one.tfSize > 0 && one.tfSize <= 16 && one.tfPad > 0 && one.items.length === 0 && one.ph === 'Your name', JSON.stringify(one ? [one.hit, one.tfSize, one.tfPad, one.items] : fs3.records));
      C.ok('...at ' + w + ': a Field on a layer with other parts is one line of its stack, under them, inside the layer\'s box; one on a turned layer is left out, saying why; one on a hidden layer is left out with it',
        !!two && !!note && two.hit[1] > note.items[0][2] - 20 && two.hit[1] + two.hit[3] <= one.hit[1] + (110 - 20) * k + 0.75 && two.hit[2] > 0 && Math.abs(two.hit[2] - 300 * k) < 0.75
        && !fn3.some(n => n.tf === 'uf3' || n.tf === 'uf4') && texts(fs3.L).includes('Field tilt is placed on Tilt, which is turned; a part sits only on a layer that is not turned.') && !texts(fs3.L).some(t => /Gone/.test(t)), JSON.stringify(two ? [two.hit, note && note.items[0], k] : null));
    }
    C.ok('...the shell lays the live field over a placed Field at the size its box was drawn, with no box or border of its own',
      /const sty=n\.tfArt\?Object\.assign\(\{\},window\.Exp7VM\.fieldStyle\(V\.L\.tokens\),\{size:n\.tfSize,pad:n\.tfPad,bg:0,border:0\}\):window\.Exp7VM\.fieldStyle\(V\.L\.tokens\);/.test(fn1('userAppFields')));
    /* the sealed backup, on the shell's own text */
    const files = new Map(); let shaN = 0; const ghLog = [];
    const gh = async (p, o) => { o = o || {}; const m = o.method || 'GET', path = decodeURIComponent(p.split('?')[0].replace(/^\/repos\/tester\/atlas\/contents\//, '')); ghLog.push(m + ' ' + path + (o.body && o.body.sha ? ' sha=' + o.body.sha : '')); if (gh.race) { const st = gh.race(m, path); if (st) return { ok: false, status: st, data: null }; }
      const f = files.get(path);
      if (m === 'GET' && !f && !o.raw && !/\.json$/.test(path)) { const l = [...files].filter(([k]) => k.startsWith(path + '/')); const tag = 't' + l.map(([, v]) => v.sha).join(); if (gh.hang) return new Promise((ok, no) => { o.signal.addEventListener('abort', () => ok({ ok: false, status: 0, aborted: true })); }); if (l.length && o.tag === tag) { ghLog.push('304'); return { ok: false, status: 304, data: null }; } return l.length ? { ok: true, status: 200, tag, data: l.map(([k, v]) => ({ path: k, sha: v.sha })) } : { ok: false, status: 404, data: null }; }
      if (m === 'GET') { if (!f) return { ok: false, status: 404, data: null, sha: null }; return o.raw ? { ok: true, status: 200, data: f.text } : { ok: true, status: 200, data: { sha: f.sha }, sha: f.sha }; }
      if (m === 'PUT') { if (f && o.body.sha !== f.sha) return { ok: false, status: 409, data: null }; if (!f && o.body.sha) return { ok: false, status: 422, data: null };
        const text = Buffer.from(o.body.content, 'base64').toString('utf8'), sha = 's' + (++shaN); files.set(path, { text, sha }); return { ok: true, status: f ? 200 : 201, data: { content: { sha } } }; }
      return { ok: false, status: 405 }; };
    const idbs = new Map();
    const indexedDB = { open(name) { const q = {}; setTimeout(() => { if (!idbs.has(name)) idbs.set(name, new Map()); const store = idbs.get(name);
      q.result = { objectStoreNames: { contains: () => true }, createObjectStore() {}, close() {}, transaction() { const t = {}; t.objectStore = () => ({ get: k => { const r = {}; setTimeout(() => { r.result = store.get(k); r.onsuccess && r.onsuccess(); }, 0); return r; },
        put: (v, k) => { const r = {}; setTimeout(() => { store.set(k, v); r.onsuccess && r.onsuccess(); t.oncomplete && t.oncomplete(); }, 0); return r; } }); return t; } }; q.onsuccess && q.onsuccess(); }, 0); return q; } };
    const u8b64 = u => Buffer.from(u).toString('base64'), b64u8 = b => new Uint8Array(Buffer.from(b, 'base64')), b64url = u => u8b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
      unb64url = s0 => b64u8(String(s0).replace(/-/g, '+').replace(/_/g, '/'));
    const bn = ['ubPath', 'ubRepo', 'ubDb', 'ubKv', 'ubLoadKey', 'ubStoreKey', 'ubCode', 'ubParseCode', 'ubDevice', 'ubAad', 'ubSeal', 'ubOpen', 'ubState', 'ubSay', 'ubView', 'ubIs', 'ubTip', 'ubTake', 'ubLook', 'ubPut', 'ubMeta', 'ubPush', 'ubQueue', 'ubCheck', 'ubRestore', 'ubReplace', 'ubUseCode', 'ubAct',
      'bsKeyId', 'bsGzip', 'bsGunzip', 'bsTime', 'b64', 'hex', 'userAppBig'];
    const bsrc = 'const UB_DB="exp7-apps-sync-v1",UB_FMT="exp7-app-backup/1",UB_PREFIX="exp7-apps-key-1",SEAL2="exp7-sealed/2",SHELL_VERSION="test";\nconst UB={key:null,keyId:null,note:{},typed:"",q:Promise.resolve()},UBT={},UB_TRIES=4;\n' + bn.map(fn1).join('\n');
    const mkB = () => { const env = { draws: 0, kept: [], aside: [], mounts: 0, recs: [] }, UA = { id: 'app1', trial: null, none: false }, S = { cfg: { owner: 'tester', repo: 'atlas', branch: 'main', tok: 'made-up-token' } };
      const local = { atlas: { name: 'Ann' } }, LA = { run: null }, doc = { hidden: false };
      const f = new Function('window', 'Exp7Codec', 'Exp7Fail', 'indexedDB', 'gh', 'S', 'UA', 'rec', 'userAppDraw', 'userAppAtlas', 'userAppKeep', 'userAppKeepAs', 'userAppMount', 'u8b64', 'b64u8', 'b64url', 'unb64url', 'navigator', 'LA', 'document',
        bsrc + '\nreturn {' + bn.join(',') + ', UB};')({ Exp7Codec: W.Exp7Codec, Exp7Fail: F }, W.Exp7Codec, F, indexedDB, gh, S, UA, (k, st, d) => env.recs.push(k + ':' + st), () => { env.draws++; },
        async () => ({ atlas: JSON.parse(JSON.stringify(local.atlas)), none: false }), async (id, a) => { env.kept.push([id, JSON.stringify(a)]); local.atlas = a; return true; }, async (id, k, a) => { env.aside.push([id, k, JSON.stringify(a)]); return true; },
        async () => { env.mounts++; }, u8b64, b64u8, b64url, unb64url, { clipboard: { writeText: async t => { env.copied = t; } } }, LA, doc);
      return { f, env, UA, S, local, LA, doc }; };
    idbs.clear(); files.clear();
    const A1 = mkB(); await A1.f.ubPush('app1', { name: 'Ann', list: [1, 2] });
    const path1 = 'exp7-app-v1/apps/app1/atlas.sealed.json', sealed1 = files.get(path1), h1 = sealed1 ? JSON.parse(sealed1.text) : null;
    C.ok('the backup: a first change on a computer with no key, the repo having no backup of the app: a key is made and the app\'s data is put, sealed, at exp7-app-v1/apps/app1/atlas.sealed.json (no sha); Budget\'s file is not touched',
      !!h1 && h1.format === 'exp7-sealed/2' && h1.app === 'userapp:app1' && h1.cipher.name === 'AES-GCM' && typeof h1.ct === 'string' && !/Ann/.test(sealed1.text) && A1.f.UB.keyId && h1.key.id === A1.f.UB.keyId
      && ghLog.filter(x => /^PUT/.test(x)).join() === 'PUT ' + path1 && !ghLog.some(x => /budget/.test(x)) && idbs.has('exp7-apps-sync-v1') && !idbs.has('budget-app-v1') && A1.f.UB.note.app1.line.startsWith('Kept on this computer and backed up to tester/atlas at '), JSON.stringify([ghLog, A1.f.UB.note]));
    const opened = await A1.f.ubOpen('app1', sealed1.text, A1.f.UB.key);
    let asOther = null; try { await A1.f.ubOpen('app2', sealed1.text, A1.f.UB.key); } catch (e) { asOther = e.message; }
    let wrongKey = null; try { await A1.f.ubOpen('app1', sealed1.text, crypto.getRandomValues(new Uint8Array(32))); } catch (e) { wrongKey = e.message; }
    const relabel = JSON.parse(sealed1.text); relabel.app = 'userapp:app2'; let moved = null; try { await A1.f.ubOpen('app2', JSON.stringify(relabel), A1.f.UB.key); } catch (e) { moved = e.message; }
    C.ok('...the backup opens with the key as E7C2 exp7-app-backup/1 (format, app, savedAt, device, shell, atlas) and holds the data; it does not open as another app, even relabelled (the header is bound into the sealing), nor with another key',
      opened.format === 'exp7-app-backup/1' && opened.app === 'app1' && JSON.stringify(opened.atlas) === '{"name":"Ann","list":[1,2]}' && /^device-[0-9a-f]{6}$/.test(opened.device)
      && asOther === 'the file in your atlas repo is not a sealed backup of this app' && wrongKey === "this computer's key does not open the backup" && moved === "this computer's key does not open the backup", JSON.stringify([opened, asOther, wrongKey, moved]));
    ghLog.length = 0; await A1.f.ubPush('app1', { name: 'Bo' });
    C.ok('...the next change replaces it, naming the file it had (its sha)', ghLog.filter(x => /^PUT/.test(x)).join() === 'PUT ' + path1 + ' sha=s1' && files.get(path1).sha === 's2', JSON.stringify(ghLog));
    /* another computer changed it */
    files.set(path1, { text: files.get(path1).text, sha: 'elsewhere' }); ghLog.length = 0; await A1.f.ubPush('app1', { name: 'Cy' });
    const n1 = A1.f.UB.note.app1, v1 = A1.f.ubView('app1');
    ghLog.length = 0; await A1.f.ubPush('app1', { name: 'Di' });
    C.ok('...when the backup changed elsewhere, nothing is replaced: it says so, offers Restore and Replace, and later changes are not pushed until one is chosen',
      n1.kind === 'conflict' && n1.bad && /changed elsewhere, so it was not replaced/.test(n1.line) && v1.acts.join() === 'restore,replace,copy' && files.get(path1).sha === 'elsewhere' && ghLog.length === 0, JSON.stringify([n1, v1, ghLog]));
    /* 1.8.242: GitHub says 409 too when only another file of the repo changed at that moment, as when the composer saves a layout. That is no conflict */
    { const Q = mkB(); const p2 = 'exp7-app-v1/apps/app9/atlas.sealed.json', put = async (times, status) => { let left = times; gh.race = (m, p) => m === 'PUT' && p === p2 && left-- > 0 ? status : 0; ghLog.length = 0; await Q.f.ubPush('app9', { n: times }); gh.race = null; return ghLog.filter(x => x === 'PUT ' + p2 || x.startsWith('PUT ' + p2 + ' ')); };
      const first = await put(2, 409), note1 = Q.f.UB.note.app9, sha1 = files.get(p2)?.sha, again = await put(1, 422), note2 = Q.f.UB.note.app9;
      C.ok('1.8.242: a backup refused only because another file changed (a layout the composer saved) is sent again over the same one, new or not, and the person is asked nothing', first.length === 3 && note1.kind === null && !note1.bad && /backed up to/.test(note1.line) && again.length === 2 && again.every(x => x.endsWith('sha=' + sha1)) && note2.kind === null && !note2.bad, JSON.stringify([first, again, note1, note2]));
      const never = await put(99, 409), note3 = Q.f.UB.note.app9; C.ok('...4 times at the most; then it says so, is still no conflict, and the next change goes on', never.length === 4 && note3.kind === null && /keeps changing/.test(note3.line) && (await put(0, 0)).length === 1 && Q.f.UB.note.app9.kind === null, JSON.stringify([never.length, note3]));
      files.set(p2, { text: files.get(p2).text, sha: 'theirs' }); const real = await put(1, 409), note4 = Q.f.UB.note.app9; C.ok('...while one that is another by now is a conflict, as before', real.length === 1 && note4.kind === 'conflict' && files.get(p2).sha === 'theirs', JSON.stringify([real, note4])); }
    /* Restore: the backup (Bo) becomes this computer's data, what was here is put aside first */
    await A1.f.ubRestore('app1');
    C.ok('...Restore keeps this computer\'s data aside (atlas.beforeRestore), keeps the backup\'s data as the app\'s, opens the app again and pushes again from then on',
      A1.env.aside.length === 1 && A1.env.aside[0][1] === 'atlas.beforeRestore' && JSON.stringify(A1.local.atlas) === '{"name":"Bo"}' && A1.env.mounts === 1 && /^Restored from the backup saved /.test(A1.f.UB.note.app1.line), JSON.stringify([A1.env, A1.f.UB.note]));
    ghLog.length = 0; await A1.f.ubPush('app1', { name: 'Ed' });
    C.ok('...after Restore the next change is backed up over it', ghLog.filter(x => /^PUT/.test(x)).join() === 'PUT ' + path1 + ' sha=elsewhere', JSON.stringify(ghLog));
    /* Replace */
    files.set(path1, { text: files.get(path1).text, sha: 'again' }); await A1.f.ubPush('app1', { name: 'Fi' }); ghLog.length = 0; await A1.f.ubReplace('app1');
    C.ok('...Replace puts this computer\'s data over the backup that differs', ghLog.filter(x => /^PUT/.test(x)).join() === 'PUT ' + path1 + ' sha=again' && JSON.parse(files.get(path1).text).app === 'userapp:app1' && A1.f.UB.note.app1.kind === null, JSON.stringify(ghLog));
    /* this computer's data cleared (its key and its record of the last push kept): the backup is offered, not called backed up */
    { const A2 = mkB(); await A2.f.ubCheck('app1', true); const na = A2.f.UB.note.app1; await A2.f.ubCheck('app1', false); const nb0 = A2.f.UB.note.app1;
      C.ok('...with no data here (its storage cleared) the backup is offered with Restore even though this computer pushed it last; with data that matches the last push it says it is backed up',
        na.kind === 'available' && /Restore it to use it here/.test(na.line) && nb0.kind === null && /^Backed up to tester\/atlas/.test(nb0.line), JSON.stringify([na, nb0])); }
    /* a second computer: no key; then the code */
    const code = await A1.f.ubCode(); idbs.delete('exp7-apps-sync-v1');
    const B1 = mkB(); B1.UA.none = true; await B1.f.ubCheck('app1', true); const nb = B1.f.UB.note.app1;
    B1.f.UB.typed = 'exp7-apps-key-1.not-a-code'; await B1.f.ubUseCode('app1'); const bad = B1.f.UB.note.app1;
    B1.f.UB.typed = code; await B1.f.ubUseCode('app1'); const nb2 = B1.f.UB.note.app1;
    await B1.f.ubRestore('app1');
    C.ok('...on another computer with no key it asks for the key code, refuses one that is not a code, takes the code, then offers Restore (its data was empty), and Restore brings the data over',
      /^exp7-apps-key-1\.[A-Za-z0-9_-]{43}\.[0-9a-f]{6}$/.test(code) && nb.kind === 'key' && /no key for/.test(nb.line) && bad.kind === 'key' && /not a key code/.test(bad.line) && nb2.kind === 'available' && B1.f.UB.keyId === A1.f.UB.keyId
      && JSON.stringify(B1.local.atlas) === JSON.stringify(A1.local.atlas), JSON.stringify([nb, bad, nb2, B1.local]));
    const other = new Uint8Array(32).fill(7); B1.f.UB.typed = 'exp7-apps-key-1.' + b64url(other) + '.' + (await B1.f.bsKeyId(other)).slice(0, 6); await B1.f.ubUseCode('app1');
    C.ok('...a computer that has a key does not take a different code (its other apps\' backups would no longer open)', /already has another key/.test(B1.f.UB.note.app1.line) && B1.f.UB.keyId === A1.f.UB.keyId);
    /* 1.8.234: a layout app takes in a newer backup by itself, when nothing here changed since the last one */
    { idbs.clear(); files.clear(); const open = (m, data) => { let d = data; const r = { did: 'app1', shut: false, keepAt: null, pushAt: null, q: Promise.resolve(), checked: m.S.cfg, took: 0, set(x) { d = x; }, host: { data: () => d, take: x => { d = x; r.took++; } } }; m.LA.run = r; return r; };
      const D1 = mkB(), r1 = open(D1, { n: 1, m: { b: 1, a: 2 } }); await D1.f.ubPush('app1', r1.host.data()); const key = await D1.f.ubCode(), p = path1, file = async (m, atlas, sha) => files.set(p, { text: await m.f.ubSeal('app1', atlas), sha });
      C.ok('1.8.234: what data is, is the same whatever order its names are in, and another for other data', (await D1.f.ubIs({ a: [1, { c: 1, b: 2 }], z: 1 })) === (await D1.f.ubIs({ z: 1, a: [1, { b: 2, c: 1 }] })) && (await D1.f.ubIs({ a: 1 })) !== (await D1.f.ubIs({ a: 2 })) && (await D1.f.ubIs({ a: [1, 2] })) !== (await D1.f.ubIs({ a: [2, 1] })) && (await D1.f.ubIs({ a: 1n })) === null);
      await D1.f.ubLook(r1); C.ok('...with its own backup there, a look takes and says nothing', r1.took === 0 && /^Kept on this computer and backed up/.test(D1.f.UB.note.app1.line));
      await file(D1, { n: 2 }, 'e1'); ghLog.length = 0; await D1.f.ubLook(r1); const nt = D1.f.UB.note.app1;
      C.ok('...a backup made elsewhere, with nothing changed here, becomes this one\'s: the boxes hear it, what was here is kept aside, and nothing is asked', r1.took === 1 && JSON.stringify(r1.host.data()) === '{"n":2}' && D1.env.aside.pop()?.[1] === 'atlas.beforeRestore' && JSON.stringify(D1.local.atlas) === '{"n":2}' && nt.kind === null && !nt.bad && /^Up to date with the change made on device-/.test(nt.line) && D1.env.mounts === 0, JSON.stringify([nt, D1.env]));
      C.ok('...the folder is read first, not the file', /^GET exp7-app-v1\/apps\/app1$/.test(ghLog[0]), ghLog[0]); r1.set({ n: 3 }); ghLog.length = 0; await D1.f.ubPush('app1', { n: 3 }); C.ok('...the next change goes over it', ghLog.filter(x => /^PUT/.test(x)).join() === 'PUT ' + p + ' sha=e1');
      await file(D1, { n: 9 }, 'e2'); r1.set({ n: 4 }); await D1.f.ubLook(r1); const nc = D1.f.UB.note.app1; C.ok('...when both changed neither is, and the person picks', r1.took === 1 && r1.host.data().n === 4 && nc.kind === 'conflict' && D1.f.ubView('app1').acts.join() === 'restore,replace,copy');
      ghLog.length = 0; await D1.f.ubLook(r1); C.ok('...and it is not asked again and again', ghLog.length === 0); await D1.f.ubReplace('app1'); D1.local.atlas = { n: 4 };
      await D1.f.ubPush('app1', { n: 4 }); await file(D1, { n: 5 }, 'e3'); r1.keepAt = 1; await D1.f.ubLook(r1); r1.keepAt = null; r1.pushAt = 1; await D1.f.ubLook(r1); r1.pushAt = null; C.ok('...it waits while a change here is on its way', r1.took === 1); D1.doc.hidden = true; await D1.f.ubLook(r1); D1.doc.hidden = false; C.ok('1.8.235: a window that says it is hidden is looked at too', r1.took === 2 && r1.host.data().n === 5); r1.took = 1;
      ghLog.length = 0; await D1.f.ubLook(r1); await D1.f.ubLook(r1); C.ok('...a look that finds the same asks with the tag of the last answer, and gets no more than that', ghLog.filter(x => x === '304').length >= 1 && !ghLog.some(x => /\.json/.test(x)), JSON.stringify(ghLog));
      { let free; D1.f.UB.q = new Promise(ok => { free = ok; }); await D1.f.ubLook(r1); C.ok('...a look at what did not change waits for nothing that is being sent', true); free(); await D1.f.UB.q; }
      const okgh = files.get(p); files.set(p, { text: 'cut', sha: 'e4' }); await D1.f.ubLook(r1); C.ok('...one that does not open is not taken', r1.took === 1 && r1.host.data().n === 5); files.set(p, okgh); idbs.get('exp7-apps-sync-v1').delete('state:app1');
      await D1.f.ubReplace('app1'); await file(D1, { n: 6 }, 'e5'); const D2 = mkB(), r2 = open(D2, D1.local.atlas); D1.env.aside.length = 0; await D2.f.ubCheck('app1', false); C.ok('...it comes when the app opens too', r2.took === 1 && r2.host.data().n === 6 && D2.f.UB.note.app1.kind === null, JSON.stringify(D2.f.UB.note));
      /* a record from before: it says not what was sent */
      const st = idbs.get('exp7-apps-sync-v1').get('state:app1'); delete st.is; idbs.get('exp7-apps-sync-v1').set('kept:app1', st.at + 5); await D2.f.ubCheck('app1', false); const unsaid = idbs.get('exp7-apps-sync-v1').get('state:app1').is; idbs.get('exp7-apps-sync-v1').set('kept:app1', st.at - 5); await D2.f.ubCheck('app1', false);
      C.ok('...a record from an earlier version says what was sent once it is sure', unsaid === undefined && idbs.get('exp7-apps-sync-v1').get('state:app1').is === await D2.f.ubIs({ n: 6 }));
      { const r3 = open(D2, { n: 6 }), was = r3.host; let d = { n: 6 }; r3.host = { data: () => d, take: x => { d = x; r3.took++; } }; await file(D2, { n: 7 }, 'e6'); const look = D2.f.ubLook(r3); await new Promise(ok => setTimeout(ok, 2)); d = { n: 66 }; await look; C.ok('...a change made here while it is read is not written over', r3.took === 0 && d.n === 66, JSON.stringify([d, r3.took])); void was; }
      C.ok('...the shell looks every few seconds, and when the window is seen, turned to or pressed; one look at a time, and after another sign-in it checks again', /LAYOUT_LOOK_MS=4000;/.test(sh1) && /setInterval\(layoutLook,LAYOUT_LOOK_MS\);addEventListener\("focus",layoutLook\);addEventListener\("pointerdown",layoutLook,true\);document\.addEventListener\("visibilitychange",layoutLook\)/.test(sh1) && /r\.looking/.test(fn1('layoutLook')) && /if\(S\.cfg&&r\.checked!==S\.cfg\)return layoutCheck\(r\)/.test(fn1('layoutLook')) && !/document\.hidden/.test(fn1('layoutLook').split('setInterval(')[0] + fn1('ubLook').split('function ubMeta')[0])); void key; }
    F.clear(); let sealFail = null; try { await A1.f.ubSeal('app1', { f() {} }); } catch (e) { sealFail = e.message; }
    C.ok('...data E7C2 cannot hold is not sealed (recorded): the backup is not changed', /could not be written as E7C2/.test(sealFail) && recs().some(x => /exp7-app-backup\/1/.test(x)), JSON.stringify([sealFail, recs()]));
    C.ok('the shell backs up after each change kept, checks the backup when the app opens, and its buttons (Restore, Replace, Copy key code, Use key code) are userapp:backup acts',
      /UA\.said=null;ubQueue\(id,next\);/.test(fn1('userAppFire')) && /if\(!da\.why\)ubCheck\(id,UA\.none\)/.test(sh1) && /const bk=\/\^userapp:backup:\(restore\|replace\|copy\|code\)\$\/\.exec\(a\);if\(bk\)return ubAct\(bk\[1\]\);/.test(fn1('userAppAct'))
      && /backup:!S\.cfg\?null:ubView\(a\.id\)/.test(sh1));
    const bsh = await show({ id: 'app1', name: 'App', views: ['home'], names: {}, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null, parts: [], backup: { line: 'The backup differs.', bad: true, kind: 'key', acts: ['restore', 'replace', 'copy', 'nope'] } }, 390);
    C.ok('...the app screen shows the backup\'s line, a key code box with Use key code, and the buttons it offers (an act it does not know is left out)', !bsh.failed && texts(bsh.L).includes('The backup differs.')
      && ['userapp:backup:code', 'userapp:backup:restore', 'userapp:backup:replace', 'userapp:backup:copy'].every(a => bsh.hits.includes(a)) && !bsh.hits.some(a => /nope/.test(a)) && bsh.L.nodes.some(n => n.tf === 'ubk'), JSON.stringify(bsh.failed ? bsh.records : bsh.hits));
  }

  /* 1.8.202 (Matthew 2026-12-20: "Gap 4, dates", the fourth gap the cash list made in the composer showed): a date Field
   * whose box takes a day written YYYY-MM-DD and gives its event the day (an int, as the language's Day[S] gives), its Pick a
   * day month to pick from, today in every app's scope, and the formatters day, longday and shortday. Made-up app, made-up
   * data. */
  { const sh2 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn2 = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh2); if (!m3) throw new Error('no ' + n + ' in the shell');
      const rest = sh2.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const UTC = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5), recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    C.ok('1.8.202: the lean says 1.8.202 or later, and a Field\'s kinds are text, number and date', +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh2)[1] >= 202 && CO.FIELD_KINDS.join() === 'text,number,date');
    /* days */
    const dz = [CO.dayOf('1970-01-01'), CO.dayOf('2026-12-20'), CO.dayOf('2028-02-29'), CO.dayOf('2026-02-29'), CO.dayOf('2026-1-01'), CO.dayOf('2026-12-20T00'), CO.dayOf(20), CO.dayOf('0000-01-01'), CO.dayOf('9999-12-31'), CO.dayOf('2026-13-01')];
    C.ok('1.8.202: dayOf gives the day a real date written YYYY-MM-DD names (the days since 1970-01-01, 0000-01-01 to 9999-12-31), and null for anything else',
      dz[0] === 0 && dz[1] === UTC(2026, 12, 20) && dz[2] === UTC(2028, 2, 29) && dz.slice(3, 7).every(x => x === null) && dz[7] === -719528 && dz[8] === 2932896 && dz[9] === null, JSON.stringify(dz));
    const cal = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'cal', name: 'Cal', language: L.version(), owns: [], using: [], uses: [], views: ['home'], base: null,
      circuit: 'D(S:string)<computes><decides>:int = Day[S]\nT(N:int)<computes><decides>:string = DayText[N]\n' }] }).apps.cal.circuit;
    let calBad = [];
    for (let d = -719528; d <= 2932896; d += 977) { const t = CO.dayText(d); if (t !== L.score(cal, 'T', { N: d }, {}) || CO.dayOf(t) !== d || L.score(cal, 'D', { S: t }, {}) !== d) { F.clear(); const lt = L.score(cal, 'T', { N: d }, {}); calBad.push([d, t, lt === F.FAIL ? 'FAIL ' + F.records().map(r => r.detail).join('|') : lt].join(' ')); } }
    for (let d = UTC(2023, 1, 1); d < UTC(2029, 1, 1); d++) { const t = CO.dayText(d); if (t !== L.score(cal, 'T', { N: d }, {}) || CO.dayOf(t) !== d) calBad.push(d); }
    C.ok('1.8.202: dayText and dayOf agree with the language\'s DayText and Day, every 977 days from 0000-01-01 to 9999-12-31 and every day from 2023 to 2028', calBad.length === 0, calBad.slice(0, 5).join());
    const nw = new W.Date();
    C.ok('1.8.202: dayText gives nothing for a day past 9999-12-31, before 0000-01-01 or not a whole number; today() is the computer\'s own date',
      CO.dayText(2932897) === null && CO.dayText(-719529) === null && CO.dayText(1.5) === null && CO.dayText('0') === null && CO.today() === UTC(nw.getFullYear(), nw.getMonth() + 1, nw.getDate()), JSON.stringify([CO.dayText(2932897), CO.dayText(-719529), CO.dayText(1.5), CO.dayText('0'), CO.today(), UTC(nw.getFullYear(), nw.getMonth() + 1, nw.getDate())]));
    /* an app with a date Field */
    const FD = 'atlas := struct{name:?string, on:?int}\nfacts := struct{on:int, name:string}\nOn()<reads>:int =\n  if (D := Atlas.on?):\n    D\n  else:\n    0\n'
      + 'Name()<reads>:string =\n  if (N := Atlas.name?):\n    N\n  else:\n    ""\nFacts(Today:int)<reads>:facts = facts{on := On(), name := "{Name()} {Today}"}\n'
      + 'SetOn(When:int)<transacts><decides>:void = { set Atlas.on = option{When} }\nPicked.Subscribe(SetOn)\n';
    const dfld = o => Object.assign({ c: 'Field', key: 'when', label: 'Paid on', value: { $: 'on' }, kind: 'date', fires: 'Picked', arg: 'When' }, o || {});
    const dscr = (ps, args) => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: args || { Today: { $: 'today' } } }, parts: ps } } });
    const dl = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: ['name', 'on'], using: [], uses: [], views: ['home'], circuit: FD, base: null }] }), dcirc = dl.apps.cash.circuit;
    const notes = [{ c: 'Note', key: 'long', text: { $: 'on', fmt: 'longday' } }, { c: 'Note', key: 'short', text: { $: 'on', fmt: 'shortday' } }, { c: 'Note', key: 'day', text: { $: 'today', fmt: 'day' } }];
    F.clear(); const df = CO.appScreens('cash', dscr([dfld()].concat(notes)));
    const dp = CO.appParts('cash', dcirc, df, 'home', { on: UTC(2026, 12, 20) });
    C.ok('1.8.202: a Field of kind date reads; its value is the day the facts give, and today (in the scope) and the day formatters work out the Notes: longday, shortday, day',
      df !== F.FAIL && dp.length === 4 && dp[0].kind === 'date' && dp[0].value === UTC(2026, 12, 20) && dp[1].text === 'Sunday, December 20, 2026' && dp[2].text === 'Sun, Dec 20' && dp[3].text === CO.dayText(CO.today()) && F.records().length === 0, JSON.stringify([dp, recs()]));
    const dp1 = CO.appParts('cash', dcirc, df, 'home', { on: UTC(2028, 2, 29) }), dp2 = CO.appParts('cash', dcirc, df, 'home', { on: 0 });
    C.ok('...a leap day and 1970-01-01 too', dp1[1].text === 'Tuesday, February 29, 2028' && dp1[2].text === 'Tue, Feb 29' && dp2[1].text === 'Thursday, January 1, 1970' && CO.fieldText(dp2[0]) === '1970-01-01' && CO.fieldText(dp1[0]) === '2028-02-29', JSON.stringify([dp1, dp2]));
    F.clear(); const tf = CO.appScreens('cash', dscr([dfld({ key: 't', value: { $: 'today' } }), { c: 'Note', key: 'n', text: { $t: ['Hi ', { $: 'name' }] } }]));
    const tp = CO.appParts('cash', dcirc, tf, 'home', { name: 'Ann' });
    C.ok('...the facts see today as an arg ({ "$": "today" }), and a date Field may show today', tp.length === 2 && tp[0].value === CO.today() && tp[1].text === 'Hi Ann ' + CO.today() && F.records().length === 0, JSON.stringify([tp, recs()]));
    F.clear(); const vf = CO.appScreens('cash', dscr([dfld({ key: 'a', value: '' }), dfld({ key: 'b', value: '2026-12-20' }), dfld({ key: 'c', value: 'tomorrow' }), dfld({ key: 'd', value: 1.5 }), dfld({ key: 'e', value: '2026-02-30' }), dfld({ key: 'f', value: 2932897 }),
      { c: 'Note', key: 'g', text: { $: 'name', fmt: 'longday' } }, { c: 'Note', key: 'h', text: { $: 'on', fmt: 'weekly' } }]));
    const vp = CO.appParts('cash', dcirc, vf, 'home', { name: 'Ann', on: 5 }), vr = F.records();
    C.ok('...a date Field whose value is not a day (an int), a day written YYYY-MM-DD or "" is left out alone, saying why; so is a value given a day formatter that is not a day, or a formatter the app does not give',
      vp.length === 2 && vp[0].value === '' && vp[1].value === '2026-12-20' && CO.fieldText(vp[1]) === '2026-12-20' && vr.length === 6
      && ['c', 'd', 'e', 'f', 'g', 'h'].every(k => vr.some(r => r.context === 'userapp:cash:home:' + k)) && vr.some(r => /a date Field's value is a day \(an int, as Day\[S\] gives\), a day written YYYY-MM-DD or "": "tomorrow"/.test(r.detail))
      && vr.some(r => /the formatter longday takes a day/.test(r.detail)) && vr.some(r => /the formatter weekly, which the app does not give/.test(r.detail)), JSON.stringify([vp, vr]));
    const FD2 = FD.replace('facts := struct{on:int, name:string}', 'facts := struct{on:int, name:string, today:int}').replace('name := "{Name()} {Today}"}', 'name := "{Name()} {Today}", today := Today}');
    const dl2 = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: ['name', 'on'], using: [], uses: [], views: ['home'], circuit: FD2, base: null }] });
    F.clear(); const tp2 = CO.appParts('cash', dl2.apps.cash.circuit, df, 'home', {});
    C.ok('...facts that give a field named today fail the screen, saying today is in its scope already', tp2.length === 0 && recs().some(r => /gives today, which the screen has already/.test(r)), JSON.stringify(recs()));
    /* typed: a date Field gives the day */
    const ty2 = [CO.typed(dp[0], '2026-12-20'), CO.typed(dp[0], ' 2028-02-29 '), CO.typed(dp[0], '2026-02-30'), CO.typed(dp[0], '12/20/2026'), CO.typed(dp[0], ''), CO.typed(dp[0], '2026-12-20x')];
    C.ok('1.8.202: typed: a date Field gives the day a date written YYYY-MM-DD names (spaces round it dropped), as an int; anything else gives why and nothing to fire',
      JSON.stringify(ty2.slice(0, 2)) === JSON.stringify([{ args: { When: UTC(2026, 12, 20) } }, { args: { When: UTC(2028, 2, 29) } }])
      && ty2[2].why === 'Paid on takes a day written YYYY-MM-DD, like 2026-12-20: "2026-02-30" is not one' && /"12\/20\/2026" is not one/.test(ty2[3].why) && ty2[4].why === 'Paid on has no day yet: pick one, or write it YYYY-MM-DD' && /is not one/.test(ty2[5].why), JSON.stringify(ty2));
    const dput = (atlas, ev, args) => { const p = L.propose(dcirc, ev, args, atlas); const n = JSON.parse(JSON.stringify(atlas)), put = L.apply(n); p.ops.forEach(o => put(o)); return n; };
    F.clear(); const da = dput({}, 'Picked', CO.typed(dp[0], '2027-01-05').args), dp3 = CO.appParts('cash', dcirc, df, 'home', da);
    C.ok('...picking 2027-01-05 keeps the day (an int) through the circuit, and the parts show it', da.on === UTC(2027, 1, 5) && CO.fieldText(dp3[0]) === '2027-01-05' && dp3[1].text === 'Tuesday, January 5, 2027' && F.records().length === 0, JSON.stringify([da, dp3, recs()]));
    /* the composer checks a date Field's handler takes an int, and a Button that takes it too */
    /* drawn: Pick a day, and the month to pick from */
    const du = (o) => Object.assign({ id: 'cash', name: 'Cash', views: ['home'], names: {}, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null, parts: dp, pick: null }, o || {});
    const dec = { i: 0, month: UTC(2026, 12, 1), sel: UTC(2026, 12, 20), today: UTC(2026, 12, 20) }, feb = { i: 0, month: UTC(2028, 2, 1), sel: null, today: UTC(2026, 12, 20) };
    for (const w of [390, 1240]) {
      const s0 = await show(du(), w), s1 = await show(du({ pick: dec }), w), s2 = await show(du({ pick: feb }), w), s3 = await show(du({ pick: Object.assign({}, dec, { i: 2 }) }), w);
      const days = sh => sh.failed ? [] : sh.L.nodes.filter(n => n.vm && n.vm.t === 'day' && n.hit), box = s1.failed ? null : s1.L.nodes.find(n => n.tf === 'uf0');
      C.ok('1.8.202 at ' + w + ': a date Field draws its label, its box showing 2026-12-20 and Pick a day (userapp:pick:0), with no month shown until it is open',
        !s0.failed && s0.records.length === 0 && s0.hits.includes('userapp:pick:0') && days(s0).length === 0 && !texts(s0.L).includes('December 2026') && !!box && box.vm.v === '2026-12-20', JSON.stringify(s0.failed ? s0.records : s0.hits));
      const d1s = days(s1), mark = d1s.filter(n => n.vm.today || n.vm.sel);
      C.ok('...open on December 2026: the month and year, under it Previous and Next month side by side, the weekdays, and 31 days to press, each userapp:pickday:DAY; the 20th is marked today and held',
        !s1.failed && s1.records.length === 0 && texts(s1.L).includes('December 2026') && s1.hits.includes('userapp:pickmonth:-1') && s1.hits.includes('userapp:pickmonth:1') && d1s.length === 31
        && d1s.every((n, j) => n.vm.act === 'userapp:pickday:' + (UTC(2026, 12, 1) + j) && n.vm.num === j + 1) && mark.length === 1 && mark[0].vm.num === 20 && mark[0].vm.today && mark[0].vm.sel
        && s1.L.nodes.filter(n => n.vm && n.vm.t === 'dow').length === 7 && (() => { const hd = s1.L.nodes.find(n => n.vm && n.vm.text === 'December 2026'), pv = s1.L.nodes.find(n => n.vm && n.vm.act === 'userapp:pickmonth:-1' && n.hit), nx = s1.L.nodes.find(n => n.vm && n.vm.act === 'userapp:pickmonth:1' && n.hit);
          return !!hd && !!pv && !!nx && pv.hit[1] > hd.items[0][2] - 4 && Math.abs(pv.hit[1] - nx.hit[1]) < 1 && pv.hit[0] < nx.hit[0] && d1s[0].hit[1] > pv.hit[1]; })(), JSON.stringify(s1.failed ? s1.records : [d1s.length, mark.map(n => n.vm)]));
      /* the held day's check mark is drawn only where it clears the number (it did not, at 390, in the Chrome check): the number is the cell's first text, the mark a second */
      const n20 = d1s.find(n => n.vm.num === 20), rich = n20 ? n20.items.filter(it => it[0] === 'rich') : [], tick = rich.slice(1);
      C.ok('...the held day keeps its marked art; its check mark is drawn only where it clears the number (' + (w === 390 ? 'not at 390' : 'at 1240') + ')',
        !!n20 && (w === 390 ? tick.length === 0 : tick.length === 1), JSON.stringify([w, n20 && n20.hit, rich.map(it => it[1])]));
      const pads = s2.failed ? -1 : s2.L.nodes.filter(n => n.vm && n.vm.t === 'pad').length, wk = d1s.length ? d1s[0].hit[2] : 0;
      C.ok('...February 2028: 29 days, starting on a Tuesday (two pads before the 1st), none marked; the seven columns share the width (bound)',
        !s2.failed && days(s2).length === 29 && texts(s2.L).includes('February 2028') && days(s2).every(n => !n.vm.today && !n.vm.sel) && wk > 0 && wk * 7 <= w && Math.abs(days(s2)[0].hit[0] - days(s2)[2].hit[0]) > 0, JSON.stringify(s2.failed ? s2.records : [days(s2).length, pads]));
      C.ok('...a pick for another place shows no month', !s3.failed && days(s3).length === 0 && !texts(s3.L).includes('December 2026'));
    }
    C.ok('...pickerNode draws nothing when the pick is closed, for another Field, or its month is not the first of a month', CO.pickerNode({ pick: null }, dp[0], 0) === null && CO.pickerNode({ pick: Object.assign({}, dec, { i: 1 }) }, dp[0], 0) === null
      && CO.pickerNode({ pick: Object.assign({}, dec, { month: UTC(2026, 12, 2) }) }, dp[0], 0) === null && CO.pickerNode({ pick: dec }, dp[0], 0) !== null);
    /* the shell: Pick a day, Previous and Next month, a day pressed */
    const pickSrc = fn2('userAppPick');
    const runPick = (fields, typed, pick, acts) => { const log = { draws: 0, fires: [], recs: [] }, UA2 = { fields, typed, pick, said: null, id: 'cash' };
      const P = new Function('UA', 'window', 'userAppDraw', 'userAppFire', 'rec', pickSrc + '\nreturn userAppPick;')(UA2, { Exp7Composer: CO, Exp7Fail: F }, () => { log.draws++; }, (ev, a) => { log.fires.push([ev, a]); }, (k, s, o) => { log.recs.push([k, s, o]); });
      const ret = acts.map(a => P(a)); return { UA: UA2, log, ret }; };
    const today0 = CO.today(), month0 = today0 - (+CO.dayText(today0).slice(8)) + 1;
    const r1 = runPick({ uf0: dp[0] }, { uf0: '2026-12-20' }, null, ['userapp:pick:0']);
    const r2 = runPick({ uf0: dp[0] }, { uf0: '' }, null, ['userapp:pick:0']);
    const r3 = runPick({ uf0: dp[0] }, { uf0: '2026-12-20' }, null, ['userapp:pick:0', 'userapp:pickmonth:1', 'userapp:pickmonth:1', 'userapp:pickmonth:-1']);
    const r4 = runPick({ uf0: dp[0] }, { uf0: '2026-12-20' }, null, ['userapp:pick:0', 'userapp:pickday:' + UTC(2026, 12, 24)]);
    const nofire = Object.assign({}, dp[0]); delete nofire.fires;
    const r5 = runPick({ uf0: nofire }, { uf0: '' }, null, ['userapp:pick:0', 'userapp:pickday:' + UTC(2026, 12, 24)]);
    const r6 = runPick({ uf0: dp[0] }, { uf0: '' }, null, ['userapp:pick:0', 'userapp:pick:0', 'userapp:pick:3', 'userapp:pickday:5', 'userapp:pickmonth:1', 'userapp:fire:X']);
    const r7 = runPick({ uf0: dp[0] }, { uf0: '' }, null, ['userapp:pick:0', 'userapp:pickday:9999999']);
    C.ok('1.8.202 shell: Pick a day opens the month of the day the box holds (or today\'s, when it holds none), marking it held and today; Next and Previous month move it',
      r1.UA.pick.i === 0 && r1.UA.pick.month === UTC(2026, 12, 1) && r1.UA.pick.sel === UTC(2026, 12, 20) && r1.UA.pick.today === today0 && r1.log.draws === 1
      && r2.UA.pick.month === month0 && r2.UA.pick.sel === null && r3.UA.pick.month === UTC(2027, 1, 1) && r3.log.draws === 4, JSON.stringify([r1.UA.pick, r2.UA.pick, r3.UA.pick]));
    C.ok('...a day pressed is written into the box as YYYY-MM-DD, closes the month and fires the Field\'s event with that day (an int), as Enter would; with no event it only writes it',
      r4.UA.pick === null && r4.UA.typed.uf0 === '2026-12-24' && JSON.stringify(r4.log.fires) === JSON.stringify([['Picked', { When: UTC(2026, 12, 24) }]])
      && r5.UA.typed.uf0 === '2026-12-24' && r5.log.fires.length === 0 && r5.UA.pick === null, JSON.stringify([r4.log, r5.log]));
    C.ok('...Pick a day again closes it; a press for a Field not shown, or a day or month while it is closed, changes nothing; a day that is not one writes nothing and fires nothing; other acts are left to userAppAct',
      r6.UA.pick === null && r6.UA.typed.uf0 === '' && r6.log.fires.length === 0 && JSON.stringify(r6.ret) === '[true,true,true,true,true,false]' && r7.UA.typed.uf0 === '' && r7.log.fires.length === 0 && r7.UA.pick === null, JSON.stringify([r6, r7.UA]));
    C.ok('...what was typed stays in its box across a draw while its Field shows the same value, a new value gives the box its value again, a change kept clears it, and the box takes what was typed; a view change closes the month',
      /UA\.typedFor\[f\]!==vt\)\{UA\.typed\[f\]=vt;UA\.typedFor\[f\]=vt\}/.test(fn2('userAppFields')) && /value:UA\.typed\[f\]/.test(fn2('userAppFields')) && /UA\.typed=\{\};UA\.typedFor=\{\};UA\.said=null;ubQueue\(id,next\);/.test(fn2('userAppFire'))
      && /if\(\/\^userapp:pick\/\.test\(a\)\)\{userAppPick\(a\);return\}/.test(fn2('userAppAct')) && /UA\.view=m\[1\];UA\.pick=null;userAppDraw\(\)/.test(fn2('userAppAct')) && /pick:UA\.pick[,}]/.test(sh2));
    /* the prompt */
  }
  /* 1.8.203 (Matthew 2026-12-20: "Money formatting", a gap the cash list made in the composer showed: its rows read 42.1):
   * three formatters that take an amount, rounded to the cent: money (1,234.50, Budget's journal look), dollars ($1,234.50)
   * and signed (+1,234.50). Made-up app, made-up data. */
  { const sh3 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    C.ok('1.8.203: the lean says 1.8.203 or later, and an app\'s formatters are money, dollars and signed beside the day ones',
      +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh3)[1] >= 203 && Object.keys(CO.APP_FMT).join() === 'money,dollars,signed,day,longday,shortday' && CO.MONEY_MAX === 9e13);
    const mt = [[42.1, '42.10', '$42.10', '+42.10'], [0, '0.00', '$0.00', '0.00'], [-0, '0.00', '$0.00', '0.00'], [1234.5, '1,234.50', '$1,234.50', '+1,234.50'], [-1234.5, '-1,234.50', '-$1,234.50', '-1,234.50'],
      [1.005, '1.01', '$1.01', '+1.01'], [0.1 + 0.2, '0.30', '$0.30', '+0.30'], [-0.004, '0.00', '$0.00', '0.00'], [-0.005, '-0.01', '-$0.01', '-0.01'], [999.995, '1,000.00', '$1,000.00', '+1,000.00'],
      [1234567.891, '1,234,567.89', '$1,234,567.89', '+1,234,567.89'], [9e13, '90,000,000,000,000.00', '$90,000,000,000,000.00', '+90,000,000,000,000.00'], [12, '12.00', '$12.00', '+12.00']];
    const mbad = mt.filter(([v, a, b, c]) => CO.moneyText(v, 'money') !== a || CO.moneyText(v, 'dollars') !== b || CO.moneyText(v, 'signed') !== c);
    C.ok('1.8.203: moneyText rounds to the cent from the amount\'s own digits (1.005 is 1.01, 0.1 + 0.2 is 0.30), groups thousands, and puts no minus on an amount that rounds to no cents',
      mbad.length === 0, JSON.stringify(mbad.map(([v]) => [v, CO.moneyText(v, 'money'), CO.moneyText(v, 'dollars'), CO.moneyText(v, 'signed')])));
    const nots = [9e13 + 1, -9e13 - 1, NaN, Infinity, '12', '', null, true, [1], { n: 1 }].map(v => CO.moneyText(v, 'money'));
    C.ok('...and gives nothing for a number past 90,000,000,000,000 either way (bound: every cent exact), not a number, text, nothing, or a style it does not know',
      nots.every(x => x === null) && CO.moneyText(5, 'usd') === null && CO.moneyText(5) === null, JSON.stringify(nots));
    let cbad = [];
    for (let c = -250000; c <= 250000; c += 7) { const v = c / 100, a = Math.abs(c), want = (c < 0 ? '-' : '') + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(a % 100).padStart(2, '0');
      if (CO.moneyText(v, 'money') !== want) cbad.push(c); }
    C.ok('...every 7th cent from -2,500.00 to 2,500.00 (an amount written to the cent reads back as written)', cbad.length === 0, cbad.slice(0, 5).join());
    /* in an app: a cash list whose rows and total show money */
    const FM = 'entry := struct{name:string, amount:float}\natlas := struct{entries:?[]entry, big:?float}\nfacts := struct{rows:[]entry, total:float, big:float, word:string}\nEntries()<reads>:[]entry =\n  if (L := Atlas.entries?):\n    L\n  else:\n    array{}\n'
      + 'Total()<reads>:float =\n  var T:float = 0.0\n  for (E : Entries()):\n    set T += E.amount\n  T\nBig()<reads>:float =\n  if (B := Atlas.big?):\n    B\n  else:\n    0.0\nFacts()<reads>:facts = facts{rows := Entries(), total := Total(), big := Big(), word := "12"}\n';
    const ml = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: ['entries', 'big'], using: [], uses: [], views: ['home'], circuit: FM, base: null }] }), mc = ml.apps.cash.circuit;
    const mscr = ps => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: { facts: { fn: 'Facts', args: {} }, parts: ps } } });
    F.clear(); const mf = CO.appScreens('cash', mscr([{ each: 'rows', as: 'r', parts: [{ c: 'Line', key: 'row', start: { $: 'r.name' }, end: { $: 'r.amount', fmt: 'dollars' } }] },
      { c: 'Line', key: 'total', start: 'Total', end: { $: 'total', fmt: 'money' } }, { c: 'Note', key: 'change', text: { $: 'total', fmt: 'signed' } },
      { c: 'Note', key: 'word', text: { $: 'word', fmt: 'money' } }, { c: 'Note', key: 'big', text: { $: 'big', fmt: 'dollars' } }]));
    const ma = { entries: [{ name: 'Groceries', amount: 42.1 }, { name: 'Refund', amount: -12.5 }, { name: 'Rent', amount: 1250 }], big: 1e14 };
    const mp = CO.appParts('cash', mc, mf, 'home', ma), mr = F.records();
    C.ok('1.8.203: in an app, rows show their amounts as dollars ($42.10, -$12.50, $1,250.00), the total as money (1,279.60) and signed (+1,279.60)',
      mf !== F.FAIL && JSON.stringify(mp.filter(p => p.c === 'Line').map(p => [p.start, p.end])) === JSON.stringify([['Groceries', '$42.10'], ['Refund', '-$12.50'], ['Rent', '$1,250.00'], ['Total', '1,279.60']])
      && mp.some(p => p.key === 'change' && p.text === '+1,279.60'), JSON.stringify([mp, recs()]));
    C.ok('...a money formatter given text ("12"), or an amount past its bound, leaves that part out alone, saying why; the rest show',
      !mp.some(p => p.key === 'word' || p.key === 'big') && mr.length === 2 && mr.some(r => r.context === 'userapp:cash:home:word' && /the formatter money takes an amount \(a number no larger than 90,000,000,000,000\.00 either way\), not "12"/.test(r.detail))
      && mr.some(r => r.context === 'userapp:cash:home:big' && /the formatter dollars takes an amount/.test(r.detail)), JSON.stringify(recs()));
    for (const w of [390, 1240]) {
      const sm = await show({ id: 'cash', name: 'Cash', views: ['home'], names: {}, view: 'home', v: { name: 'Home', layers: [] }, why: null, art: {}, groups: null, parts: mp }, w);
      C.ok('1.8.203 at ' + w + ': the list draws its money as written, with nothing failing', !sm.failed && sm.records.length === 0 && ['$42.10', '-$12.50', '$1,250.00', '1,279.60', '+1,279.60'].every(t => texts(sm.L).includes(t)), JSON.stringify(sm.failed ? sm.records : texts(sm.L)));
    }
  }
  /* 1.8.204 (Matthew 2026-12-20: "Start data names", the last gap the cash list made in the composer showed: the paused Budget
   * still owned items, joys and components, so an app of the person's own could not use Budget's names). A paused built-in is
   * not loaded and claims nothing. Made-up apps. */
  { const built = JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code), sh4 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    const rec = (id, o) => Object.assign({ format: 'exp7-app/3', id: id, name: id, language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null }, o || {});
    const IC = 'thing := struct{name:string, amount:float}\natlas := struct{items:[string]thing, joys:[string]float}\nAdd(K:string, N:string)<transacts><decides>:void = { set Atlas.items[K] = thing{name := N, amount := 0.0} }\nAdded.Subscribe(Add)\n';
    const mine = rec('cash', { owns: ['items', 'joys'], circuit: IC });
    C.ok('1.8.204: the lean says 1.8.204 or later; the shell loads a person\'s apps with its paused apps',
      +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh4)[1] >= 204
      && /A\.load\(\{builtIn:built,atlas:recs,paused:PAUSED_APPS\}\)/.test(sh4));
    F.clear(); const g0 = A.load({ builtIn: built.apps, atlas: [mine] }), r0 = recs();
    C.ok('...before: with Budget not paused, an app claiming items and joys is refused them (Budget owns them), as it was',
      g0 !== F.FAIL && g0.owners.items === 'budget' && g0.owners.joys === 'budget' && r0.some(x => /claims items, which a built-in app owns/.test(x)) && r0.some(x => /claims joys, which a built-in app owns/.test(x)), JSON.stringify(r0));
    F.clear(); const g1 = A.load({ builtIn: built.apps, atlas: [mine], paused: ['budget', 'exp7'] }), r1 = recs();
    C.ok('1.8.204: with Budget paused, it is not loaded and claims nothing: the app owns items and joys, its circuit loads whole, and nothing is recorded; nobody owns views (1.8.223: the composer did)',
      g1 !== F.FAIL && !('budget' in g1.apps) && g1.owners.items === 'cash' && g1.owners.joys === 'cash' && !('components' in g1.owners) && g1.apps.cash.owns.join() === 'items,joys' && g1.apps.cash.circuit.invalid.length === 0
      && !('views' in g1.owners) && r1.length === 0, JSON.stringify([g1.owners, r1]));
    F.clear(); const g2 = A.load({ builtIn: built.apps, atlas: [mine, rec('other', { owns: ['items'], circuit: IC.replace('items:[string]thing, joys:[string]float', 'items:[string]thing') })], paused: ['budget'] }), r2 = recs();
    C.ok('...two of a person\'s apps claiming items: neither owns it, as ever (each claim fails alone)', g2 !== F.FAIL && !('items' in g2.owners) && g2.owners.joys === 'cash' && r2.filter(x => /claims items, which (cash|other) also claims/.test(x)).length === 2, JSON.stringify(r2));
    F.clear(); const g3 = A.load({ builtIn: built.apps, atlas: [rec('budget'), rec('exp7'), rec('cp', { base: { app: 'budget', as: 'copy' }, views: [] }), rec('inst', { base: { app: 'budget', as: 'instance' }, views: [] }),
      rec('user', { using: ['budget'] }), rec('lister', { uses: ['/budget/Budget.Rename'] }), mine], paused: ['budget', 'exp7'] }), r3 = recs();
    C.ok('...a person\'s app named budget or exp7, a copy or an instance of Budget, and one listing Budget\'s functions are left out alone, each saying Budget is paused; one using Budget loads without that use; the rest load',
      g3 !== F.FAIL && Object.keys(g3.apps).sort().join() === 'cash,lister,user' && g3.apps.user.using.length === 0 && g3.apps.lister.uses.length === 0
      && r3.some(x => /apps:budget budget is a built-in app \(paused\)/.test(x)) && r3.some(x => /apps:exp7 exp7 is a built-in app \(paused\)/.test(x))
      && r3.some(x => /apps:cp its base budget is paused, so a copy of it opens nowhere until it is back/.test(x)) && r3.some(x => /apps:inst its base budget is paused, so an instance of it opens nowhere until it is back/.test(x))
      && r3.some(x => /uses budget, which is paused/.test(x)) && r3.some(x => /lists \/budget\/Budget\.Rename, but budget is paused/.test(x)), JSON.stringify(r3));
    const bads = [A.load({ builtIn: built.apps, atlas: [], paused: 'budget' }), A.load({ builtIn: built.apps, atlas: [], paused: ['budget', 'budget'] }), A.load({ builtIn: built.apps, atlas: [], paused: ['9x'] }), A.load({ builtIn: built.apps, atlas: [], pause: [] })];
    C.ok('...load fails whole, saying why, when paused is not a list of ids each once, or it is given a key it does not take', bads.every(x => x === F.FAIL));
  }

  /* 1.8.205 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the fourth gap Streaks, a habit app made in the
   * composer alone, showed: a list placed on a layer only shrank as rows were added): a screen's grow names layers that grow to
   * their parts at their own size, the layers below moving down and the view as tall as that makes it. Made-up data. */
  { const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    const gscr = (o) => ({ format: 'exp7-screens/1', pieces: {}, screens: { home: Object.assign({ parts: [{ c: 'Note', key: 'n', text: 'x', on: 'rows' }] }, o || {}) } });
    F.clear(); const gf = CO.appScreens('streaks', gscr({ grow: ['rows'] })), gon = gf === F.FAIL ? null : CO.appOn('streaks', null, gf, 'home', {});
    C.ok('1.8.205: a screen may have grow, a list of layer ids; the screens file reads with it taken out of the screen, and appOn gives the view\'s grow',
      gf !== F.FAIL && JSON.stringify(gf.grow) === '{"home":["rows"]}' && !('grow' in gf.screens.home) && !!gon && JSON.stringify(gon.grow) === '["rows"]' && F.records().length === 0
      && JSON.stringify(CO.appOn('streaks', null, CO.appScreens('streaks', gscr()), 'home', {}).grow) === '[]' && CO.GROW_MAX === 64, JSON.stringify([gf, F.records()]));
    const gwhy = v => { F.clear(); const f = CO.appScreens('streaks', gscr({ grow: v })); const r = F.records(); return f === F.FAIL && r.length === 1 && r[0].code === 'APP_INVALID' ? r[0].detail : 'read: ' + JSON.stringify(f); };
    const gbad = [[[], /grow is a list of 1 to 64 layer ids/], ['rows', /grow is a list of 1 to 64 layer ids/], [['1rows'], /grow names layers by their ids: "1rows"/], [[{ $: 'r' }], /grow names layers by their ids/],
      [['rows', 'rows'], /grow names rows twice/], [Array.from({ length: 65 }, (_, i) => 'l' + i), /grow is a list of 1 to 64 layer ids/]];
    const gws = gbad.map(([v, re]) => [gwhy(v), re]);
    C.ok('...a grow that is not a list of 1 to 64 layer ids, each once, fails the screens file whole and says why', gws.every(([w, re]) => re.test(w)), JSON.stringify(gws.map(x => x[0])));
    /* the composer's check: grow names layers of the view, not a section, not turned */
    /* drawn: a top band, a rows layer, a button layer below it and a layer beside the rows that does not move */
    const LB = (id, x, y, w, h) => ({ id: id, name: id[0].toUpperCase() + id.slice(1), box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) });
    const gv = { name: 'Home', layers: [LB('top', 0, 0, 300, 60), LB('rows', 0, 60, 300, 200), LB('btn', 90, 280, 120, 40), LB('side', 320, 100, 40, 40)] };
    const rowsOf = n => Array.from({ length: n }, (_, i) => ({ c: 'Line', key: 'row', start: 'Habit ' + i, end: i + ' days', on: 'rows' }));
    const gu = (parts, grow, v) => ({ id: 'streaks', name: 'Streaks', views: ['home'], names: { home: 'Home' }, view: 'home', v: v || gv, why: null, art: {}, groups: null, parts: parts, grow: grow });
    const partsOf = n => [{ c: 'Heading', key: 'title', text: 'Streaks', on: 'top' }].concat(rowsOf(n), [{ c: 'Button', key: 'add', label: 'Add habit', fires: 'Add', on: 'btn' }, { c: 'Note', key: 'side', text: 'S', on: 'side' }]);
    const bsh = await show(gu([{ c: 'Note', key: 'b', text: 'Body' }]), 390), bn = bsh.failed ? null : bsh.L.nodes.find(n => n.vm && n.vm.text === 'Body'), FSz = bn ? bn.items[0][3] : 0;
    for (const w of [390, 1240]) {
      const a = await show(gu(partsOf(40), undefined), w), b = await show(gu(partsOf(40), ['rows']), w);
      const nn = sh => sh.failed ? [] : sh.L.nodes, stg = sh => nn(sh).find(n => Array.isArray(n.stage)), rows = sh => nn(sh).filter(n => n.vm && /^part[0-9]+:row$/.test(n.vm.k));
      const add = sh => nn(sh).find(n => n.vm && n.vm.k === 'part41:add'), side = sh => nn(sh).find(n => n.vm && n.vm.k === 'part42:side'), sa = stg(a), sb = stg(b), ra = rows(a), rb = rows(b);
      const lastY = rb.length ? rb[rb.length - 1].items[0][2] : Infinity;
      C.ok('...at ' + w + ': with rows in grow, forty rows draw at body size (not shrunk), one under the other, inside a stage taller than the one that shrinks them; the button layer below moves down under the last row; nothing is recorded',
        !b.failed && b.records.length === 0 && rb.length === 40 && rb.every(n => n.items[0][3] === FSz) && rb.every((n, i) => i === 0 || n.items[0][2] > rb[i - 1].items[0][2]) && ra.length === 40 && ra[0].items[0][3] < FSz
        && !!sa && !!sb && sb.stage[3] > sa.stage[3] && !!add(b) && add(b).hit[1] > lastY && add(b).hit[1] + add(b).hit[3] <= sb.stage[1] + sb.stage[3] + 0.5 && rb.every(n => n.items[0][2] <= sb.stage[1] + sb.stage[3])
        && FSz > 0, JSON.stringify(b.failed ? b.records : [sa && sa.stage, sb && sb.stage, rb.length && rb[0].items[0][3], FSz, add(b) && add(b).hit, lastY]));
      const sd = side(b), sdA = side(a), ttl = sh => nn(sh).find(n => n.vm && n.vm.k === 'part0:title').items[0], sc = sh => { const t = ttl(sh), d = side(sh).items[0]; return d[2] - t[2]; };
      const fr = sh => { const r0 = nn(sh).find(n => n.vm && n.vm.k === 'part0:title').items[0], s0 = side(sh).items[0]; return (s0[1] - r0[1]); };
      C.ok('...at ' + w + ': a layer beside the grown one (its top above the grown layer\'s bottom) does not move: from the title it is as far down and across, in proportion, as without grow',
        !!sd && !!sdA && Math.abs(sc(b) / fr(b) - sc(a) / fr(a)) < 0.02, JSON.stringify([sd && sd.items[0], sdA && sdA.items[0], ttl(b), ttl(a)]));
    }
    const c2 = await show(gu(partsOf(2), ['rows']), 390), c2n = await show(gu(partsOf(2), undefined), 390), st2 = sh => sh.L.nodes.find(n => Array.isArray(n.stage)).stage;
    C.ok('...rows that fit their layer do not grow it: two rows in grow draw exactly as without grow', !c2.failed && !c2n.failed && JSON.stringify(st2(c2)) === JSON.stringify(st2(c2n)) && c2.records.length === 0
      && JSON.stringify(c2.L.nodes.filter(n => n.vm && /^part/.test(n.vm.k)).map(n => n.items)) === JSON.stringify(c2n.L.nodes.filter(n => n.vm && /^part/.test(n.vm.k)).map(n => n.items)));
    /* bound: a layer that would grow past BOX.max fails alone, recorded, and is drawn at its own size as if it were not in grow */
    const far = { name: 'Home', layers: [LB('top', 0, 0, 300, 60), LB('rows', 0, 99900, 300, 60)] };
    const fb = await show(gu(partsOf(40).filter(p => p.on !== 'btn' && p.on !== 'side'), ['rows'], far), 390), fa = await show(gu(partsOf(40).filter(p => p.on !== 'btn' && p.on !== 'side'), undefined, far), 390);
    C.ok('...a layer that would grow past the view\'s bound (BOX.max) fails alone, recorded (composer.app:streaks:grow:rows, BOUNDS_UNSAT), and draws as without grow', !fb.failed && fb.records.length === 1 && fb.records[0].context === 'composer.app:streaks:grow:rows'
      && fb.records[0].code === 'BOUNDS_UNSAT' && JSON.stringify(st2(fb)) === JSON.stringify(st2(fa)), JSON.stringify(fb.records));
  }

  /* 1.8.206 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the second gap Streaks showed: parts on a
   * layer sat flush to its edges, and its art could not say where they go): a Layer piece's room, [top, right, bottom, left] in
   * view pixels, keeps the parts placed on the layer inside the box less its room; a layer that grows keeps it. Made-up data. */
  { const pcR = room => Object.assign({ component: 'Layer', slot: 'layer.art', pack: 'p', version: 1, viewBox: [0, 0, 10, 10], fit: 'stretch', supports: { w: [1, 100000], h: [1, 100000] },
      variants: { layer: { idle: [['rect', 0, 0, 10, 10, '#fbf7ee']] } }, motion: { loop: null, transitions: 'state-table' }, references: ['t'], source: 's.svg' }, room === undefined ? {} : { room: room });
    const LB = (id, x, y, w, h) => ({ id: id, name: id[0].toUpperCase() + id.slice(1), box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) });
    const rv = { name: 'Home', layers: [LB('card', 0, 0, 300, 300), LB('btn', 0, 320, 300, 40)] };
    const ru = (room, parts, grow) => ({ id: 'streaks', name: 'Streaks', views: ['home'], names: {}, view: 'home', v: rv, why: null, art: { card: { key: 'k', piece: pcR(room) } }, groups: null, parts: parts, grow: grow });
    const rparts = [{ c: 'Heading', key: 'title', text: 'Streaks', on: 'card' }, { c: 'Line', key: 'row', start: 'Walk', end: '3 days', on: 'card' }];
    const core = await W.JRViews.core(), wOf = it => it[0] === 'text' ? core.measure(it[7], it[3], it[5]) : core.measure(it[7], it[3][0].size, it[3][0].text);
    const nodes = sh => sh.failed ? [] : sh.L.nodes, itm = (sh, k) => { const n = nodes(sh).find(x => x.vm && x.vm.k === k); return n ? n.items : []; };
    for (const w of [390, 1240]) {
      const a = await show(ru(undefined, rparts), w), b = await show(ru([40, 30, 20, 30], rparts), w), stg = nodes(a).find(n => Array.isArray(n.stage));
      const ta = itm(a, 'part0:title')[0], tb = itm(b, 'part0:title')[0], la = itm(a, 'part1:row'), lb = itm(b, 'part1:row');
      const k = ta && la.length ? (la[1][1] + wOf(la[1]) - ta[1]) / 300 : 0;
      C.ok('1.8.206: at ' + w + ': with room [40, 30, 20, 30] the parts sit inside the box less its room: the title 30 in from the left and 40 down, the row\'s end 30 in from the right; nothing is recorded',
        !a.failed && !b.failed && b.records.length === 0 && !!ta && !!tb && Math.abs(tb[1] - (ta[1] + 30 * k)) < 0.75 && lb.length === 2 && Math.abs((lb[1][1] + wOf(lb[1])) - (la[1][1] + wOf(la[1]) - 30 * k)) < 0.75
        && tb[2] - ta[2] > 30 * k && k > 0, JSON.stringify([ta, tb, la, lb, k, b.records]));
    }
    const bads = [[[1, 2, 3], /room is \[top, right, bottom, left\], each a number 0 or more/], [[-1, 0, 0, 0], /room is \[top, right, bottom, left\]/], [['4', 0, 0, 0], /room is/], [[0, 150, 0, 150], /room \[0,150,0,150\] leaves no space in its box 300 x 300/], [[200, 0, 100, 0], /leaves no space/]];
    const a0 = await show(ru(undefined, rparts), 390), t0 = itm(a0, 'part0:title')[0];
    const res = []; for (const [r, re] of bads) { const sh = await show(ru(r, rparts), 390), t = itm(sh, 'part0:title')[0];
      res.push(!sh.failed && sh.records.length >= 1 && sh.records.every(x => x.context === 'composer.app:streaks:room:card' && re.test(x.detail)) && !!t && JSON.stringify(t) === JSON.stringify(t0)); }
    C.ok('...room that is not four numbers 0 or more, or leaves no space in the box, fails alone, recorded (composer.app:ID:room:LAYER), and the parts sit on the whole box as without room', res.every(Boolean), JSON.stringify(res));
    /* a growing layer keeps its room: forty rows grow the card, and the last row stays its bottom room above the card's bottom */
    const many = [{ c: 'Heading', key: 'title', text: 'Streaks', on: 'card' }].concat(Array.from({ length: 40 }, (_, i) => ({ c: 'Line', key: 'row', start: 'H' + i, end: i + ' days', on: 'card' })), [{ c: 'Button', key: 'add', label: 'Add', fires: 'Add', on: 'btn' }]);
    const g0 = await show(ru(undefined, many, ['card']), 390), g1 = await show(ru([40, 30, 60, 30], many, ['card']), 390), sg = sh => nodes(sh).find(n => Array.isArray(n.stage)).stage;
    const rowsOf = sh => nodes(sh).filter(n => n.vm && /^part[0-9]+:row$/.test(n.vm.k)), bt = sh => nodes(sh).find(n => n.vm && n.vm.k === 'part41:add');
    const r1 = rowsOf(g1), r0 = rowsOf(g0);
    C.ok('...a layer that grows keeps its room: with room, forty rows still draw at their own size, the stage is taller by the room, and the button layer below still starts under the last row',
      !g1.failed && g1.records.length === 0 && r1.length === 40 && r1[0].items[0][3] === r0[0].items[0][3] && sg(g1)[3] > sg(g0)[3] && bt(g1).hit[1] > r1[39].items[0][2], JSON.stringify([sg(g0), sg(g1), g1.records]));
  }

  /* 1.8.207 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the third gap Streaks showed: Buttons placed on
   * a layer among other lines drew as bold text, hard to tell from the labels round them): such a Button draws the app's Button
   * art (face and shadow), as wide as its label and padding, centred, and only the button is pressed. Made-up data. */
  { const LB = (id, x, y, w, h) => ({ id: id, name: id, box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) });
    const bv = { name: 'Home', layers: [LB('card', 0, 0, 300, 400), LB('solo', 0, 420, 300, 40)] };
    const bparts = [{ c: 'Line', key: 'row', start: 'Walk', end: '1 day', on: 'card' }, { c: 'Button', key: 'done', label: 'Done today', fires: 'Done', on: 'card' },
      { c: 'Button', key: 'remove', label: 'Remove', fires: 'Remove', on: 'card' }, { c: 'Button', key: 'add', label: 'Add habit', fires: 'Add', on: 'solo' }];
    const bu = { id: 'streaks', name: 'Streaks', views: ['home'], names: {}, view: 'home', v: bv, why: null, art: {}, groups: null, parts: bparts };
    for (const w of [390, 1240]) {
      const sh = await show(bu, w), nn = sh.failed ? [] : sh.L.nodes, at = k => nn.findIndex(n => typeof n.key === 'string' && n.key.endsWith('/' + k)), nod = k => nn[at(k)];
      const done = nod('part1:done'), rem = nod('part2:remove'), solo = nod('part3:add'), dsh = at('part1:done:sh'), row = nod('part0:row');
      const art = n => !!n && n.items.some(it => it[0] !== 'text' && it[0] !== 'rich'), txt = n => n.items.filter(it => it[0] === 'text');
      const card = row ? [row.items[0][1], 0] : [0, 0], rowEnd = row ? row.items[1][1] : 0;
      C.ok('1.8.207: at ' + w + ': a Button among other lines on a layer draws the app\'s Button art and its shadow (made before it), narrower than the layer, centred on it; its hit is the button alone, its label plain text in it; nothing recorded',
        !sh.failed && sh.records.length === 0 && art(done) && art(rem) && dsh >= 0 && dsh < at('part1:done') && done.hit[2] < (rowEnd - card[0]) && Math.abs((done.hit[0] + done.hit[2] / 2) - (rem.hit[0] + rem.hit[2] / 2)) < 0.75
        && txt(done).length === 1 && txt(done)[0][1] > done.hit[0] && txt(done)[0][1] < done.hit[0] + done.hit[2] && done.hit[1] + done.hit[3] <= rem.hit[1] + 0.5 && done.vm.act === 'userapp:fire:Done' && sh.hits.includes('userapp:fire:Remove'),
        JSON.stringify(sh.failed ? sh.records : [done && done.hit, rem && rem.hit, dsh, at('part1:done'), card, rowEnd]));
      C.ok('...at ' + w + ': a layer whose only part is a Button is still that Button, its layer\'s art its look (no Button art drawn)', !!solo && !art(solo) && solo.vm.act === 'userapp:fire:Add' && at('part3:add:sh') < 0);
    }
    const vsrc = W.__blocks.find(b => b.key === 'exp7-vm' || /function placeBox\(pl, key, owner\)/.test(b.code)).code;
    C.ok('1.8.207: a placed Button takes a button\'s height and a gap among the lines (placedBtnH), in placeBox and in placedNeed alike', /function placedBtnH\(\) \{ return Math\.round\(T\.btnH \* D\) \+ 8 \* D; \}/.test(vsrc)
      && (vsrc.match(/l\.t === 'btn' \? placedBtnH\(\)/g) || []).length === 2);
  }

  /* 1.8.208 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the fifth gap Streaks showed: a press the
   * circuit refused said nothing in the app): the shell's userAppFire says why in the line under the parts, named by the part's
   * label, with each refusing handler's reason as the circuit recorded it. Made-up circuit. */
  { const sh8 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fireSrc = (/async function userAppFire\(ev,args,label\)\{[\s\S]*?\n finally\{UA\.firing=false\}/.exec(sh8) || [''])[0];
    C.ok('1.8.208: the lean says 1.8.208 or later; userAppFire takes the label, and every way a press changes nothing says why (said): a press still being kept, data not read or not kept for its circuit, every handler refusing it, its data not kept',
      +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh8)[1] >= 208 && !!fireSrc && (fireSrc.match(/said\(/g) || []).length === 5 && /UA\.said=\(typeof label==="string"&&label\?label:byEv\?byEv\.label:ev\)\+" did nothing: "\+why\+"\."/.test(fireSrc)
      && /said\(hs\.length\?"its circuit refused it \("\+hs\.join\("; "\)\+"\)":own\.length\?own\[own\.length-1\]:"its circuit refused it"\)/.test(fireSrc)
      && /const byEv=\(Array\.isArray\(UA\.parts\)\?UA\.parts:\[\]\)\.find\(x=>x&&x\.c==="Button"&&x\.fires===ev\)/.test(fireSrc), fireSrc.slice(0, 300));
    C.ok('...a Field\'s Enter, a Button that sends values and a picked day pass the part\'s label', /userAppFire\(p\.fires,t\.args,p\.label\)\}\}\)\}\);/.test(sh8) && /return userAppFire\(p\.fires,t\.args,p\.label\)\}/.test(sh8) && /userAppFire\(p\.fires,t\.args,p\.label\);return true\}/.test(sh8)
      && !/userAppFire\(p\.fires,t\.args\)/.test(sh8));
    /* what the shell reads: a refusing handler is recorded under circuit:NAME:EVENT:LINE with its reason, as the shell's pattern takes it */
    const DC = 'habit := struct{name:string, last:int}\natlas := struct{habits:[string]habit}\nDoneToday(Id:string, Today:int)<transacts><decides>:void =\n  H := Atlas.habits[Id]\n  H.last < Today\n  set Atlas.habits[Id].last = Today\nDone.Subscribe(DoneToday)\n';
    const dl = A.load({ builtIn: [], atlas: [{ format: 'exp7-app/3', id: 'streaks', name: 'Streaks', language: L.version(), owns: ['habits'], using: [], uses: [], views: ['home'], circuit: DC, base: null }] }), dc = dl.apps.streaks.circuit;
    F.clear(); const dp = L.propose(dc, 'Done', { Id: 'h1', Today: 5 }, { habits: { h1: { name: 'Walk', last: 5 } } }), hr = new RegExp('^circuit:[^:]+:Done:[0-9]+$'), hs = F.records().filter(x => hr.test(String(x.context)));
    C.ok('...a handler that refuses a press (Done today twice in a day) is recorded under circuit:NAME:EVENT:LINE with its line, column and reason, which is what the line under the parts shows',
      dp !== F.FAIL && !dp.done && hs.length === 1 && /^line 5, col \d+: FALSE, the comparison is false$/.test(hs[0].detail), JSON.stringify([dp, F.records()]));
  }

  /* 1.8.209 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the sixth gap Streaks showed: the app ran in
   * the platform's panel with its name twice, and at 390 its view was about 230 wide): the view's name shows only when it says
   * something, and an app shown full (u.full) has its stage outside the panel, as wide as its column, with no margin. */
  { const LB = (id, x, y, w, h) => ({ id: id, name: id, box: { x: x, y: y, w: w, h: h, turn: 0 }, depth: 1, art: JS(id) });
    const pcF = { component: 'Layer', slot: 'layer.art', pack: 'p', version: 1, viewBox: [0, 0, 10, 10], fit: 'stretch', supports: { w: [1, 100000], h: [1, 100000] },
      variants: { layer: { idle: [['rect', 0, 0, 10, 10, '#fbf7ee']] } }, motion: { loop: null, transitions: 'state-table' }, references: ['t'], source: 's.svg' };
    const fv = (W0, H0) => ({ name: 'Streaks', layers: [LB('card', 0, 0, W0, H0)] });
    const fu = (o) => Object.assign({ id: 'streaks', name: 'Streaks', views: ['home'], names: { home: 'Streaks' }, view: 'home', v: fv(600, 900), why: null, art: { card: { key: 'k', piece: pcF } }, groups: null, parts: [{ c: 'Note', key: 'n', text: 'Under' }] }, o || {});
    const reachX = sh => { const st = sh.L.nodes.find(n => Array.isArray(n.stage)); return { st: st.stage }; };
    for (const w of [390, 1240]) {
      const a = await show(fu({ full: true }), w), b = await show(fu(), w), ra = a.failed ? null : reachX(a), rb = b.failed ? null : reachX(b), tx = a.failed ? [] : texts(a.L);
      const k = ra ? Math.min(1, ra.st[2] / 600) : 0, fr0 = ra ? CO.frameOf(fv(600, 900), ra.st, null, 0) : null;
      C.ok('1.8.209: at ' + w + ': shown full, the stage is as wide as the app\'s column and its view fills it with no margin (never grown), as tall as its width makes it; the app\'s name shows once and the view\'s name not at all; nothing is recorded',
        !a.failed && a.records.length === 0 && !!ra && !!rb && ra.st[2] > rb.st[2] && Math.abs(ra.st[3] - Math.ceil(900 * k)) <= 1 && fr0 !== null && Math.abs(fr0.s - k) < 1e-9 && (w < 600 ? Math.abs(fr0.ox - ra.st[0]) < 1e-6 : Math.abs(fr0.ox - (ra.st[0] + (ra.st[2] - 600) / 2)) < 1e-6)
        && tx.filter(t => t === 'Streaks').length === 1 && tx.includes('Under'), JSON.stringify(a.failed ? a.records : [ra, rb, tx]));
    }
    const fa = await show(fu({ full: true }), 390), top = fa.failed ? [] : fa.L.nodes.filter(n => n.vm && n.vm.role === 'view');
    C.ok('...shown full, the name sits in a panel above the stage and what the view says under it in a panel below', !fa.failed && top.length >= 2);
    const nb = await show(fu({ full: true, v: { name: 'Streaks', layers: [] } }), 390), nv = await show(fu({ full: true, v: null, why: 'Its view home is not in your atlas repo.' }), 390);
    C.ok('...the view\'s name still shows when it says something: a view with no layers, or no view', !nb.failed && texts(nb.L).includes('Streaks has no layers yet.') && !nv.failed && texts(nv.L).includes('Its view home is not in your atlas repo.'));
    const sh9 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '', leanTxt = readFileSync(W.__file, 'utf8');
    C.ok('1.8.209: the shell shows a person\'s app full, and at a phone\'s width its page has no side padding and the shell no side inset while it shows', /pick:UA\.pick,full:true\}/.test(sh9)
      && /@media \(max-width:500px\)\{#appSlot-user \.userAppPage\{padding:12px 0 24px\}#appShell:has\(#appSlot-user\.is-active\)\{left:env\(safe-area-inset-left,0px\);right:env\(safe-area-inset-right,0px\)\}\}/.test(leanTxt));
  }
  /* 1.8.211 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the seventh gap Streaks showed: the setup
   * prompt's components list named the platform's own components, which an agent can read as offered): step 10 is for an
   * instance only and lists only the screens components; the others are named as art's and the platform's, and a screens
   * file that names one fails. */
  {
    const sfOf = c => ({ pieces: {}, screens: { home: { parts: [{ c: c, key: 'k', component: 'TopBar', h: 44, slots: {} }] } } });
    C.ok('...a screens file that names a platform or art component fails with why; a screens component still passes', /a TopBar, which is a component for art and the platform, not a part of a screens file/.test(W.Exp7Screens.propsWhy(sfOf('TopBar')))
      && /a Gizmo, which is a component for art/.test(W.Exp7Screens.propsWhy(sfOf('Gizmo'))) && W.Exp7Screens.propsWhy({ pieces: {}, screens: { home: { parts: [{ c: 'Note', key: 'n', text: 'x' }] } } }) === '');
  }
  /* 1.8.216 (composer 13; Matthew 2026-12-21: "we need a artboard that we can size relatively, the artboard will always fit
   * within the bounds of the spot where we can place views, where we can place views can snap to the artboard grid and size
   * will be relative to the artboard", then "Build both that way"): each view has an artboard set by a ratio, phone portrait to
   * start, 1200 units wide, 12 columns and square rows; the stage, an app and the viewer show it whole, shrunk to fit. */
  { F.clear(); 
    /* an established view: its artboard goes to the repo, and a new ratio is sent at once */
    /* the grid snaps to columns */
    /* an app's view and the viewer show the artboard whole */
    const u = { id: 'mine', name: 'Mine', views: ['home'], names: {}, view: 'home', v: CO.fromRepo('home', vf('home', 'Home', [['a', 'A']])), why: null, art: {}, groups: null, full: true };
    const ush = await show(u, 390), us = ush.failed ? null : ush.L.nodes.find(n => Array.isArray(n.stage));
    C.ok('...an app shows its view\'s artboard whole, full width: as tall as the artboard is at that width', !ush.failed && ush.records.length === 0 && !!us && Math.abs(us.stage[3] - Math.ceil(2600 * Math.min(1, us.stage[2] / 1200))) <= 1, JSON.stringify(us && us.stage));
    const vb = W.__blocks.find(b => /function viewerParseView\(/.test(b.code || '')), vsrc = vb ? vb.code : '';
    const vm = /^function viewerParseView\(id,raw\)\{[\s\S]*?\n return raw\.format==="exp7-view\/6"\?\{name:raw\.name,layers:layers,board:\{w:raw\.board\.w,h:raw\.board\.h\}\}:\{name:raw\.name,layers:layers\}\}/m.exec(vsrc), vp = vm ? new Function('window', vm[0] + '\nreturn viewerParseView;')(W) : null;
    const pv = vp && vp('home', vf('home', 'Home', [['a', 'A']])), pb = vp && vp('home', Object.assign(vf('home', 'Home', [['a', 'A']]), { board: { w: 1, h: 20 } })), p5 = vp && vp('home', (o => { delete o.board; o.format = 'exp7-view/5'; return o; })(vf('home', 'Home', [['a', 'A']])));
    C.ok('...the viewer reads exp7-view/6 with its artboard, refuses a bad one and still reads exp7-view/5', !!vp && JSON.stringify(pv.board) === JSON.stringify(BD) && pb.why === 'an artboard is at most 10 times as tall as it is wide, or as wide as it is tall' && !('board' in p5) && p5.layers.length === 1, JSON.stringify([pv, pb, p5]));
    C.ok('...what a view shows is its artboard and any layer past it; an old view with none shows its layers', JSON.stringify(CO.extent({ layers: [], board: BD })) === '[0,0,1200,2600]'
      && JSON.stringify(CO.extent({ layers: [{ box: { x: -100, y: 0, w: 50, h: 50, turn: 0 } }], board: BD })) === '[-100,0,1200,2600]' && JSON.stringify(CO.extent({ layers: [{ box: { x: 10, y: 20, w: 50, h: 50, turn: 0 } }] })) === '[10,20,60,70]');
  }

  return C;
}
