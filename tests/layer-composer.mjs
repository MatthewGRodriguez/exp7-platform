/* Layer composer (apps platform phase 3, 1.8.134; the apps talk, Matthew 2026-11-29; docs/circuit-language.md "The composer"):
 * the composer is a built-in app like any other.
 * - its record is the builtin-apps block's one entry (exp7-app/1, language 9, owns views), and it loads through
 *   Exp7AtlasApps with no failure; its layer operations are the shared write functions of its Layers module;
 * - it is an Exp7 app (Exp7Apps): the platform's view tokens and the exp7-views pack, its three routes setup, layers and layer;
 * - it opens on the setup prompt (version, steps; the bridge never touches the repo); Dismiss leaves the layers view;
 * - a view's layers are top first: a new layer goes on top, Up and Down swap neighbours and fail at the ends (the buttons that
 *   can't act have no hit), Remove takes one out; names are 1 to 60 characters, at most 64 views and 64 layers in a view;
 * - each act is its own fail point: one the circuit refuses changes nothing but the note, which says why;
 * - every screen lays out with no failure at phone and desktop widths;
 * - a person's app that lists the composer's shared write function adds a layer the same way the composer does.
 * Made-up data only. */
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';

export async function layerComposer(load) {
  const C = Checks('composer'), W = await load(), F = W.Exp7Fail, L = W.Exp7Lang, AP = W.Exp7Apps, A = W.Exp7AtlasApps, CO = W.Exp7Composer, T = W.Exp7Tokens;
  await L.ready;

  /* lint */
  const src = (W.__blocks.find(b => b.key === 'composer') || {}).code || '', cs = codeOnly(src);
  C.ok('the composer block is in the lean', src.length > 0 && !!CO);
  C.ok('composer: no throw, try or catch', !/\b(throw|try|catch)\b/.test(cs));
  C.ok('composer: no || defaults', !/\|\|\s*(null|undefined|true|false|\{\s*\}|\[\s*\]|''|""|-?\d[\d.]*)(?![\w$.])/.test(cs));
  C.ok('composer: no literal colours', !/#[0-9a-fA-F]{3,8}\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
  C.ok('loading the platform recorded no failure', F.records().length === 0, JSON.stringify(F.records()));

  /* the record */
  const block = W.__blocks.find(b => b.key === 'builtin-apps'), built = block ? JSON.parse(block.code) : null;
  C.ok('the builtin-apps block holds the composer, and only it', !!built && built.format === 'exp7-builtin-apps/1' && built.apps.length === 1 && built.apps[0].id === 'composer');
  const r = built.apps[0];
  C.ok('its record: exp7-app/1, named Composer, for the running language, owning views, using and listing nothing',
    r.format === 'exp7-app/1' && r.name === 'Composer' && r.language === L.version() && r.owns.join() === 'views' && r.using.length === 0 && r.uses.length === 0, JSON.stringify(Object.assign({}, r, { circuit: r.circuit.length })));
  F.clear();
  const got = A.load({ builtIn: built.apps, atlas: [] });
  C.ok('it loads through Exp7AtlasApps with no failure and owns views', got !== F.FAIL && got.apps.composer.builtIn && got.owners.views === 'composer' && F.records().length === 0, JSON.stringify(F.records()));
  const decls = got.apps.composer.circuit.decls, fn = n => decls.find(d => d.kind === 'function' && d.name === n);
  C.ok('its layer operations are the shared write functions of its Layers module', ['Layers.AddView', 'Layers.Add', 'Layers.Remove', 'Layers.Up', 'Layers.Down'].every(n => fn(n) && fn(n).effects.includes('transacts'))
    && got.apps.composer.circuit.invalid.length === 0, decls.map(d => d.name + ':' + d.effects).join(' '));

  /* the app */
  const app = attempt(W, 'get', () => AP.get('composer')).value;
  C.ok('the composer is an Exp7 app, opened when the platform loads', AP.opened().includes('composer') && !!app && Object.keys(app).sort().join() === 'atlas,id,pack,screens,tokens');
  C.ok('its look: the platform\'s view tokens and the exp7-views pack', JSON.stringify(app.tokens.views) === JSON.stringify(attempt(W, 't', () => T.views('composer', {})).value) && app.pack.name === 'exp7-views');
  C.ok('its screens: setup, layers and layer', app.screens.routes.join() === 'setup,layers,layer' && Object.keys(app.screens.layout).join() === 'setup,layers,layer');
  C.ok('its atlas part: a blank one is views with none, and passes its check', JSON.stringify(app.atlas.make()) === '{"views":{}}' && attempt(W, 'c', () => app.atlas.check(app.atlas.make())).value === true);

  /* screens lay out (no GPU) */
  const lay = async (st, w) => { F.clear(); const m = CO.model(st); if (m === F.FAIL) return { failed: true, records: F.records() };
    const v = new W.JRViews.View(), out = await v.show({}, m, w, { displayListOnly: true });
    return { failed: out.mode === 'failed', L: out.L, records: F.records(), hits: out.L ? out.L.nodes.filter(n => n.hit && n.vm && n.vm.act).map(n => n.vm.act) : [] }; };
  const st = CO.start();
  C.ok('it opens on the setup prompt, with no bridge and no views', st.route === 'setup' && st.bridge === false && JSON.stringify(st.atlas) === '{"views":{}}');
  for (const w of [390, 760]) { const s0 = await lay(st, w);
    C.ok('the setup screen lays out at ' + w + ' with Copy prompt and Dismiss', !s0.failed && s0.records.length === 0 && ['composer:copy', 'composer:dismiss'].every(a => s0.hits.includes(a)), JSON.stringify(s0.records)); }
  const p = CO.prompt();
  C.ok('the prompt names the composer version the bridge must match, and says the bridge never touches the repo', p.includes('composer 1') && /never reads or writes the atlas repo/.test(p) && CO.VERSION === 1);
  C.ok('Dismiss leaves the layers view; Agent setup brings the prompt back', CO.act(st, 'composer:dismiss') === true && st.route === 'layers'
    && CO.act(st, 'composer:setup') === true && st.route === 'setup' && CO.act(st, 'composer:dismiss') === true);

  /* views */
  F.clear(); st.fields.view = '';
  C.ok('a view with no name is refused: nothing changes but the note', CO.act(st, 'composer:newview') === F.FAIL && JSON.stringify(st.atlas.views) === '{}' && st.note.bad && /name of 1 to 60/.test(st.note.text)
    && F.records().some(x => x.code === 'CIRCUIT_FAILED'));
  st.fields.view = 'x'.repeat(61);
  C.ok('a name over 60 characters is refused', CO.act(st, 'composer:newview') === F.FAIL && JSON.stringify(st.atlas.views) === '{}' && st.fields.view.length === 61);
  st.fields.view = 'Home';
  C.ok('a named view is added, chosen, and its field emptied', CO.act(st, 'composer:newview') === true && st.view === 'view1' && st.atlas.views.view1.name === 'Home' && st.fields.view === '' && st.note === null);

  /* layers */
  for (const n of ['Sky', 'Hill', 'House']) { st.fields.layer = n; CO.act(st, 'composer:add'); }
  const order = () => st.atlas.views.view1.layers.map(l => l.name).join();
  C.ok('a new layer goes on top: the list is top first', order() === 'House,Hill,Sky' && st.atlas.views.view1.layers.map(l => l.id).join() === 'layer3,layer2,layer1');
  for (const w of [390, 760]) { const s1 = await lay(st, w);
    C.ok('the layers view lays out at ' + w + ' with every layer\'s buttons', !s1.failed && s1.records.length === 0 && ['remove', 'open'].every(v => ['layer1', 'layer2', 'layer3'].every(id => s1.hits.includes('composer:' + v + ':' + id))), JSON.stringify(s1.records));
    C.ok('the top layer has no Up and the bottom one no Down to press', !s1.hits.includes('composer:up:layer3') && !s1.hits.includes('composer:down:layer1') && s1.hits.includes('composer:up:layer1') && s1.hits.includes('composer:down:layer3')); }
  F.clear();
  C.ok('Up on the top layer fails alone: nothing moves, the note says so', CO.act(st, 'composer:up:layer3') === F.FAIL && order() === 'House,Hill,Sky' && st.note.text === 'That layer is already on top.');
  C.ok('Down moves a layer one place toward the bottom, and clears the note', CO.act(st, 'composer:down:layer3') === true && order() === 'Hill,House,Sky' && st.note === null);
  C.ok('Up moves it back', CO.act(st, 'composer:up:layer3') === true && order() === 'House,Hill,Sky');
  C.ok('Down on the bottom layer fails alone', CO.act(st, 'composer:down:layer1') === F.FAIL && order() === 'House,Hill,Sky' && st.note.text === 'That layer is already at the bottom.');
  st.fields.layer = '';
  C.ok('a layer with no name is refused and the field keeps what was typed', CO.act(st, 'composer:add') === F.FAIL && order() === 'House,Hill,Sky');

  /* the context view */
  C.ok('Open shows the layer in its context view', CO.act(st, 'composer:open:layer2') === true && st.route === 'layer' && st.layer === 'layer2');
  for (const w of [390, 760]) { const s2 = await lay(st, w);
    C.ok('the context view lays out at ' + w + ' with Back and Remove layer', !s2.failed && s2.records.length === 0 && s2.hits.includes('composer:back') && s2.hits.includes('composer:remove:layer2'), JSON.stringify(s2.records)); }
  C.ok('removing the open layer goes back to the layers view', CO.act(st, 'composer:remove:layer2') === true && st.route === 'layers' && st.layer === null && order() === 'House,Sky');
  C.ok('opening a layer that is not there fails alone', CO.act(st, 'composer:open:layer2') === F.FAIL && st.route === 'layers');
  C.ok('an act the composer does not know fails alone', CO.act(st, 'composer:bogus') === F.FAIL && CO.act(st, 'other:thing') === F.FAIL && st.route === 'layers');

  /* bounds */
  const st2 = CO.start(); st2.fields.view = 'Big'; CO.act(st2, 'composer:newview');
  for (let i = 0; i < 64; i++) { st2.fields.layer = 'L' + i; CO.act(st2, 'composer:add'); }
  st2.fields.layer = 'one more';
  C.ok('a view holds at most 64 layers', st2.atlas.views.view1.layers.length === 64 && CO.act(st2, 'composer:add') === F.FAIL && st2.atlas.views.view1.layers.length === 64);
  for (let i = 1; i < 64; i++) { st2.fields.view = 'V' + i; CO.act(st2, 'composer:newview'); }
  st2.fields.view = 'one more';
  C.ok('there are at most 64 views', Object.keys(st2.atlas.views).length === 64 && CO.act(st2, 'composer:newview') === F.FAIL && Object.keys(st2.atlas.views).length === 64);
  const s3 = await lay(st2, 390);
  C.ok('a view with 64 layers still lays out', !s3.failed && s3.records.length === 0, JSON.stringify(s3.records));

  /* another app writes views only through the composer's shared write function */
  F.clear();
  const mine = { format: 'exp7-app/1', id: 'scenes', name: 'Scenes', language: 9, owns: [], using: ['composer'], uses: ['/composer/Layers.Add'],
    circuit: 'using { /composer/Layers }\natlas := struct{views:[string]view}\n'
      + 'Place(V:string, I:string, N:string)<transacts><decides>:void = Add[V, I, N]\nPlaceIt.Subscribe(Place)\n' };
  const both = A.load({ builtIn: built.apps, atlas: [mine] });
  const at = { views: { home: { name: 'Home', layers: [{ id: 'sky', name: 'Sky' }] } } };
  const n = both === F.FAIL ? null : L.fire(both.apps.scenes.circuit, 'PlaceIt', { V: 'home', I: 'moon', N: 'Moon' }, at, L.apply(at));
  C.ok('a person\'s app that lists /composer/Layers.Add adds a layer on top, as the composer does', !!n && n.done === 1 && at.views.home.layers.map(l => l.id).join() === 'moon,sky' && F.records().length === 0, JSON.stringify(F.records()));
  const sets = { format: 'exp7-app/1', id: 'grabber', name: 'Grabber', language: 9, owns: ['views'], using: [], uses: [], circuit: 'atlas := struct{views:[string]int}\nWipe()<transacts><decides>:void = { set Atlas.views = map{} }\nW.Subscribe(Wipe)\n' };
  F.clear(); const grab = A.load({ builtIn: built.apps, atlas: [sets] });
  C.ok('a person\'s app that claims views is refused the claim: the composer owns it', grab !== F.FAIL && grab.owners.views === 'composer' && F.records().some(x => x.context === 'apps:grabber:owns:views'), JSON.stringify(F.records()));
  return C;
}
