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
 * - a person's app that lists the composer's shared write function adds a layer the same way the composer does;
 * - the bridge (phase 4, 1.8.135): the copied prompt holds the steps and the bridge script (the composer-bridge block); a bridge
 *   code is XXXX-XXXX; a bridge for another composer version fails and the composer runs without saving; each draft is its own
 *   fail point (exactly { format, id, name, layers }, names 1 to 60, at most 64 layers, no layer id twice); a draft wins over
 *   the view on screen, a draft whose file is gone takes its view away, at most 64 views; and the real bridge script, run with
 *   python3 on a made-up folder, answers only with its code and only to this computer's own names, keeps what the composer
 *   writes and gives it back.
 * - the atlas repo (phase 5, 1.8.136): a view is sent to the repo (exp7-view/1) once every layer has passed its stages; on an
 *   established view a removed or moved layer goes live at once and a new one joins once it passes; each repo file is its own
 *   fail point; another computer's changes come in; merge keeps both sides' changes and this computer's where they clash;
 *   a conflicting push is joined and tried once more, and if that fails the repo's version stands and the view is held as a
 *   draft until its stages pass again.
 * Made-up data only. */
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';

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
  /* the bridge (phase 4) */
  const bsrc = (W.__blocks.find(b => b.key === 'composer-bridge') || {}).code || '';
  C.ok('the bridge script is in the lean: Python, for composer 1, on 127.0.0.1:47807', /^#!\/usr\/bin\/env python3/m.test(bsrc) && /^COMPOSER = 1 /m.test(bsrc) && /^PORT = 47807$/m.test(bsrc)
    && CO.BRIDGE.url === 'http://127.0.0.1:47807' && /never reads or writes the atlas repo/.test(bsrc));
  const pr = CO.prompt();
  C.ok('Copy prompt copies the steps and the whole bridge script', pr.startsWith(CO.steps()) && pr.endsWith(CO.script()) && CO.script().trim() === bsrc.trim() && /python3 ~\/Exp7\/exp7-bridge\.py/.test(pr));
  const s4 = await lay(CO.start(), 390);
  C.ok('the setup screen has the Bridge code field and Connect, and shows the steps, not the script', !s4.failed && s4.hits.includes('composer:connect')
    && s4.L.nodes.some(n => n.tf === 'code') && s4.L.nodes.some(n => n.vm && n.vm.t === 'text' && n.vm.text === CO.steps()) && !s4.L.nodes.some(n => n.vm && n.vm.t === 'text' && n.vm.text.includes('import argparse')), JSON.stringify(s4.records));
  F.clear();
  C.ok('a bridge code is XXXX-XXXX, typed in any case; anything else fails', F.context('t', () => CO.code(' a76c-c98f '), () => {}) === 'A76C-C98F'
    && ['', 'A76CC98F', 'A76C-C98G', 'A76C-C98F1'].every(t => F.context('t', () => CO.code(t), () => {}) === F.FAIL));
  const b1 = CO.start();
  C.ok('a bridge for this composer links it: the prompt has done its work, the layers view shows', CO.link(b1, { format: 'exp7-bridge/1', composer: 1 }) === true && b1.bridge === true && b1.route === 'layers');
  const b2 = CO.start(); F.clear();
  C.ok('a bridge for another composer version fails, and the composer runs without saving on this computer', CO.link(b2, { format: 'exp7-bridge/1', composer: 2 }) === F.FAIL
    && b2.bridge === false && b2.route === 'setup' && /composer 2/.test(b2.note.text) && F.records().some(x => x.context === 'composer:bridge' && x.offered === 2));
  const b3 = CO.start();
  C.ok('something that is not an Exp7 bridge fails too', [null, {}, { format: 'exp7-bridge/2', composer: 1 }, { composer: 1 }].every(h => CO.link(b3, h) === F.FAIL && b3.bridge === false));
  const good = { format: 'exp7-view-draft/1', id: 'home', name: 'Home', layers: [{ id: 'sky', name: 'Sky' }, { id: 'hills', name: 'Hills' }] };
  const with_ = o => Object.assign({}, good, o);
  F.clear();
  C.ok('a draft is read as its view, layers top first', JSON.stringify(attempt(W, 'd', () => CO.fromDraft('home', good)).value) === '{"name":"Home","layers":[{"id":"sky","name":"Sky"},{"id":"hills","name":"Hills"}]}');
  const bads = { 'a key more': with_({ extra: 1 }), 'a key less': { format: good.format, id: 'home', name: 'Home' }, 'another format': with_({ format: 'exp7-view-draft/2' }),
    'an id that is not its file\'s': with_({ id: 'away' }), 'no name': with_({ name: '' }), 'a name of 61': with_({ name: 'x'.repeat(61) }),
    '65 layers': with_({ layers: Array.from({ length: 65 }, (_, i) => ({ id: 'l' + i, name: 'L' })) }), 'a layer id twice': with_({ layers: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] }),
    'a layer with a key more': with_({ layers: [{ id: 'a', name: 'A', z: 1 }] }), 'a layer with no name': with_({ layers: [{ id: 'a', name: '' }] }), 'not an object': [good] };
  for (const [what, d] of Object.entries(bads)) C.ok('a draft with ' + what + ' fails', F.context('t', () => CO.fromDraft('home', d), () => {}) === F.FAIL);
  const t1 = CO.start(); CO.act(t1, 'composer:dismiss'); t1.fields.view = 'Mine'; CO.act(t1, 'composer:newview');
  F.clear();
  const out1 = CO.take(t1, [{ id: 'home', value: good }, { id: 'view1', value: with_({ id: 'view1', name: 'From disk' }) }, { id: 'broken', value: with_({ id: 'broken', extra: 1 }) }, { id: 'gone', why: 'the bridge said 404' }], []);
  C.ok('each draft is its own fail point: good ones are taken, a bad one is left out alone and the composer says so', out1.taken.join() === 'home,view1' && out1.left.map(l => l.id).join() === 'broken,gone'
    && Object.keys(t1.atlas.views).sort().join() === 'home,view1' && /broken\.json/.test(t1.note.text) && F.records().filter(x => /^composer:draft:/.test(x.context)).length === 2);
  C.ok('a draft wins over the view on screen: the file is what is saved', t1.atlas.views.view1.name === 'From disk');
  C.ok('a view\'s draft is what take reads back', JSON.stringify(attempt(W, 'r', () => CO.fromDraft('home', CO.draft(t1, 'home'))).value) === JSON.stringify(t1.atlas.views.home));
  t1.view = 'home'; CO.act(t1, 'composer:open:sky');
  CO.take(t1, [], ['home']);
  C.ok('a draft whose file is gone takes its view away, and the composer leaves that view\'s layer', !('home' in t1.atlas.views) && t1.view === null && t1.layer === null && t1.route === 'layers');
  const t2 = CO.start(); for (let i = 1; i <= 64; i++) t2.atlas.views['v' + i] = { name: 'V', layers: [] };
  const out2 = CO.take(t2, [{ id: 'more', value: with_({ id: 'more' }) }], []);
  C.ok('at most 64 views: a draft past that is left out alone', out2.left.length === 1 && !('more' in t2.atlas.views));
  const s5 = await lay(Object.assign(CO.start(), { route: 'layers', bridge: true }), 390);
  C.ok('the layers view says what is saved: drafts through the bridge, or nothing without one', !s5.failed && s5.L.nodes.some(n => n.vm && n.vm.t === 'text' && n.vm.text === 'Saved on this computer as drafts through the bridge.'));

  /* the atlas repo (phase 5, 1.8.136) */
  const texts = L0 => L0.nodes.filter(n => n.vm && n.vm.t === 'text').map(n => n.vm.text);
  const vf = (id, name, ls) => ({ format: 'exp7-view/1', id, name, layers: ls.map(([i, n]) => ({ id: i, name: n })) });
  const names = v => v.layers.map(l => l.id).join(',');
  F.clear();
  const r1 = CO.start(); CO.act(r1, 'composer:dismiss'); r1.fields.view = 'Home'; CO.act(r1, 'composer:newview');
  for (const n of ['Sky', 'Hill']) { r1.fields.layer = n; CO.act(r1, 'composer:add'); }
  C.ok('before the atlas repo is read, nothing is sent', r1.repo === null && CO.toPush(r1).length === 0);
  C.ok('the repo read with no views folder: Home is not established, so nothing is sent', CO.repo(r1, []).left.length === 0 && JSON.stringify(r1.repo) === '{"views":{}}' && CO.toPush(r1).length === 0);
  CO.pass(r1, 'view1', 'layer1');
  C.ok('one layer of two past its stages: still not established', CO.toPush(r1).length === 0 && CO.established(r1, 'view1') === null);
  CO.pass(r1, 'view1', 'layer2');
  const p1 = CO.toPush(r1);
  C.ok('every layer past its stages: established, and sent as exp7-view/1, top first', p1.length === 1 && p1[0].id === 'view1' && JSON.stringify(p1[0].file) === JSON.stringify(vf('view1', 'Home', [['layer2', 'Hill'], ['layer1', 'Sky']])), JSON.stringify(p1));
  CO.pushed(r1, 'view1', p1[0].file);
  C.ok('once the repo holds it, nothing more is sent', CO.toPush(r1).length === 0);
  for (const w of [390, 760]) { const s6 = await lay(r1, w);
    C.ok('the layers view says where an established view stands at ' + w, !s6.failed && s6.records.length === 0 && texts(s6.L).some(t => /^Established: in your atlas repo/.test(t)) && texts(s6.L).includes('Passed its stages'), JSON.stringify(s6.records)); }
  r1.fields.layer = 'Sun'; CO.act(r1, 'composer:add');
  C.ok('a new layer on an established view waits for its stages: the repo\'s version runs', CO.toPush(r1).length === 0 && names(r1.atlas.views.view1) === 'layer3,layer2,layer1');
  CO.act(r1, 'composer:down:layer2');
  const p2 = CO.toPush(r1);
  C.ok('moving a layer goes live at once (the new layer still left out)', p2.length === 1 && names(p2[0].file) === 'layer1,layer2', JSON.stringify(p2));
  CO.pushed(r1, 'view1', p2[0].file); CO.act(r1, 'composer:remove:layer1');
  const p3 = CO.toPush(r1);
  C.ok('removing a layer goes live at once', p3.length === 1 && names(p3[0].file) === 'layer2');
  CO.pushed(r1, 'view1', p3[0].file); CO.pass(r1, 'view1', 'layer3');
  const p4 = CO.toPush(r1);
  C.ok('the new layer joins once it passes its stages', p4.length === 1 && names(p4[0].file) === 'layer3,layer2');
  CO.pushed(r1, 'view1', p4[0].file);
  CO.act(r1, 'composer:open:layer3'); const s7 = await lay(r1, 390);
  C.ok('the layer\'s context view says it is in the repo', !s7.failed && texts(s7.L).includes('It has passed its stages and is in your atlas repo.'));

  /* reading the repo */
  const r2 = CO.start(); CO.act(r2, 'composer:dismiss');
  const o2 = CO.repo(r2, [{ id: 'home', value: vf('home', 'Home', [['sky', 'Sky'], ['hill', 'Hill']]) }, { id: 'bad', value: { format: 'exp7-view/1', id: 'bad', name: 'Bad', layers: [{ id: 'x', name: 'X', more: 1 }] } }, { id: 'gone', why: 'could not be read (network/CORS failure)' }]);
  C.ok('each repo file is its own fail point: a good one comes in with its layers past their stages, the bad ones are left out and said', o2.taken.join() === 'home' && o2.left.map(l => l.id).join() === 'bad,gone'
    && names(r2.atlas.views.home) === 'sky,hill' && CO.established(r2, 'home') !== null && CO.toPush(r2).length === 0 && /Left out from your atlas repo: views\/bad\.json/.test(r2.note.text), JSON.stringify(o2));
  CO.repo(r2, [{ id: 'home', value: vf('home', 'Home', [['sky', 'Sky'], ['hill', 'Hill']]) }, { id: 'bad', why: 'is not JSON' }]);
  const r2b = CO.start(); CO.repo(r2b, [{ id: 'my view.json', file: 'my view.json', why: 'is not named ID.json' }, { id: 'odd', why: 'is not JSON' }]);
  C.ok('a file not named ID.json is said by its own name', r2b.note.text === 'Left out from your atlas repo: views/my view.json (is not named ID.json); views/odd.json (is not JSON).', r2b.note.text);
  C.ok('a file that fails after it was read keeps what was known of it', 'home' in r2.repo.views && !('bad' in r2.repo.views));
  CO.repo(r2, [{ id: 'home', value: vf('home', 'Home', [['moon', 'Moon'], ['sky', 'Sky'], ['hill', 'Hill']]) }]);
  C.ok('a layer another computer added comes in, past its stages, and nothing is sent back', names(r2.atlas.views.home) === 'moon,sky,hill' && CO.toPush(r2).length === 0);
  CO.repo(r2, []);
  C.ok('a view gone from the repo stays here as a draft whose stages pass again, and is not sent back', 'home' in r2.atlas.views && CO.toPush(r2).length === 0 && CO.established(r2, 'home') === null);

  /* merging both sides */
  const base = { name: 'Home', layers: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] };
  const mg = (local, remote) => attempt(W, 'm', () => CO.merge(base, local, remote)).value;
  const V = (name, ls) => ({ name, layers: ls.map(x => ({ id: x[0], name: x[1] || x[0].toUpperCase() })) });
  C.ok('merge: a layer the repo added comes in below its upper neighbour there', names(mg(V('Home', [['a'], ['b'], ['c']]), V('Home', [['a'], ['n'], ['b'], ['c']]))) === 'a,n,b,c');
  C.ok('merge: a layer the repo added at the top goes on top', names(mg(V('Home', [['a'], ['b'], ['c'], ['m']]), V('Home', [['n'], ['a'], ['b'], ['c']]))) === 'n,a,b,c,m');
  C.ok('merge: a layer the repo removed goes when this computer left it alone', names(mg(V('Home', [['a'], ['b'], ['c']]), V('Home', [['a'], ['c']]))) === 'a,c');
  C.ok('merge: where they clash, this computer\'s change is kept (renamed here, removed there)', names(mg(V('Home', [['a'], ['b', 'Bee'], ['c']]), V('Home', [['a'], ['c']]))) === 'a,b,c');
  const nm = mg(V('Home', [['a', 'Ay'], ['b'], ['c']]), V('Start', [['a', 'Aye'], ['b', 'Bee'], ['c']]));
  C.ok('merge: names: one side\'s rename is taken, a clash keeps this computer\'s, the view\'s rename comes in', nm.name === 'Start' && nm.layers.map(l => l.name).join() === 'Ay,Bee,C');
  C.ok('merge: only the repo reordered: its order is taken', names(mg(V('Home', [['a'], ['b'], ['c'], ['z']]), V('Home', [['c'], ['a'], ['b']]))) === 'c,a,b,z');
  C.ok('merge: both reordered: this computer\'s order is kept', names(mg(V('Home', [['b'], ['a'], ['c']]), V('Home', [['c'], ['a'], ['b']]))) === 'b,a,c');
  F.clear();
  const big = V('Home', Array.from({ length: 62 }, (_, i) => ['l' + i]).concat([['a'], ['b'], ['c']]).slice(0, 64));
  C.ok('merge: more than 64 layers joined fails', CO.merge(base, big, V('Home', [['a'], ['b'], ['c'], ['x1'], ['x2']])) === F.FAIL && F.records().some(f => /at most 64/.test(f.detail)));

  /* the push's second try, and its end */
  const r3 = CO.start(); CO.act(r3, 'composer:dismiss');
  CO.repo(r3, [{ id: 'home', value: vf('home', 'Home', [['a', 'A'], ['b', 'B']]) }]);
  r3.view = 'home'; CO.act(r3, 'composer:remove:a');
  const f3 = CO.rebase(r3, 'home', vf('home', 'Home', [['n', 'N'], ['a', 'A'], ['b', 'B']]));
  C.ok('rebase: the repo changed meanwhile: both sides are joined and the result is what is written again', f3 !== F.FAIL && f3 !== null && names(f3) === 'n,b' && names(r3.repo.views.home) === 'n,a,b' && names(r3.atlas.views.home) === 'n,b', JSON.stringify(f3));
  CO.hold(r3, 'home', vf('home', 'Home', [['n', 'N'], ['a', 'A'], ['b', 'B'], ['x', 'X']]));
  C.ok('hold: the second try failed: the repo\'s version stands, the edit is a draft here, nothing is sent, and the note says so', r3.held.home === true && names(r3.repo.views.home) === 'n,a,b,x' && names(r3.atlas.views.home) === 'n,b'
    && CO.toPush(r3).length === 0 && /stands\. Your edit stays here as a draft/.test(r3.note.text));
  const s8 = await lay(r3, 390);
  C.ok('the layers view says a held view\'s repo version stands', !s8.failed && texts(s8.L).some(t => /^Your atlas repo's version stands/.test(t)) && texts(s8.L).includes('In its stages'));
  CO.pass(r3, 'home', 'n');
  C.ok('a held view is held until every layer has passed its stages again', r3.held.home === true && CO.toPush(r3).length === 0);
  CO.pass(r3, 'home', 'b');
  C.ok('then it is sent again', !('home' in r3.held) && CO.toPush(r3).length === 1 && names(CO.toPush(r3)[0].file) === 'n,b');
  F.clear();
  C.ok('a repo file that is not exp7-view/1 is refused', CO.fromRepo('home', { format: 'exp7-view-draft/1', id: 'home', name: 'Home', layers: [] }) === F.FAIL && CO.fromRepo('away', vf('home', 'Home', [])) === F.FAIL
    && JSON.stringify(attempt(W, 'r', () => CO.fromRepo('home', vf('home', 'Home', [['a', 'A']]))).value) === '{"name":"Home","layers":[{"id":"a","name":"A"}]}');
  C.ok('pass() refuses a layer that is not there', CO.pass(r3, 'home', 'nope') === F.FAIL && CO.pass(r3, 'nope', 'a') === F.FAIL);

  /* the real bridge script, on a made-up folder */
  const dir = mkdtempSync(join(tmpdir(), 'exp7-bridge-')), py = join(dir, 'exp7-bridge.py'), drafts = join(dir, 'drafts');
  writeFileSync(py, CO.script());
  const proc = spawn('python3', [py, '--dir', drafts], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  proc.stdout.on('data', d => { said += d; }); proc.stderr.on('data', d => { said += d; });
  const t0 = Date.now(); while (!/Listening on/.test(said) && proc.exitCode === null && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 50));
  const code = (/Bridge code: ([0-9A-F]{4}-[0-9A-F]{4})/.exec(said) || [])[1];
  C.ok('the bridge starts with python3, prints its code and keeps it in the drafts folder', !!code && readFileSync(join(drafts, '.exp7-bridge-code'), 'utf8').trim() === code, said);
  const ask = (path, o = {}) => new Promise(res => { const rq = http.request({ host: '127.0.0.1', port: 47807, path, method: o.method || 'GET',
      headers: Object.assign({ Host: '127.0.0.1:47807' }, code && o.code !== false ? { 'X-Exp7-Bridge': code } : {}, o.body !== undefined ? { 'Content-Length': Buffer.byteLength(o.body) } : {}, o.headers || {}) },
    r => { let b = ''; r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: b })); });
    rq.on('error', e => res({ status: 0, body: String(e) })); if (o.body !== undefined) rq.write(o.body); rq.end(); });
  const hello = await ask('/bridge');
  C.ok('it says who it is: exp7-bridge/1 for composer 1, which links the composer', hello.status === 200 && CO.link(CO.start(), JSON.parse(hello.body)) === true, hello.body);
  C.ok('without its code it refuses', (await ask('/bridge', { code: false })).status === 403 && (await ask('/drafts', { headers: { 'X-Exp7-Bridge': 'AAAA-AAAA' } })).status === 403);
  C.ok('it answers only to this computer\'s own names (no other site pointed here)', (await ask('/bridge', { headers: { Host: 'example.com:47807' } })).status === 403);
  const pre = await ask('/drafts', { method: 'OPTIONS', code: false, headers: { Origin: 'null', 'Access-Control-Request-Private-Network': 'true' } });
  C.ok('its preflight lets the platform\'s page ask it, from this computer', pre.status === 204 && pre.headers['access-control-allow-private-network'] === 'true' && pre.headers['access-control-allow-headers'].includes('X-Exp7-Bridge'));
  const body = JSON.stringify(CO.draft(Object.assign(CO.start(), { atlas: { views: { home: { name: 'Home', layers: [{ id: 'sky', name: 'Sky' }] } } } }), 'home'));
  const put = await ask('/drafts/home', { method: 'PUT', body, headers: { 'Content-Type': 'application/json' } });
  const list = await ask('/drafts'), back = await ask('/drafts/home');
  C.ok('it keeps what the composer writes, lists it by sha and gives it back as the same view', put.status === 200 && JSON.parse(list.body).drafts.length === 1 && JSON.parse(list.body).drafts[0].sha === JSON.parse(put.body).sha
    && back.body === body && existsSync(join(drafts, 'home.json')) && JSON.stringify(attempt(W, 'b', () => CO.fromDraft('home', JSON.parse(back.body))).value) === '{"name":"Home","layers":[{"id":"sky","name":"Sky"}]}', put.body + list.body);
  C.ok('it refuses a write that is not a draft for that id, one over 1 MiB, and a name that is not an id', (await ask('/drafts/away', { method: 'PUT', body })).status === 400
    && (await ask('/drafts/big', { method: 'PUT', body: 'x'.repeat(1048577) })).status === 413 && (await ask('/drafts/..%2Fx', { method: 'PUT', body })).status === 404 && (await ask('/drafts/nope')).status === 404);
  const again = spawn('python3', [py, '--dir', drafts]); let said2 = ''; again.stderr.on('data', d => { said2 += d; });
  const ex = await new Promise(r => again.on('exit', r));
  C.ok('a second bridge on the same port stops and says why', ex === 1 && /not free/.test(said2), said2);
  proc.kill(); rmSync(dir, { recursive: true, force: true });
  return C;
}
