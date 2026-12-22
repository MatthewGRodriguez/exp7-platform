/* Layer composer (apps platform phase 3, 1.8.134; the apps talk, Matthew 2026-11-29; docs/circuit-language.md "The composer"):
 * the composer is a built-in app like any other.
 * - its record is the builtin-apps block's one entry (exp7-app/2 since 1.8.164, owns views, shows no views), and it loads through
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
 * - the atlas repo (phase 5, 1.8.136): a view is sent to the repo (exp7-view/3 since 1.8.138) once every layer has passed its stages; on an
 *   established view a removed or moved layer goes live at once and a new one joins once it passes; each repo file is its own
 *   fail point; another computer's changes come in; merge keeps both sides' changes and this computer's where they clash;
 *   a conflicting push is joined and tried once more, and if that fails the repo's version stands and the view is held as a
 *   draft until its stages pass again.
 * - the art stages (phase 6, 1.8.137): a brief starts a run of Ash's eight stages; the agent writes each stage into the draft
 *   and the person approves or asks for changes with a click; an approval is the composer's own (a draft cannot approve
 *   itself), kept in the browser, and used up by a new run, brief or input; the last approval passes the layer; each run in a
 *   draft is its own fail point; nothing of a pipeline is in the platform.
 * - the art (1.8.138): the Views stage's files are the layer's art (1 to 32, .svg, .png, .webp or .json), checked when that
 *   stage is approved; approving it releases them, kept in the browser with the approvals; a repo view's layers carry their art
 *   (exp7-view/3), each file sent as art/SHA256.EXT from the run's folder through the bridge; until a release is in the repo the
 *   repo's art runs, and a layer released here is kept when the repo removed it; the real bridge gives a run's art files and
 *   nothing outside its art folder.
 * - the agent works the stages itself (composer 5, 1.8.160, Matthew 2026-12-05): the prompt has it choose what a short brief
 *   leaves open and write each choice down, and keep checking the drafts so it goes on as soon as a stage is approved
 * - the stage (composer 4, 1.8.157, after Ash's Photoshop-style composer, Matthew 2026-12-02): each layer has a box
 *   { x, y, w, h, turn } (drafts exp7-view-draft/3, repo files exp7-view/3, a /2 file fails with no hint), changed only by
 *   Layers.Place, each place its own fail point; the stage shrinks the view to fit and centres it, draws each layer's live view
 *   (its one .json art pack) in its box and nothing behind them; the gizmo moves, scales (opposite corner fixed) and turns;
 *   press, drag and release place a box, cancel keeps it; hidden layers are not drawn or grabbed; an established view sends a new
 *   box at once; merge takes each side's box or name, this computer's where both changed; it lays out at 390, 760 and 1240.
 * - an out-of-date bridge brings the setup prompt back, and it is this version's prompt (1.8.159)
 * - a draft that fails takes the view it held with it (1.8.158): what shows is what the file holds, before and after a reload,
 *   the old view is never written back over the file, and a new view never takes a left-out draft's id.
 * - composer 6 (1.8.161, Matthew 2026-12-05: "I should be able to remove views, there needs to be a positioning grid too, and a
 *   way on the layer to enter in it's x, y. Make layers on the same depth"): each layer has a depth (drafts exp7-view-draft/5,
 *   repo files exp7-view/5, a /3 file fails with no hint); several layers can share one depth, side by side, and never overlap
 *   there; the list stays top first with the highest depth first and the depths 1 to K; Up and Down move a layer to the next
 *   depth, beside or past its neighbours, Join above puts it on the depth above; a view is removed in two presses, its draft and
 *   repo files deleted and never taken back while the composer is open; a layer's x and y are typed; the grid shows lines every
 *   step and snaps moves and corners to it; merge keeps which layers share a depth from the side that changed it.
 * - Move moves the layer (1.8.163): a Move inside what the stage shows changes only the layer; one past it grows the stage's window
 *   to take the layer in, so the layer is not put back in the middle and the view's origin stays on the stage.
 * - a drag on the stage never scrolls the page (1.8.163): the stage is a drag node with no act; on a real scene a drag on it in any
 *   direction leaves the page's scroll where it was, and a drag below it still scrolls.
 * - a view saved as an app (1.8.164, Matthew 2026-12-06: "make it so we can save a view as a user app"): apps are exp7-app/2, each
 *   listing the views it shows (an exp7-app/1 record fails with no hint); a view in the atlas repo has Save as app, which makes
 *   the next free appN, named by the person, showing that view, with an empty circuit, that loads beside the built-ins; the app
 *   shows its view from the repo, its layers' live views on a stage, a tab for each of several views, and says why one shows
 *   nothing.
 * - the stage stays put, whole grid cells (1.8.162, Matthew 2026-12-05): after a drag the stage keeps the window it showed, so the
 *   dropped layer stays where it was let go; a layer that leaves the window, or another view, frames it to fit again; the grid
 *   draws whole cells only, no line past the stage and each line from the first line across to the last.
 * - groups (1.8.165, composer 7, Matthew 2026-12-06: "we need to be able to save groups in a way where we can instance them or
 *   simply copy them, we need a way to group layers"): a group file (exp7-group/1) is exactly { format, id, name, w, h, layers },
 *   art layers only, each its own fail point; two or more ticked layers whose art is in the atlas repo are saved as the next
 *   free groupN and one copy (a layer { id, name, box, depth, group } with the group's data, drafts exp7-view-draft/5, repo
 *   files exp7-view/5) takes their place and is sent at once; it draws its group's layers on the stage, has Ungroup and no
 *   stages; Place copy puts a new copy in, and Ungroup and Place instance put an instance in (the group's layers, with their
 *   own data); a copy of a failed group says why; a person's app draws copies.
 * - an instance's circuit and screens are changed through the person's agent (1.8.168, composer 8, Matthew 2026-12-06: "Through
 *   my agent"): the app screen writes the brief to the instance's app draft (exp7-app-draft/1, FOLDER/apps/ID.json), the agent
 *   writes its result there; a result is checked (its screens read, its circuit loads beside the built-ins with no part left
 *   out) and one that fails is sent back with why; one that passes can be tried and approved, which sends the screens and the
 *   app record to the repo; the real bridge keeps app drafts apart from view drafts and never deletes one.
 * - an instance's own art (1.8.169, composer 9): the app draft is exp7-app-draft/2, its from and result carrying the art pack
 *   (from.art null for an instance with no art pack file); a result's art must load whole and draw every slot Budget's pack
 *   covers before it can be tried or approved; what it changes is counted by piece; Try it and Approve carry it.
 * - deleting an app of the person's own (1.8.169): Your apps lists every copy, instance and app made from views with Delete;
 *   Delete it only after Delete; appGone forgets the app, its run and its app screen; the bridge deletes an app draft.
 * - an app's layout (1.8.170, Matthew 2026-12-06: "Whether making a copy or instance in the composer the app itself will show
 *   as a view ... everything can be edited as layers", "it should change every copy of budget", "Free boxes"): a section layer
 *   is { id, name, box, depth, section } (exp7-view/5), with no art and no stages; the circuit's AppView makes the view from the
 *   app's sections, each a layer at its own depth; it is established at once and goes to the atlas repo; Your apps has Layout
 *   for a copy and an instance, a copy's layout is the view budget, shared by every copy, an instance's its own id; the layers
 *   view of an app's layout lists its sections with no Tick, Save as app or groups, and refuses them; onStage gives the shell
 *   what to draw under the stage.
 * - art layers in an app's layout (1.8.172, Matthew 2026-12-06: "it's missing the add layer button and title"): the layers view
 *   of an app's layout has its Layers title and Add layer; a layer added there is the person's own art, made through the
 *   stages, never ticked into a group; it goes to the atlas repo once released, and onStage gives the shell its live view to
 *   draw by depth among the sections.
 * - a section opened from an app's layout (1.8.171, composer 10, Matthew 2026-12-06: "There needs to be a open button for each
 *   of the layers of the copy or instance when editing the layout", "There logic will also be part of the prompt"): each
 *   section has Open; its page says what it is and the acts it fires; a copy's takes no brief (a copy runs Budget as it
 *   ships); an instance's starts the instance's run with its section ({ id, name, part, acts }) in the app draft
 *   (exp7-app-draft/3), beside the whole circuit, screens and art; a section its screens file lacks fails alone.
 * Made-up data only. */
import { Checks, attempt } from './lib/check.mjs';
import { codeOnly } from './layer1-static.mjs';
import { spawn } from 'node:child_process';
import { leanPath } from './lib/lean.mjs';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';

export async function layerComposer(load) {
  const leanDir = (() => { const p = leanPath(); return p.slice(0, p.lastIndexOf('/') + 1); })();
  const C = Checks('composer'), W = await load(), F = W.Exp7Fail, L = W.Exp7Lang, AP = W.Exp7Apps, A = W.Exp7AtlasApps, CO = W.Exp7Composer, T = W.Exp7Tokens;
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

  /* the record */
  const block = W.__blocks.find(b => b.key === 'builtin-apps'), built = block ? JSON.parse(block.code) : null;
  C.ok('the builtin-apps block holds the composer once, first (Budget follows it since 1.8.139)', !!built && built.format === 'exp7-builtin-apps/1' && built.apps[0].id === 'composer' && built.apps.filter(a => a.id === 'composer').length === 1);
  const r = built.apps[0];
  C.ok('its record: exp7-app/3, named Composer, for the running language, owning views, using, listing and showing nothing, its base null',
    r.format === 'exp7-app/3' && r.base === null && r.name === 'Composer' && r.language === L.version() && r.owns.join() === 'views' && r.using.length === 0 && r.uses.length === 0 && Array.isArray(r.views) && r.views.length === 0, JSON.stringify(Object.assign({}, r, { circuit: r.circuit.length })));
  F.clear();
  const got = A.load({ builtIn: built.apps, atlas: [] });
  C.ok('it loads through Exp7AtlasApps with no failure and owns views', got !== F.FAIL && got.apps.composer.builtIn && got.owners.views === 'composer' && F.records().length === 0, JSON.stringify(F.records()));
  const decls = got.apps.composer.circuit.decls, fn = n => decls.find(d => d.kind === 'function' && d.name === n);
  C.ok('its layer operations are the shared write functions of its Layers module', ['Layers.AddView', 'Layers.RemoveView', 'Layers.Add', 'Layers.Remove', 'Layers.Up', 'Layers.Down', 'Layers.Join', 'Layers.Place'].every(n => fn(n) && fn(n).effects.includes('transacts'))
    && got.apps.composer.circuit.invalid.length === 0, decls.map(d => d.name + ':' + d.effects).join(' '));

  /* the app */
  const app = attempt(W, 'get', () => AP.get('composer')).value;
  C.ok('the composer is an Exp7 app, opened when the platform loads', AP.opened().includes('composer') && !!app && Object.keys(app).sort().join() === 'atlas,id,pack,screens,tokens');
  C.ok('its look: the platform\'s view tokens and the exp7-views pack', JSON.stringify(app.tokens.views) === JSON.stringify(attempt(W, 't', () => T.views('composer', {})).value) && app.pack.name === 'exp7-views');
  C.ok('its screens: setup, layers, layer and app', app.screens.routes.join() === 'setup,layers,layer,app' && Object.keys(app.screens.layout).join() === 'setup,layers,layer,app');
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
  C.ok('the prompt names the composer version the bridge must match, and says the bridge never touches the repo', p.includes('composer 13') && /never reads or writes the atlas repo/.test(p) && CO.VERSION === 13);
  if (/Keep each change the size of the change/.test(p) || +(/SHELL_VERSION="1\.8\.(\d+)"/.exec(W.__blocks.map(b => b.code).join('\n')) || [])[1] >= 201)
    C.ok('1.8.201: the prompt asks for changes the size of the change: a map changed one entry at a time (set Atlas.items[K] = ..., -= array{K}) or a list by += / -= array{...}, never a whole collection set again to change one entry',
      /Keep each change the size of the change: hold a collection the app adds to and takes\n {3}from as a map \(\[string\]T, keyed by an id\) and change one entry at a time \(set Atlas\.items\[K\] = \.\.\., set Atlas\.items\[K\]\.x\n {3}\+= N, set Atlas\.items -= array\{K\}\), or a list with set Atlas\.list \+= array\{\.\.\.\} and -= array\{\.\.\.\}\. Never set a whole\n {3}collection again \(set Atlas\.list = \.\.\.\) to change one entry of it/.test(p), p.slice(p.indexOf('list every part'), p.indexOf('list every part') + 600));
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
  const mine = { format: 'exp7-app/3', base: null, id: 'scenes', name: 'Scenes', language: 15, owns: [], using: ['composer'], uses: ['/composer/Layers.Add'], views: [],
    circuit: 'using { /composer/Layers }\natlas := struct{views:[string]view}\n'
      + 'Place(V:string, I:string, N:string)<transacts><decides>:void = Add[V, I, N, 0.0, 0.0, 100.0, 100.0, 0.0]\nPlaceIt.Subscribe(Place)\n' };
  const both = A.load({ builtIn: built.apps, atlas: [mine] });
  const at = { views: { home: { name: 'Home', layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1 }] } } };
  const n = both === F.FAIL ? null : L.fire(both.apps.scenes.circuit, 'PlaceIt', { V: 'home', I: 'moon', N: 'Moon' }, at, L.apply(at));
  C.ok('a person\'s app that lists /composer/Layers.Add adds a layer on top, as the composer does', !!n && n.done === 1 && at.views.home.layers.map(l => l.id).join() === 'moon,sky' && F.records().length === 0, JSON.stringify(F.records()));
  const sets = { format: 'exp7-app/3', base: null, id: 'grabber', name: 'Grabber', language: 15, owns: ['views'], using: [], uses: [], views: [], circuit: 'atlas := struct{views:[string]int}\nWipe()<transacts><decides>:void = { set Atlas.views = map{} }\nW.Subscribe(Wipe)\n' };
  F.clear(); const grab = A.load({ builtIn: built.apps, atlas: [sets] });
  C.ok('a person\'s app that claims views is refused the claim: the composer owns it', grab !== F.FAIL && grab.owners.views === 'composer' && F.records().some(x => x.context === 'apps:grabber:owns:views'), JSON.stringify(F.records()));
  /* the bridge (phase 4) */
  const bsrc = (W.__blocks.find(b => b.key === 'composer-bridge') || {}).code || '';
  C.ok('the bridge script is in the lean: Python, for composer 13, on 127.0.0.1:47807', /^#!\/usr\/bin\/env python3/m.test(bsrc) && /^COMPOSER = 13 /m.test(bsrc) && /^PORT = 47807$/m.test(bsrc)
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
  C.ok('a bridge for this composer links it: the prompt has done its work, the layers view shows', CO.link(b1, { format: 'exp7-bridge/1', composer: 13 }) === true && b1.bridge === true && b1.route === 'layers');
  const b2 = CO.start(); F.clear();
  C.ok('a bridge for another composer version fails, and the composer runs without saving on this computer', CO.link(b2, { format: 'exp7-bridge/1', composer: 3 }) === F.FAIL
    && b2.bridge === false && b2.route === 'setup' && /composer 3 and this is composer 13/.test(b2.note.text) && F.records().some(x => x.context === 'composer:bridge' && x.offered === 3));
  /* 1.8.159 (Matthew 2026-12-05: "When the bridge is out of date well have it show the prompt again and then that prompt will be
     the new one for the updated version") */
  const sv = CO.start(); CO.act(sv, 'composer:dismiss'); F.clear();
  const svOut = CO.link(sv, { format: 'exp7-bridge/1', composer: 3 });
  const svTexts = (await lay(sv, 390)).L.nodes.filter(n => n.vm && n.vm.t === 'text').map(n => n.vm.text);
  C.ok('an out-of-date bridge brings the setup prompt back, from any screen, and it is this version\'s prompt', svOut === F.FAIL && sv.route === 'setup' && sv.stale === 3 && sv.bridge === false
    && svTexts.includes('Update your agent\'s bridge') && svTexts.some(t => /bridge is for composer 3, and this is composer 13\. This is the prompt for composer 13/.test(t)) && svTexts.includes(CO.steps())
    && /stops the old bridge and starts this one/.test(sv.note.text), JSON.stringify(svTexts.slice(0, 3)));
  CO.act(sv, 'composer:dismiss'); CO.link(sv, { format: 'exp7-bridge/1', composer: 3 });
  C.ok('the same out-of-date bridge asked again leaves the prompt dismissed; another version brings it back', sv.route === 'layers' && CO.link(sv, { format: 'exp7-bridge/1', composer: 2 }) === F.FAIL && sv.route === 'setup' && sv.stale === 2);
  C.ok('once the bridge is this version\'s it links, and the prompt is the first-time one again', CO.link(sv, { format: 'exp7-bridge/1', composer: 13 }) === true && sv.stale === null && sv.route === 'layers'
    && (await lay(Object.assign(sv, { route: 'setup' }), 390)).L.nodes.some(n => n.vm && n.vm.t === 'text' && n.vm.text === 'Set up your agent'));
  C.ok('the prompt has the agent stop a bridge of another version first, keeping the drafts and the code', /If an Exp7 bridge is already running on port 47807 \(one for another composer version\), stop it first: this script replaces it, keeps the same drafts folder and the same bridge code/.test(CO.steps().replace(/\s+/g, ' ')));
  /* 1.8.160, composer 5 (Matthew 2026-12-05: "There is a problem where it doesn't do things automatically with the prompt given.
     It fails the basic task and multiple stages." and, of approving the failed Spec, "I approved it as in they had to figure out
     those"): the agent works a short brief through the stages itself, choosing what the brief leaves open */
  const st5 = CO.steps(), spec5 = CO.STAGES.find(g => g.id === 'spec');
  C.ok('the prompt no longer has the agent fail a stage for a value the brief leaves open', !/Nothing is assumed/.test(st5) && !/makes that stage fail/.test(st5)
    && /Never fail a stage because the brief leaves a value open/.test(st5));
  C.ok('the prompt has the agent choose every open value and write each one down, the Spec stage\'s into spec.md', /A brief may be short, a few words: working it out is your\s+job/.test(st5)
    && /Every value a stage needs that the brief leaves open, you choose, and you write each choice down/.test(st5)
    && /parts, camera, light, poses, tone bands, shadow levels, specular and pivot into\s+spec\.md/.test(st5)
    && /The composer fills nothing in, and a later stage\s+uses only what approved stages wrote down: nothing is implied/.test(st5)
    && spec5 && /each one written down/.test(spec5.what) && !/none implied/.test(spec5.what));
  C.ok('the prompt has the agent keep going by itself: it checks the drafts and goes on as soon as a stage is approved or changes are asked', /Keep going by yourself: while a run has a stage left, check the drafts every few seconds/.test(st5)
    && /When the person approves a\s+stage, start the next one; when they ask for changes, make the stage again with their change and set it again/.test(st5)
    && /Never\s+stop to wait for the person to tell you in your chat to carry on/.test(st5));
  C.ok('the person still approves every stage, and only something the agent cannot choose stops one', /Never write approved or asked yourself,\s+and never run a stage before the one before it is approved/.test(st5)
    && /If something you cannot choose stops a stage \(a tool\s+it needs will not run\), set the stage with one plain line saying what stops it and no files/.test(st5));
  const b3 = CO.start();
  C.ok('something that is not an Exp7 bridge fails too', [null, {}, { format: 'exp7-bridge/2', composer: 6 }, { composer: 6 }].every(h => CO.link(b3, h) === F.FAIL && b3.bridge === false));
  const good = { format: 'exp7-view-draft/6', id: 'home', name: 'Home', board: BD, layers: dep([{ id: 'sky', name: 'Sky', box: B0 }, { id: 'hills', name: 'Hills', box: B0 }]) };
  const with_ = o => Object.assign({}, good, o);
  F.clear();
  C.ok('a draft is read as its view, layers top first', JSON.stringify(attempt(W, 'd', () => CO.fromDraft('home', good)).value) === JSON.stringify({ name: 'Home', board: BD, layers: good.layers, runs: {} }));
  const bads = { 'no artboard (1.8.216)': { format: good.format, id: 'home', name: 'Home', layers: good.layers }, 'an artboard with a key more': with_({ board: { w: 9, h: 19.5, x: 1 } }),
    'an artboard more than 10 times as tall as wide': with_({ board: { w: 1, h: 10.5 } }), 'an artboard of 0 wide': with_({ board: { w: 0, h: 1 } }), 'an artboard w past 100': with_({ board: { w: 101, h: 100 } }), 'a key more': with_({ extra: 1 }), 'a key less': { format: good.format, id: 'home', name: 'Home' }, 'another format': with_({ format: 'exp7-view-draft/1' }),
    'an id that is not its file\'s': with_({ id: 'away' }), 'no name': with_({ name: '' }), 'a name of 61': with_({ name: 'x'.repeat(61) }),
    '65 layers': with_({ layers: dep(Array.from({ length: 65 }, (_, i) => ({ id: 'l' + i, name: 'L', box: B0 }))) }), 'a layer id twice': with_({ layers: dep([{ id: 'a', name: 'A', box: B0 }, { id: 'a', name: 'B', box: B0 }]) }),
    'a layer with a key more': with_({ layers: [{ id: 'a', name: 'A', z: 1 }] }), 'a layer with no name': with_({ layers: [{ id: 'a', name: '', box: B0, depth: 1 }] }), 'not an object': [good],
    'a layer with no depth': with_({ layers: [{ id: 'a', name: 'A', box: B0 }] }), 'a depth of 0': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 0 }] }),
    'a depth of 1.5': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 1.5 }] }), 'a bottom layer above depth 1': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 2 }] }),
    'a depth missing': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 3 }, { id: 'b', name: 'B', box: B0, depth: 1 }] }),
    'the lowest depth first': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 1 }, { id: 'b', name: 'B', box: B0, depth: 2 }] }),
    'two layers overlapping on one depth': with_({ layers: [{ id: 'a', name: 'A', box: B0, depth: 1 }, { id: 'b', name: 'B', box: Object.assign({}, B0, { x: 319 }), depth: 1 }] }),
    'an exp7-view-draft/3 file (no hint)': with_({ format: 'exp7-view-draft/3', layers: [{ id: 'a', name: 'A', box: B0 }] }) };
  for (const [what, d] of Object.entries(bads)) C.ok('a draft with ' + what + ' fails', F.context('t', () => CO.fromDraft('home', d), () => {}) === F.FAIL);
  const t1 = CO.start(); CO.act(t1, 'composer:dismiss'); t1.fields.view = 'Mine'; CO.act(t1, 'composer:newview');
  F.clear();
  const out1 = CO.take(t1, [{ id: 'home', value: good }, { id: 'view1', value: with_({ id: 'view1', name: 'From disk' }) }, { id: 'broken', value: with_({ id: 'broken', extra: 1 }) }, { id: 'gone', why: 'the bridge said 404' }], []);
  C.ok('each draft is its own fail point: good ones are taken, a bad one is left out alone and the composer says so', out1.taken.join() === 'home,view1' && out1.left.map(l => l.id).join() === 'broken,gone'
    && Object.keys(t1.atlas.views).sort().join() === 'home,view1' && /broken\.json/.test(t1.note.text) && F.records().filter(x => /^composer:draft:/.test(x.context)).length === 2);
  C.ok('a draft wins over the view on screen: the file is what is saved', t1.atlas.views.view1.name === 'From disk');
  C.ok('a view\'s draft is what take reads back', JSON.stringify(attempt(W, 'r', () => CO.fromDraft('home', CO.draft(t1, 'home'))).value) === JSON.stringify({ name: t1.atlas.views.home.name, board: t1.boards.home, layers: t1.atlas.views.home.layers, runs: {} }));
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
  /* 1.8.215 (composer 12): an app run's stages come before its result. passApp(st, id): the agent writes the app's four
   * stages into its draft and the person approves each, as a test that is about the result needs */
  const passApp = (st, id) => { const was = { route: st.route, app: st.app }; st.route = 'app'; st.app = id;
    const d = JSON.parse(JSON.stringify(CO.appDraft(st, id))); d.run.stages = CO.APP_STAGES.map((g, k) => ({ input: 'abcd'.charAt(k).repeat(64), result: { text: g.name, files: [] } }));
    CO.appTake(st, [{ id, value: d }], []); const ok = CO.APP_STAGES.every((g, k) => CO.act(st, 'composer:appok:' + k) === true); st.route = was.route; st.app = was.app; return ok; };
  const sha = t => createHash('sha256').update(t).digest('hex'), AR = i => [{ name: i + '.svg', sha256: sha(i) }], art = (run, i) => ({ run, files: AR(i) });
  const vf = (id, name, ls) => ({ format: 'exp7-view/6', id, name, board: BD, layers: ls.map(([i, n], k) => ({ id: i, name: n, box: B0, depth: ls.length - k, art: AR(i) })) });
  const names = v => v.layers.map(l => l.id).join(',');
  F.clear();
  const r1 = CO.start(); CO.act(r1, 'composer:dismiss'); r1.fields.view = 'Home'; CO.act(r1, 'composer:newview');
  for (const n of ['Sky', 'Hill']) { r1.fields.layer = n; CO.act(r1, 'composer:add'); }
  C.ok('before the atlas repo is read, nothing is sent', r1.repo === null && CO.toPush(r1).length === 0);
  C.ok('the repo read with no views folder: Home is not established, so nothing is sent', CO.repo(r1, []).left.length === 0 && JSON.stringify(r1.repo) === '{"views":{}}' && CO.toPush(r1).length === 0);
  CO.pass(r1, 'view1', 'layer1', art('run1', 'layer1'));
  C.ok('one layer of two past its stages: still not established', CO.toPush(r1).length === 0 && CO.established(r1, 'view1') === null);
  CO.pass(r1, 'view1', 'layer2', art('run1', 'layer2'));
  const p1 = CO.toPush(r1);
  C.ok('every layer past its stages: established, and sent as exp7-view/6 with each layer\'s art, top first', p1.length === 1 && p1[0].id === 'view1' && JSON.stringify(p1[0].file) === JSON.stringify(vf('view1', 'Home', [['layer2', 'Hill'], ['layer1', 'Sky']])), JSON.stringify(p1));
  C.ok('with it go the art files released here: each as art/SHA256.EXT, read from its run\'s folder through the bridge', JSON.stringify(p1[0].send) === JSON.stringify(['layer2', 'layer1'].map(i => ({ name: i + '.svg', sha256: sha(i), path: 'art/' + sha(i) + '.svg', from: '/art/view1/' + i + '/run1/' + i + '.svg' })))
    && CO.artPath({ name: 'a/b.png', sha256: sha('x') }) === 'art/' + sha('x') + '.png', JSON.stringify(p1[0].send));
  CO.pushed(r1, 'view1', p1[0].file);
  C.ok('once the repo holds it, nothing more is sent, and its releases are done', CO.toPush(r1).length === 0 && Object.keys(r1.released.view1).length === 0);
  for (const w of [390, 760]) { const s6 = await lay(r1, w);
    C.ok('the layers view says where an established view stands at ' + w, !s6.failed && s6.records.length === 0 && texts(s6.L).some(t => /^Established: in your atlas repo/.test(t)) && texts(s6.L).some(t => /^Depth \d+ of \d+\. Passed its stages$/.test(t)), JSON.stringify(s6.records)); }
  r1.fields.layer = 'Sun'; CO.act(r1, 'composer:add');
  C.ok('a new layer on an established view waits for its stages: the repo\'s version runs', CO.toPush(r1).length === 0 && names(r1.atlas.views.view1) === 'layer3,layer2,layer1');
  CO.act(r1, 'composer:down:layer2');
  const p2 = CO.toPush(r1);
  C.ok('moving a layer goes live at once (the new layer still left out)', p2.length === 1 && names(p2[0].file) === 'layer1,layer2', JSON.stringify(p2));
  CO.pushed(r1, 'view1', p2[0].file); CO.act(r1, 'composer:remove:layer1');
  const p3 = CO.toPush(r1);
  C.ok('removing a layer goes live at once', p3.length === 1 && names(p3[0].file) === 'layer2');
  CO.pushed(r1, 'view1', p3[0].file); CO.pass(r1, 'view1', 'layer3', art('run1', 'layer3'));
  const p4 = CO.toPush(r1);
  C.ok('the new layer joins once it passes its stages, and only its art is sent', p4.length === 1 && names(p4[0].file) === 'layer3,layer2' && p4[0].send.map(x => x.name).join() === 'layer3.svg');
  CO.pushed(r1, 'view1', p4[0].file);
  CO.act(r1, 'composer:open:layer3'); const s7 = await lay(r1, 390);
  C.ok('the layer\'s context view says it is in the repo, with its art there', !s7.failed && texts(s7.L).includes('It has passed its stages and is in your atlas repo.') && texts(s7.L).includes('Its art in your atlas repo')
    && texts(s7.L).includes('layer3.svg  ' + sha('layer3').slice(0, 12)));
  /* another computer released new art for a layer: it comes in, and nothing is sent back */
  const rx = JSON.parse(JSON.stringify(vf('view1', 'Home', [['layer3', 'Sun'], ['layer2', 'Hill']]))); rx.layers[1].art = AR('hill2');
  CO.repo(r1, [{ id: 'view1', value: rx }]);
  C.ok('another computer\'s new art for a layer comes in, and this computer does not send its old art back', CO.toPush(r1).length === 0 && r1.repo.views.view1.layers[1].art[0].name === 'hill2.svg');
  CO.pass(r1, 'view1', 'layer2', art('run2', 'hill3'));
  C.ok('a release here then goes, with its own art', CO.toPush(r1).length === 1 && CO.toPush(r1)[0].file.layers[1].art[0].name === 'hill3.svg' && CO.toPush(r1)[0].send.map(x => x.from).join() === '/art/view1/layer2/run2/hill3.svg');
  const s7b = await lay(r1, 390);
  C.ok('the context view says the released art goes to the repo with the view', !s7b.failed && texts(s7b.L).includes('Its art in your atlas repo'));
  r1.layer = 'layer2'; const s7c = await lay(r1, 390);
  C.ok('...on the layer released here', !s7c.failed && texts(s7c.L).includes('Its art goes to your atlas repo with the view') && texts(s7c.L).includes('hill3.svg  ' + sha('hill3').slice(0, 12)));
  r1.layer = 'layer3';
  /* a release kept in the browser after it went (the page reloaded before the decisions were kept again) */
  const rs = CO.start(); CO.act(rs, 'composer:dismiss'); rs.released = { view1: { layer2: art('run1', 'hill2') } };
  CO.repo(rs, [{ id: 'view1', value: rx }]);
  C.ok('a kept release the repo already holds is done when the repo is read, so a later release from another computer is not undone', JSON.stringify(rs.released) === '{"view1":{}}' && CO.toPush(rs).length === 0);
  const ry = JSON.parse(JSON.stringify(rx)); ry.layers[1].art = AR('hill9'); CO.repo(rs, [{ id: 'view1', value: ry }]);
  C.ok('...and the other computer\'s next release comes in', CO.toPush(rs).length === 0 && rs.repo.views.view1.layers[1].art[0].name === 'hill9.svg');

  /* reading the repo */
  const r2 = CO.start(); CO.act(r2, 'composer:dismiss');
  const o2 = CO.repo(r2, [{ id: 'home', value: vf('home', 'Home', [['sky', 'Sky'], ['hill', 'Hill']]) }, { id: 'bad', value: { format: 'exp7-view/6', id: 'bad', name: 'Bad', board: BD, layers: [{ id: 'x', name: 'X', box: B0, depth: 1, art: AR('x'), more: 1 }] } }, { id: 'gone', why: 'could not be read (network/CORS failure)' }]);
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
  const base = { name: 'Home', layers: dep([{ id: 'a', name: 'A', box: B0 }, { id: 'b', name: 'B', box: B0 }, { id: 'c', name: 'C', box: B0 }]) };
  const mg = (local, remote, keep) => attempt(W, 'm', () => CO.merge(base, local, remote, keep || [])).value;
  const V = (name, ls) => ({ name, layers: dep(ls.map(x => ({ id: x[0], name: x[1] || x[0].toUpperCase(), box: x[2] || B0 }))) });
  C.ok('merge: a layer the repo added comes in below its upper neighbour there', names(mg(V('Home', [['a'], ['b'], ['c']]), V('Home', [['a'], ['n'], ['b'], ['c']]))) === 'a,n,b,c');
  C.ok('merge: a layer the repo added at the top goes on top', names(mg(V('Home', [['a'], ['b'], ['c'], ['m']]), V('Home', [['n'], ['a'], ['b'], ['c']]))) === 'n,a,b,c,m');
  C.ok('merge: a layer the repo removed goes when this computer left it alone', names(mg(V('Home', [['a'], ['b'], ['c']]), V('Home', [['a'], ['c']]))) === 'a,c');
  C.ok('merge: where they clash, this computer\'s change is kept (renamed here, removed there)', names(mg(V('Home', [['a'], ['b', 'Bee'], ['c']]), V('Home', [['a'], ['c']]))) === 'a,b,c');
  C.ok('merge: a layer released here is this computer\'s change: the repo removing it does not take it away', names(mg(V('Home', [['a'], ['b'], ['c']]), V('Home', [['a'], ['c']]), ['b'])) === 'a,b,c');
  const nm = mg(V('Home', [['a', 'Ay'], ['b'], ['c']]), V('Start', [['a', 'Aye'], ['b', 'Bee'], ['c']]));
  C.ok('merge: names: one side\'s rename is taken, a clash keeps this computer\'s, the view\'s rename comes in', nm.name === 'Start' && nm.layers.map(l => l.name).join() === 'Ay,Bee,C');
  const B1 = { x: 10, y: 0, w: 100, h: 100, turn: 0 }, B2 = { x: 0, y: 0, w: 50, h: 50, turn: 30 };
  const bm = mg(V('Home', [['a', 'Ay'], ['b', 0, B1], ['c', 0, B1]]), V('Home', [['a', 0, B2], ['b', 'Bee'], ['c', 0, B2]]));
  C.ok('merge: per field: a box moved on one side and a name changed on the other are both taken; where both moved it, this computer\'s box is kept',
    JSON.stringify(bm.layers.map(l => [l.name, l.box])) === JSON.stringify([['Ay', B2], ['Bee', B1], ['C', B1]]), JSON.stringify(bm));
  C.ok('merge: only the repo reordered: its order is taken', names(mg(V('Home', [['a'], ['b'], ['c'], ['z']]), V('Home', [['c'], ['a'], ['b']]))) === 'c,a,b,z');
  C.ok('merge: both reordered: this computer\'s order is kept', names(mg(V('Home', [['b'], ['a'], ['c']]), V('Home', [['c'], ['a'], ['b']]))) === 'b,a,c');
  F.clear();
  const big = V('Home', Array.from({ length: 62 }, (_, i) => ['l' + i]).concat([['a'], ['b'], ['c']]).slice(0, 64));
  C.ok('merge: more than 64 layers joined fails', CO.merge(base, big, V('Home', [['a'], ['b'], ['c'], ['x1'], ['x2']]), []) === F.FAIL && F.records().some(f => /at most 64/.test(f.detail)));

  /* composer 4 (1.8.157, after Ash's Photoshop-style composer, Matthew 2026-12-02 "Build it into ours"): each layer has a box,
   * the layers view is a stage with each layer's live view and a gizmo on the picked one beside the Layers panel, and nothing
   * is drawn behind the stage ("transparent / non-existant") */
  C.ok('a box is exactly { x, y, w, h, turn }: in bounds it passes, anything else says why', CO.boxWhy(B0) === null && CO.boxWhy({ x: -100000, y: 100000, w: 100000, h: 0.5, turn: 180 }) === null
    && [null, [], {}, { x: 0, y: 0, w: 1, h: 1 }, Object.assign({ z: 1 }, B0), Object.assign({}, B0, { w: 0 }), Object.assign({}, B0, { h: -1 }), Object.assign({}, B0, { x: 100001 }),
      Object.assign({}, B0, { turn: -180 }), Object.assign({}, B0, { turn: 181 }), Object.assign({}, B0, { y: '0' }), Object.assign({}, B0, { w: Infinity })].every(b => typeof CO.boxWhy(b) === 'string'));
  F.clear();
  C.ok('a draft layer with no box, or a bad box, fails (an exp7-view-draft/2 file too, with no hint)', [{ id: 'a', name: 'A', depth: 1 }, { id: 'a', name: 'A', box: Object.assign({}, B0, { w: 0 }), depth: 1 }].every(l =>
    F.context('t', () => CO.fromDraft('home', { format: 'exp7-view-draft/6', id: 'home', name: 'Home', board: BD, layers: [l] }), () => {}) === F.FAIL)
    && F.context('t', () => CO.fromDraft('home', { format: 'exp7-view-draft/2', id: 'home', name: 'Home', layers: [{ id: 'a', name: 'A' }] }), () => {}) === F.FAIL);
  const g = CO.start(); CO.act(g, 'composer:dismiss'); g.fields.view = 'Stage'; CO.act(g, 'composer:newview');
  g.fields.layer = 'Sky'; CO.act(g, 'composer:add');
  const gv = g.atlas.views.view1;
  C.ok('the first layer of a view covers its artboard (1.8.216), and is picked', JSON.stringify(gv.layers[0].box) === JSON.stringify({ x: 0, y: 0, w: 1200, h: 2600, turn: 0 }) && g.pick === 'layer1');
  CO.place(g, 'layer1', { x: 10, y: 20, w: 200, h: 100, turn: 90 });
  g.fields.layer = 'Sun'; CO.act(g, 'composer:add');
  C.ok('a new layer goes on top, picked, with a box that covers the artboard, unturned', gv.layers.map(l => l.id).join() === 'layer2,layer1' && g.pick === 'layer2'
    && JSON.stringify(gv.layers[0].box) === JSON.stringify({ x: 0, y: 0, w: 1200, h: 2600, turn: 0 }), JSON.stringify(gv.layers[0].box));
  F.clear();
  C.ok('Layers.Place keeps a box the circuit takes', CO.place(g, 'layer2', { x: 5, y: 6.5, w: 40, h: 30, turn: -45 }) === true && JSON.stringify(gv.layers[0].box) === JSON.stringify({ x: 5, y: 6.5, w: 40, h: 30, turn: -45 }) && F.records().length === 0, JSON.stringify(F.records()));
  F.clear();
  C.ok('a box out of bounds is its own fail point: the layer keeps its box and the composer says why', CO.place(g, 'layer2', { x: 5, y: 6.5, w: 0, h: 30, turn: 0 }) === F.FAIL && gv.layers[0].box.w === 40
    && /^That box was not kept: /.test(g.note.text) && F.records().some(x => x.context === 'composer:place'));
  C.ok('placing a layer that is not in the view fails', F.context('t', () => CO.place(g, 'nope', B0), () => {}) === F.FAIL);
  const cmp = (a, b) => Object.keys(b).every(k => Math.abs(a[k] - b[k]) < 0.02);
  const f0 = { s: 0.5, ox: 100, oy: 50 }, bx = { x: 0, y: 0, w: 200, h: 100, turn: 0 };
  const B320 = { x: 0, y: 0, w: 320, h: 320, turn: 0 };
  C.ok('the stage shrinks the view to fit, never grows it, and centres it', JSON.stringify(CO.frameOf({ layers: [{ box: B320 }] }, [0, 0, 1000, 1000])) === JSON.stringify({ s: 1, ox: 340, oy: 340 })
    && Math.abs(CO.frameOf({ layers: [{ box: B320 }] }, [0, 0, 200, 600]).s - (200 - 48) / 320) < 1e-9 && CO.frameOf({ layers: [] }, [0, 0, 100, 100]) === null);
  C.ok('1.8.216: with an artboard it frames the whole artboard, layers or none, shrunk to fit', Math.abs(CO.frameOf({ layers: [], board: BD }, [0, 0, 1000, 1000]).s - (1000 - 48) / 2600) < 1e-9
    && JSON.stringify(CO.frameOf({ layers: [{ box: B320 }], board: BD }, [0, 0, 1000, 1000])) === JSON.stringify(CO.frameOf({ layers: [], board: BD }, [0, 0, 1000, 1000])));
  C.ok('the gizmo: inside moves, a corner scales, just outside a corner turns, far away is nothing', JSON.stringify(CO.hitBox(bx, f0, 150, 75)) === '{"part":"move"}'
    && JSON.stringify(CO.hitBox(bx, f0, 200, 100)) === '{"part":"corner","corner":2}' && JSON.stringify(CO.hitBox(bx, f0, 101, 51)) === '{"part":"corner","corner":0}'
    && JSON.stringify(CO.hitBox(bx, f0, 215, 112)) === '{"part":"turn","corner":2}' && CO.hitBox(bx, f0, 400, 400) === null);
  C.ok('move: a drag moves the box by the drag in view space', cmp(CO.moveBox(bx, f0, [0, 0], [10, -5]), { x: 20, y: -10, w: 200, h: 100, turn: 0 }));
  C.ok('scale: the opposite corner stays put; the shape is kept unless free', cmp(CO.scaleBox(bx, f0, 2, [250, 100]), { x: 0, y: 0, w: 300, h: 150, turn: 0 })
    && cmp(CO.scaleBox(bx, f0, 2, [250, 100], true), { x: 0, y: 0, w: 300, h: 100, turn: 0 }) && cmp(CO.scaleBox(bx, f0, 0, [150, 75], true), { x: 100, y: 50, w: 100, h: 50, turn: 0 })
    && CO.scaleBox(bx, f0, 2, [0, 0], true).w === 1);
  C.ok('scale on a turned box keeps its opposite corner where it was', (() => { const t = { x: 0, y: 0, w: 200, h: 100, turn: 90 }, s2 = CO.scaleBox(t, f0, 2, [125, 125], true), s3 = CO.scaleBox(t, f0, 2, [125, 175], true);
    /* corner 2 sits at view (50, 150) and corner 0 at (150, -50); dragging corner 2 down 100 makes the box 100 wider */
    return cmp(s2, t) && cmp(s3, { x: -50, y: 50, w: 300, h: 100, turn: 90 }); })());
  C.ok('turn: the box turns about its centre by the angle swept; Shift snaps to 15 degree steps; it stays above -180 and at most 180',
    cmp(CO.turnBox(bx, f0, [200, 75], [150, 125]), Object.assign({}, bx, { turn: 90 })) && CO.turnBox(bx, f0, [200, 75], [200, 80], true).turn === 0
    && CO.turnBox(Object.assign({}, bx, { turn: 170 }), f0, [200, 75], [150, 125]).turn === -100 && CO.turnBox(bx, f0, [200, 75], [100, 75]).turn === 180);

  /* the stage on screen: grab, drag, drop (1.8.216: a box big enough on the artboard's stage to grab inside its corners) */
  CO.place(g, 'layer2', { x: 600, y: 1200, w: 400, h: 300, turn: -45 });
  const bg9 = it => (it[0] === 'rect' || it[0] === 'rrect') && it[3] > 1.5 && it[4] > 1.5;
  const s9 = await lay(g, 1240);
  const stn = s9.L ? s9.L.nodes.find(n => Array.isArray(n.stage)) : null;
  C.ok('the stage lays out at 1240 beside the Layers panel with no failure, and nothing is drawn behind it', !s9.failed && s9.records.length === 0 && !!stn && !!g.shown && g.shown.frame !== null
    && stn.items.length > 0 && !stn.items.some(bg9), JSON.stringify(s9.records));
  const pk = gv.layers[0].box, fr = g.shown.frame, cx = fr.ox + (pk.x + pk.w / 2) * fr.s, cy = fr.oy + (pk.y + pk.h / 2) * fr.s;
  C.ok('a press on the picked layer grabs it to move; a press off every layer does nothing', CO.grab(g, cx, cy) === true && g.drag.part === 'move' && g.drag.lid === 'layer2');
  CO.drag(g, cx + 10 * fr.s, cy);
  C.ok('while it is dragged the stage shows the new box and the layer keeps its own', g.drag.box.x === 610 && gv.layers[0].box.x === 600, JSON.stringify([g.drag.box, gv.layers[0].box]));
  C.ok('the release places it', CO.drop(g) === true && gv.layers[0].box.x === 610 && g.drag === null);
  CO.grab(g, cx + 10 * fr.s, cy);
  C.ok('a release where it started changes nothing', CO.drop(g) === null && gv.layers[0].box.x === 610);
  CO.grab(g, cx + 10 * fr.s, cy); CO.drag(g, cx + 60 * fr.s, cy); CO.cancel(g);
  C.ok('cancel (Escape, or the browser took the pointer) keeps the box', gv.layers[0].box.x === 610 && g.drag === null);
  const l1 = gv.layers[1].box;
  C.ok('a press on another shown layer picks it', CO.grab(g, g.shown.frame.ox + (l1.x + l1.w / 2) * g.shown.frame.s, g.shown.frame.oy + (l1.y + l1.h / 2) * g.shown.frame.s) === true && g.pick === 'layer1' && (CO.cancel(g), true));
  CO.act(g, 'composer:pick:layer2');
  C.ok('picking from the panel picks; a hidden layer is not drawn, picked or grabbed, and Show brings it back', g.pick === 'layer2' && CO.act(g, 'composer:eye:layer2') !== F.FAIL
    && (await lay(g, 1240), CO.grab(g, cx + 10 * fr.s, cy)) === false && CO.act(g, 'composer:eye:layer2') !== F.FAIL && (await lay(g, 1240), CO.grab(g, cx + 10 * fr.s, cy)) === true && (CO.cancel(g), true));
  for (const w of [390, 760, 1240]) {
    const sl = await lay(g, w);
    C.ok('the layers view with its stage lays out at ' + w + ' with no failure', !sl.failed && sl.records.length === 0 && sl.L.nodes.some(n => Array.isArray(n.stage)) && sl.hits.includes('composer:pick:layer1'), JSON.stringify(sl.records));
  }
  C.ok('the stage and its column draw no background of their own', (() => { const sl = s9.L.nodes.filter(n => n.key && /(^|\/)stagecol$|\/stage$/.test(String(n.key))); if (!sl.length) return false; return sl.every(n => !(n.items || []).some(bg9)); })());

  /* an established view: a new box goes live at once */
  const r5 = CO.start(); CO.act(r5, 'composer:dismiss');
  CO.repo(r5, [{ id: 'home', value: vf('home', 'Home', [['a', 'A']]) }]); r5.view = 'home';
  C.ok('on an established view a new box is sent at once', CO.toPush(r5).length === 0 && CO.place(r5, 'a', { x: 1, y: 2, w: 30, h: 40, turn: 5 }) === true
    && CO.toPush(r5).length === 1 && JSON.stringify(CO.toPush(r5)[0].file.layers[0].box) === JSON.stringify({ x: 1, y: 2, w: 30, h: 40, turn: 5 }));

  /* a layer's live view: one art pack */
  const pack = (pieces) => ({ format: 'exp7-art-pack/1', pack: 'sky', version: 1, pieces });
  const piece = (o) => Object.assign({ component: 'Layer', slot: 'layer.art', pack: 'sky', version: 1, viewBox: [0, 0, 10, 10], fit: 'stretch', supports: { w: [1, 100000], h: [1, 100000] },
    variants: { layer: { idle: [['rect', 0, 0, 10, 10, { token: 'accent' }]] } }, motion: { loop: null, transitions: 'state-table' }, references: ['test'], source: 'sky.svg' }, o || {});
  const JS = i => [{ name: i + '.json', sha256: sha(i + 'json') }];
  const r6 = CO.start(); CO.act(r6, 'composer:dismiss');
  CO.repo(r6, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: B0, depth: 2, art: JS('a') }, { id: 'b', name: 'B', box: B0, depth: 1, art: AR('b') }] } }]); r6.view = 'home';
  const want = CO.artWant(r6);
  C.ok('a layer whose art is one .json pack wants it read from the repo; one with no pack says why', want.length === 1 && want[0].layer === 'a' && want[0].from === 'repo' && want[0].path === 'art/' + sha('ajson') + '.json'
    && r6.art.home.b.why === 'its art has no .json art pack', JSON.stringify(want));
  F.clear();
  C.ok('an art pack with no Layer piece is its own fail point and says why', CO.artTake(r6, want[0], { value: pack([piece({ slot: 'other' })]) }) === F.FAIL && /no Layer \/ layer.art piece/.test(r6.art.home.a.why)
    && F.records().some(x => x.context === 'composer:art:home:a'));
  C.ok('a pack read once is not wanted again, until its source changes', CO.artWant(r6).length === 0);
  delete r6.art.home.a;
  C.ok('a good pack gives the layer its live view, drawn in its box on the stage and in its row', CO.artTake(r6, CO.artWant(r6)[0], { value: pack([piece()]) }) === true && !!r6.art.home.a.piece);
  const s10 = await lay(r6, 760), st10 = s10.L.nodes.find(n => Array.isArray(n.stage));
  C.ok('the stage draws the live view as paths (turned with its box), and the row\'s thumbnail too', !s10.failed && s10.records.length === 0 && st10.items.filter(it => it[0] === 'path').length >= 1
    && s10.L.nodes.some(n => n.vm && n.vm.t === 'thumb' && n.items.some(it => it[0] === 'path')), JSON.stringify(s10.records));
  C.ok('moved(): a rect becomes a path through the transform, a border a stroke, a gradient takes the transform', (() => {
    const M = [0, 1, -1, 0, 10, 20], out = CO.moved([['rect', 0, 0, 2, 1, 1], ['border', 0, 0, 4, 4, 0, 2, 1], ['rect', 0, 0, 1, 1, { gradient: 1, kind: 0, spread: 0, p: [0, 0, 1, 0, 0, 0], stops: [] }]], M, 2);
    return out[0][0] === 'path' && JSON.stringify(out[0][1][0]) === '["M",10,20]' && JSON.stringify(out[0][1][1]) === '["L",10,22]' && out[1][0] === 'stroke' && out[1][3].width === 4
      && JSON.stringify(out[2][2].m) === JSON.stringify(M); })());
  C.ok('a read that failed shows nothing and says why in the layer\'s row', CO.artTake(r6, { view: 'home', layer: 'a', key: 'x' }, { why: 'it could not be read' }) === F.FAIL && r6.art.home.a.why === 'it could not be read'
    && texts((await lay(r6, 760)).L).some(t => /No live view: it could not be read/.test(t)));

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
  C.ok('the layers view says a held view\'s repo version stands', !s8.failed && texts(s8.L).some(t => /^Your atlas repo's version stands/.test(t)) && texts(s8.L).some(t => /^Depth \d+ of \d+\. No brief yet$/.test(t)));
  CO.pass(r3, 'home', 'n', art('run1', 'n'));
  C.ok('a held view is held until every layer has passed its stages again', r3.held.home === true && CO.toPush(r3).length === 0);
  CO.pass(r3, 'home', 'b', art('run1', 'b'));
  C.ok('then it is sent again', !('home' in r3.held) && CO.toPush(r3).length === 1 && names(CO.toPush(r3)[0].file) === 'n,b');
  F.clear();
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
  C.ok('pass() refuses a layer that is not there, and art that is not art', CO.pass(r3, 'home', 'nope', art('run1', 'x')) === F.FAIL && CO.pass(r3, 'nope', 'a', art('run1', 'x')) === F.FAIL
    && CO.pass(r3, 'home', 'n', { run: 'run1', files: [] }) === F.FAIL && CO.pass(r3, 'home', 'n', { run: 'bad run', files: AR('n') }) === F.FAIL);

  /* the art stages (phase 6, 1.8.137) */
  const H = c => c.repeat(64), stg = (c, text, files) => ({ input: H(c), result: { text, files: files || [] } });
  C.ok('the stages are Ash\'s eight, in order, and nothing of a pipeline is in the platform', CO.STAGES.map(g => g.id).join() === 'references,spec,geometry,render,trace,drawing,states,views'
    && CO.STAGES.every(g => g.name.length && g.what.length) && Object.isFrozen(CO.STAGES) && !/\b(tone ?band|shadow level|SolidCraft|Moho)\b/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
  const a1 = CO.start(); CO.act(a1, 'composer:dismiss'); a1.fields.view = 'Home'; CO.act(a1, 'composer:newview'); a1.fields.layer = 'Sky'; CO.act(a1, 'composer:add');
  CO.act(a1, 'composer:open:layer1');
  C.ok('a layer with no brief: every stage is none, and its row says so', [0, 7].every(k => CO.stageState(a1, 'view1', 'layer1', k) === 'none'));
  F.clear(); a1.fields.brief = '   ';
  C.ok('an empty brief fails, and changes nothing but the note', CO.act(a1, 'composer:brief') === F.FAIL && !a1.runs.view1 && /brief/.test(a1.note.text));
  a1.fields.brief = 'x'.repeat(2001);
  C.ok('a brief over 2000 characters fails', CO.act(a1, 'composer:brief') === F.FAIL);
  a1.fields.brief = 'A pale morning sky, soft clouds';
  C.ok('a brief starts run1: eight stages, none done, the agent\'s turn on stage 1, the rest wait', CO.act(a1, 'composer:brief') === true && a1.runs.view1.layer1.id === 'run1'
    && a1.runs.view1.layer1.stages.length === 8 && a1.runs.view1.layer1.stages.every(g => g === null) && CO.stageState(a1, 'view1', 'layer1', 0) === 'agent'
    && CO.stageState(a1, 'view1', 'layer1', 1) === 'later' && a1.fields.brief === '');
  for (const w of [390, 760]) { const g7 = await lay(a1, w);
    C.ok('the layer\'s context view lays out at ' + w + ' with its brief and its eight stages', !g7.failed && g7.records.length === 0 && texts(g7.L).includes('A pale morning sky, soft clouds')
      && CO.STAGES.every((g, k) => texts(g7.L).includes((k + 1) + '. ' + g.name)) && texts(g7.L).filter(t => t === 'Waiting on your agent.').length === 1 && !g7.hits.some(h => /approve/.test(h)), JSON.stringify(g7.records)); }
  F.clear();
  C.ok('no approval before the agent has written the stage', CO.act(a1, 'composer:approve:0') === F.FAIL && /not waiting for your review/.test(a1.note.text));
  /* the agent writes stage 1 into the draft; the composer takes it */
  const d1 = CO.draft(a1, 'view1'); d1.layers[0].run.stages[0] = stg('a', 'Three reference photos', [{ name: 'refs/sky1.png', sha256: H('b') }]);
  C.ok('the draft carries the run: approved null for each stage, asked null', d1.format === 'exp7-view-draft/6' && d1.layers[0].run.approved.every(x => x === null) && d1.layers[0].run.asked === null);
  CO.take(a1, [{ id: 'view1', value: d1 }], []);
  C.ok('what the agent wrote comes in: stage 1 waits for review, stage 2 waits', CO.stageState(a1, 'view1', 'layer1', 0) === 'review' && CO.stageState(a1, 'view1', 'layer1', 1) === 'later');
  const g8 = await lay(a1, 390);
  C.ok('stage 1 shows what was made, with Approve and Ask for changes', !g8.failed && texts(g8.L).includes('Three reference photos') && g8.hits.includes('composer:approve:0') && g8.hits.includes('composer:changes:0')
    && g8.L.nodes.some(n => n.tf === 'ask') && !g8.hits.includes('composer:approve:1'), JSON.stringify(g8.records));
  F.clear(); a1.fields.ask = '';
  C.ok('asking for changes needs words', CO.act(a1, 'composer:changes:0') === F.FAIL);
  a1.fields.ask = 'Warmer light please';
  C.ok('asking for changes: the stage goes back to the agent, and the draft says what was asked', CO.act(a1, 'composer:changes:0') === true && CO.stageState(a1, 'view1', 'layer1', 0) === 'changes'
    && JSON.stringify(CO.draft(a1, 'view1').layers[0].run.asked) === '{"stage":0,"text":"Warmer light please"}');
  const d2 = CO.draft(a1, 'view1'); d2.layers[0].run.stages[0] = stg('c', 'Warmer references'); CO.take(a1, [{ id: 'view1', value: d2 }], []);
  C.ok('a new input from the agent answers the ask: the stage waits for review again', CO.stageState(a1, 'view1', 'layer1', 0) === 'review' && CO.draft(a1, 'view1').layers[0].run.asked === null);
  C.ok('approving stage 1 opens stage 2 for the agent', CO.act(a1, 'composer:approve:0') === true && CO.stageState(a1, 'view1', 'layer1', 0) === 'approved' && CO.stageState(a1, 'view1', 'layer1', 1) === 'agent'
    && CO.draft(a1, 'view1').layers[0].run.approved[0] === H('c'));
  /* a draft cannot approve itself */
  const d3 = CO.draft(a1, 'view1'); d3.layers[0].run.stages[1] = stg('d', 'Spec'); d3.layers[0].run.approved[1] = H('d'); CO.take(a1, [{ id: 'view1', value: d3 }], []);
  C.ok('an approval written into a draft is not taken: only the person\'s click counts', CO.stageState(a1, 'view1', 'layer1', 1) === 'review' && CO.draft(a1, 'view1').layers[0].run.approved[1] === null);
  const d4 = CO.draft(a1, 'view1'); d4.layers[0].run.stages[0] = stg('e', 'Changed after approval'); CO.take(a1, [{ id: 'view1', value: d4 }], []);
  C.ok('an approval is used up: when the agent changes an approved stage, it waits for review again and the later stages wait', CO.stageState(a1, 'view1', 'layer1', 0) === 'review' && CO.stageState(a1, 'view1', 'layer1', 1) === 'later');
  CO.act(a1, 'composer:approve:0');
  for (let k = 1; k < 8; k++) { const d = CO.draft(a1, 'view1'); d.layers[0].run.stages[k] = stg((k + 1).toString(16), 'Stage ' + (k + 1)); CO.take(a1, [{ id: 'view1', value: d }], []);
    if (k < 7) CO.act(a1, 'composer:approve:' + k); }
  C.ok('the last stage is not passed until the person approves it', CO.stageState(a1, 'view1', 'layer1', 7) === 'review' && !(a1.done.view1 && a1.done.view1.layer1));
  CO.repo(a1, []); F.clear();
  C.ok('the Views stage lists the layer\'s art: approving it with none fails and says what art is', CO.act(a1, 'composer:approve:7') === F.FAIL && /1 to 32 files, each \.svg, \.png, \.webp or \.json/.test(a1.note.text) && CO.toPush(a1).length === 0, a1.note.text);
  const put7 = files => { const d = CO.draft(a1, 'view1'); d.layers[0].run.stages[7] = stg('8', 'Stage 8', files); CO.take(a1, [{ id: 'view1', value: d }], []); };
  put7([{ name: 'art/sky.blend', sha256: H('f') }]);
  C.ok('...and with a file that is not art it fails and names the file', CO.act(a1, 'composer:approve:7') === F.FAIL && /art\/sky\.blend is not/.test(a1.note.text), a1.note.text);
  const art7 = [{ name: 'art/sky.svg', sha256: H('f') }, { name: 'art/sky2.png', sha256: H('e') }];
  put7(art7);
  C.ok('approving the last stage passes the layer: the view is established and sent', CO.act(a1, 'composer:approve:7') === true && a1.done.view1.layer1 === true && CO.toPush(a1).length === 1);
  C.ok('approving it releases the Views stage\'s files as the layer\'s art: the view carries them, each read from the run\'s folder', JSON.stringify(CO.toPush(a1)[0].file.layers[0].art) === JSON.stringify(art7)
    && JSON.stringify(a1.released.view1.layer1) === JSON.stringify({ run: 'run1', files: art7 }) && CO.toPush(a1)[0].send.map(x => x.from + ' ' + x.path).join() === art7.map(f => '/art/view1/layer1/run1/' + f.name + ' art/' + f.sha256 + '.' + f.name.split('.').pop()).join());
  const kept = JSON.parse(JSON.stringify(CO.decisions(a1)));
  const a2 = CO.start(); a2.atlas = JSON.parse(JSON.stringify(a1.atlas)); a2.boards = JSON.parse(JSON.stringify(a1.boards)); a2.runs = JSON.parse(JSON.stringify(a1.runs));
  C.ok('the approvals and the release are kept in the browser and read back as they were', kept.format === 'exp7-composer-decisions/3' && CO.restore(a2, kept) === true && CO.approvedTo(a2, 'view1', 'layer1', 7)
    && JSON.stringify(a2.released) === JSON.stringify(a1.released));
  CO.repo(a2, []);
  C.ok('after a reload, a layer whose stages the kept approvals cover has passed again, and its view is sent with its art', CO.toPush(a2).length === 1 && CO.toPush(a2)[0].send.length === 2);
  const a4 = CO.start(); a4.atlas = JSON.parse(JSON.stringify(a1.atlas)); a4.boards = JSON.parse(JSON.stringify(a1.boards)); a4.runs = JSON.parse(JSON.stringify(a1.runs)); CO.restore(a4, kept); CO.repo(a4, []);
  CO.hold(a4, 'view1', vf('view1', 'Home', [['layer1', 'Sky']]));
  C.ok('a held view\'s approvals and releases are used up: its layers go through their stages again', !a4.approved.view1 && !a4.released.view1 && CO.stageState(a4, 'view1', 'layer1', 0) === 'review' && CO.toPush(a4).length === 0);
  const a3 = CO.start(); F.clear();
  C.ok('kept approvals that are not whole count for nothing, and the composer says so', CO.restore(a3, { format: 'exp7-composer-decisions/3', approved: { view1: { layer1: { run: 'run1', brief: 'b', inputs: [H('a')] } } }, asks: {}, released: {}, appApproved: {}, appAsks: {} }) === F.FAIL
    && Object.keys(a3.approved).length === 0 && /approve each stage again/.test(a3.note.text) && CO.restore(a3, null) === F.FAIL);
  C.ok('a kept release that is not whole counts for nothing, and decisions kept before releases (exp7-composer-decisions/1) are not read', CO.restore(a3, Object.assign({}, kept, { released: { view1: { layer1: { run: 'run1', files: [] } } } })) === F.FAIL
    && CO.restore(a3, { format: 'exp7-composer-decisions/1', approved: kept.approved, asks: kept.asks }) === F.FAIL && Object.keys(a3.released).length === 0);
  a1.layer = 'layer1'; a1.view = 'view1'; a1.fields.brief = 'A night sky instead';
  C.ok('a new brief starts run2: every approval is used up and the layer has to pass again', CO.act(a1, 'composer:brief') === true && a1.runs.view1.layer1.id === 'run2'
    && [0, 1].map(k => CO.stageState(a1, 'view1', 'layer1', k)).join() === 'agent,later' && !a1.done.view1.layer1 && !a1.approved.view1.layer1 && a1.released.view1.layer1.run === 'run1');
  C.ok('removing a layer takes its run, approvals and release with it', CO.act(a1, 'composer:remove:layer1') === true && !a1.runs.view1.layer1 && !a1.approved.view1.layer1 && !a1.released.view1.layer1);
  const rb = { id: 'run1', brief: 'b', stages: Array(8).fill(null), approved: Array(8).fill(null), asked: null }, rw = o => Object.assign({}, rb, o);
  const runBads = { 'a key more': rw({ x: 1 }), 'seven stages': rw({ stages: Array(7).fill(null) }), 'an empty brief': rw({ brief: ' ' }), 'a stage with no input': rw({ stages: [{ result: { text: '', files: [] } }].concat(Array(7).fill(null)) }),
    'an input that is not a sha256': rw({ stages: [stg('A', '')].concat(Array(7).fill(null)) }), 'a file outside the run': rw({ stages: [stg('a', '', [{ name: '../x.png', sha256: H('a') }])].concat(Array(7).fill(null)) }),
    'a file with an absolute path': rw({ stages: [stg('a', '', [{ name: '/x.png', sha256: H('a') }])].concat(Array(7).fill(null)) }), '33 files': rw({ stages: [stg('a', '', Array.from({ length: 33 }, (_, i) => ({ name: 'f' + i, sha256: H('a') })))].concat(Array(7).fill(null)) }),
    'a text of 2001': rw({ stages: [stg('a', 'x'.repeat(2001))].concat(Array(7).fill(null)) }) };
  for (const [what, r] of Object.entries(runBads)) C.ok('a run with ' + what + ' fails', F.context('t', () => CO.fromRun(r), () => {}) === F.FAIL);
  const dl = { format: 'exp7-view-draft/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 2, run: rw({ id: 'bad id!' }) }, { id: 'sea', name: 'Sea', box: B0, depth: 1 }] };
  C.ok('a draft whose run is broken is left out whole', F.context('t', () => CO.fromDraft('home', dl), () => {}) === F.FAIL);
  /* 1.8.158 (Matthew 2026-12-05, stage 1 kept saying "waiting on your agent"): an agent wrote stage 1 as { input: { brief }, result:
     { files: ['references.md'], summary } }. The draft fails, and the view it held leaves with it, so what shows is what the file
     holds, the same before and after a reload, and the old view is never written back over the agent's file. */
  const lv = CO.start(); CO.act(lv, 'composer:dismiss'); F.clear();
  const ld = run => ({ format: 'exp7-view-draft/6', id: 'view1', name: 'New View', board: BD, layers: [{ id: 'layer1', name: 'Layer 1', box: B0, depth: 1, run }] });
  CO.take(lv, [{ id: 'view1', value: ld(rb) }], []); lv.view = 'view1'; CO.act(lv, 'composer:open:layer1');
  const agentWrote = rw({ stages: [{ input: { brief: 'b' }, result: { files: ['references.md'], summary: 'Made up.' } }].concat(Array(7).fill(null)) });
  const lo = CO.take(lv, [{ id: 'view1', value: ld(agentWrote) }], []);
  C.ok('a draft that fails takes the view it held away with it, and the composer says why', lo.left.length === 1 && !('view1' in lv.atlas.views) && !('view1' in lv.runs)
    && lv.view === null && lv.layer === null && lv.route === 'layers' && /view1\.json \(stage 1's input is a sha256\)/.test(lv.note.text) && F.records().some(x => x.context === 'composer:draft:view1'));
  lv.fields.view = 'Another'; CO.act(lv, 'composer:newview');
  C.ok('a new view never takes the id of a draft that was left out', !('view1' in lv.atlas.views) && Object.keys(lv.atlas.views).join() === 'view2' && CO.draft(lv, 'view2').id === 'view2');
  const fixed = rw({ stages: [stg('a', 'References from the brief alone.', [{ name: 'references.md', sha256: H('b') }])].concat(Array(7).fill(null)) });
  CO.take(lv, [{ id: 'view1', value: ld(fixed) }], []);
  C.ok('once the file is right again its view comes back, with the stage waiting for the person', 'view1' in lv.atlas.views && !!lv.left && !('view1' in lv.left) && CO.stageState(lv, 'view1', 'layer1', 0) === 'review');
  CO.take(lv, [{ id: 'view1', value: ld(agentWrote) }], []); CO.take(lv, [], ['view1']);
  C.ok('a left-out draft whose file is gone frees its id', !!lv.left && !('view1' in lv.left));
  C.ok('a repo view never carries a run', CO.fromRepo('home', { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1, run: rb }] }) === F.FAIL
    && CO.fromRepo('home', { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1, art: AR('sky'), run: rb }] }) === F.FAIL);
  C.ok('the prompt tells the agent the stages, the draft shape and that only the person approves', /exp7-view-draft\/6/.test(CO.steps()) && CO.STAGES.every(g => CO.steps().includes(g.name)) && /Never\s+write approved or asked yourself/.test(CO.steps().replace(/\s+/g, ' ')));
  C.ok('the prompt tells the agent where a run\'s files go and what the layer\'s art is', CO.steps().includes('~/Exp7/drafts/art/VIEW/LAYER/RUN') && /Views stage's files are the layer's art: 1 to 32 files, each \.svg, \.png, \.webp, \.json, at most/.test(CO.steps()));

  /* composer 6 (1.8.161, Matthew 2026-12-05: "I should be able to remove views, there needs to be a positioning grid too, and a
     way on the layer to enter in it's x, y. Make layers on the same depth"): several layers share a depth side by side and
     never overlap there; Join above; removing a view; x and y; the positioning grid */
  const BA = { x: 0, y: 0, w: 100, h: 100, turn: 0 }, BB = { x: 200, y: 0, w: 100, h: 100, turn: 0 }, BC = { x: 400, y: 0, w: 100, h: 100, turn: 0 };
  const d6 = CO.start(); CO.act(d6, 'composer:dismiss'); d6.fields.view = 'Depths'; CO.act(d6, 'composer:newview');
  for (const n of ['A', 'B', 'C']) { d6.fields.layer = n; CO.act(d6, 'composer:add'); }
  CO.place(d6, 'layer1', BA); CO.place(d6, 'layer2', BB); CO.place(d6, 'layer3', BC);
  const dv = () => d6.atlas.views.view1, ds = () => dv().layers.map(l => l.id + '@' + l.depth).join(), boxOf = id => dv().layers.find(l => l.id === id).box;
  C.ok('each new layer goes on top on a depth of its own: the depths are 1 to K from the bottom, the highest first', ds() === 'layer3@3,layer2@2,layer1@1', ds());
  F.clear();
  C.ok('Join above puts a layer on the depth above, beside the layer there, and the depths close up', CO.act(d6, 'composer:join:layer2') === true && ds() === 'layer3@2,layer2@2,layer1@1' && d6.note === null && F.records().length === 0, ds());
  const s61 = await lay(d6, 760);
  C.ok('each row says its depth and who shares it; a layer sharing the top depth can go Up; nothing joins above the top depth', !s61.failed && s61.records.length === 0
    && texts(s61.L).includes('Depth 2 of 2, beside C. No brief yet') && texts(s61.L).includes('Depth 2 of 2, beside B. No brief yet') && texts(s61.L).includes('Depth 1 of 2. No brief yet')
    && s61.hits.includes('composer:up:layer2') && s61.hits.includes('composer:up:layer3') && !s61.hits.includes('composer:join:layer2') && s61.hits.includes('composer:join:layer1') && !s61.hits.includes('composer:down:layer1'), JSON.stringify(s61.records));
  C.ok('Up takes a layer off a shared depth to a depth of its own just above', CO.act(d6, 'composer:up:layer2') === true && ds() === 'layer2@3,layer3@2,layer1@1', ds());
  C.ok('Down on a layer alone goes past the depth below to one of its own', CO.act(d6, 'composer:down:layer2') === true && ds() === 'layer3@3,layer2@2,layer1@1', ds());
  CO.act(d6, 'composer:join:layer2');
  C.ok('Down takes a layer off a shared depth to a depth of its own just below', CO.act(d6, 'composer:down:layer2') === true && ds() === 'layer3@3,layer2@2,layer1@1', ds());
  CO.act(d6, 'composer:join:layer2'); F.clear();
  C.ok('a box that would overlap a layer on its depth is refused, and says which', CO.place(d6, 'layer2', BC) === F.FAIL && JSON.stringify(boxOf('layer2')) === JSON.stringify(BB)
    && d6.note.text === 'That box was not kept: it would overlap C, which is on that depth.', d6.note.text);
  C.ok('touching is not overlapping', CO.place(d6, 'layer2', Object.assign({}, BB, { x: 300 })) === true && boxOf('layer2').x === 300);
  C.ok('...but turned, its corners would reach into C, so that is refused', CO.place(d6, 'layer2', Object.assign({}, BB, { x: 300, turn: 45 })) === F.FAIL && boxOf('layer2').turn === 0);
  C.ok('a layer on another depth may cover it', CO.place(d6, 'layer1', Object.assign({}, BA, { x: 250 })) === true);
  F.clear();
  C.ok('Join above is refused when the layer would overlap one there, and nothing moves', CO.act(d6, 'composer:join:layer1') === F.FAIL && ds() === 'layer3@2,layer2@2,layer1@1'
    && d6.note.text === 'That layer did not join the depth above: it would overlap B, which is on that depth.', d6.note.text);
  C.ok('Join on the top depth fails alone: there is no depth above it', CO.act(d6, 'composer:join:layer3') === F.FAIL && ds() === 'layer3@2,layer2@2,layer1@1'
    && d6.note.text === 'That layer did not join the depth above: there is no depth above it.', d6.note.text);
  C.ok('a draft keeps who shares a depth, and reads back as the same view', JSON.stringify(attempt(W, 'r', () => CO.fromDraft('view1', CO.draft(d6, 'view1'))).value.layers) === JSON.stringify(dv().layers));
  /* x and y */
  CO.act(d6, 'composer:pick:layer1');
  C.ok('picking a layer fills x and y with where it is', d6.fields.x === '250' && d6.fields.y === '0');
  d6.fields.x = ' 12.5 '; d6.fields.y = '-40';
  C.ok('x and y typed for the picked layer move it there, its size and turn kept', CO.act(d6, 'composer:xy') === true && JSON.stringify(boxOf('layer1')) === JSON.stringify({ x: 12.5, y: -40, w: 100, h: 100, turn: 0 }) && d6.note === null);
  F.clear(); d6.fields.x = 'ten';
  C.ok('an x or y that is not a number is refused and the layer stays', CO.act(d6, 'composer:xy') === F.FAIL && boxOf('layer1').x === 12.5 && d6.note.text === 'That layer did not move: x and y are numbers, like 120 or -40.5.', d6.note.text);
  d6.fields.x = '100001';
  C.ok('...and so is a place out of bounds', CO.act(d6, 'composer:xy') === F.FAIL && boxOf('layer1').x === 12.5 && /within 100000 either way/.test(d6.note.text), d6.note.text);
  CO.act(d6, 'composer:pick:layer2'); d6.fields.x = '400'; d6.fields.y = '0';
  C.ok('...and so is a place where it would overlap a layer on its depth', CO.act(d6, 'composer:xy') === F.FAIL && boxOf('layer2').x === 300 && /overlap C/.test(d6.note.text), d6.note.text);
  const s62 = await lay(d6, 390);
  C.ok('the picked layer shows X and Y fields and Move', !s62.failed && s62.records.length === 0 && s62.L.nodes.some(n => n.tf === 'x') && s62.L.nodes.some(n => n.tf === 'y') && s62.hits.includes('composer:xy'), JSON.stringify(s62.records));
  d6.pick = null;
  C.ok('with no layer picked there is nothing to move, and no X and Y', !(await lay(d6, 390)).L.nodes.some(n => n.tf === 'x') && CO.act(d6, 'composer:xy') === F.FAIL);
  /* the positioning grid: 1.8.216, the artboard's columns and square rows */
  F.clear();
  const stageOf = async w => { const s = await lay(d6, w); return { s, items: s.L.nodes.find(n => Array.isArray(n.stage)).items }; };
  const off = await stageOf(760);
  C.ok('Show grid shows the artboard\'s grid, and the layers view says what it does', CO.act(d6, 'composer:grid') === true && d6.grid === true);
  const on = await stageOf(760);
  C.ok('the grid draws lines across the artboard, its own fail point, with no failure', !on.s.failed && on.s.records.length === 0 && on.items.length > off.items.length + 4 && on.s.hits.includes('composer:nogrid') && !on.s.hits.includes('composer:grid')
    && texts(on.s.L).includes('The artboard\'s grid: moving puts a layer\'s corner on a line, and scaling keeps whole columns and rows.'), JSON.stringify(on.s.records));
  const gf = d6.shown.frame;
  C.ok('snap puts a value on the nearest step', CO.snap(13, 10) === 10 && CO.snap(-16, 10) === -20 && CO.snap(7.4, 2.5) === 7.5);
  C.ok('with a grid a move puts the corner on it, and a scale keeps whole steps, at least one', cmp(CO.moveBox(bx, f0, [0, 0], [3, 1], 8), { x: 8, y: 0, w: 200, h: 100, turn: 0 })
    && (s => s.w === 320 && s.h === 128)(CO.scaleBox(bx, f0, 2, [250, 100], true, 64)) && (s => s.w === 64 && s.h === 64)(CO.scaleBox(bx, f0, 2, [0, 0], true, 64)));
  CO.act(d6, 'composer:pick:layer1'); const gb = boxOf('layer1'), gx = gf.ox + (gb.x + gb.w / 2) * gf.s, gy = gf.oy + (gb.y + gb.h / 2) * gf.s;
  CO.grab(d6, gx, gy); CO.drag(d6, gx + 130 * gf.s, gy + 2 * gf.s);
  const want6 = { x: CO.snap(gb.x + 130, 100), y: CO.snap(gb.y + 2, 100) };
  C.ok('a drag on the stage moves by whole columns and rows (' + CO.BOARD.across / CO.BOARD.columns + ' units) while the grid shows', Math.abs(d6.drag.box.x - want6.x) < 1e-6 && Math.abs(d6.drag.box.y - want6.y) < 1e-6 && CO.drop(d6) === true && boxOf('layer1').x === want6.x && d6.fields.x === String(want6.x), JSON.stringify([gb, d6.fields.x]));
  const gb2 = boxOf('layer1');
  C.ok('Hide grid hides it, and drags move freely again', CO.act(d6, 'composer:nogrid') === true && d6.grid === false && (h => h.hits.includes('composer:grid') && !h.hits.includes('composer:nogrid'))((await stageOf(760)).s)
    && (ff => (CO.grab(d6, ff.ox + (gb2.x + gb2.w / 2) * ff.s, ff.oy + (gb2.y + gb2.h / 2) * ff.s), CO.drag(d6, ff.ox + (gb2.x + gb2.w / 2 + 14) * ff.s, ff.oy + (gb2.y + gb2.h / 2) * ff.s), d6.drag.part === 'move' && Math.abs(d6.drag.box.x - (gb2.x + 14)) < 0.02))(d6.shown.frame) && (CO.cancel(d6), true), JSON.stringify([gb2, d6.drag]));
  /* removing a view */
  F.clear();
  C.ok('Remove it needs Remove view first: the view stays', CO.act(d6, 'composer:removeview:view1') === F.FAIL && 'view1' in d6.atlas.views && d6.note.text === 'That view was not removed: press Remove view first.', d6.note.text);
  C.ok('Remove view asks again', CO.act(d6, 'composer:dropview:view1') === true && d6.dropping === 'view1');
  const s63 = await lay(d6, 390);
  C.ok('...saying what goes, with Remove it and Keep it', !s63.failed && texts(s63.L).includes('Remove Depths and its 3 layers? Its draft on this computer and its file in your atlas repo are deleted.')
    && s63.hits.includes('composer:removeview:view1') && s63.hits.includes('composer:keepview') && !s63.hits.includes('composer:dropview:view1'), JSON.stringify(s63.records));
  C.ok('Keep it keeps the view', CO.act(d6, 'composer:keepview') === true && d6.dropping === null && 'view1' in d6.atlas.views);
  const kept6 = CO.draft(d6, 'view1'); CO.act(d6, 'composer:eye:layer1'); CO.act(d6, 'composer:dropview:view1');
  C.ok('Remove it removes the view and what was kept for it, and marks it removed', CO.act(d6, 'composer:removeview:view1') === true && !('view1' in d6.atlas.views) && d6.view === null && d6.pick === null
    && d6.removed.view1 === true && d6.dropping === null, JSON.stringify([d6.view, d6.pick, d6.removed, d6.dropping]));
  CO.take(d6, [{ id: 'view1', value: kept6 }], []);
  C.ok('a removed view\'s draft is not taken back while the composer is open', !('view1' in d6.atlas.views));
  CO.repo(d6, [{ id: 'view1', value: vf('view1', 'Depths', [['a', 'A']]) }]);
  C.ok('...nor its repo file', !('view1' in d6.atlas.views) && !('view1' in d6.repo.views));
  d6.fields.view = 'Next'; CO.act(d6, 'composer:newview');
  C.ok('a new view never takes a removed view\'s id', Object.keys(d6.atlas.views).join() === 'view2');
  const e6 = CO.start(); CO.act(e6, 'composer:dismiss'); CO.repo(e6, [{ id: 'home', value: vf('home', 'Home', [['a', 'A']]) }]); e6.view = 'home';
  CO.act(e6, 'composer:dropview:home');
  C.ok('removing an established view sends nothing more for it', CO.act(e6, 'composer:removeview:home') === true && CO.toPush(e6).length === 0 && e6.removed.home === true);
  /* merge keeps who shares a depth */
  const mb = { name: 'Home', layers: [{ id: 'a', name: 'A', box: BA, depth: 3 }, { id: 'b', name: 'B', box: BB, depth: 2 }, { id: 'c', name: 'C', box: BC, depth: 1 }] };
  const Dp = (...d) => ({ name: 'Home', layers: mb.layers.map((l, i) => Object.assign({}, l, { depth: d[i] })) });
  const md = (local, remote) => { const m = attempt(W, 'm', () => CO.merge(mb, local, remote, [])).value; return m && m !== F.FAIL ? m.layers.map(l => l.id + '@' + l.depth).join() : m; };
  C.ok('merge: the repo put two layers on one depth and this computer did not: they share it', md(mb, Dp(2, 2, 1)) === 'a@2,b@2,c@1', md(mb, Dp(2, 2, 1)));
  C.ok('merge: this computer put them on one depth and the repo did not: this computer\'s is kept', md(Dp(2, 1, 1), mb) === 'a@2,b@1,c@1');
  C.ok('merge: both changed who shares a depth: this computer\'s is kept', md(Dp(2, 1, 1), Dp(2, 2, 1)) === 'a@2,b@1,c@1');
  const lo6 = Dp(3, 2, 1); lo6.layers[1] = Object.assign({}, lo6.layers[1], { box: BA });
  F.clear();
  C.ok('merge: two layers that would overlap on one depth fail', CO.merge(mb, lo6, Dp(2, 2, 1), []) === F.FAIL && F.records().some(f => /a and b share depth 2 and overlap/.test(f.detail)), JSON.stringify(F.records()));
  const pt = CO.steps().replace(/\s+/g, ' ');
  C.ok('the prompt tells the agent about depths, layers side by side with no overlap, and never to write a removed view again', /depth is where the layer is in the stack, a whole number, 1 at the bottom/.test(pt)
    && /Layers can share a depth, side by side: layers on one depth never overlap/.test(pt) && /When the person removes a view, the composer deletes its draft: never write it again/.test(pt));

  /* the stage frames the artboard (1.8.216; it was 1.8.162's kept window, Matthew 2026-12-05: "moving the layer with the mouse
     is possible but it jumps back to center after the translation"): the artboard does not move, so a dropped layer stays where
     it was let go; a layer placed past it is taken in too; the artboard's grid lines run edge to edge of it */
  const d7 = CO.start(); CO.act(d7, 'composer:dismiss'); d7.fields.view = 'Still'; CO.act(d7, 'composer:newview');
  for (const n of ['A', 'B']) { d7.fields.layer = n; CO.act(d7, 'composer:add'); }
  CO.place(d7, 'layer1', { x: 0, y: 0, w: 100, h: 100, turn: 0 }); CO.place(d7, 'layer2', { x: 400, y: 300, w: 100, h: 100, turn: 0 });
  const v7 = () => CO.boarded(d7, 'view1'), box7 = id => v7().layers.find(l => l.id === id).box, sj = o => JSON.stringify(o);
  await lay(d7, 760); const f71 = d7.shown.frame, r71 = d7.shown.rect;
  C.ok('the stage frames the artboard whole, shrunk to fit and centred, whatever the layers', sj(f71) === sj(CO.frameOf(v7(), r71)) && sj(CO.extent(v7())) === sj([0, 0, 1200, 2600]), sj([f71, r71]));
  C.ok('...its height is the artboard\'s for its width, with the stage\'s margin', Math.abs(CO.aspect(d7, v7()) - (2600 + 48) / (1200 + 48)) < 1e-9);
  CO.act(d7, 'composer:pick:layer1'); const ax = f71.ox + 50 * f71.s, ay = f71.oy + 50 * f71.s;
  CO.grab(d7, ax, ay); CO.drag(d7, ax + 150 * f71.s, ay + 120 * f71.s);
  C.ok('a drag moves the layer', CO.drop(d7) === true && Math.abs(box7('layer1').x - 150) < 0.02 && Math.abs(box7('layer1').y - 120) < 0.02, sj(box7('layer1')));
  const s72 = await lay(d7, 760);
  C.ok('after the drop the stage keeps its frame, so the layer stays where it was let go', !s72.failed && s72.records.length === 0 && sj(d7.shown.frame) === sj(f71), sj([d7.shown.frame, f71]));
  CO.place(d7, 'layer1', { x: 3000, y: 0, w: 100, h: 100, turn: 0 }); await lay(d7, 760);
  const f74 = d7.shown.frame, in74 = p => p[0] >= d7.shown.rect[0] - 1e-6 && p[1] >= d7.shown.rect[1] - 1e-6 && p[0] <= d7.shown.rect[0] + d7.shown.rect[2] + 1e-6 && p[1] <= d7.shown.rect[1] + d7.shown.rect[3] + 1e-6, at74 = (x, y) => [f74.ox + x * f74.s, f74.oy + y * f74.s];
  C.ok('a layer placed past the artboard is taken in too: the artboard and the layer both show whole', [at74(0, 0), at74(1200, 2600), at74(3100, 100)].every(in74) && sj(CO.extent(v7())) === sj([0, 0, 3100, 2600]), sj([f74, d7.shown.rect]));
  CO.place(d7, 'layer1', { x: 150, y: 120, w: 100, h: 100, turn: 0 });
  /* the artboard's lines, caught as they are fitted */
  const ART7 = W.Exp7Art, gridAt = (b, f, rect, all) => { const got = []; W.Exp7Art = Object.assign({}, ART7, { art: () => 'p', fitArt: (S, p, part, state, r) => { got.push(r); return []; } });
    const out = CO.gridItems(b, f, rect, {}, all); W.Exp7Art = ART7; return out === F.FAIL ? null : got; };
  const g7 = gridAt(CO.BOARD.first, { s: 0.25, ox: 10, oy: 20 }, [0, 0, 400, 700], true), vs7 = g7.filter(r => r[2] === 1), hs7 = g7.filter(r => r[3] === 1);
  C.ok('the grid has a line at each of the 12 columns and each square row of a phone portrait artboard (26 rows), edge to edge of it', vs7.length === 13 && hs7.length === 27
    && vs7.every(r => Math.abs(r[1] - 19.5) < 1e-9 && Math.abs(r[3] - (2600 * 0.25 + 1)) < 1e-9) && hs7.every(r => Math.abs(r[0] - 9.5) < 1e-9 && Math.abs(r[2] - (1200 * 0.25 + 1)) < 1e-9), sj([vs7.length, hs7.length]));
  const e7 = gridAt(CO.BOARD.first, { s: 0.25, ox: 10, oy: 20 }, [0, 0, 400, 700], false);
  C.ok('with the grid hidden only the artboard\'s edges are drawn', e7.length === 4);
  const t7 = gridAt(CO.BOARD.first, { s: 0.02, ox: 0, oy: 0 }, [0, 0, 400, 700], true);
  C.ok('the lines are never closer than ' + CO.GRID.gap + ' screen pixels: on a small artboard every few', t7.filter(r => r[2] === 1).map(r => r[0]).sort((a, b) => a - b).every((x, i, a) => i === 0 || i === a.length - 1 || x - a[i - 1] >= CO.GRID.gap - 1e-9) && t7.length < 40, sj(t7.length));

  /* Move moves the layer and the stage stays put (1.8.163, Matthew 2026-12-05: "I think the move button moves the grid not the
     layer", "it should move the layer"); 1.8.216: the stage frames the artboard, which stays put */
  { const d8 = CO.start(); CO.act(d8, 'composer:dismiss'); d8.fields.view = 'Move'; CO.act(d8, 'composer:newview'); d8.view = 'view1'; d8.fields.layer = 'Hill'; CO.act(d8, 'composer:add');
    const v8 = () => CO.boarded(d8, 'view1'), b8 = () => v8().layers[0].box, scr = (f, p) => [f.ox + p[0] * f.s, f.oy + p[1] * f.s];
    C.ok('a new layer covers the artboard', JSON.stringify(b8()) === JSON.stringify({ x: 0, y: 0, w: 1200, h: 2600, turn: 0 }), JSON.stringify(b8()));
    CO.place(d8, 'layer1', { x: 100, y: 100, w: 400, h: 400, turn: 0 });
    await lay(d8, 760); CO.act(d8, 'composer:pick:layer1'); const f80 = d8.shown.frame;
    d8.fields.x = '110'; d8.fields.y = '108'; const m1 = CO.act(d8, 'composer:xy'); await lay(d8, 760);
    C.ok('a Move on the artboard moves the layer on screen and nothing else: the stage frame stays put', m1 !== F.FAIL && sj(d8.shown.frame) === sj(f80) && b8().x === 110 && b8().y === 108, sj([f80, d8.shown.frame, b8()]));
    d8.fields.x = '2000'; d8.fields.y = '900'; const m2 = CO.act(d8, 'composer:xy'); const s82 = await lay(d8, 760), f82 = d8.shown.frame, l82 = scr(f82, [2000, 900]), o82 = scr(f82, [0, 0]);
    C.ok('a Move past the artboard moves the layer there: the artboard\'s corner stays on the stage, and the layer shows whole right of it', m2 !== F.FAIL && !s82.failed && s82.records.length === 0 && b8().x === 2000 && b8().y === 900
      && o82[0] >= d8.shown.rect[0] - 1e-6 && o82[1] >= d8.shown.rect[1] - 1e-6 && l82[0] > o82[0] && l82[1] > o82[1]
      && l82[0] + b8().w * f82.s <= d8.shown.rect[0] + d8.shown.rect[2] + 1e-6 && l82[1] + b8().h * f82.s <= d8.shown.rect[1] + d8.shown.rect[3] + 1e-6, sj([f82, d8.shown.rect])); }

  /* a drag on the stage never scrolls the page (1.8.163, Matthew 2026-12-05: "When I drag vertically the scroll jumps then resets the
     position", "just moving horizontally it scrolls vertically"): the stage is a drag node with no act, so on a real scene a press
     on it and a move past the drag threshold, either way, leave the page's scroll group where it was */
  { const s8 = await lay(d7, 760), st8 = s8.L.nodes.find(n => Array.isArray(n.stage)), NF = W.JRender.NF, JV = W.JRViews;
    C.ok('the stage is a drag node: its hit is the stage, and it has no act of its own', !!st8 && (st8.flags & NF.HIT) !== 0 && (st8.flags & NF.DRAG) !== 0 && sj(st8.hit) === sj(st8.stage) && !(st8.vm && st8.vm.act),
      sj(st8 && [st8.flags, st8.hit, st8.stage]));
    const core = await JV.core(), vh = Math.round(st8.stage[1] + st8.stage[3] + 80), sc = core.createScene(s8.L.W, vh, 1); sc.load(JV.fullDL(s8.L, s8.L.W, vh)); sc.dragThreshold(4);
    const px = st8.stage[0] + st8.stage[2] / 2, py = st8.stage[1] + st8.stage[3] / 2, drags = [[0, -90], [0, 70], [120, 0], [-120, 3], [80, -60]];
    const scrolls = drags.map(([dx, dy]) => { sc.scroll(JV.GID, 0, 0); sc.pointer(1, px, py, 1); for (let k = 1; k <= 6; k++) sc.pointer(0, px + dx * k / 6, py + dy * k / 6, 1); sc.pointer(2, px + dx, py + dy, 0); return sc.scrollPos(JV.GID); });
    C.ok('the page can scroll (its content is taller than the scene), and a drag on the stage, up, down, across or diagonal, never scrolls it', s8.L.H > vh && scrolls.every(p => p[0] === 0 && p[1] === 0), sj([s8.L.H, vh, scrolls]));
    const oy = st8.stage[1] + st8.stage[3] + 40; sc.scroll(JV.GID, 0, 0); sc.pointer(1, px, oy, 1); for (let k = 1; k <= 6; k++) sc.pointer(0, px, oy - 5 * k, 1); sc.pointer(2, px, oy - 30, 0);
    C.ok('...while a drag below the stage still scrolls the page', sc.scrollPos(JV.GID)[1] > 0, sj(sc.scrollPos(JV.GID))); }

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
  const sa = CO.start(); CO.act(sa, 'composer:dismiss'); sa.fields.view = 'Draft'; CO.act(sa, 'composer:newview');
  const homeFile = () => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: B0, depth: 2, art: JS('a') }, { id: 'b', name: 'B', box: Object.assign({}, B0, { x: 40 }), depth: 1, art: AR('b') }] });
  CO.repo(sa, [{ id: 'home', value: homeFile() }]);
  const sl1 = await lay(sa, 390);
  C.ok('a view not in the atlas repo has no Save as app', !sl1.failed && !sl1.hits.includes('composer:app'));
  F.clear(); sa.fields.app = 'Mine';
  C.ok('saving it anyway says it becomes an app once it is in the atlas repo', CO.app(sa, []) === F.FAIL && /once it is in your atlas repo/.test(sa.note.text));
  sa.view = 'home'; sa.note = null;
  const sl2 = await lay(sa, 390);
  C.ok('a view in the atlas repo has Save as app, with a field for its name', !sl2.failed && sl2.records.length === 0 && sl2.hits.includes('composer:app') && sl2.L.nodes.some(n => n.tf === 'app'), JSON.stringify(sl2.records));
  sa.fields.app = '  ';
  C.ok('an app needs a name of 1 to 60 characters', CO.app(sa, []) === F.FAIL && /a name of 1 to 60 characters/.test(sa.note.text));
  sa.fields.app = 'My scene'; F.clear();
  const sv1 = CO.app(sa, ['app1', 'composer', 'budget']);
  C.ok('Save as app makes the record: the next free appN, its name, the running language, no parts, uses or circuit, and the view it shows',
    sv1 !== F.FAIL && sv1.id === 'app2' && JSON.stringify(sv1.file) === JSON.stringify({ format: 'exp7-app/3', id: 'app2', name: 'My scene', language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null }) && sa.note === null, JSON.stringify(sv1));
  const gl = A.load({ builtIn: JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps, atlas: A.fromFiles([{ name: 'app2.json', value: JSON.parse(JSON.stringify(sv1.file)), why: null }]) });
  C.ok('the saved app loads beside the built-ins with no failure, as the person\'s, showing its view', gl !== F.FAIL && gl.apps.app2.builtIn === false && gl.apps.app2.views.join() === 'home' && F.records().length === 0, JSON.stringify(F.records()));

  /* a copy or an instance of a built-in (1.8.167, Matthew 2026-12-06: "make it so that the platform apps can be opened and edited
   * in the composer app, then saved as a new user app"; a copy has the built-in's data, an instance its own, "Copy my entries") */
  { const BA = JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps, bud = BA.find(x => x.id === 'budget'), comp = BA.find(x => x.id === 'composer');
  /* 1.8.187 (Matthew 2026-12-14: "pause on the old apps and only keep the composer itself"): Budget is paused, so the composer
   * offers no built-in, shows no Built-in apps, and makes no copy or instance. The records a copy or an instance made before
   * still load as they did (Exp7AtlasApps is unchanged); the shell lists and opens none of them while Budget is paused. */
  C.ok('the composer offers no built-in to make an app from while the built-in apps are paused', Array.isArray(CO.BASES) && CO.BASES.length === 0 && Object.isFrozen(CO.BASES));
  for (const w of [390, 1240]) { const bl = await lay(sa, w);
    C.ok('Built-in apps is not shown at ' + w + ': no name field for it and no Make a copy or Make an instance', !bl.failed && bl.records.length === 0 && !bl.hits.some(h => /^composer:base:/.test(h))
      && !bl.L.nodes.some(n => n.tf === 'base') && !texts(bl.L).includes('Built-in apps'), JSON.stringify(bl.records)); }
  { const sb = CO.start(); CO.act(sb, 'composer:dismiss'); const bl = await lay(sb, 390);
    C.ok('...and with no view yet', !bl.failed && bl.records.length === 0 && !bl.hits.some(h => /^composer:base:/.test(h)) && !texts(bl.L).includes('Built-in apps'), JSON.stringify(bl.records)); }
  sa.fields.base = 'Budget two'; sa.note = null; F.clear();
  C.ok('a copy or an instance of Budget is not made: it fails, recorded, and the note says the built-in apps are paused', CO.fromBase(sa, bud, 'copy', []) === F.FAIL && CO.fromBase(sa, bud, 'instance', []) === F.FAIL
    && /That app was not made: the composer offers no built-in app to make an app from while the built-in apps are paused/.test(sa.note.text) && F.records().some(r => r.context === 'composer:base'), sa.note && sa.note.text);
  sa.fields.base = ''; sa.note = null;
  const cp = { file: { format: 'exp7-app/3', id: 'app3', name: 'Budget two', language: L.version(), owns: [], using: [], uses: [], views: [], circuit: '', base: { app: 'budget', as: 'copy' } } };
  const ins = { id: 'app4', file: { format: 'exp7-app/3', id: 'app4', name: 'Budget three', language: L.version(), owns: bud.owns.slice(), using: [], uses: [], views: [], circuit: bud.circuit, base: { app: 'budget', as: 'instance' } } };
  F.clear();
  const gb = A.load({ builtIn: BA, atlas: A.fromFiles([{ name: 'app3.json', value: JSON.parse(JSON.stringify(cp.file)), why: null }, { name: 'app4.json', value: JSON.parse(JSON.stringify(ins.file)), why: null }]) });
  C.ok('both load beside the built-ins with no failure; the instance owns its own atlas\'s parts, and Budget still owns the shared atlas\'s',
    gb !== F.FAIL && F.records().length === 0 && gb.apps.app3.base.as === 'copy' && gb.apps.app4.base.as === 'instance' && gb.apps.app4.owns.join() === bud.owns.join()
    && gb.apps.app4.circuit.owns.join() === bud.owns.join() && bud.owns.every(p => gb.owners[p] === 'budget') && gb.apps.budget.base === null, JSON.stringify(F.records()));
  F.clear();
  const bb = (id, more) => Object.assign(JSON.parse(JSON.stringify(cp.file)), { id }, more);
  const gx = A.load({ builtIn: BA.concat([Object.assign({}, bb('made'), { name: 'Made' })]), atlas: [bb('nope', { base: { app: 'nothere', as: 'copy' } }), bb('clone', { base: { app: 'budget', as: 'clone' } }),
    bb('extra', { base: { app: 'budget', as: 'copy', more: 1 } }), bb('busy', { circuit: 'A()<computes>:int = 1\n' }), bb('owner', { owns: ['items'] }), bb('shows', { views: ['home'] }), bb('self', { base: { app: 'self', as: 'copy' } }),
    bb('fromapp', { base: { app: 'app1', as: 'instance' } }), bb('ok1')] });
  const xc = F.records().map(r => r.context + ':' + r.detail);
  C.ok('a base must be a built-in that loaded, as copy or instance, exactly { app, as }; a copy owns, uses and runs nothing of its own; neither shows views; a built-in has none; each fails alone',
    gx !== F.FAIL && Object.keys(gx.apps).filter(id => !gx.apps[id].builtIn).join() === 'ok1' && !gx.apps.made
    && ['nope', 'clone', 'extra', 'busy', 'owner', 'shows', 'self', 'fromapp', 'made'].every(id => xc.some(c => c.indexOf('apps:' + id + ':') === 0))
    && xc.some(c => /^apps:nope:its base nothere is not a built-in app/.test(c)) && xc.some(c => /^apps:made:a built-in app's base is null/.test(c)), JSON.stringify(xc));
  }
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
  const gview = () => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'a', name: 'A', box: BX(0, 0, 100, 50), depth: 3, art: JS('a') },
    { id: 'b', name: 'B', box: BX(120, 60, 80, 40), depth: 2, art: AR('b') }, { id: 'c', name: 'C', box: BX(300, 0, 50, 50), depth: 1, art: JS('c') }] });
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

  const gs = CO.start(); CO.act(gs, 'composer:dismiss'); CO.repo(gs, [{ id: 'home', value: gview() }]); gs.view = 'home';
  const gl0 = await lay(gs, 760);
  C.ok('before the groups folder is read, the layers view says so; each art layer has Tick', !gl0.failed && gl0.records.length === 0 && ['a', 'b', 'c'].every(i => gl0.hits.includes('composer:tick:' + i))
    && texts(gl0.L).includes('Your atlas repo\'s groups are read when GitHub is connected.'), JSON.stringify(gl0.records));
  CO.groups(gs, []); gs.fields.group = 'Pair'; F.clear();
  C.ok('grouping needs two or more ticked layers', CO.grouping(gs, []) === F.FAIL && /tick two or more layers/.test(gs.note.text));
  CO.act(gs, 'composer:tick:a');
  const gl1 = await lay(gs, 760);
  C.ok('one ticked layer: it reads Ticked, and the Group button does nothing yet', !gl1.failed && gl1.L.nodes.some(n => n.vm && n.vm.act === 'composer:tick:a' && n.vm.label === 'Ticked' && n.vm.on === true) && !gl1.hits.includes('composer:group') && texts(gl1.L).some(t => /^1 layer ticked/.test(t)));
  CO.act(gs, 'composer:tick:b');
  const gl2 = await lay(gs, 760);
  C.ok('two ticked layers: a Group name field and Group', !gl2.failed && gl2.hits.includes('composer:group') && gl2.L.nodes.some(n => n.tf === 'group'));
  gs.fields.group = ' '; C.ok('a group needs a name of 1 to 60 characters', CO.grouping(gs, []) === F.FAIL && /1 to 60 characters/.test(gs.note.text));
  gs.fields.group = 'Pair';
  const made = CO.grouping(gs, ['group1', 'odd']);
  C.ok('grouping makes the group file: the next free groupN, the bounds of the layers, their boxes moved into it, their art from the repo, nothing changed yet',
    made !== F.FAIL && made.id === 'group2' && JSON.stringify(made.file) === JSON.stringify(gfile({ id: 'group2' })) && made.gather.Ids.join() === 'a,b' && made.gather.Group === 'group2'
    && JSON.stringify([made.gather.X, made.gather.Y, made.gather.W, made.gather.H]) === '[0,0,200,100]' && names(gs.atlas.views.home) === 'a,b,c', JSON.stringify(made));
  F.clear();
  C.ok('gathered: a copy of the group takes the layers\' place, the group is known, the ticks go and the note says so', CO.gathered(gs, made) === true && F.records().length === 0, JSON.stringify(F.records()));
  const hv2 = gs.atlas.views.home, inst = hv2.layers[0];
  C.ok('...the view is the copy on top, then C', hv2.layers.length === 2 && inst.group === 'group2' && inst.name === 'Pair' && JSON.stringify(inst.box) === JSON.stringify(BX(0, 0, 200, 100)) && hv2.layers[1].id === 'c'
    && inst.depth > hv2.layers[1].depth && gs.pick === inst.id && CO.tickedOf(gs, 'home').length === 0 && /Pair is saved as a group/.test(gs.note.text), JSON.stringify(hv2));
  const pg1 = CO.toPush(gs);
  C.ok('an established view sends the copy at once, with its group and no art', pg1.length === 1 && JSON.stringify(pg1[0].file.layers[0]) === JSON.stringify({ id: inst.id, name: 'Pair', box: BX(0, 0, 200, 100), depth: inst.depth, group: 'group2' })
    && JSON.stringify(pg1[0].file.layers[1].art) === JSON.stringify(JS('c')), JSON.stringify(pg1));
  CO.pushed(gs, 'home', pg1[0].file);
  let aw; try { aw = CO.artWant(gs); } catch (e) { aw = String(e); }
  C.ok('once the copy is in the repo, it has no art of its own: the stage asks for no art for it (9e0f7c6 threw here, so no layer art loaded)', Array.isArray(aw) && aw.every(w => w.layer !== inst.id) && CO.toPush(gs).length === 0, JSON.stringify(aw));
  const gw = CO.groupArtWant(gs);
  C.ok('the group\'s layers\' live views are read from the repo; one with no pack says why', gw.length === 1 && gw[0].group === 'group2' && gw[0].layer === 'a' && gw[0].path === 'art/' + sha('ajson') + '.json'
    && gs.gart.group2.b.why === 'its art has no .json art pack', JSON.stringify(gw));
  C.ok('a group layer\'s pack is its own fail point', CO.artTake(gs, gw[0], { value: pack([piece({ slot: 'other' })]) }) === F.FAIL && /no Layer/.test(gs.gart.group2.a.why));
  delete gs.gart.group2.a;
  C.ok('...and a good one gives it its live view', CO.artTake(gs, CO.groupArtWant(gs)[0], { value: pack([piece()]) }) === true && !!gs.gart.group2.a.piece);
  const gl3 = await lay(gs, 760), gst = gl3.L.nodes.find(n => Array.isArray(n.stage));
  C.ok('the copy draws its group\'s layers on the stage; its row has Ungroup, no Tick, and says what it is; the groups list has Place copy and Place instance',
    !gl3.failed && gl3.records.length === 0 && gst.items.filter(it => it[0] === 'path').length >= 1 && gl3.hits.includes('composer:ungroup:' + inst.id) && !gl3.hits.includes('composer:tick:' + inst.id)
    && texts(gl3.L).some(t => /A copy of Pair/.test(t)) && gl3.hits.includes('composer:groupcopy:group2') && gl3.hits.includes('composer:groupinst:group2') && texts(gl3.L).includes('Pair (2 layers)'), JSON.stringify(gl3.records));
  CO.act(gs, 'composer:tick:c'); CO.act(gs, 'composer:tick:' + inst.id); gs.fields.group = 'More';
  C.ok('a group holds art layers only: a copy can\'t go in one', CO.grouping(gs, ['group2']) === F.FAIL && /is a copy of a group/.test(gs.note.text));
  CO.act(gs, 'composer:tick:c'); CO.act(gs, 'composer:tick:' + inst.id);
  CO.act(gs, 'composer:open:' + inst.id);
  const gl4 = await lay(gs, 390);
  C.ok('an open copy shows its group, not stages, and Ungroup', !gl4.failed && gl4.records.length === 0 && texts(gl4.L).includes('Group') && !texts(gl4.L).includes('Stages')
    && texts(gl4.L).some(t => /A copy of Pair \(group2\.json in your atlas repo, 2 layers\)/.test(t)) && gl4.hits.includes('composer:ungroup:' + inst.id), JSON.stringify(gl4.records));
  gs.fields.brief = 'paint it';
  C.ok('a copy takes no brief: it has no stages', CO.act(gs, 'composer:brief') === F.FAIL && /has no stages/.test(gs.note.text));
  CO.act(gs, 'composer:back');

  /* Place copy, Place instance, Ungroup */
  C.ok('Place copy puts a new copy of the group on top, with the group\'s data, at the group\'s size', CO.act(gs, 'composer:groupcopy:group2') === true && hv2.layers[0].group === 'group2' && hv2.layers[0].id !== inst.id
    && hv2.layers[0].box.w === 200 && hv2.layers[0].box.h === 100 && gs.pick === hv2.layers[0].id, JSON.stringify(hv2.layers[0]));
  CO.groups(gs, [{ id: 'group2', value: gfile({ id: 'group2', name: 'Pair two', layers: [Object.assign({}, gfile().layers[0], { depth: 1 })] }) }]);
  const glc = await lay(gs, 760);
  C.ok('a change to the group changes every copy: both copies read the changed group', !glc.failed && glc.records.length === 0 && texts(glc.L).filter(t => /A copy of Pair two$/.test(t)).length === 2
    && texts(glc.L).includes('Pair two (1 layer)'), JSON.stringify([glc.records, texts(glc.L).filter(t => /copy of/.test(t))]));
  CO.groups(gs, [{ id: 'group2', value: made.file }]);
  const before = hv2.layers.length;
  C.ok('Place instance puts its layers on top with their own data, their art the group\'s', CO.act(gs, 'composer:groupinst:group2') === true && hv2.layers.length === before + 2 && hv2.layers.slice(0, 2).map(l => l.name).join() === 'A,B'
    && hv2.layers.slice(0, 2).every(l => !CO.isCopy(l)) && JSON.stringify(CO.copiedOf(gs, 'home', hv2.layers[0].id)) === JSON.stringify(JS('a')), JSON.stringify(hv2.layers.slice(0, 2)));
  const n0 = hv2.layers.length, had0 = hv2.layers.map(l => l.id), at0 = hv2.layers.findIndex(l => l.id === inst.id);
  const ug = CO.act(gs, 'composer:ungroup:' + inst.id), newL = hv2.layers.filter(l => !had0.includes(l.id));
  C.ok('Ungroup puts an instance of the group (its layers, with their own data) in the copy\'s place, where they were', ug === true && hv2.layers.length === n0 + 1 && !hv2.layers.some(l => l.id === inst.id)
    && newL.map(l => l.name).join() === 'A,B' && JSON.stringify(newL.map(l => l.box)) === JSON.stringify([BX(0, 0, 100, 50), BX(120, 60, 80, 40)]) && hv2.layers.indexOf(newL[0]) === at0, JSON.stringify(hv2.layers));
  const pg2 = CO.toPush(gs);
  C.ok('...and the instance\'s layers go to the repo with the group\'s art', pg2.length === 1 && pg2[0].file.layers.filter(l => l.name === 'B').every(l => JSON.stringify(l.art) === JSON.stringify(AR('b'))), JSON.stringify(pg2.length && pg2[0].file.layers));
  C.ok('Ungroup on a layer that is not a copy says so', CO.act(gs, 'composer:ungroup:c') === F.FAIL && /is not a copy/.test(gs.note.text));
  const w9 = CO.within(BX(10, 20, 400, 200))({ x: 0, y: 0, w: 100, h: 50, turn: 0 }, { w: 200, h: 100 }), t9 = CO.within({ x: 0, y: 0, w: 200, h: 100, turn: 90 })({ x: 0, y: 0, w: 100, h: 100, turn: 0 }, { w: 200, h: 100 });
  C.ok('within(): a group box is scaled into the copy\'s box, and turned with it about its centre', JSON.stringify(w9) === JSON.stringify({ x: 10, y: 20, w: 200, h: 100, turn: 0 })
    && JSON.stringify(t9) === JSON.stringify({ x: 50, y: -50, w: 100, h: 100, turn: 90 }), JSON.stringify([w9, t9]));
  CO.groups(gs, [{ id: 'group2', value: gfile({ id: 'group2', name: 7 }) }]);
  const gl5 = await lay(gs, 760);
  C.ok('a copy of a group that failed shows nothing and says why; Place copy is not offered for it', !gl5.failed && gl5.records.length === 0 && texts(gl5.L).some(t => /A copy of group2, which shows nothing: group group2 failed/.test(t))
    && !gl5.hits.includes('composer:groupcopy:group2') && texts(gl5.L).some(t => /^group2\.json shows nothing/.test(t)) && !gs.gart.group2, JSON.stringify(gl5.records));
  C.ok('Place copy for a group that failed says why', CO.act(gs, 'composer:groupcopy:group2') === F.FAIL && /group group2 failed/.test(gs.note.text));
  const dg = CO.start(); CO.act(dg, 'composer:dismiss'); dg.fields.view = 'Draft'; CO.act(dg, 'composer:newview'); dg.fields.layer = 'X'; CO.act(dg, 'composer:add'); dg.fields.layer = 'Y'; CO.act(dg, 'composer:add');
  dg.atlas.views.view1.layers.forEach(l => CO.act(dg, 'composer:tick:' + l.id)); dg.fields.group = 'New'; CO.groups(dg, []);
  C.ok('a layer whose art is not in the atlas repo yet can\'t be grouped', CO.grouping(dg, []) === F.FAIL && /art is not in your atlas repo yet/.test(dg.note.text));

  /* drafts and repo files carry copies */
  const gdv = { format: 'exp7-view-draft/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'i', name: 'I', box: B0, depth: 1, group: 'group2' }] };
  const dok = F.context('t', () => CO.fromDraft('home', gdv), () => {}), dno = F.context('t', () => CO.fromDraft('home', Object.assign({}, gdv, { layers: [Object.assign({}, gdv.layers[0], { group: '2x' })] })), () => {});
  const dboth = F.context('t', () => CO.fromDraft('home', Object.assign({}, gdv, { layers: [Object.assign({}, gdv.layers[0], { run: { id: 'run1', brief: 'b', stages: [] } })] })), () => {});
  C.ok('a draft (exp7-view-draft/6) or repo file (exp7-view/6) holds a copy as { id, name, box, depth, group }; a bad group id or one with a run fails',
    dok !== F.FAIL && dok.layers[0].group === 'group2' && dno === F.FAIL && dboth === F.FAIL && CO.fromRepo('home', { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'i', name: 'I', box: B0, depth: 1, group: 'group2' }] }) !== F.FAIL
    && JSON.stringify(CO.draft(Object.assign(CO.start(), { atlas: { views: { home: { name: 'Home', layers: [{ id: 'i', name: 'I', box: B0, depth: 1, group: 'group2' }] } } }, boards: { home: BD } }), 'home').layers[0]) === JSON.stringify(gdv.layers[0]));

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

  /* an instance changed through the agent (composer 8, 1.8.168, Matthew 2026-12-06: "You should be able to change everything,
     including the logic of things", and "Through my agent") */
  { const BA = JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps, bud = BA.find(x => x.id === 'budget');
    const sblock = JSON.parse(W.document.getElementById('screens-budget').textContent);
    const rec = { format: 'exp7-app/3', id: 'app3', name: 'Mine', language: L.version(), owns: bud.owns.slice(), using: [], uses: [], views: [], circuit: bud.circuit, base: { app: 'budget', as: 'instance' } };
    const routes = Object.keys(sblock.screens).sort(), r0 = routes[0];
    const newScreens = JSON.parse(JSON.stringify(sblock)); newScreens.screens[r0] = JSON.parse(JSON.stringify(newScreens.screens[r0]).replace(/"[^"]{12,}\."/, '"Changed by my agent."'));
    /* the instance's art (composer 9, 1.8.169): Budget's art block, and a made-up change to one piece's version */
    const ablock = JSON.parse(W.document.getElementById('art-budget-journal').textContent), AJ = () => JSON.parse(JSON.stringify(ablock));
    const newArt = AJ(); newArt.pieces[0].version = newArt.pieces[0].version + 1;
    const ia = CO.start(); CO.act(ia, 'composer:dismiss'); F.clear();
    C.ok('the app draft is exp7-app-draft/5 (1.8.215) and the app screen is the composer\'s fourth route', CO.BRIDGE.app === 'exp7-app-draft/5' && CO.ROUTES.join() === 'setup,layers,layer,app');
    const YO = [{ id: 'app3', name: 'Mine', kind: 'instance' }, { id: 'app4', name: 'Spare', kind: 'copy' }, { id: 'app5', name: 'Board', kind: 'views' }];
    CO.yours(ia, YO); CO.mine(ia, [{ id: 'app3', name: 'Mine', kind: 'instance' }]);
    const l1 = await lay(ia, 390);
    C.ok('Your apps lists each app of yours with its kind and Delete; an instance also with where its run stands and Edit', !l1.failed && l1.records.length === 0 && texts(l1.L).includes('Your apps') && texts(l1.L).includes('Mine') && texts(l1.L).includes('No brief yet')
      && texts(l1.L).includes('Spare') && texts(l1.L).includes('Board') && texts(l1.L).some(t => /^A copy of Budget/.test(t)) && texts(l1.L).some(t => /^An app made from your views/.test(t))
      && l1.hits.includes('composer:appedit:app3') && !l1.hits.includes('composer:appedit:app4') && !l1.hits.includes('composer:appedit:app5')
      && ['app3', 'app4', 'app5'].every(id => l1.hits.includes('composer:appdrop:' + id)) && !l1.hits.some(h => /appdelete/.test(h)), JSON.stringify(l1.records));
    /* Delete (1.8.169, Matthew 2026-12-06: "we also need a way to delete these user apps"): Delete, then Delete it */
    C.ok('Delete it before Delete fails alone, and so does Delete on an app that is not yours', CO.act(ia, 'composer:appdelete:app4') === F.FAIL && /press Delete first/.test(ia.note.text)
      && CO.act(ia, 'composer:appdrop:app9') === F.FAIL && ia.deleting === null);
    CO.act(ia, 'composer:appdrop:app4');
    const ld = await lay(ia, 390);
    C.ok('Delete asks first: what goes and that it can\'t be undone, with Delete it and Keep it', !ld.failed && ia.deleting === 'app4' && texts(ld.L).some(t => /^Delete Spare\? Its app record goes from your atlas repo; Budget's entries stay\. This can't be undone\.$/.test(t))
      && ld.hits.includes('composer:appdelete:app4') && ld.hits.includes('composer:appkeep'), JSON.stringify(ld.records));
    C.ok('Keep it leaves the app as it is', CO.act(ia, 'composer:appkeep') === true && ia.deleting === null && !!ia.yours.app4);
    CO.act(ia, 'composer:appdrop:app3');
    const li = await lay(ia, 1240);
    C.ok('for an instance it says its screens, art, layout and entries go too', !li.failed && texts(li.L).some(t => /^Delete Mine\? Its app record, screens, art and layout go from your atlas repo, and its entries from this computer\./.test(t)), JSON.stringify(li.records));
    C.ok('Delete it, after Delete, passes (the shell then deletes the files)', CO.act(ia, 'composer:appdelete:app3') === true && ia.deleting === null);
    { const g = CO.start(); CO.act(g, 'composer:dismiss'); CO.yours(g, YO); CO.mine(g, [{ id: 'app3', name: 'Mine', kind: 'instance' }]); CO.act(g, 'composer:appedit:app3'); g.apps.app3 = { name: 'Mine', run: null }; g.appLeft.app3 = 'x';
      CO.appGone(g, 'app3');
      C.ok('once its files are gone the composer forgets it, its run and its app screen; the other apps stay', !g.yours.app3 && !g.mine.app3 && !g.apps.app3 && !g.appLeft.app3 && g.route === 'layers' && g.app === null && !!g.yours.app4 && !!g.yours.app5);
      CO.act(g, 'composer:appdrop:app5'); CO.yours(g, YO.filter(y => y.id !== 'app5'));
      C.ok('an app gone from the apps folder is no longer being deleted', g.deleting === null && !g.yours.app5); }
    C.ok('Edit opens the instance\'s app screen; an instance that is not there fails alone', CO.act(ia, 'composer:appedit:app9') === F.FAIL && CO.act(ia, 'composer:appedit:app3') === true && ia.route === 'app' && ia.app === 'app3');
    const l2 = await lay(ia, 390);
    C.ok('with no bridge it says it needs one, and the files in your atlas repo are being read', !l2.failed && l2.records.length === 0 && texts(l2.L).some(t => /This needs the bridge/.test(t)) && texts(l2.L).some(t => /Reading its files/.test(t))
      && l2.hits.includes('composer:appbrief') && l2.hits.includes('composer:back'), JSON.stringify(l2.records));
    ia.fields.brief = 'Make the costs list say what changed';
    C.ok('a brief needs the bridge: your agent reads it there', CO.act(ia, 'composer:appbrief') === F.FAIL && /That run was not started: your agent reads a brief through the bridge/.test(ia.note.text), ia.note && ia.note.text);
    ia.bridge = true;
    C.ok('...and the instance\'s circuit and screens read from your atlas repo', CO.act(ia, 'composer:appbrief') === F.FAIL && /have not been read from your atlas repo yet/.test(ia.note.text), ia.note && ia.note.text);
    CO.appRepo(ia, 'app3', { record: { format: 'exp7-app/3', id: 'app3' }, screens: sblock, art: AJ() });
    C.ok('a record in the repo that is not an instance says why, and nothing starts', /not one the composer reads/.test(ia.mine.app3.repo.why) && CO.act(ia, 'composer:appbrief') === F.FAIL);
    CO.appRepo(ia, 'app3', { why: 'its screens file screens/app3.json could not be read (not found)' });
    C.ok('a screens file that could not be read says why', /could not be read/.test(ia.mine.app3.repo.why));
    CO.appRepo(ia, 'app3', { record: JSON.parse(JSON.stringify(rec)), screens: JSON.parse(JSON.stringify(sblock)), art: [] });
    C.ok('an art pack file that is not an object says why, and nothing starts', /its art pack file is not a JSON object/.test(ia.mine.app3.repo.why) && CO.act(ia, 'composer:appbrief') === F.FAIL);
    CO.appRepo(ia, 'app3', { record: JSON.parse(JSON.stringify(rec)), screens: JSON.parse(JSON.stringify(sblock)), art: AJ() }); ia.fields.brief = '';
    C.ok('a brief is 1 to 2000 characters', CO.act(ia, 'composer:appbrief') === F.FAIL && /a brief is 1 to 2000 characters/.test(ia.note.text));
    ia.fields.brief = 'Make the costs list say what changed';
    const sa = CO.act(ia, 'composer:appbrief');
    C.ok('Start makes run1 from what the repo holds: the brief, the circuit, screens and art as from, no ask, no result', sa === true && ia.fields.brief === ''
      && JSON.stringify(CO.appDraft(ia, 'app3')) === JSON.stringify({ format: 'exp7-app-draft/5', id: 'app3', name: 'Mine', run: { id: 'run1', brief: 'Make the costs list say what changed', section: null, from: { circuit: bud.circuit, owns: bud.owns, screens: sblock, art: ablock }, stages: [null, null, null, null], approved: [null, null, null, null], asked: null, result: null } })
      && CO.appState(ia, 'app3') === 'stages', JSON.stringify([sa, ia.fields.brief, ia.note]));
    const l3 = await lay(ia, 390);
    C.ok('...and the screen says it waits on your agent', !l3.failed && l3.records.length === 0 && texts(l3.L).includes('Waiting on your agent.') && texts(l3.L).includes('Make the costs list say what changed'), JSON.stringify(l3.records));
    passApp(ia, 'app3');
    const draftWith = (run) => Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ia, 'app3'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ia, 'app3').run)), run) });
    const res0 = { round: 0, text: 'Changed a line on the first screen', circuit: bud.circuit + '\n', owns: bud.owns.slice(), screens: newScreens, art: newArt };
    C.ok('an app draft with Budget\'s circuit, screens and art, from and result, fits in a draft (at most 1 MiB)', JSON.stringify(draftWith({ result: res0 })).length < CO.BRIDGE.MAX_FILE, JSON.stringify(draftWith({ result: res0 })).length);
    F.clear(); const t1 = CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: res0 }) }], []);
    C.ok('the agent\'s result is taken from the draft; it passes its checks and waits for your review', t1.taken.join() === 'app3' && CO.appState(ia, 'app3') === 'review' && CO.checked(ia, 'app3') === null, JSON.stringify([t1, CO.checked(ia, 'app3'), F.records()]));
    const ch = CO.changes({ circuit: bud.circuit, owns: bud.owns, screens: sblock, art: ablock }, res0);
    C.ok('what it changes, against your atlas repo: the circuit\'s lines, each screen and the art\'s pieces changed', ch[0] === 'Circuit: 1 line put in, 0 taken out.' && ch[1] === 'Owns: unchanged.' && ch[2] === 'Screens: ' + r0 + ' changed.' && ch[3] === 'Pieces: unchanged.'
      && ch[4] === 'Art: 0 pieces added, 1 changed, 0 taken out.' && ch.length === 5, JSON.stringify(ch));
    const l4 = await lay(ia, 390);
    C.ok('the screen shows its line, what changes, Try it, Approve and Ask for changes', !l4.failed && l4.records.length === 0 && texts(l4.L).includes('Changed a line on the first screen') && texts(l4.L).includes('Screens: ' + r0 + ' changed.') && texts(l4.L).includes('Art: 0 pieces added, 1 changed, 0 taken out.')
      && ['composer:apptry', 'composer:appapprove', 'composer:appask'].every(h => l4.hits.includes(h)), JSON.stringify(l4.records));
    const tr = CO.appTry(ia), ap = CO.appApprove(ia);
    C.ok('Try it gives the result\'s circuit loaded as the instance\'s, its screens and its art', tr !== F.FAIL && tr.id === 'app3' && tr.name === 'Mine' && tr.screens === res0.screens && tr.art === res0.art && Array.isArray(tr.circuit.decls) && tr.circuit.invalid.length === 0, JSON.stringify(Object.keys(tr)));
    C.ok('Approve gives the record with the new circuit and owns (all else as the repo holds it), the new screens and the new art', ap !== F.FAIL && JSON.stringify(ap.record) === JSON.stringify(Object.assign({}, rec, { circuit: res0.circuit, owns: res0.owns })) && ap.screens === res0.screens && ap.art === res0.art);
    ia.fields.ask = '';
    C.ok('Ask for changes needs what to change', CO.act(ia, 'composer:appask') === F.FAIL && /say what to change/.test(ia.note.text));
    ia.fields.ask = 'Keep the old wording on the costs list';
    C.ok('...and asks round 1: the agent\'s turn again; Try it and Approve wait', CO.act(ia, 'composer:appask') === true && JSON.stringify(ia.apps.app3.run.asked) === JSON.stringify({ round: 1, text: 'Keep the old wording on the costs list' })
      && CO.appState(ia, 'app3') === 'agent' && CO.appTry(ia) === F.FAIL && CO.appApprove(ia) === F.FAIL && ia.fields.ask === '');
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ asked: null, result: res0 }) }], []);
    C.ok('an agent writing at once does not lose the ask: the later ask is kept while the run is the same', JSON.stringify(ia.apps.app3.run.asked) === JSON.stringify({ round: 1, text: 'Keep the old wording on the costs list' }) && CO.appState(ia, 'app3') === 'agent');
    const res1 = { round: 1, text: 'Put the old wording back', circuit: bud.circuit, owns: bud.owns.slice(), screens: JSON.parse(JSON.stringify(sblock)), art: AJ() };
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: Object.assign({}, res1, { art: newArt }) }) }], []);
    C.ok('a result whose art differs from the repo\'s is not done, though its circuit and screens are the repo\'s', CO.appState(ia, 'app3') === 'review');
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: res1 }) }], []);
    C.ok('a result of the ask\'s round answers it; one that is what the repo holds is done, and Approve says so', CO.appState(ia, 'app3') === 'done' && CO.appApprove(ia) === F.FAIL && /already holds it/.test(ia.note.text) && CO.appTry(ia) !== F.FAIL);
    const bad1 = { round: 1, text: 'Broke it', circuit: 'this is not a circuit (', owns: bud.owns.slice(), screens: newScreens, art: newArt };
    F.clear(); CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: bad1 }) }], []);
    C.ok('a circuit with parts that do not load fails its checks, says why, and can\'t be tried or approved', CO.appState(ia, 'app3') === 'bad' && /^its circuit has [0-9]+ parts? that do(es)? not load/.test(CO.checked(ia, 'app3')) && CO.appTry(ia) === F.FAIL && CO.appApprove(ia) === F.FAIL, CO.checked(ia, 'app3'));
    const l5 = await lay(ia, 390);
    C.ok('...the screen shows why, with Send this to your agent', !l5.failed && l5.records.length === 0 && texts(l5.L).some(t => /^It does not pass its checks: its circuit has/.test(t)) && l5.hits.includes('composer:appbad'), JSON.stringify(l5.records));
    C.ok('Send this to your agent asks the next round with the reason', CO.act(ia, 'composer:appbad') === true && ia.apps.app3.run.asked.round === 2 && /^The composer refused your result: its circuit has/.test(ia.apps.app3.run.asked.text) && CO.appState(ia, 'app3') === 'agent');
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text: 'Bad screens', circuit: bud.circuit, owns: bud.owns.slice(), screens: { format: 'exp7-screens/2', pieces: {}, screens: {} }, art: AJ() } }) }], []);
    C.ok('screens that do not read as a screens file fail their checks too', CO.appState(ia, 'app3') === 'bad' && /^its screens: /.test(CO.checked(ia, 'app3')), CO.checked(ia, 'app3'));
    /* 1.8.176: a part with a prop its component does not take fails the screens' checks; align on a Note passes them */
    const notes = v => { const out = []; (function walk(x) { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.c === 'Note') out.push(x); Object.values(x).forEach(walk); } })(v); return out; };
    const odd = JSON.parse(JSON.stringify(sblock)); notes(odd)[0].colour = 'red';
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text: 'A red note', circuit: bud.circuit, owns: bud.owns.slice(), screens: odd, art: AJ() } }) }], []);
    C.ok('a Note with a prop Note does not take fails the checks and says which (1.8.176)', notes(odd).length > 0 && CO.appState(ia, 'app3') === 'bad' && /^its screens: .*a Note takes no prop colour$/.test(CO.checked(ia, 'app3')), CO.checked(ia, 'app3'));
    const mid = JSON.parse(JSON.stringify(sblock)); notes(mid).forEach(n => { n.align = 'center'; });
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text: 'Centred notes', circuit: bud.circuit, owns: bud.owns.slice(), screens: mid, art: AJ() } }) }], []);
    C.ok('...and Notes with align center pass them', CO.checked(ia, 'app3') === null && CO.appState(ia, 'app3') === 'review', CO.checked(ia, 'app3'));
    /* 1.8.178: a screen's facts call a <computes> or <reads> function of the result's circuit with exactly its parameters */
    const factsOf = f => { const v = JSON.parse(JSON.stringify(sblock)); v.screens['day-actions'].facts = f; return v; };
    const tryFacts = (f, text) => { CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text, circuit: bud.circuit, owns: bud.owns.slice(), screens: factsOf(f), art: AJ() } }) }], []); return CO.checked(ia, 'app3'); };
    const fx1 = tryFacts({ fn: 'Budget.Nowhere', args: { Item: { $: 'ui.entry' } } }, 'Gone');
    C.ok('facts that call a function the circuit does not have fail the checks and say which (1.8.178)', CO.appState(ia, 'app3') === 'bad' && /^its screens: screen day-actions: its facts call Budget\.Nowhere, which the circuit does not have$/.test(fx1), fx1);
    const fx2 = tryFacts({ fn: 'Budget.Marks', args: { Thing: { $: 'ui.entry' } } }, 'Wrong args');
    C.ok('...and facts with other args than the function takes', CO.appState(ia, 'app3') === 'bad' && /^its screens: screen day-actions: Budget\.Marks takes Item, and its facts give Thing$/.test(fx2), fx2);
    const fx3 = tryFacts({ fn: 'Budget.Prefer', args: { Item: { $: 'ui.entry' } } }, 'A write');
    C.ok('...and facts that call a function that changes the atlas', CO.appState(ia, 'app3') === 'bad' && /^its screens: screen day-actions: its facts call Budget\.Prefer, which is not <computes> or <reads>$/.test(fx3), fx3);
    const fx4 = tryFacts({ fn: 'Budget.Marks', args: { Item: { $: 'ui.entry' } } }, 'Marks as it ships');
    C.ok('...while Budget\'s own facts pass them', fx4 === null && CO.appState(ia, 'app3') !== 'bad', fx4 + ' ' + CO.appState(ia, 'app3'));
    /* the art's checks (1.8.169): it loads whole and draws every slot Budget's screens draw */
    const gap = AJ(); gap.pieces.pop(); const broke = AJ(); broke.pieces[1].viewBox = 'no';
    C.ok('Budget\'s own art passes the art\'s checks: every piece loads and nothing is left undrawn', CO.packWhy('budget', AJ()) === null, CO.packWhy('budget', AJ()));
    C.ok('art that is not a pack, has a piece that does not load, or leaves a slot undrawn says why', /^its art is not an exp7-art-pack\/1 pack$/.test(CO.packWhy('budget', { format: 'exp7-art-pack/2' }))
      && /^its art has 1 piece that does not load, the first: /.test(CO.packWhy('budget', broke)) && /^its art draws [0-9]+ slots? with nothing, the first [A-Za-z]+ /.test(CO.packWhy('budget', gap)),
      JSON.stringify([CO.packWhy('budget', broke), CO.packWhy('budget', gap)]));
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text: 'Took a piece out', circuit: bud.circuit, owns: bud.owns.slice(), screens: JSON.parse(JSON.stringify(sblock)), art: gap } }) }], []);
    C.ok('...so a result whose art leaves a slot undrawn fails its checks, can\'t be tried or approved', CO.appState(ia, 'app3') === 'bad' && /^its art draws /.test(CO.checked(ia, 'app3')) && CO.appTry(ia) === F.FAIL && CO.appApprove(ia) === F.FAIL, CO.checked(ia, 'app3'));
    CO.appTake(ia, [{ id: 'app3', value: draftWith({ result: { round: 2, text: 'No art', circuit: bud.circuit, owns: bud.owns.slice(), screens: JSON.parse(JSON.stringify(sblock)), art: null } }) }], []);
    C.ok('...and an instance\'s result with art null fails its checks: an instance\'s art is its own whole pack (1.8.194: a draft may say null, for an app made from views)', CO.appState(ia, 'app3') === 'bad' && CO.checked(ia, 'app3') === 'its art is not an exp7-art-pack/1 pack', CO.checked(ia, 'app3'));
    C.ok('what the art changes is counted by piece: new art, pieces taken out, or unchanged', CO.artChanges(null, ablock) === 'Art: new, ' + ablock.pieces.length + ' pieces (your atlas repo has none for it).'
      && CO.artChanges(ablock, gap) === 'Art: 0 pieces added, 0 changed, 1 taken out.' && CO.artChanges(ablock, AJ()) === 'Art: unchanged.' && CO.artChanges(ablock, Object.assign(AJ(), { version: 9 })) === 'Art: its pieces are unchanged; the pack around them changed.');
    const dv = draftWith({}), wrong = [Object.assign({}, dv, { more: 1 }), Object.assign({}, dv, { format: 'exp7-app-draft/2' }), Object.assign({}, dv, { format: 'exp7-app-draft/3' }), Object.assign({}, dv, { id: 'app4' }), Object.assign({}, dv, { run: (({ section, ...r }) => r)(dv.run) }),
      draftWith({ from: { circuit: 'x', screens: {}, art: null } }), draftWith({ from: { circuit: 'x', owns: [], screens: {}, art: [] } }), draftWith({ from: { circuit: 'x', owns: ['a', 'a'], screens: {}, art: null } }),
      draftWith({ result: { round: 1, text: 'x', circuit: bud.circuit, owns: bud.owns.slice(), screens: {} } }), draftWith({ result: (({ owns, ...g }) => g)(res1) }), draftWith({ result: Object.assign({}, res1, { owns: 'all' }) }),
      draftWith({ result: Object.assign({}, res1, { round: 3 }) }), draftWith({ result: Object.assign({}, res1, { text: '' }) }), draftWith({ asked: { round: 0, text: 'x' } }),
      draftWith({ from: { circuit: 1, owns: [], screens: {}, art: null } }), draftWith({ result: Object.assign({}, res1, { screens: [] }) }), draftWith({ brief: '' })];
    C.ok('an app draft is exactly as said: anything else fails with no hint', wrong.every(v => attempt(W, 'w', () => CO.fromAppDraft('app3', v)).failed));
    const keep = JSON.stringify(ia.apps.app3); F.clear(); const t2 = CO.appTake(ia, [{ id: 'app3', value: wrong[0] }, { id: 'app5', why: 'the bridge said 500' }], []);
    C.ok('a draft that fails is left out alone, says why, and its file is not written over', t2.left.map(l => l.id).join() === 'app3,app5' && !ia.apps.app3 && /Left out from this computer: apps\/app3\.json/.test(ia.note.text)
      && F.records().some(x => x.context === 'composer:appdraft:app3'), keep.slice(0, 40));
    { const kp = JSON.parse(keep); kp.run.approved = [null, null, null, null]; CO.appTake(ia, [{ id: 'app3', value: Object.assign({ format: 'exp7-app-draft/5', id: 'app3' }, kp) }], []); }
    C.ok('...and taken again once the file is fixed; a file that is gone takes its draft away', !!ia.apps.app3 && !ia.appLeft.app3 && (CO.appTake(ia, [], ['app3']), !ia.apps.app3));
    CO.mine(ia, []);
    C.ok('an instance gone from the apps folder takes its app screen away', ia.route === 'layers' && ia.app === null);
    ia.mine = {}; CO.mine(ia, [{ id: 'app3', name: 'Mine', kind: 'instance' }]); CO.act(ia, 'composer:appedit:app3');
    C.ok('Back to views leaves the app screen', CO.act(ia, 'composer:back') === true && ia.route === 'layers' && ia.app === null);
    for (const w of [390, 1240]) { const s = CO.start(); CO.act(s, 'composer:dismiss'); CO.mine(s, [{ id: 'app3', name: 'Mine', kind: 'instance' }]); CO.act(s, 'composer:appedit:app3'); s.bridge = true;
      CO.appRepo(s, 'app3', { record: JSON.parse(JSON.stringify(rec)), screens: JSON.parse(JSON.stringify(sblock)), art: AJ() }); s.fields.brief = 'x'; CO.act(s, 'composer:appbrief');
      CO.appTake(s, [{ id: 'app3', value: Object.assign(CO.appDraft(s, 'app3'), { run: Object.assign(CO.appDraft(s, 'app3').run, { result: res0 }) }) }], []);
      const sl = await lay(s, w);
      C.ok('the app screen lays out at ' + w + ' with no failure', !sl.failed && sl.records.length === 0, JSON.stringify(sl.records)); }
    /* an instance made before 1.8.169 has no art pack file: it draws none, and the agent can make its art */
    { const s = CO.start(); CO.act(s, 'composer:dismiss'); CO.mine(s, [{ id: 'app3', name: 'Mine', kind: 'instance' }]); CO.act(s, 'composer:appedit:app3'); s.bridge = true;
      CO.appRepo(s, 'app3', { record: JSON.parse(JSON.stringify(rec)), screens: JSON.parse(JSON.stringify(sblock)), art: null });
      const n0 = await lay(s, 390); s.fields.brief = 'Make its art';
      C.ok('an instance with no art pack file says it draws none and a brief can make its art', !n0.failed && n0.records.length === 0 && texts(n0.L).includes('It has no art in your atlas repo (packs/app3.json), so it draws none. A brief to your agent can make its art.'), JSON.stringify(n0.records));
      C.ok('...its run starts with from.art null', CO.act(s, 'composer:appbrief') === true && s.apps.app3.run.from.art === null && CO.fromAppDraft('app3', CO.appDraft(s, 'app3')) !== F.FAIL);
      passApp(s, 'app3');
      CO.appTake(s, [{ id: 'app3', value: Object.assign(CO.appDraft(s, 'app3'), { run: Object.assign(CO.appDraft(s, 'app3').run, { result: { round: 0, text: 'Made its art', circuit: bud.circuit, owns: bud.owns.slice(), screens: JSON.parse(JSON.stringify(sblock)), art: AJ() } }) }) }], []);
      const n1 = await lay(s, 390);
      C.ok('...and a whole pack from the agent waits for review, its art said to be new', CO.appState(s, 'app3') === 'review' && !n1.failed && n1.records.length === 0 && texts(n1.L).includes('Art: new, ' + ablock.pieces.length + ' pieces (your atlas repo has none for it).')
        && CO.appApprove(s).art.pieces.length === ablock.pieces.length, JSON.stringify(n1.records)); }
    C.ok('the prompt tells the agent about app drafts: where they are, what it writes and what it never writes', /8\. Apps\./.test(CO.steps()) && /~\/Exp7\/drafts\/apps\/ID\.json, exp7-app-draft\/5/.test(CO.steps())
      && /result is yours: null until every stage is approved, then \{ round, text, circuit, owns, screens, art \}/.test(CO.steps().replace(/\s+/g, ' ')) && /when from\.art is null, make it: a piece for every slot, variant and state/.test(CO.steps().replace(/\s+/g, ' '))
      && /round is the round of the ask you answer: 0 for the brief, then asked\.round/.test(CO.steps().replace(/\s+/g, ' ')) && /Never copy app drafts into the atlas repo yourself/.test(CO.steps()));
    const st10 = CO.steps().replace(/\s+/g, ' ');
    C.ok('the prompt lists each component and the props it takes, and says align is start, center or end (1.8.176)', /10\. Components \(an instance of a built-in only\)\./.test(st10)
      && W.Exp7Components.budget.every(n => st10.includes(n + ': ' + W.Exp7Components.get(n).props.join(', ') + '.')) && st10.includes('Note: text, role, ink, drop, step, grow, align.')
      && /A part with any other prop fails, and the section it is in fails with it/.test(st10) && /align is where text sits across its part's box: start, center or end/.test(st10));
    C.ok('the prompt tells the agent about a screen\'s facts: { parts, facts }, fn and args, and what fails (1.8.178)', /11\. Facts\./.test(st10) && /\{ parts, facts \}: facts is exactly \{ fn, args \}/.test(st10)
      && /such as Budget\.Marks/.test(st10) && /fails the screen alone/.test(st10) && /does not offer a result whose facts call a function the circuit does not have/.test(st10)); }

  /* an app's layout (1.8.170): its sections as layers */
  { const BX = (x, y, w, h, turn) => ({ x, y, w, h, turn }), sec = (k, y, h) => ({ section: k, name: k[0].toUpperCase() + k.slice(1), box: BX(0, y, 390, h, 0) });
    const SECS = [sec('page', 0, 76), sec('calendar', 60, 448), sec('agenda', 520, 168), sec('plan', 730, 112), sec('links', 860, 175)];
    const s = CO.start(); CO.act(s, 'composer:dismiss'); CO.yours(s, [{ id: 'app5', name: 'My copy', kind: 'copy' }, { id: 'app6', name: 'Mine', kind: 'instance' }, { id: 'app7', name: 'Views', kind: 'views' }]);
    const y0 = await lay(s, 760);
    C.ok('Your apps has Layout for a copy and an instance, and none for an app made from views', !y0.failed && y0.hits.includes('composer:applayout:app5') && y0.hits.includes('composer:applayout:app6') && !y0.hits.includes('composer:applayout:app7'), JSON.stringify(y0.records));
    F.clear();
    C.ok('a layout with no sections is not made, and the note says why', CO.layout(s, 'budget', 'Budget (every copy)', []) === F.FAIL && !s.atlas.views.budget && /no sections to lay out/.test(s.note.text));
    F.clear(); const made = CO.layout(s, 'budget', 'Budget (every copy)', SECS), v = s.atlas.views.budget;
    C.ok('the circuit\'s AppView makes the view from the app\'s sections: one layer each, bottom first at depths 1 to 5, top first in the list, each its section', made === true && F.records().length === 0 && !!v
      && v.layers.map(l => [l.id, l.section, l.depth].join(':')).join() === 'links:links:5,plan:plan:4,agenda:agenda:3,calendar:calendar:2,page:page:1' && CO.appView(v) && s.view === 'budget' && s.route === 'layers', JSON.stringify(F.records()));
    CO.repo(s, []); const tp = CO.toPush(s), est = CO.established(s, 'budget');
    C.ok('it is established as made (a section has no art and no stages) and goes to the atlas repo as views/budget.json', !!est && tp.length === 1 && tp[0].id === 'budget' && tp[0].send.length === 0
      && tp[0].file.format === 'exp7-view/6' && tp[0].file.layers.every(l => Object.keys(l).sort().join() === 'box,depth,id,name,section'), JSON.stringify(tp));
    const back = CO.fromRepo('budget', JSON.parse(JSON.stringify(tp[0].file)));
    C.ok('...and reads back from the repo as it was', back !== F.FAIL && JSON.stringify(back.layers) === JSON.stringify(v.layers));
    const f0 = tp[0].file, L1 = (o) => Object.assign({}, f0, { layers: [Object.assign({}, f0.layers[0], o)].concat(f0.layers.slice(1)) });
    const badSec = { 'a section named twice': L1({ section: 'plan' }), 'a section that is not a name': L1({ section: 'a b' }), 'a section with art': L1({ art: JS('x') }), 'a section in a group': L1({ group: 'group1' }) };
    const through = Object.keys(badSec).filter(k => F.context('t', () => CO.fromRepo('budget', badSec[k]), () => {}) !== F.FAIL);
    C.ok('each wrong section fails the file: named twice, not a name, with art, in a group', through.length === 0, through.join());
    const y1 = await lay(s, 760);
    C.ok('its layers view lists the sections, each with Open and no Tick (1.8.171), and has no Save as app or groups', !y1.failed && y1.records.length === 0 && ['links', 'plan', 'agenda', 'calendar', 'page'].every(k => y1.hits.includes('composer:pick:' + k) && y1.hits.includes('composer:remove:' + k) && !y1.hits.includes('composer:tick:' + k) && y1.hits.includes('composer:open:' + k))
      && !y1.hits.includes('composer:app') && !y1.L.nodes.some(n => n.tf === 'app') && !texts(y1.L).includes('Sections') && texts(y1.L).some(t => /^Depth 2 of 5\. A section of the app/.test(t)), JSON.stringify(y1.records));
    C.ok('...and its Layers title and New layer name with Add layer, like any view (1.8.172, "it\'s missing the add layer button and title")', texts(y1.L).includes('Layers') && y1.hits.includes('composer:add') && y1.L.nodes.some(n => n.tf === 'layer')
      && texts(y1.L).some(t => /the layers you add are your own art, drawn by depth among them/.test(t)));
    F.clear(); const tk = CO.act(s, 'composer:tick:plan'), tkn = s.note.text;
    C.ok('a section is not ticked, and says why', tk === F.FAIL && /does not go in a group/.test(tkn) && s.route === 'layers');
    s.note = null; F.clear(); s.fields.layer = 'Sky'; const ad = CO.act(s, 'composer:add'), skyL = s.atlas.views.budget.layers[0];
    C.ok('Add layer puts a layer of your own on top of the sections, picked, at a depth of its own', ad === true && F.records().length === 0 && skyL.name === 'Sky' && skyL.depth === 6 && !Object.prototype.hasOwnProperty.call(skyL, 'section')
      && s.pick === skyL.id && s.atlas.views.budget.layers.length === 6 && CO.appView(s.atlas.views.budget), JSON.stringify(F.records()));
    const y2 = await lay(s, 760);
    C.ok('...listed with Open and its stages, and no Tick: an app\'s layout never holds a group', !y2.failed && y2.hits.includes('composer:open:' + skyL.id) && !y2.hits.includes('composer:tick:' + skyL.id) && !y2.hits.includes('composer:groupcopy:x'), JSON.stringify(y2.records));
    F.clear(); const tk2 = CO.act(s, 'composer:tick:' + skyL.id), tk2n = s.note.text;
    C.ok('...and refused if ticked, saying why', tk2 === F.FAIL && /never a group/.test(tk2n) && !(s.ticked.budget && s.ticked.budget[skyL.id]));
    CO.repo(s, [{ id: 'budget', value: JSON.parse(JSON.stringify(tp[0].file)) }]);
    const est2 = CO.established(s, 'budget');
    C.ok('...and it waits for its stages: the layout goes to the atlas repo without it until its art is released', !!est2 && est2.layers.length === 5 && est2.layers.every(l => typeof l.section === 'string') && CO.toPush(s).length === 0, JSON.stringify(CO.toPush(s)).slice(0, 300));
    s.note = null; F.clear(); CO.act(s, 'composer:remove:' + skyL.id);
    s.note = null; F.clear(); const again = CO.layout(s, 'budget', 'other', null);
    C.ok('Layout again opens the view it has, made from nothing new', again === true && s.atlas.views.budget.name === 'Budget (every copy)' && s.atlas.views.budget.layers.length === 5);
    s.pick = 'calendar'; F.clear(); s.fields.x = '30'; s.fields.y = '90'; const mv = CO.act(s, 'composer:xy');
    C.ok('a section moves like any layer, and the move goes to the atlas repo at once', mv !== F.FAIL && s.atlas.views.budget.layers.find(l => l.id === 'calendar').box.x === 30 && CO.toPush(s).length === 1, JSON.stringify(F.records()));
    F.clear(); CO.act(s, 'composer:eye:agenda'); await lay(s, 760); const on = CO.onStage(s);
    C.ok('onStage gives the shell each section bottom first with its box as it is now, its kept box, depth and whether it is hidden', !!on && on.view === 'budget' && on.sections.map(x => x.section).join() === 'page,calendar,agenda,plan,links'
      && on.sections[1].box.x === 30 && on.sections[2].hidden === true && on.sections[0].hidden === false && on.frame.s > 0 && Array.isArray(on.layers) && on.layers.length === 0, JSON.stringify(on).slice(0, 300));
    /* 1.8.172: an art layer of the layout with its live view goes to the shell too, bottom first with the sections' fields */
    s.fields.layer = 'Sky'; CO.act(s, 'composer:add'); const sk = s.atlas.views.budget.layers[0], pc = CO.pieceOf(pack([piece()]));
    s.art.budget = Object.assign({}, s.art.budget, { [sk.id]: { key: 'budget:' + sk.id + ':made-up', piece: pc } }); await lay(s, 760); const on2 = CO.onStage(s);
    C.ok('onStage gives an art layer of the layout with its live view (key, piece), its box, kept box and depth, for the shell to draw by depth among the sections', !!on2 && on2.layers.length === 1 && on2.layers[0].id === sk.id
      && on2.layers[0].depth === 6 && on2.layers[0].key === 'budget:' + sk.id + ':made-up' && on2.layers[0].piece === pc && on2.layers[0].hidden === false && JSON.stringify(on2.layers[0].kept) === JSON.stringify(sk.box), JSON.stringify(on2 && on2.layers).slice(0, 300));
    delete s.art.budget[sk.id]; await lay(s, 760);
    C.ok('...and one with no live view yet is not in it (it shows nothing)', CO.onStage(s).layers.length === 0);
    CO.act(s, 'composer:remove:' + sk.id);
    const art = CO.start(); CO.act(art, 'composer:dismiss'); CO.repo(art, [{ id: 'home', value: gview() }]); art.view = 'home'; await lay(art, 760);
    C.ok('a view of art layers has no onStage', CO.onStage(art) === null);
    /* an instance's layout is views/ID.json, and goes with the instance */
    F.clear(); CO.layout(s, 'app6', 'Mine', SECS); CO.repo(s, []);
    C.ok('an instance\'s layout is its own view, named by its id, alongside every copy\'s', s.view === 'app6' && !!s.atlas.views.app6 && !!s.atlas.views.budget && CO.toPush(s).some(p => p.id === 'app6'), JSON.stringify(F.records()));
    F.clear(); CO.appGone(s, 'app6');
    C.ok('deleting the instance takes its layout view out of the composer and closes it, and every copy\'s stays', F.records().length === 0 && !s.atlas.views.app6 && s.removed.app6 === true && s.view === null && s.route === 'layers'
      && !!s.atlas.views.budget && !s.yours.app6 && CO.onStage(s) === null, JSON.stringify(F.records()));
  }

  /* a section opened from an app's layout (1.8.171, composer 10, Matthew 2026-12-06: "There needs to be a open button for each
     of the layers of the copy or instance when editing the layout", and "There logic will also be part of the prompt") */
  { const BX = (x, y, w, h) => ({ x, y, w, h, turn: 0 }), sec = (k, y, h) => ({ section: k, name: k[0].toUpperCase() + k.slice(1), box: BX(0, y, 390, h) });
    const SECS = [sec('page', 0, 76), sec('calendar', 60, 448), sec('agenda', 520, 168), sec('plan', 730, 112), sec('links', 860, 175)];
    const BA = JSON.parse(W.__blocks.find(b => b.key === 'builtin-apps').code).apps, bud = BA.find(x => x.id === 'budget');
    const sblock = JSON.parse(W.document.getElementById('screens-budget').textContent), ablock = JSON.parse(W.document.getElementById('art-budget-journal').textContent);
    const rec = { format: 'exp7-app/3', id: 'app6', name: 'Mine', language: L.version(), owns: bud.owns.slice(), using: [], uses: [], views: [], circuit: bud.circuit, base: { app: 'budget', as: 'instance' } };
    const agenda = sblock.screens.home.views.find(v => v.name === 'agenda');
    const s = CO.start(); CO.act(s, 'composer:dismiss'); CO.yours(s, [{ id: 'app5', name: 'My copy', kind: 'copy' }, { id: 'app6', name: 'Mine', kind: 'instance' }]); CO.mine(s, [{ id: 'app6', name: 'Mine', kind: 'instance' }]);
    CO.layout(s, 'budget', 'Budget (every copy)', SECS); F.clear();
    C.ok('Open on a section of every copy\'s layout opens its page', CO.act(s, 'composer:open:calendar') === true && s.route === 'layer' && s.layer === 'calendar', s.note && s.note.text);
    for (const w of [390, 1240]) { const c1 = await lay(s, w);
      C.ok('a copy\'s section page lays out at ' + w + ' with no failure: what it is, the acts it fires, that a copy runs Budget as it ships, and no brief', !c1.failed && c1.records.length === 0 && texts(c1.L).includes('Section')
        && texts(c1.L).includes('budget:pickday:') && texts(c1.L).some(t => /^Calendar is the calendar view of the app's home screen: [0-9]+ parts? in its screens file\.$/.test(t)) && texts(c1.L).some(t => /^A copy runs Budget as it ships/.test(t))
        && !c1.hits.includes('composer:brief') && c1.hits.includes('composer:back'), JSON.stringify(c1.records)); }
    s.fields.brief = 'Make it a week'; s.bridge = true;
    C.ok('a brief on a copy\'s section fails alone and says to make an instance', CO.act(s, 'composer:brief') === F.FAIL && /a copy runs Budget as it ships/.test(s.note.text) && /make an instance/.test(s.note.text) && s.route === 'layer' && !s.apps.budget, s.note && s.note.text);
    CO.act(s, 'composer:back'); CO.layout(s, 'app6', 'Mine', SECS); s.bridge = false; F.clear();
    C.ok('Open on a section of an instance\'s layout opens its page', CO.act(s, 'composer:open:agenda') === true && s.route === 'layer' && s.layer === 'agenda');
    const i0 = await lay(s, 390);
    C.ok('...which says its files are being read and the bridge is needed, with the brief field', !i0.failed && i0.records.length === 0 && texts(i0.L).some(t => /Reading its circuit, screens and art/.test(t)) && texts(i0.L).some(t => /This needs the bridge/.test(t))
      && i0.hits.includes('composer:brief'), JSON.stringify(i0.records));
    s.fields.brief = 'Show the day\'s total under the list';
    C.ok('a brief fails alone until the instance\'s files are read', CO.act(s, 'composer:brief') === F.FAIL && /have not been read from your atlas repo yet/.test(s.note.text) && s.route === 'layer');
    CO.appRepo(s, 'app6', { record: JSON.parse(JSON.stringify(rec)), screens: JSON.parse(JSON.stringify(sblock)), art: JSON.parse(JSON.stringify(ablock)) });
    C.ok('...and while no bridge is connected', CO.act(s, 'composer:brief') === F.FAIL && /reads a brief through the bridge/.test(s.note.text));
    s.bridge = true; F.clear(); const sb = CO.act(s, 'composer:brief'), dr = CO.appDraft(s, 'app6');
    C.ok('Start makes the instance\'s run with its section: id, name, its part of the screens and the acts it fires, beside the whole circuit, screens and art', sb === true && s.route === 'app' && s.app === 'app6' && s.fields.brief === ''
      && JSON.stringify(dr.run.section) === JSON.stringify({ id: 'agenda', name: 'Agenda', part: agenda, acts: ['add:item'] }) && dr.run.from.circuit === bud.circuit && JSON.stringify(dr.run.from.screens) === JSON.stringify(sblock)
      && dr.format === 'exp7-app-draft/5' && CO.fromAppDraft('app6', JSON.parse(JSON.stringify(dr))) !== F.FAIL && CO.appState(s, 'app6') === 'stages', JSON.stringify([sb, s.note, dr && dr.run && dr.run.section]).slice(0, 400));
    const a1 = await lay(s, 390);
    C.ok('the instance\'s app screen says the brief is for that section', !a1.failed && a1.records.length === 0 && texts(a1.L).includes('Brief for its Agenda section') && texts(a1.L).includes('Waiting on your agent.'), JSON.stringify(a1.records));
    CO.act(s, 'composer:back'); s.view = 'app6'; CO.act(s, 'composer:open:agenda'); const p1 = await lay(s, 390);
    C.ok('the section page shows its run, where it stands and See the change', !p1.failed && p1.records.length === 0 && texts(p1.L).includes('Show the day\'s total under the list') && texts(p1.L).some(t => /Its stages come first/.test(t))
      && p1.hits.includes('composer:appedit:app6') && p1.hits.includes('composer:brief'), JSON.stringify(p1.records));
    CO.act(s, 'composer:back'); s.view = 'app6'; CO.act(s, 'composer:open:plan'); const p2 = await lay(s, 1240);
    C.ok('another section\'s page does not show that run, and says it fires no act of its own', !p2.failed && p2.records.length === 0 && !texts(p2.L).includes('Show the day\'s total under the list') && texts(p2.L).includes('It fires no act of its own.'), JSON.stringify(p2.records));
    const noLinks = JSON.parse(JSON.stringify(sblock)); noLinks.screens.home.views = noLinks.screens.home.views.filter(v => v.name !== 'links');
    CO.appRepo(s, 'app6', { record: JSON.parse(JSON.stringify(rec)), screens: noLinks, art: JSON.parse(JSON.stringify(ablock)) });
    CO.act(s, 'composer:back'); s.view = 'app6'; CO.act(s, 'composer:open:links'); const p3 = await lay(s, 390); s.fields.brief = 'x'; F.clear();
    C.ok('a section its screens file no longer has says so, and its brief fails alone', !p3.failed && p3.records.length === 0 && texts(p3.L).includes('Its screens file has no Links section, so it shows nothing here.')
      && CO.act(s, 'composer:brief') === F.FAIL && /its screens file has no section links/.test(s.note.text) && s.apps.app6.run.id === 'run1', JSON.stringify(p3.records));
    const dw = (o) => { const d = JSON.parse(JSON.stringify(dr)); d.run.section = Object.assign({}, d.run.section, o); return d; };
    const wrongs = [dw({ more: 1 }), dw({ id: 'a b' }), dw({ name: '' }), dw({ part: [] }), dw({ part: { name: 'plan' } }), dw({ acts: 'add:item' }), dw({ acts: [''] })];
    C.ok('a draft\'s section is exactly as said: anything else fails with no hint', wrongs.every(v => attempt(W, 'w', () => CO.fromAppDraft('app6', v)).failed));
    C.ok('the prompt tells the agent about a section: what it is, that the brief is about it, and that the layout is the person\'s', /9\. A section\./.test(CO.steps()) && /run exactly \{ id, brief, section, from, stages, approved, asked, result \}/.test(CO.steps().replace(/\s+/g, ' '))
      && /\{ id, name, part, acts \}/.test(CO.steps()) && /never change the layout/.test(CO.steps().replace(/\s+/g, ' ')) && /leave every other section as it is/.test(CO.steps().replace(/\s+/g, ' ')));
  }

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
  C.ok('it says who it is: exp7-bridge/1 for composer 13, which links the composer', hello.status === 200 && CO.link(CO.start(), JSON.parse(hello.body)) === true, hello.body);
  C.ok('without its code it refuses', (await ask('/bridge', { code: false })).status === 403 && (await ask('/drafts', { headers: { 'X-Exp7-Bridge': 'AAAA-AAAA' } })).status === 403);
  C.ok('it answers only to this computer\'s own names (no other site pointed here)', (await ask('/bridge', { headers: { Host: 'example.com:47807' } })).status === 403);
  const pre = await ask('/drafts', { method: 'OPTIONS', code: false, headers: { Origin: 'null', 'Access-Control-Request-Private-Network': 'true' } });
  C.ok('its preflight lets the platform\'s page ask it, from this computer, to read, write and delete', pre.status === 204 && pre.headers['access-control-allow-private-network'] === 'true' && pre.headers['access-control-allow-headers'].includes('X-Exp7-Bridge')
    && pre.headers['access-control-allow-methods'] === 'GET, PUT, DELETE');
  const body = JSON.stringify(CO.draft(Object.assign(CO.start(), { atlas: { views: { home: { name: 'Home', layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1 }] } } }, boards: { home: BD } }), 'home'));
  const put = await ask('/drafts/home', { method: 'PUT', body, headers: { 'Content-Type': 'application/json' } });
  const list = await ask('/drafts'), back = await ask('/drafts/home');
  C.ok('it keeps what the composer writes, lists it by sha and gives it back as the same view', put.status === 200 && JSON.parse(list.body).drafts.length === 1 && JSON.parse(list.body).drafts[0].sha === JSON.parse(put.body).sha
    && back.body === body && existsSync(join(drafts, 'home.json')) && JSON.stringify(attempt(W, 'b', () => CO.fromDraft('home', JSON.parse(back.body))).value) === JSON.stringify({ name: 'Home', board: BD, layers: [{ id: 'sky', name: 'Sky', box: B0, depth: 1 }], runs: {} }), put.body + list.body);
  C.ok('1.8.216: the bridge refuses a view draft from composer 12 (exp7-view-draft/5, no artboard)', (await ask('/drafts/home', { method: 'PUT', body: body.replace('exp7-view-draft/6', 'exp7-view-draft/5') })).status === 400 && (await ask('/drafts/home')).body === body);
  /* composer 6: the person removed the view, so the composer deletes its draft */
  C.ok('it deletes a draft the person removed, only with its code, and says so for one that is not there', (await ask('/drafts/home', { method: 'DELETE', code: false })).status === 403 && existsSync(join(drafts, 'home.json'))
    && (await ask('/drafts/home', { method: 'DELETE' })).status === 200 && !existsSync(join(drafts, 'home.json')) && JSON.parse((await ask('/drafts')).body).drafts.length === 0
    && (await ask('/drafts/home', { method: 'DELETE' })).status === 404 && (await ask('/drafts/..%2Fx', { method: 'DELETE' })).status === 404);
  C.ok('it refuses a write that is not a draft for that id, one over 1 MiB, and a name that is not an id', (await ask('/drafts/away', { method: 'PUT', body })).status === 400
    && (await ask('/drafts/big', { method: 'PUT', body: 'x'.repeat(1048577) })).status === 413 && (await ask('/drafts/..%2Fx', { method: 'PUT', body })).status === 404 && (await ask('/drafts/nope')).status === 404);
  /* composer 8 (exp7-app-draft/5 from composer 12): an app's app draft, FOLDER/apps/ID.json, beside the view drafts and never listed with them */
  const aBody = JSON.stringify({ format: 'exp7-app-draft/5', id: 'app3', name: 'My budget', run: { id: 'r1', brief: 'Make the total bold', section: null, from: { circuit: 'x', owns: [], screens: {}, art: null }, stages: [null, null, null, null], approved: [null, null, null, null], asked: null, result: null } });
  const aPut = await ask('/apps/app3', { method: 'PUT', body: aBody, headers: { 'Content-Type': 'application/json' } }), aList = await ask('/apps'), aBack = await ask('/apps/app3');
  C.ok('it keeps an app draft in the apps folder, lists it by sha and gives it back as written', aPut.status === 200 && JSON.parse(aList.body).drafts.length === 1 && JSON.parse(aList.body).drafts[0].id === 'app3'
    && JSON.parse(aList.body).drafts[0].sha === JSON.parse(aPut.body).sha && aBack.body === aBody && existsSync(join(drafts, 'apps', 'app3.json')), aPut.body + aList.body);
  C.ok('1.8.215: the bridge refuses an app draft from composer 11 (exp7-app-draft/4)', (await ask('/apps/app3', { method: 'PUT', body: aBody.replace('exp7-app-draft/5', 'exp7-app-draft/4') })).status === 400 && (await ask('/apps/app3')).body === aBody);
  C.ok('the view drafts do not list it, and an app draft is not read as a view', JSON.parse((await ask('/drafts')).body).drafts.length === 0 && (await ask('/drafts/app3')).status === 404);
  C.ok('it refuses a view draft written as an app draft, an app draft written as a view, and an app draft for another id', (await ask('/apps/home', { method: 'PUT', body })).status === 400
    && (await ask('/drafts/app3', { method: 'PUT', body: aBody })).status === 400 && (await ask('/apps/app4', { method: 'PUT', body: aBody })).status === 400);
  C.ok('an app draft needs its code, and is deleted through the bridge once the app is deleted (composer 9)', (await ask('/apps', { code: false })).status === 403 && (await ask('/apps/app3', { method: 'DELETE', code: false })).status === 403
    && existsSync(join(drafts, 'apps', 'app3.json')) && (await ask('/apps/app3', { method: 'DELETE' })).status === 200 && !existsSync(join(drafts, 'apps', 'app3.json')) && (await ask('/apps/app3', { method: 'DELETE' })).status === 404);
  /* the art the agent made, in a run's folder */
  const runDir = join(drafts, 'art', 'home', 'sky', 'run1', 'art'); mkdirSync(runDir, { recursive: true });
  writeFileSync(join(runDir, 'sky.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>'); writeFileSync(join(drafts, 'secret.txt'), 'not art');
  writeFileSync(join(runDir, 'big.png'), Buffer.alloc(2 * 1048576 + 1)); symlinkSync(join(drafts, 'secret.txt'), join(runDir, 'out.svg'));
  const a0 = await ask('/art/home/sky/run1/art/sky.svg');
  C.ok('it gives a run\'s art file as it is, with its code only', a0.status === 200 && a0.body === '<svg xmlns="http://www.w3.org/2000/svg"/>' && a0.headers['content-type'] === 'application/octet-stream'
    && (await ask('/art/home/sky/run1/art/sky.svg', { code: false })).status === 403, a0.status + a0.body);
  const outs = ['/art/home/sky/run1/../../../../secret.txt', '/art/home/sky/run1/%2e%2e/secret.txt', '/art/home/sky/run1/art/out.svg', '/art/home/sky/run1/art/none.svg', '/art/home/sky/run1', '/art/ho%20me/sky/run1/a.svg', '/art/home/sky/run1/.hidden'];
  const said3 = []; for (const o of outs) said3.push((await ask(o)).status);
  C.ok('nothing outside the art folder: no .., no link out of it, no missing file, no bad id', said3.every(x => x === 404), said3.join());
  C.ok('an art file over 2 MiB is refused', (await ask('/art/home/sky/run1/art/big.png')).status === 413);
  const again = spawn('python3', [py, '--dir', drafts]); let said2 = ''; again.stderr.on('data', d => { said2 += d; });
  const ex = await new Promise(r => again.on('exit', r));
  C.ok('a second bridge on the same port stops and says why', ex === 1 && /not free/.test(said2), said2);
  proc.kill(); rmSync(dir, { recursive: true, force: true });

  /* 1.8.175: a copy or an instance that stays mounted picks up its layout's changes. The shell's own open, layout and views code,
   * run alone with stand-ins (made-up apps, a made-up repo): before 1.8.175 a copy reopened from its tile showed the layout it
   * mounted with until the page reloaded */
  { const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m.index), e = /\n(?=(?:async )?function |\/\*|const |let )/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const out = await (async () => { try {
      const names = ['layoutOf', 'layoutChanged', 'openApp', 'viewWrote', 'readAtlasViews'], src = names.map(fn).join('\n');
      const apps = { app1: { id: 'app1', name: 'Test copy', base: { as: 'copy' } }, app2: { id: 'app2', name: 'Test instance', base: { as: 'instance' } } };
      const log = [], mk = new Function('UI', 'S', 'RV', 'CM', 'gh', 'baseOf', 'persistLiveApp', 'rec', 'clearSlot', 'mountAppFresh', 'availableApps', 'slotFor', 'hideAppsOverlay', '$', 'showOnlySlot',
        'rememberAppForUser', 'layoutReservedChrome', 'revealAppViews', 'dbgPush', 'LAUNCH', 'defaultAppId', 'window', 'requestAnimationFrame', 'composerRepo', 'composerNote', 'encodeURIComponent',
        src + '\nreturn {' + names.join(',') + '};');
      const env = () => { const UI = { appsOpen: false, mountedAppId: null, budgetRun: null, mounting: false, slots: { budget: { mounted: false }, composer: { mounted: false } } };
        const L = { owner: 'tester', repo: 'atlas', branch: 'main', tok: 'made-up' }, S = { cfg: L }, RV = { key: null, files: {}, list: [], shas: {}, failed: {}, gen: 0, reading: false, read: false };
        const repo = { 'budget.json': { sha: 'b1', text: '{"v":1}' } };
        const gh = async u => { const m = /contents\/views\/([^?]+)\?/.exec(u); if (m) { const f = repo[decodeURIComponent(m[1])]; return f ? { ok: true, data: f.text } : { ok: false, status: 404 }; }
          return { ok: true, data: Object.keys(repo).map(n => ({ type: 'file', name: n, sha: repo[n].sha, size: repo[n].text.length })) }; };
        const win = { Exp7Composer: { REPO: { folder: 'views', MAX_FILE: 1 << 20 }, MAX: 64, pushed() {} }, dispatchEvent() {} };
        const f = mk(UI, S, RV, { st: {} }, gh, id => { const m = /^user:(.+)$/.exec(id || ''); return m ? apps[m[1]] || null : null; }, async a => { log.push('persist:' + a); }, () => {},
          a => { log.push('clear:' + a); }, async a => { log.push('mount:' + a); const sl = a === 'composer' ? 'composer' : 'budget'; UI.slots[sl] = { mounted: true }; if (sl === 'budget') UI.budgetRun = a; UI.mountedAppId = sl; },
          () => [{ id: 'budget' }, { id: 'user:app1' }, { id: 'user:app2' }, { id: 'composer' }], a => (a === 'composer' ? 'composer' : 'budget'), () => {}, () => null,
          a => { log.push('show:' + a); }, async () => {}, () => {}, () => {}, () => {}, null, () => 'budget', win, r => r(), async () => {}, () => {}, encodeURIComponent);
        return { f, UI, L, S, RV, repo, log }; };
      const tick = () => new Promise(r => setTimeout(r, 0)), r = {};
      { const e = env(); r.of = [e.f.layoutOf('budget'), e.f.layoutOf('user:app1'), e.f.layoutOf('user:app2'), e.f.layoutOf('try:app2'), e.f.layoutOf('user:gone'), e.f.layoutOf(null)]; }
      /* a copy mounted, the composer showing: a push of every copy's layout (views/budget.json) makes it stale; its next open mounts it */
      { const e = env(); await e.f.openApp('user:app1'); e.UI.mountedAppId = 'composer'; e.log.length = 0;
        await e.f.openApp('composer'); e.log.length = 0;
        await e.f.openApp('user:app1'); r.reused = e.log.slice(); e.UI.mountedAppId = 'composer'; e.log.length = 0;
        e.f.viewWrote('app2', { v: 2 }, { data: { content: { sha: 'x2' } } }); await tick(); r.other = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []);
        e.f.viewWrote('budget', { v: 2 }, { data: { content: { sha: 'b2' } } }); await tick(); r.pushed = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []); e.log.length = 0;
        await e.f.openApp('user:app1'); r.reopen = e.log.slice(); r.fresh = !e.UI.slots.budget.stale; }
      /* an instance showing: its own layout read changed from the atlas repo (another computer) mounts it again now; Budget is untouched */
      { const e = env(); await e.f.readAtlasViews(e.L); await e.f.openApp('user:app2'); e.log.length = 0;
        e.repo['app2.json'] = { sha: 'i1', text: '{"v":1}' }; await e.f.readAtlasViews(e.L); await tick(); r.inst = e.log.slice();
        e.log.length = 0; e.repo['budget.json'] = { sha: 'b9', text: '{"v":9}' }; await e.f.readAtlasViews(e.L); await tick(); r.instOther = e.log.slice();
        await e.f.openApp('budget'); e.log.length = 0; e.repo['budget.json'] = { sha: 'b10', text: '{"v":10}' }; await e.f.readAtlasViews(e.L); await tick(); r.budget = e.log.slice().concat(e.UI.slots.budget.stale ? ['stale'] : []); }
      return { ok: true, value: r }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    const v = out.value || {};
    C.ok('the shell\'s layoutOf: a copy is laid out by views/budget.json, an instance and its trial by their own; Budget and a gone app by none', out.ok && JSON.stringify(v.of) === JSON.stringify([null, 'budget', 'app2', 'app2', null, null]), out.error || JSON.stringify(v.of));
    C.ok('...a copy opened again with its layout unchanged is shown as it is, not mounted again', out.ok && JSON.stringify(v.reused) === JSON.stringify(['show:budget']), JSON.stringify(v.reused));
    C.ok('...a push of another view leaves the mounted copy as it is', out.ok && v.other.length === 0, JSON.stringify(v.other));
    C.ok('...a push of every copy\'s layout saves the copy\'s data and marks it stale, without mounting it while the composer shows', out.ok && JSON.stringify(v.pushed) === JSON.stringify(['persist:budget', 'stale']), JSON.stringify(v.pushed));
    C.ok('...and opening the copy from its tile then mounts it again, with the new layout', out.ok && JSON.stringify(v.reopen) === JSON.stringify(['persist:composer', 'mount:user:app1']) && v.fresh, JSON.stringify(v.reopen));
    C.ok('an instance that is showing is mounted again at once when its own layout is read changed from the atlas repo', out.ok && JSON.stringify(v.inst) === JSON.stringify(['persist:budget', 'clear:budget', 'mount:user:app2']), JSON.stringify(v.inst));
    C.ok('...a change to every copy\'s layout leaves the instance as it is', out.ok && v.instOther.length === 0, JSON.stringify(v.instOther));
    C.ok('...and Budget itself runs as it ships, whatever views/budget.json says', out.ok && v.budget.length === 0, JSON.stringify(v.budget)); }

  /* 1.8.187 (Matthew 2026-12-14: "pause on the old apps and only keep the composer itself that does mean all platform apps will
   * disappear from this point on for now", then "also remove the other app like the demo app"): the shell's own app list, open,
   * mount and launch code, run alone with stand-ins (made-up apps). Budget, the Exp7 demo, and Budget's copies, instances and
   * trials are paused: listed, opened, mounted and launched nowhere; the composer is the default; a saved last app that is
   * paused opens the composer */
  { const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m.index), e = /\n(?=(?:async )?function |\/\*|const |let )/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    const cst = n => { const m = new RegExp('^const ' + n + '=.*$', 'm').exec(sh); if (!m) throw new Error('no const ' + n + ' in the shell'); return m[0]; };
    C.ok('the shell pauses Budget and the Exp7 demo, and the composer is the default app', /^const PAUSED_APPS=Object\.freeze\(\["budget","exp7"\]\);$/m.test(sh) && /^const DEFAULT_APP_ID="composer";$/m.test(sh));
    const out = await (async () => { try {
      const names = ['pausedApp', 'slotFor', 'baseOf', 'availableApps', 'defaultAppId', 'resolveLastAppId', 'mountAppFresh', 'openApp'];
      const src = [cst('PAUSED_APPS'), cst('DEFAULT_APP_ID'), cst('LAUNCH')].join('\n') + '\n' + names.map(fn).join('\n');
      const apps = { mine: { id: 'mine', name: 'Mine', builtIn: false, views: ['home'], base: null }, cp: { id: 'cp', name: 'Test copy', builtIn: false, views: [], base: { app: 'budget', as: 'copy' } },
        inst: { id: 'inst', name: 'Test instance', builtIn: false, views: [], base: { app: 'budget', as: 'instance' } } };
      const mk = new Function('window', 'UI', 'S', 'AA', 'rec', 'composerShipped', 'userApps', 'baseApps', 'kvGet', 'lc', 'composerMount', 'userAppMount', 'budgetRunFor', 'pkgState', 'hideAppsOverlay', 'showAppsOverlay',
        '$', 'showOnlySlot', 'rememberAppForUser', 'layoutReservedChrome', 'revealAppViews', 'dbgPush', 'persistLiveApp', 'requestAnimationFrame',
        src + '\nreturn {LAUNCH,' + names.join(',') + '};');
      const env = o => { o = o || {}; const log = [], recs = [], UI = { appsOpen: false, mountedAppId: null, budgetRun: null, mounting: false, slots: {} }, AA = { result: { apps: Object.assign({}, apps) } };
        const win = { __exp7Launch: o.launch };
        const f = mk(win, UI, { login: null }, AA, (k, s, d) => recs.push([k, s, d]), () => o.shipped !== false,
          () => o.shipped === false ? [] : [apps.mine], () => [apps.cp, apps.inst], async () => o.saved || null, x => x,
          async () => { log.push('mount:composer'); UI.mountedAppId = 'composer'; }, async id => { log.push('mount:user:' + id); },
          async id => { log.push('run:' + id); return { why: 'stand-in' }; }, async () => { log.push('pkg'); return { active: { label: 'x' } }; }, () => {}, () => { log.push('picker'); },
          () => null, () => {}, async () => {}, () => {}, () => {}, () => {}, async () => {}, r => r());
        return { f, log, recs, win, UI }; };
      const r = {};
      { const e = env(); r.list = e.f.availableApps().map(a => a.id); r.def = e.f.defaultAppId(); r.launch = e.f.LAUNCH;
        r.paused = ['budget', 'exp7', 'user:cp', 'user:inst', 'try:inst', 'composer', 'user:mine'].map(id => e.f.pausedApp(id)); }
      for (const app of ['budget', 'exp7']) { const e = env({ launch: { app, only: true } }); r['launch_' + app] = { launch: e.f.LAUNCH, ack: e.win.__exp7LaunchAck === undefined ? null : e.win.__exp7LaunchAck, list: e.f.availableApps().map(a => a.id) }; }
      { const e = env(); for (const id of ['budget', 'exp7', 'user:cp', 'user:inst', 'try:inst']) await e.f.mountAppFresh(id); r.mount = { log: e.log, recs: e.recs.map(x => x[0] + ':' + x[1] + ':' + x[2].appId + ':' + x[2].paused), mounting: e.UI.mounting }; }
      { const e = env(); await e.f.openApp('budget'); r.open = { log: e.log.slice(), recs: e.recs.map(x => x[0] + ':' + x[1]) }; e.log.length = 0; await e.f.openApp('exp7'); r.openDemo = e.log.slice(); }
      { const e = env({ saved: 'budget' }); r.last = await e.f.resolveLastAppId(); r.lastRec = e.recs.map(x => x[0] + ':' + x[1] + ':' + x[2].fallback + ':' + x[2].saved); }
      { const e = env({ shipped: false }); await e.f.openApp('budget'); r.none = { log: e.log, recs: e.recs.map(x => x[0] + ':' + x[1]) }; }
      return { ok: true, value: r }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    const v = out.value || {};
    C.ok('the platform lists the composer and the apps made from views, and nothing else: not Budget, the demo, or a copy or an instance of Budget',
      out.ok && JSON.stringify(v.list) === JSON.stringify(['composer', 'user:mine']) && v.def === 'composer' && v.launch === null, out.error || JSON.stringify(v.list));
    C.ok('...Budget, the demo, a copy, an instance and a trial are paused; the composer and an app made from views are not', out.ok && JSON.stringify(v.paused) === JSON.stringify([true, true, true, true, true, false, false]), JSON.stringify(v.paused));
    C.ok('a Budget or demo launcher gets no launch and no acknowledgement, so it closes the platform as it does any it was not confirmed by',
      out.ok && ['budget', 'exp7'].every(a => v['launch_' + a].launch === null && v['launch_' + a].ack === null && v['launch_' + a].list.join() === 'composer,user:mine'), JSON.stringify([v.launch_budget, v.launch_exp7]));
    C.ok('mounting a paused app is refused at the mount, recorded as app_boundary with paused, and runs nothing of it',
      out.ok && v.mount.log.length === 0 && v.mount.mounting === false && v.mount.recs.length === 5 && v.mount.recs.every(x => /^app_boundary:rejected:(budget|exp7|user:cp|user:inst|try:inst):true$/.test(x)), JSON.stringify(v.mount));
    C.ok('opening Budget or the demo opens the composer, recorded', out.ok && JSON.stringify(v.open.log) === JSON.stringify(['mount:composer']) && v.open.recs.join() === 'app_boundary:rejected,open_app:info'
      && JSON.stringify(v.openDemo) === JSON.stringify(['mount:composer']), JSON.stringify(v.open));
    C.ok('a saved last app that is paused opens the composer, recorded, and reading it writes nothing', out.ok && v.last === 'composer' && v.lastRec.join() === 'last_app:info:composer:budget', JSON.stringify(v.lastRec));
    C.ok('with no composer shipped and no apps of your own, nothing mounts: the open fails, recorded, and the Apps picker shows',
      out.ok && JSON.stringify(v.none.log) === JSON.stringify(['picker']) && v.none.recs.join() === 'app_boundary:rejected,open_app:info,open_app:fail', JSON.stringify(v.none)); }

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
    C.ok('the shell deletes an app made from views with its screens file, its record and its data on this computer (and, from 1.8.194, the copy a change was tried on)',
      /y\.kind==="views"\?\["screens\/"\+id\+"\.json"\]/.test(sh) && /if\(y\.kind==="views"\)\{[^\n]*for\(const n of \[instanceDb\(id\),tryDb\(id\)\]\)if\(!\(await dbDrop\(n\)\)\)/.test(sh)); }
  /* 1.8.193 (Matthew 2026-12-14: "one of the test apps should be about a layer feature where layers can hide, because that means
   * we can have pages where each page is a overlapping layer that just hides or shows, not just layers but groups"): hidden is
   * saved in the view. Any layer (art, a copy of a group, a section) and a group file's layers can be hidden: hidden is true, or
   * the key is left out. Hide and Show are the composer's circuit's (Layers.Hide, Layers.Show); the eye fires them. Nothing
   * draws a hidden layer: the stage, a person's app, a copy's group layers, the viewer (and so the levels made from it). An
   * established view sends Hide and Show at once; merge takes hidden as a field of its own. Made-up views. */
  { const hfile = (o) => ({ format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [Object.assign({ id: 'a', name: 'A', box: B0, depth: 2, art: JS('a') }, o || {}), { id: 'b', name: 'B', box: Object.assign({}, B0, { x: 40 }), depth: 1, art: AR('b') }] });
    const h = CO.start(); CO.act(h, 'composer:dismiss'); CO.repo(h, [{ id: 'home', value: hfile() }]); h.view = 'home';
    F.clear(); const e1 = CO.act(h, 'composer:eye:a'), la = () => h.atlas.views.home.layers.find(l => l.id === 'a');
    const p1 = CO.toPush(h);
    C.ok('1.8.193: the eye hides a layer in the view itself (hidden: true), and an established view sends it at once', e1 !== F.FAIL && la().hidden === true && F.records().length === 0
      && p1.length === 1 && p1[0].file.layers[0].hidden === true && JSON.stringify(Object.keys(p1[0].file.layers[0])) === '["id","name","box","depth","hidden","art"]', JSON.stringify([F.records(), p1]));
    CO.pushed(h, 'home', p1[0].file); CO.repo(h, [{ id: 'home', value: JSON.parse(JSON.stringify(p1[0].file)) }]);
    C.ok('...once the repo holds it, nothing more is sent (a repo view with hidden reads back the same)', CO.toPush(h).length === 0 && la().hidden === true, JSON.stringify(CO.toPush(h)));
    const lh = await lay(h, 760);
    C.ok('...the layers view keeps the hidden layer, with Show, and says nothing draws it', !lh.failed && lh.L.nodes.some(n => n.vm && n.vm.act === 'composer:eye:a' && n.vm.label === 'Show')
      && texts(lh.L).some(t => /Hidden: nothing draws it, here, in the app or in the viewer/.test(t)) && lh.L.nodes.some(n => n.vm && n.vm.act === 'composer:eye:b' && n.vm.label === 'Hide'), JSON.stringify(lh.records));
    F.clear(); CO.act(h, 'composer:down:a');
    C.ok('...Up and Down keep it hidden', la().hidden === true && la().depth === 1 && F.records().length === 0, JSON.stringify(h.atlas.views.home));
    const dr = CO.draft(h, 'home'), back = CO.fromDraft('home', JSON.parse(JSON.stringify(dr)));
    C.ok('...its draft carries hidden and reads back', dr.layers.find(l => l.id === 'a').hidden === true && back !== F.FAIL && back.layers.find(l => l.id === 'a').hidden === true && !('hidden' in back.layers.find(l => l.id === 'b')));
    F.clear(); CO.act(h, 'composer:eye:a');
    C.ok('...the eye again shows it: the key is left out, not false, and the change is sent', !('hidden' in la()) && CO.toPush(h).length === 1 && !('hidden' in CO.toPush(h)[0].file.layers.find(l => l.id === 'a')), JSON.stringify(h.atlas.views.home));
    /* the circuit: Hide and Show refuse a layer already so */
    const cc = CO.circuit(), kk = L.keep(cc, { views: { home: { name: 'Home', layers: [{ id: 'a', name: 'A', box: B0, depth: 1 }] } } });
    const f1 = kk.fire('Hide', { View: 'home', Id: 'a' }), f2 = kk.fire('Hide', { View: 'home', Id: 'a' }), f3 = kk.fire('Show', { View: 'home', Id: 'a' }), f4 = kk.fire('Show', { View: 'home', Id: 'a' }), f5 = kk.fire('Hide', { View: 'home', Id: 'zz' });
    C.ok('the circuit\'s Hide and Show: hiding a hidden layer, showing a shown one or a layer that is not there are refused', f1.done === 1 && f2.done === 0 && f3.done === 1 && f4.done === 0 && f5.done === 0, JSON.stringify([f1, f2, f3, f4, f5]));
    /* files: hidden is true, or left out */
    F.clear(); const bad = [false, 'yes', 1, null].filter(x => F.context('t', () => CO.fromRepo('home', hfile({ hidden: x })), () => {}) !== F.FAIL || F.context('t', () => CO.fromDraft('home', Object.assign(JSON.parse(JSON.stringify(dr)), { layers: dr.layers.map(l => Object.assign({}, l, { hidden: x })) })), () => {}) !== F.FAIL);
    const okr = CO.fromRepo('home', hfile({ hidden: true }));
    C.ok('a repo view and a draft take hidden: true on a layer; false or anything else fails the file, with why', bad.length === 0 && okr !== F.FAIL && okr.layers[0].hidden === true
      && F.records().some(r => /hidden is true, or left out/.test(r.detail)), JSON.stringify(bad));
    const cpv = { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'cp', name: 'Pair', box: BX(0, 0, 200, 100), depth: 2, group: 'group1', hidden: true }, { id: 'sc', name: 'Agenda', box: BX(0, 120, 50, 50), depth: 1, section: 'agenda', hidden: true }] };
    const cpr = CO.fromRepo('home', cpv);
    C.ok('...a copy of a group and a section can be hidden too', cpr !== F.FAIL && cpr.layers.every(l => l.hidden === true), JSON.stringify(F.records()));
    /* merge: hidden is a field of its own */
    const mb = { name: 'Home', layers: dep([{ id: 'a', name: 'A', box: B0 }, { id: 'b', name: 'B', box: B0 }]) }, hide = (v, id) => ({ name: v.name, layers: v.layers.map(l => l.id === id ? Object.assign({}, l, { hidden: true }) : l) });
    const mm = (lo, re) => { const m = attempt(W, 'm', () => CO.merge(mb, lo, re, [])).value; return m && m !== F.FAIL ? m.layers.map(l => l.id + (l.hidden === true ? '-' : '+')).join() : m; };
    C.ok('merge: hidden only in the repo comes in; hidden only here is kept; shown again only in the repo comes in; both changed: this computer\'s', mm(mb, hide(mb, 'b')) === 'a+,b-' && mm(hide(mb, 'a'), mb) === 'a-,b+'
      && !('hidden' in attempt(W, 'm', () => CO.merge(hide(mb, 'a'), hide(mb, 'a'), mb, [])).value.layers[0]) && attempt(W, 'm', () => CO.merge(mb, hide(mb, 'a'), mb, [])).value.layers[0].hidden === true, JSON.stringify([mm(mb, hide(mb, 'b')), mm(hide(mb, 'a'), mb)]));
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

  /* 1.8.194 (composer 11; Matthew 2026-12-20: "ok make sure your versioning is up to date, then", answering whether the composer
   * should write an app's logic next): an app made from views is changed through the agent too. Its run's from is its circuit,
   * the parts it owns and its screens (null when it has none); the agent writes the whole circuit, owns and screens, art null;
   * the result is checked (an app's screens file, the circuit loads with those parts, facts call its functions, every Button's
   * event is taken), tried on a copy of its data and approved into the atlas repo. Made-up data only (a water counter). */
  { const WC = 'atlas := struct{glasses:?int}\nfacts := struct{count:int, said:string}\nCount()<reads>:int =\n  if (G := Atlas.glasses?):\n    G\n  else:\n    0\n'
      + 'Facts()<reads>:facts = facts{count := Count(), said := "{Count()} glasses so far"}\nAddGlass()<transacts><decides>:void = { set Atlas.glasses = option{Count() + 1} }\nAdd.Subscribe(AddGlass)\n';
    const scr = { format: 'exp7-screens/1', pieces: {}, screens: { view1: { facts: { fn: 'Facts', args: {} }, parts: [{ c: 'Heading', key: 't', text: { $: 'said' } }, { c: 'Button', key: 'add', label: 'Add a glass', fires: 'Add' }] } } };
    const wrec = { format: 'exp7-app/3', id: 'water', name: 'Water', language: L.version(), owns: [], using: [], uses: [], views: ['view1'], circuit: '', base: null };
    const s = CO.start(); CO.act(s, 'composer:dismiss'); F.clear();
    CO.yours(s, [{ id: 'water', name: 'Water', kind: 'views' }]); CO.mine(s, [{ id: 'water', name: 'Water', kind: 'views' }]);
    const y0 = await lay(s, 390);
    C.ok('Your apps gives an app made from views Edit, with where its run stands (1.8.194)', !y0.failed && y0.records.length === 0 && y0.hits.includes('composer:appedit:water') && texts(y0.L).includes('No brief yet') && !y0.hits.includes('composer:applayout:water'), JSON.stringify(y0.records));
    C.ok('Edit opens its app screen', CO.act(s, 'composer:appedit:water') === true && s.route === 'app' && s.app === 'water');
    CO.appRepo(s, 'water', { record: Object.assign({}, wrec, { base: { app: 'budget', as: 'instance' } }), screens: null, art: null });
    C.ok('a record in the repo that is not an app made from views says why', /not one the composer reads/.test(s.mine.water.repo.why));
    CO.appRepo(s, 'water', { record: JSON.parse(JSON.stringify(wrec)), screens: null, art: {} });
    C.ok('...and so does an art pack for it: its art is its views\' layers', /an app made from views has no art pack/.test(s.mine.water.repo.why));
    CO.appRepo(s, 'water', { record: JSON.parse(JSON.stringify(wrec)), screens: [], art: null });
    C.ok('...and a screens file that is not an object', /its screens file is not a JSON object/.test(s.mine.water.repo.why));
    CO.appRepo(s, 'water', { record: JSON.parse(JSON.stringify(wrec)), screens: null, art: null }); s.bridge = true;
    const y1 = await lay(s, 390);
    C.ok('with no screens file yet it says it shows only its views\' art, and a brief can give it screens', !y1.failed && y1.records.length === 0 && !s.mine.water.repo.why
      && texts(y1.L).some(t => /^An app made from your views: its circuit \(its logic\), the parts of its data it owns, and its screens/.test(t))
      && texts(y1.L).includes('It has no screens in your atlas repo (screens/water.json), so it shows only its views\' art. A brief to your agent can give it screens.') && !texts(y1.L).some(t => /no art in your atlas repo/.test(t)), JSON.stringify(y1.records));
    s.fields.brief = 'Count the glasses of water I drink, with a button that adds one';
    C.ok('Start makes run1: from is its circuit, the parts it owns, screens null and art null', CO.act(s, 'composer:appbrief') === true
      && JSON.stringify(CO.appDraft(s, 'water')) === JSON.stringify({ format: 'exp7-app-draft/5', id: 'water', name: 'Water', run: { id: 'run1', brief: 'Count the glasses of water I drink, with a button that adds one', section: null, from: { circuit: '', owns: [], screens: null, art: null }, stages: [null, null, null, null], approved: [null, null, null, null], asked: null, result: null } })
      && CO.fromAppDraft('water', JSON.parse(JSON.stringify(CO.appDraft(s, 'water')))) !== F.FAIL && CO.appState(s, 'water') === 'stages', JSON.stringify(CO.appDraft(s, 'water')));
    C.ok('the water app\'s four stages written and approved', passApp(s, 'water') === true && CO.appState(s, 'water') === 'agent');
    const give = (g) => { CO.appTake(s, [{ id: 'water', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(s, 'water'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(s, 'water').run)), { result: Object.assign({ round: 0, text: 'A water counter', circuit: WC, owns: ['glasses'], screens: JSON.parse(JSON.stringify(scr)), art: null }, g) }) }) }], []); return CO.checked(s, 'water'); };
    F.clear(); const ok0 = give({});
    C.ok('the agent\'s water counter (circuit, owns glasses, one screen with a Heading and a Button) passes its checks and waits for your review', ok0 === null && CO.appState(s, 'water') === 'review', ok0);
    const ch = CO.changes({ circuit: '', owns: [], screens: null, art: null }, CO.appDraft(s, 'water').run.result);
    C.ok('what it changes: circuit lines, the part it owns now, and new screens; no art line', JSON.stringify(ch) === JSON.stringify(['Circuit: 10 lines put in, 0 taken out.', 'Owns: glasses added.', 'Screens: new, 1 screen (your atlas repo has none for it).']), JSON.stringify(ch));
    const y2 = await lay(s, 390);
    C.ok('the screen shows the change with Try it, Approve and Ask for changes, and says Try it opens the app', !y2.failed && y2.records.length === 0 && texts(y2.L).includes('Owns: glasses added.') && ['composer:apptry', 'composer:appapprove', 'composer:appask'].every(h => y2.hits.includes(h))
      && texts(y2.L).some(t => /^Try it opens the app with this change on a copy of its data/.test(t)), JSON.stringify(y2.records));
    const tr = CO.appTry(s), ap = CO.appApprove(s);
    C.ok('Try it gives the circuit loaded as the app\'s with what it owns, and its screens', tr !== F.FAIL && tr.kind === 'views' && tr.id === 'water' && tr.circuit.invalid.length === 0 && tr.circuit.owns.join() === 'glasses' && tr.screens.screens.view1.parts.length === 2 && tr.art === null, JSON.stringify(Object.keys(tr)));
    C.ok('Approve gives its record with the new circuit and owns (all else as the repo holds it), the screens, and no art', ap !== F.FAIL && ap.kind === 'views' && JSON.stringify(ap.record) === JSON.stringify(Object.assign({}, wrec, { owns: ['glasses'], circuit: WC })) && ap.art === null, JSON.stringify(ap));
    const b1 = give({ owns: [] });
    C.ok('a circuit that sets a part it does not own fails its checks: its set is left out at load', CO.appState(s, 'water') === 'bad' && /^its circuit has [0-9]+ parts? that do(es)? not load, the first AddGlass: .*changes Atlas\.glasses, which this circuit doesn't own/.test(b1), b1);
    const sc2 = JSON.parse(JSON.stringify(scr)); sc2.screens.view1.parts[1].fires = 'Nope';
    const b2 = give({ screens: sc2 });
    C.ok('a Button whose event no handler takes fails its checks and says which', b2 === 'its screens: screen view1: a Button fires Nope, and no handler of its circuit takes Nope', b2);
    const sc3 = JSON.parse(JSON.stringify(scr)); sc3.screens.view1.parts.push({ c: 'Title', key: 'x', text: 'Water' });
    const b3 = give({ screens: sc3 });
    C.ok('a part an app\'s screen does not show fails its checks', /^its screens: screens\/water\.json: screen view1: a Title, which is not Heading, Note, Button, Field or Line$/.test(b3), b3);
    const sc4 = JSON.parse(JSON.stringify(scr)); sc4.screens.view1.facts.fn = 'Nowhere';
    const b4 = give({ screens: sc4 });
    C.ok('facts that call a function the circuit does not have fail its checks', b4 === 'its screens: screen view1: its facts call Nowhere, which the circuit does not have', b4);
    const b5 = give({ art: { format: 'exp7-art-pack/1', pack: 'x', version: 1, pieces: [] } });
    C.ok('an art pack in its result fails its checks: its art is its views\' layers', /^an app made from views has no art pack/.test(b5) && CO.appTry(s) === F.FAIL && CO.appApprove(s) === F.FAIL, b5);
    const sc5 = JSON.parse(JSON.stringify(scr)); sc5.screens.view1.parts = [{ if: 'count', then: [{ c: 'Button', key: 'b', label: 'Again', fires: 'Gone' }] }];
    const b6 = give({ screens: sc5 });
    C.ok('...a Button inside an if is checked too', b6 === 'its screens: screen view1: a Button fires Gone, and no handler of its circuit takes Gone', b6);
    give({});
    CO.appRepo(s, 'water', { record: Object.assign({}, wrec, { owns: ['glasses'], circuit: WC }), screens: JSON.parse(JSON.stringify(scr)), art: null });
    C.ok('once your atlas repo holds it, it is done, and Approve says so', CO.appState(s, 'water') === 'done' && CO.appApprove(s) === F.FAIL && /already holds it/.test(s.note.text) && CO.appTry(s) !== F.FAIL);
    for (const w of [390, 1240]) { const sl = await lay(s, w); C.ok('the app screen of an app made from views lays out at ' + w + ' with no failure', !sl.failed && sl.records.length === 0, JSON.stringify(sl.records)); }
    C.ok('the prompt tells the agent how an app made from views is written: owns, Heading, Note and Button, fires, art null', /An app made from views: its circuit is its logic/.test(CO.steps().replace(/\s+/g, ' '))
      && /owns lists the top-level Atlas fields it sets/.test(CO.steps().replace(/\s+/g, ' ')) && /Its parts are only Heading \{ key, text \}, Note \{ key, text \}, Button \{ key, label, fires \}, Field \{ key, label, value, kind, fires, arg \}/.test(CO.steps().replace(/\s+/g, ' '))
      && /every Button and Field of an app made from views must fire an event the circuit takes/.test(CO.steps().replace(/\s+/g, ' ')) && /Its art is null, in from and in your result/.test(CO.steps().replace(/\s+/g, ' ')));

    /* the shell: Edit's files, Try it on a copy of its data, Approve, and a press while a change is tried */
    const sh = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const fn = n => { const m3 = new RegExp('^(?:async )?function ' + n + '\\(', 'm').exec(sh); if (!m3) throw new Error('no ' + n + ' in the shell');
      const rest = sh.slice(m3.index), e = /\n(?=(?:async )?function |\/\*|const |let |addEventListener)/.exec(rest.slice(1)); return rest.slice(0, e ? e.index + 1 : rest.length); };
    C.ok('the shell lists every app made from views as one the agent can change, and instances only while Budget is not paused', /C\.mine\(CM\.st,own\.filter\(a=>a\.base===null\)\.map\(a=>\(\{id:a\.id,name:a\.name,kind:"views"\}\)\)\.concat\(pausedApp\("budget"\)\?\[\]:/.test(fn('composerMine')));
    C.ok('...reads an app made from views with no art pack, and no screens file as screens null', /if\(views\)\{C\.appRepo\(CM\.st,id,\{record:f\.file\.value,screens:v,art:null\}\)/.test(fn('composerAppRepo')) && /if\(!\(views&&r\.status===404\)\)return said/.test(fn('composerAppRepo')));
    C.ok('...tries it in its own slot on a copy of its data, and Approve sends no art for it', /await userAppMount\(got\.id,\{circuit:got\.circuit,file:sf\.file,db:tryDb\(got\.id\)\}\)/.test(fn('composerAppTry')) && /copyDb\(instanceDb\(got\.id\),tryDb\(got\.id\)\)/.test(fn('composerAppTry'))
      && /sameArt=got\.kind==="views"\|\|/.test(fn('composerAppApprove')));
    C.ok('...a tried app reads and keeps its data in the copy, and runs the tried circuit', /UA\.trial&&UA\.id===id\?UA\.trial\.db:instanceDb\(id\)/.test(fn('userAppDb')) && /c=UA\.trial\?UA\.trial\.circuit:a\.circuit;/.test(fn('userAppKept')) && /const p=K\.propose\(ev,args\)/.test(fn('userAppFire'))
      && /C\.appOn\(a\.id,K,UA\.screens\.file,u\.view,UA\.atlas\)/.test(fn('userAppPartsOf')));
    const out = await (async () => { try {
      const names = ['userAppFire', 'userAppKept'], src = names.map(fn).join('\n');
      const mk = new Function('window', 'UA', 'AA', 'rec', 'userAppKeep', 'userAppDraw', 'var ubQueue = function (id) { (UA.__q = UA.__q || []).push(id); };\n' + src + '\nreturn {' + names.join(',') + '};');
      F.clear(); const ld = A.load({ builtIn: [], atlas: [Object.assign({}, wrec, { owns: ['glasses'], circuit: WC.replace('option{Count() + 1}', 'option{Count() + 0}') })] });
      const tld = A.load({ builtIn: [], atlas: [Object.assign({}, wrec, { owns: ['glasses'], circuit: WC })] });
      const kept = [], UA = { id: 'water', view: 'view1', atlas: {}, dataWhy: null, firing: false, screens: null, trial: { circuit: tld.apps.water.circuit, file: null, db: 'exp7-app-water-try-v1' }, k: null, rev: 0 };
      const f = mk({ Exp7Fail: F, Exp7Lang: L, Exp7Composer: CO }, UA, { result: ld }, () => {}, async (id, a) => { kept.push(JSON.stringify(a)); return true; }, () => {});
      await f.userAppFire('Add', {}); await f.userAppFire('Add', {});
      return { ok: true, value: { atlas: UA.atlas, kept } }; } catch (e) { return { ok: false, error: String(e && e.stack || e) }; } })();
    C.ok('...a press while a change is tried runs the tried circuit (the app\'s own adds nothing here)', out.ok && JSON.stringify(out.value.atlas) === '{"glasses":2}' && out.value.kept.length === 2, out.error || JSON.stringify(out.value)); }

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
    const s = CO.start(); CO.act(s, 'composer:dismiss'); CO.repo(s, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'one', name: 'Page one', box: B0, depth: 2, art: JS('a') }, { id: 'two', name: 'Page two', box: Object.assign({}, B0, { x: 400 }), depth: 1, art: JS('a') }] } }]);
    const wrec = { format: 'exp7-app/3', id: 'pages', name: 'Pages', language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null };
    CO.yours(s, [{ id: 'pages', name: 'Pages', kind: 'views' }]); CO.mine(s, [{ id: 'pages', name: 'Pages', kind: 'views' }]); CO.act(s, 'composer:appedit:pages');
    CO.appRepo(s, 'pages', { record: JSON.parse(JSON.stringify(wrec)), screens: null, art: null }); s.bridge = true; s.fields.brief = 'Two pages, with buttons between them'; CO.act(s, 'composer:appbrief');
    const give = (sc) => { CO.appTake(s, [{ id: 'pages', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(s, 'pages'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(s, 'pages').run)), { result: { round: 0, text: 'Two pages', circuit: PC, owns: ['page'], screens: sc, art: null } }) }) }], []); return CO.checked(s, 'pages'); };
    const k0 = give(pscr()), k1 = give((() => { const x = pscr(); x.screens.home.shows.three = on(3); return x; })()), k2 = give((() => { const x = pscr(); x.screens.other = { parts: [], shows: { one: 'page' } }; return x; })());
    C.ok('the composer passes a two-page result, and refuses one whose shows names a layer the view does not have, or a view it does not have', k0 === null && k1 === 'its screens: screen home shows three, which is not a layer of home'
      && k2 === 'its screens: screen other shows layers of other, which is not one of your views here', JSON.stringify([k0, k1, k2]));
    C.ok('the prompt tells the agent how to write pages: shows, conditions, the page in the app\'s data and Buttons that change it', /Pages: a screen may also have shows, \{ LAYER: condition \}/.test(CO.steps().replace(/\s+/g, ' ')) && /So pages are overlapping layers/.test(CO.steps().replace(/\s+/g, ' ')));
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
    const fs = CO.start(); CO.act(fs, 'composer:dismiss'); CO.repo(fs, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'one', name: 'Page', box: B0, depth: 1, art: JS('a') }] } }]);
    const frec = { format: 'exp7-app/3', id: 'fields', name: 'Fields', language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null };
    CO.yours(fs, [{ id: 'fields', name: 'Fields', kind: 'views' }]); CO.mine(fs, [{ id: 'fields', name: 'Fields', kind: 'views' }]); CO.act(fs, 'composer:appedit:fields');
    CO.appRepo(fs, 'fields', { record: JSON.parse(JSON.stringify(frec)), screens: null, art: null }); fs.bridge = true; fs.fields.brief = 'A name and what I saved'; CO.act(fs, 'composer:appbrief');
    const fgive = (circ, sc) => { CO.appTake(fs, [{ id: 'fields', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(fs, 'fields'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(fs, 'fields').run)), { result: { round: 0, text: 'Two fields', circuit: circ, owns: ['name', 'saved'], screens: sc, art: null } }) }) }], []); return CO.checked(fs, 'fields'); };
    const g0 = fgive(FC, fscr()), g1 = fgive(FC.replace('SetName(Text:string)', 'SetName(Who:string)').replace('option{Text}', 'option{Who}'), fscr()),
      g2 = fgive(FC.replace('SetSaved(Amount:float)', 'SetSaved(Amount:string)').replace('saved:?float}', 'saved:?string}').replace('Saved()<reads>:float', 'Saved()<reads>:string').replace('    0.0', '    ""').replace('saved:float}', 'saved:string}'), fscr()),
      g3 = fgive(FC, fscr([fld({ key: 'x', fires: 'Gone' })])), g4 = fgive(FC.replace('Named.Subscribe(SetName)', 'Named.Subscribe(SetName)\nNamed.Subscribe(SetSaved)'), fscr());
    C.ok('the composer passes the two-field result, and refuses one whose handler takes another parameter or another type, a Field whose event no handler takes, or an event with a handler that takes another name',
      g0 === null && g1 === 'its screens: screen home: a Field fires Named with Text, and its handler SetName takes Who' && g2 === 'its screens: screen home: a number Field gives Amount as a float, and SetSaved takes it as a string'
      && g3 === 'its screens: screen home: a Field fires Gone, and no handler of its circuit takes Gone' && g4 === 'its screens: screen home: a Field fires Named with Text, and its handler SetSaved takes Amount', JSON.stringify([g0, g1, g2, g3, g4]));
    const fst = CO.steps().replace(/\s+/g, ' ');
    C.ok('the prompt tells the agent how to write a Field: a box to type into, value, kind text, number or date (1.8.202), arg, Enter fires its event with what was typed, its handlers take exactly that parameter',
      /A Field is a box to type into: value is what it shows/.test(fst) && /kind is "text", "number" or "date" and arg names a parameter, both written out; Enter fires its event with one argument, arg, what was typed: text as a string \(at most 200 characters\), a number as a float, a date as an int, the day \(as Day\[S\] gives\)/.test(fst) && /Every handler of that event takes exactly that one parameter, a string, a float or an int/.test(fst));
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
    const ls = CO.start(); CO.act(ls, 'composer:dismiss'); CO.repo(ls, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'one', name: 'Page', box: B0, depth: 1, art: JS('a') }] } }]);
    CO.yours(ls, [{ id: 'list', name: 'List', kind: 'views' }]); CO.mine(ls, [{ id: 'list', name: 'List', kind: 'views' }]); CO.act(ls, 'composer:appedit:list');
    CO.appRepo(ls, 'list', { record: { format: 'exp7-app/3', id: 'list', name: 'List', language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null }, screens: null, art: null }); ls.bridge = true; ls.fields.brief = 'A list I add to and remove from'; CO.act(ls, 'composer:appbrief');
    const lgive = (circ, sc) => { CO.appTake(ls, [{ id: 'list', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ls, 'list'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ls, 'list').run)), { result: { round: 0, text: 'A list', circuit: circ, owns: ['things', 'next'], screens: sc, art: null } }) }) }], []); return CO.checked(ls, 'list'); };
    const h0 = lgive(LC, lscr()), h1 = lgive(LC.replace('RemoveThing(Id:int)', 'RemoveThing(Which:int)').replace('T.id <> Id', 'T.id <> Which'), lscr()),
      h2 = lgive(LC.replace('AddThing(Name:string, Amount:float)', 'AddThing(Name:string, Amount:string)').replace('amount:float}', 'amount:string}'), lscr()),
      h3 = lgive(LC, lscr(lparts().map(p => ('each' in p) ? { each: 'rows', as: 'r', parts: [{ c: 'Button', key: 'remove', label: 'Remove', fires: 'Remove' }] } : p))),
      h4 = lgive(LC.replace('AddThing(Name:string, Amount:float)', 'AddThing(Name:string)').replace(', amount := Amount}', ', amount := 0.0}'), lscr());
    C.ok('the composer passes the list result, and refuses a Button whose handler takes another name, a taken Field\'s value as another type, a Button that sends nothing to a handler that takes something, or one that sends more than its handler takes',
      h0 === null && h1 === 'its screens: screen home: a Button fires Remove with Id, and its handler RemoveThing takes Which' && h2 === 'its screens: screen home: a number Field gives Amount as a float, and AddThing takes it as a string'
      && h3 === 'its screens: screen home: a Button fires Remove with nothing, and its handler RemoveThing takes Id' && h4 === 'its screens: screen home: a Button fires Add with Name, Amount, and its handler AddThing takes Name', JSON.stringify([h0, h1, h2, h3, h4]));
    const lst = CO.steps().replace(/\s+/g, ' ');
    C.ok('the prompt tells the agent about forms, with and takes: a Field may leave fires out, a Button sends its with pairs and the Fields it takes, and its handlers take exactly those',
      /A Field may leave fires out: it is then a box of a form, and Enter does nothing/.test(lst) && /A Button may also have with, a list of \[ARG, value\] pairs \(at most 16\)/.test(lst) && /and takes, a list of the keys of Fields of its screen/.test(lst) && /Every handler of a Button's event takes exactly those parameters, by name/.test(lst));
    const lsh2 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    C.ok('the shell: userapp:press:N presses the Button at that place, sends what Exp7Composer.pressArgs gives or says why; a Field with no fires does nothing on Enter',
      /const b=\/\^userapp:press:\(\[0-9\]\{1,4\}\)\$\/\.exec\(a\);if\(b\)return userAppPress\(\+b\[1\]\);/.test(lsh2) && /function userAppPress\(i\)\{/.test(lsh2) && /const t=C\.pressArgs\(p,UA\.parts,texts\);/.test(lsh2)
      && /return userAppFire\(p\.fires,t\.args(,p\.label)?\)\}/.test(lsh2) && /onsubmit:\(\)=>\{if\(!Object\.prototype\.hasOwnProperty\.call\(p,"fires"\)\)return;/.test(lsh2)); }

  /* 1.8.198 (Matthew 2026-12-20: "Point at ue6-main"): exp7-platform is now a fork of Unreal Engine whose default branch is
   * ue6-main, with no main, so every launcher reads exp7-platform/release.json on ue6-main. The launchers sit beside the lean
   * (../launcher), as in the platform repo. */
  { const ldir = leanDir ? leanDir.replace(/exp7-platform\/?$/, '') + 'launcher/' : null, srcs = {};
    for (const f of ['exp7-launcher.html', 'budget-launcher.html', 'demo-launcher.html']) {
      const t = ldir && existsSync(ldir + f) ? readFileSync(ldir + f, 'utf8') : '', m = /SRC=Object\.freeze\((\{[^}]*\})\)/.exec(t); srcs[f] = m ? JSON.parse(m[1]) : null; }
    C.ok('1.8.198: each launcher reads its release from exp7-platform/release.json on ue6-main, and from nothing else', Object.values(srcs).every(v => v && JSON.stringify(v) === '{"owner":"MatthewGRodriguez","repo":"exp7-platform","ref":"ue6-main","path":"exp7-platform/release.json"}'), JSON.stringify(srcs));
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
    const cst = CO.steps().replace(/\s+/g, ' ');
    C.ok('the prompt tells the agent about Line, on, align and quiet: a part placed on a layer draws over its art and shrinks to fit, a layer whose only part is a Button is that Button, and (since 1.8.200) a Field may be placed too',
      /Its parts are only Heading \{ key, text \}, Note \{ key, text \}, Button \{ key, label, fires \}, Field \{ key, label, value, kind, fires, arg \} and Line \(below\)/.test(cst) && /A Line \{ key, start, end \} is one line: start at its start and end at its end/.test(cst)
      && /Heading, Note, Line, Button and Field may have on, the id of a layer of that view \(an art layer or a copy of a group, not turned\), written out/.test(cst) && /a layer whose only part is a Button is that Button, and the layer's art is how it looks/.test(cst)
      && /A Field may have on too: a layer whose only part is a Field is that box to type into/.test(cst));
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
    const gh = async (p, o) => { o = o || {}; const m = o.method || 'GET', path = decodeURIComponent(p.split('?')[0].replace(/^\/repos\/tester\/atlas\/contents\//, '')); ghLog.push(m + ' ' + path + (o.body && o.body.sha ? ' sha=' + o.body.sha : ''));
      const f = files.get(path);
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
    const bn = ['ubPath', 'ubRepo', 'ubDb', 'ubKv', 'ubLoadKey', 'ubStoreKey', 'ubCode', 'ubParseCode', 'ubDevice', 'ubAad', 'ubSeal', 'ubOpen', 'ubState', 'ubSay', 'ubView', 'ubPut', 'ubMeta', 'ubPush', 'ubQueue', 'ubCheck', 'ubRestore', 'ubReplace', 'ubUseCode', 'ubAct',
      'bsKeyId', 'bsGzip', 'bsGunzip', 'bsTime', 'b64', 'hex', 'userAppBig'];
    const bsrc = 'const UB_DB="exp7-apps-sync-v1",UB_FMT="exp7-app-backup/1",UB_PREFIX="exp7-apps-key-1",SEAL2="exp7-sealed/2",SHELL_VERSION="test";\nconst UB={key:null,keyId:null,note:{},typed:"",q:Promise.resolve()};\n' + bn.map(fn1).join('\n');
    const mkB = () => { const env = { draws: 0, kept: [], aside: [], mounts: 0, recs: [] }, UA = { id: 'app1', trial: null, none: false }, S = { cfg: { owner: 'tester', repo: 'atlas', branch: 'main', tok: 'made-up-token' } };
      const local = { atlas: { name: 'Ann' } };
      const f = new Function('window', 'Exp7Codec', 'Exp7Fail', 'indexedDB', 'gh', 'S', 'UA', 'rec', 'userAppDraw', 'userAppAtlas', 'userAppKeep', 'userAppKeepAs', 'userAppMount', 'u8b64', 'b64u8', 'b64url', 'unb64url', 'navigator',
        bsrc + '\nreturn {' + bn.join(',') + ', UB};')({ Exp7Codec: W.Exp7Codec, Exp7Fail: F }, W.Exp7Codec, F, indexedDB, gh, S, UA, (k, st, d) => env.recs.push(k + ':' + st), () => { env.draws++; },
        async () => ({ atlas: JSON.parse(JSON.stringify(local.atlas)), none: false }), async (id, a) => { env.kept.push([id, JSON.stringify(a)]); local.atlas = a; return true; }, async (id, k, a) => { env.aside.push([id, k, JSON.stringify(a)]); return true; },
        async () => { env.mounts++; }, u8b64, b64u8, b64url, unb64url, { clipboard: { writeText: async t => { env.copied = t; } } });
      return { f, env, UA, S, local }; };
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
    F.clear(); let sealFail = null; try { await A1.f.ubSeal('app1', { f() {} }); } catch (e) { sealFail = e.message; }
    C.ok('...data E7C2 cannot hold is not sealed (recorded): the backup is not changed', /could not be written as E7C2/.test(sealFail) && recs().some(x => /exp7-app-backup\/1/.test(x)), JSON.stringify([sealFail, recs()]));
    C.ok('the shell backs up after each change kept (not while a change is tried), checks the backup when the app opens, and its buttons (Restore, Replace, Copy key code, Use key code) are userapp:backup acts',
      /UA\.said=null;if\(!UA\.trial\)ubQueue\(id,next\);/.test(fn1('userAppFire')) && /if\(!UA\.trial&&!da\.why\)ubCheck\(id,UA\.none\)/.test(sh1) && /const bk=\/\^userapp:backup:\(restore\|replace\|copy\|code\)\$\/\.exec\(a\);if\(bk\)return ubAct\(bk\[1\]\);/.test(fn1('userAppAct'))
      && /backup:UA\.trial\|\|!S\.cfg\?null:ubView\(a\.id\)/.test(sh1));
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
    const ds = CO.start(); CO.act(ds, 'composer:dismiss'); CO.repo(ds, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'one', name: 'Page', box: B0, depth: 1, art: JS('a') }] } }]);
    const drec = { format: 'exp7-app/3', id: 'cash', name: 'Cash', language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null };
    CO.yours(ds, [{ id: 'cash', name: 'Cash', kind: 'views' }]); CO.mine(ds, [{ id: 'cash', name: 'Cash', kind: 'views' }]); CO.act(ds, 'composer:appedit:cash');
    CO.appRepo(ds, 'cash', { record: JSON.parse(JSON.stringify(drec)), screens: null, art: null }); ds.bridge = true; ds.fields.brief = 'A day I paid'; CO.act(ds, 'composer:appbrief');
    const dgive = (circ, sc) => { CO.appTake(ds, [{ id: 'cash', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ds, 'cash'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ds, 'cash').run)), { result: { round: 0, text: 'A date', circuit: circ, owns: ['name', 'on'], screens: sc, art: null } }) }) }], []); return CO.checked(ds, 'cash'); };
    const btn = { c: 'Button', key: 'add', label: 'Keep it', fires: 'Kept', takes: ['when'] };
    const FDB = FD + 'Keep(When:int)<transacts><decides>:void = { set Atlas.on = option{When} }\nKept.Subscribe(Keep)\n';
    const d0 = dgive(FD, dscr([dfld()].concat(notes))), d1 = dgive(FD.replace('SetOn(When:int)', 'SetOn(When:float)').replace('on:?int}', 'on:?float}').replace('On()<reads>:int', 'On()<reads>:float').replace('    0\n', '    0.0\n').replace('facts := struct{on:int', 'facts := struct{on:float'), dscr([dfld()])),
      d2 = dgive(FDB, dscr([dfld(), btn])), d3 = dgive(FDB.replace('Keep(When:int)', 'Keep(When:string)').replace('option{When} }\nKept', 'option{0} }\nKept'), dscr([dfld(), btn]));
    C.ok('1.8.202: the composer passes a date Field whose handler takes an int (and a Button that takes it), and refuses one whose handler takes it as a float or a string, saying so',
      d0 === null && d1 === 'its screens: screen home: a date Field gives When as an int, and SetOn takes it as a float' && d2 === null && d3 === 'its screens: screen home: a date Field gives When as an int, and Keep takes it as a string', JSON.stringify([d0, d1, d2, d3]));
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
      /UA\.typedFor\[f\]!==vt\)\{UA\.typed\[f\]=vt;UA\.typedFor\[f\]=vt\}/.test(fn2('userAppFields')) && /value:UA\.typed\[f\]/.test(fn2('userAppFields')) && /UA\.typed=\{\};UA\.typedFor=\{\};UA\.said=null;if\(!UA\.trial\)ubQueue\(id,next\);/.test(fn2('userAppFire'))
      && /if\(\/\^userapp:pick\/\.test\(a\)\)\{userAppPick\(a\);return\}/.test(fn2('userAppAct')) && /UA\.view=m\[1\];UA\.pick=null;userAppDraw\(\)/.test(fn2('userAppAct')) && /pick:UA\.pick[,}]/.test(sh2));
    /* the prompt */
    const dst = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.202: the prompt tells the agent about dates: a date Field\'s value and its Pick a day, today in the scope (never a fact named today), and the formatters day, longday and shortday',
      /A date Field's value is a day \(an int\), a day written YYYY-MM-DD or "" \(none yet\); it has a Pick a day button/.test(dst) && /always has today in its scope/.test(dst) && /its facts never give a field named today/.test(dst)
      && /"day" \(2026-12-20\), "longday" \(Sunday, December 20, 2026\) or "shortday" \(Sun, Dec 20\)/.test(dst));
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
    const mst = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.203: the prompt tells the agent about the money formatters and to show every amount through one, never as the number alone',
      /"money" \(1,234\.50\), "dollars" \(\$1,234\.50\) or "signed" \(\+1,234\.50, a minus below zero\)/.test(mst) && /Show every amount through one of these, never as the number alone \(42\.1\)/.test(mst));
  }
  /* 1.8.204 (Matthew 2026-12-20: "Start data names", the last gap the cash list made in the composer showed: the paused Budget
   * still owned items, joys and components, so an app of the person's own could not use Budget's names). A paused built-in is
   * not loaded and claims nothing. Made-up apps. */
  { const sh4 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    const recs = () => F.records().map(r => r.code + ' ' + r.context + ' ' + r.detail);
    const rec = (id, o) => Object.assign({ format: 'exp7-app/3', id: id, name: id, language: L.version(), owns: [], using: [], uses: [], views: ['home'], circuit: '', base: null }, o || {});
    const IC = 'thing := struct{name:string, amount:float}\natlas := struct{items:[string]thing, joys:[string]float}\nAdd(K:string, N:string)<transacts><decides>:void = { set Atlas.items[K] = thing{name := N, amount := 0.0} }\nAdded.Subscribe(Add)\n';
    const mine = rec('cash', { owns: ['items', 'joys'], circuit: IC });
    C.ok('1.8.204: the lean says 1.8.204 or later; the shell tells the composer its paused apps when it starts, and loads a person\'s apps with them',
      +/const SHELL_VERSION="1\.8\.(\d+)"/.exec(sh4)[1] >= 204 && /^const PAUSED_APPS=Object\.freeze\(\["budget","exp7"\]\);\n\/\*[^\n]*\*\/\nif\(window\.Exp7Composer\)window\.Exp7Composer\.pause\(PAUSED_APPS\);$/m.test(sh4)
      && /A\.load\(\{builtIn:built,atlas:recs,paused:PAUSED_APPS\}\)/.test(sh4));
    F.clear(); const g0 = A.load({ builtIn: built.apps, atlas: [mine] }), r0 = recs();
    C.ok('...before: with Budget not paused, an app claiming items and joys is refused them (Budget owns them), as it was',
      g0 !== F.FAIL && g0.owners.items === 'budget' && g0.owners.joys === 'budget' && r0.some(x => /claims items, which a built-in app owns/.test(x)) && r0.some(x => /claims joys, which a built-in app owns/.test(x)), JSON.stringify(r0));
    F.clear(); const g1 = A.load({ builtIn: built.apps, atlas: [mine], paused: ['budget', 'exp7'] }), r1 = recs();
    C.ok('1.8.204: with Budget paused, it is not loaded and claims nothing: the app owns items and joys, its circuit loads whole, and nothing is recorded; the composer still loads and owns views',
      g1 !== F.FAIL && !('budget' in g1.apps) && g1.owners.items === 'cash' && g1.owners.joys === 'cash' && !('components' in g1.owners) && g1.apps.cash.owns.join() === 'items,joys' && g1.apps.cash.circuit.invalid.length === 0
      && g1.owners.views === 'composer' && r1.length === 0, JSON.stringify([g1.owners, r1]));
    F.clear(); const g2 = A.load({ builtIn: built.apps, atlas: [mine, rec('other', { owns: ['items'], circuit: IC.replace('items:[string]thing, joys:[string]float', 'items:[string]thing') })], paused: ['budget'] }), r2 = recs();
    C.ok('...two of a person\'s apps claiming items: neither owns it, as ever (each claim fails alone)', g2 !== F.FAIL && !('items' in g2.owners) && g2.owners.joys === 'cash' && r2.filter(x => /claims items, which (cash|other) also claims/.test(x)).length === 2, JSON.stringify(r2));
    F.clear(); const g3 = A.load({ builtIn: built.apps, atlas: [rec('budget'), rec('exp7'), rec('cp', { base: { app: 'budget', as: 'copy' }, views: [] }), rec('inst', { base: { app: 'budget', as: 'instance' }, views: [] }),
      rec('user', { using: ['budget'] }), rec('lister', { using: ['composer'], uses: ['/budget/Budget.Rename'] }), mine], paused: ['budget', 'exp7'] }), r3 = recs();
    C.ok('...a person\'s app named budget or exp7, a copy or an instance of Budget, and one listing Budget\'s functions are left out alone, each saying Budget is paused; one using Budget loads without that use; the rest load',
      g3 !== F.FAIL && Object.keys(g3.apps).sort().join() === 'cash,composer,lister,user' && g3.apps.user.using.length === 0 && g3.apps.lister.uses.length === 0
      && r3.some(x => /apps:budget budget is a built-in app \(paused\)/.test(x)) && r3.some(x => /apps:exp7 exp7 is a built-in app \(paused\)/.test(x))
      && r3.some(x => /apps:cp its base budget is paused, so a copy of it opens nowhere until it is back/.test(x)) && r3.some(x => /apps:inst its base budget is paused, so an instance of it opens nowhere until it is back/.test(x))
      && r3.some(x => /uses budget, which is paused/.test(x)) && r3.some(x => /lists \/budget\/Budget\.Rename, but budget is paused/.test(x)), JSON.stringify(r3));
    const bads = [A.load({ builtIn: built.apps, atlas: [], paused: 'budget' }), A.load({ builtIn: built.apps, atlas: [], paused: ['budget', 'budget'] }), A.load({ builtIn: built.apps, atlas: [], paused: ['9x'] }), A.load({ builtIn: built.apps, atlas: [], pause: [] })];
    C.ok('...load fails whole, saying why, when paused is not a list of ids each once, or it is given a key it does not take', bads.every(x => x === F.FAIL));
    /* the composer's check: a result owning Budget's names passes while Budget is paused */
    const ps = CO.start(); CO.act(ps, 'composer:dismiss'); CO.repo(ps, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'one', name: 'Page', box: B0, depth: 1, art: JS('a') }] } }]);
    CO.yours(ps, [{ id: 'cash', name: 'Cash', kind: 'views' }]); CO.mine(ps, [{ id: 'cash', name: 'Cash', kind: 'views' }]); CO.act(ps, 'composer:appedit:cash');
    CO.appRepo(ps, 'cash', { record: rec('cash', { name: 'Cash' }), screens: null, art: null }); ps.bridge = true; ps.fields.brief = 'Budget\'s items, by its own names'; CO.act(ps, 'composer:appbrief');
    const pscr = { format: 'exp7-screens/1', pieces: {}, screens: { home: { parts: [{ c: 'Button', key: 'add', label: 'Add', fires: 'Added', with: [['K', 'a'], ['N', 'Coin jar']] }] } } };
    const pgive = (owns, tag) => { CO.appTake(ps, [{ id: 'cash', value: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ps, 'cash'))), { run: Object.assign(JSON.parse(JSON.stringify(CO.appDraft(ps, 'cash').run)), { result: { round: 0, text: 'Items', circuit: IC + '# ' + tag + '\n', owns: owns, screens: pscr, art: null } }) }) }], []); return CO.checked(ps, 'cash'); };
    const k0 = pgive(['items', 'joys'], 'before'); CO.pause(['budget', 'exp7']); const k1 = pgive(['items', 'joys'], 'paused'), pz = CO.paused().join();
    F.clear(); const pb = [CO.pause('budget'), CO.pause(['budget', 'budget']), CO.pause([1])], pz2 = CO.paused().join(), pr = recs(); CO.pause([]);
    C.ok('1.8.204: the composer on its own pauses nothing (a result setting items does not load: Budget owns it); once told Budget is paused (pause), it passes a result that owns items and joys, Budget\'s names',
      /OWNER, changes Atlas\.items, which this circuit doesn't own/.test(String(k0)) && k1 === null && pz === 'budget,exp7', JSON.stringify([k0, k1, pz]));
    C.ok('...pause takes a list of app ids, each once; anything else fails, saying so, and changes nothing', pb.every(x => x === F.FAIL) && pz2 === 'budget,exp7' && pr.length === 3 && pr.every(x => /pause takes a list of app ids, each once/.test(x)) && CO.paused().length === 0, JSON.stringify(pr));
    const pst = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.204: the prompt tells the agent a paused built-in owns nothing, so an app may keep Budget\'s names (items, joys, components)',
      /A paused built-in app owns nothing: while Budget is paused, its part names \(items, joys, components\) are free for an app of the person's own/.test(pst));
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
    const gst = CO.start(); CO.act(gst, 'composer:dismiss');
    CO.repo(gst, [{ id: 'home', value: { format: 'exp7-view/6', id: 'home', name: 'Home', board: BD, layers: [{ id: 'rows', name: 'Rows', box: { x: 0, y: 0, w: 300, h: 200, turn: 0 }, depth: 2, art: JS('rows') },
      { id: 'tilt', name: 'Tilt', box: { x: 0, y: 300, w: 100, h: 30, turn: 10 }, depth: 1, art: JS('tilt') }] } }]);
    const glw = g => CO.growLayersWhy(gst, { grow: g });
    C.ok('...the composer refuses a grow naming a layer the view does not have, or a turned one, and passes one naming its layers; its check runs with the other screens checks',
      glw({ home: ['rows'] }) === '' && glw({ home: ['nope'] }) === 'screen home grows nope, which is not a layer of home' && glw({ home: ['tilt'] }) === 'screen home grows Tilt, which is turned; only a layer that is not turned grows'
      && glw({ park: ['rows'] }) === 'screen park grows layers of park, which is not one of your views here' && glw({}) === '' && /\|\| growLayersWhy\(st, sf\)/.test(String(CO.appState)) === false, JSON.stringify([glw({ home: ['nope'] }), glw({ home: ['tilt'] })]));
    const lsrc = W.__blocks.find(b => b.key === 'composer').code;
    C.ok('...the result check calls growLayersWhy beside pagesWhy', /firesWhy\(sf, l\.circuit\.decls\) \|\| pagesWhy\(st, sf\) \|\| growLayersWhy\(st, sf\)/.test(lsrc));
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
    const gpr = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.205: the prompt tells the agent about grow (a list layer\'s rows never shrink as it grows), and the shell gives the app its grow',
      /Layers that grow: a screen may also have grow, a list of the ids of layers of that view \(1 to 64, each once/.test(gpr) && /so rows never shrink as the list grows/.test(gpr)
      && /u\.parts=on\.parts;u\.grow=on\.grow;/.test((W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || ''));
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
    const rp = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.206: the prompt tells the agent a Layer piece may have room, the space between the layer\'s edge and the parts placed on it', /The Layer piece may have room, \[top, right, bottom, left\] in view pixels, each 0 or more: the space the art keeps between the layer's edge and the parts an app places on it/.test(rp));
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
  /* 1.8.210 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the first gap Streaks showed: a stage card
   * listed its files only by name and sha256): Open on a stage's file reads it from the bridge, checks it against the stage's
   * sha256 and shows its text, bounded; a picture says it is not text, and a file that fails shows why. */
  { const enc = t => new TextEncoder().encode(t), hex = async u => Buffer.from(await crypto.subtle.digest('SHA-256', u)).toString('hex');
    const spec = '# Spec\n' + Array.from({ length: 260 }, (_, i) => 'line ' + (i + 1)).join('\n') + '\n' + 'x'.repeat(300) + '\n', specB = enc(spec), specH = await hex(specB);
    const o1 = CO.start(); CO.act(o1, 'composer:dismiss'); o1.fields.view = 'Streaks'; CO.act(o1, 'composer:newview'); o1.fields.layer = 'Card'; CO.act(o1, 'composer:add');
    CO.act(o1, 'composer:open:layer1'); o1.fields.brief = 'A card'; CO.act(o1, 'composer:brief');
    const od = CO.draft(o1, 'view1'); od.layers[0].run.stages[0] = { input: 'a'.repeat(64), result: { text: 'Refs', files: [{ name: 'notes/spec.txt', sha256: specH }, { name: 'refs/card.png', sha256: 'b'.repeat(64) }] } };
    CO.take(o1, [{ id: 'view1', value: od }], []);
    const g0 = await lay(o1, 390);
    C.ok('1.8.210: each of a stage\'s files has Open, and nothing shows before it is pressed', !g0.failed && g0.hits.includes('composer:file:0_0') && g0.hits.includes('composer:file:0_1') && !g0.hits.includes('composer:closefile'), JSON.stringify(g0.records));
    F.clear();
    C.ok('...Open on a text file asks the shell to read it from the bridge at the run\'s path', CO.act(o1, 'composer:file:0_0') === true && o1.file.reading === true && o1.file.path === '/art/view1/layer1/run1/notes/spec.txt' && o1.file.sha256 === specH);
    const g1 = await lay(o1, 390);
    C.ok('...while it is read it says so, with Close in place of Open', !g1.failed && texts(g1.L).includes('Reading notes/spec.txt from the bridge.') && g1.hits.includes('composer:closefile') && !g1.hits.includes('composer:file:0_0'));
    C.ok('...what comes back for another file is not taken', CO.fileRead(o1, { path: '/art/view1/layer1/run1/other.md', bytes: specB, sha256: specH }) === F.FAIL && o1.file.reading === true);
    C.ok('...the file\'s text shows, bounded: ' + CO.READ.lines + ' lines, each cut at ' + CO.READ.line + ' characters, and a line says how many more there are', CO.fileRead(o1, { path: o1.file.path, bytes: specB, sha256: specH }) === true
      && o1.file.lines === 262 && o1.file.more === 62 && o1.file.cut === 0 && o1.file.text.split('\n').length === 200 && o1.file.text.startsWith('# Spec\nline 1\n'));
    for (const w of [390, 1240]) { const g2 = await lay(o1, w), tx = g2.failed ? [] : texts(g2.L);
      C.ok('...at ' + w + ' it lays out under its file, with what is not shown, and nothing is recorded', !g2.failed && g2.records.length === 0 && tx.some(t => t.startsWith('# Spec\nline 1')) && tx.includes('262 lines; 62 more lines are not shown.'), JSON.stringify(g2.failed ? g2.records : tx.slice(-6))); }
    const longB = enc('a\n' + 'y'.repeat(500) + '\n'); o1.file = null; CO.act(o1, 'composer:file:0_0'); o1.file.sha256 = await hex(longB);
    C.ok('...a line longer than ' + CO.READ.line + ' characters is cut and counted', CO.fileRead(o1, { path: o1.file.path, bytes: longB, sha256: o1.file.sha256 }) === true && o1.file.cut === 1 && o1.file.more === 0
      && o1.file.text === 'a\n' + 'y'.repeat(CO.READ.line) + '\u2026');
    CO.act(o1, 'composer:file:0_0'); F.clear();
    C.ok('...a file whose sha256 differs fails (composer:file) and shows why, none of its text', CO.fileRead(o1, { path: o1.file.path, bytes: enc('other'), sha256: 'c'.repeat(64) }) === F.FAIL
      && /sha256 differs/.test(o1.file.why) && o1.file.text === undefined && F.records().some(x => x.context === 'composer:file' && x.code === 'ART_INVALID'));
    CO.act(o1, 'composer:file:0_0'); const bin = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 0xff]); o1.file.sha256 = await hex(bin);
    C.ok('...a file that is not UTF-8 text fails and says so', CO.fileRead(o1, { path: o1.file.path, bytes: bin, sha256: o1.file.sha256 }) === F.FAIL && /is not text/.test(o1.file.why)
      && CO.utf8(enc('é ok')) === 'é ok' && CO.utf8(new Uint8Array([0xc3])) === null && CO.utf8(enc('a\u0000b')) === null);
    CO.act(o1, 'composer:file:0_0'); o1.file.sha256 = specH;
    C.ok('...a file the bridge does not give fails and says why', CO.fileRead(o1, { path: o1.file.path, why: 'the bridge said 404' }) === F.FAIL && /could not be read from the bridge \(the bridge said 404\)/.test(o1.file.why));
    const g3 = await lay(o1, 390);
    C.ok('...and the why shows under the file', !g3.failed && texts(g3.L).some(t => /notes\/spec\.txt could not be read from the bridge/.test(t)));
    C.ok('...a picture is not read: it says it is not text', CO.act(o1, 'composer:file:0_1') === true && o1.file.reading !== true && /refs\/card\.png is a picture, not text/.test(o1.file.why));
    C.ok('...Close, Back or opening another layer closes it', CO.act(o1, 'composer:closefile') === true && o1.file === null && (CO.act(o1, 'composer:file:0_0'), CO.act(o1, 'composer:back') === true && o1.file === null));
    CO.act(o1, 'composer:open:layer1'); F.clear();
    C.ok('...a stage file that is not there, or a stage still waiting, cannot be opened', CO.act(o1, 'composer:file:0_2') === F.FAIL && CO.act(o1, 'composer:file:1_0') === F.FAIL && CO.act(o1, 'composer:file:9_0') === F.FAIL && CO.act(o1, 'composer:file:x') === F.FAIL);
    const sh10 = (W.__blocks.find(b => !b.key && !b.type && /const SHELL_VERSION=/.test(b.code)) || {}).code || '';
    C.ok('1.8.210: the shell reads the open file with bridgeBytes, works out its sha256 and hands both to fileRead', /async function composerReadFile\(\)\{/.test(sh10) && /await bridgeBytes\(o\.path\)/.test(sh10)
      && /sha256:await digestHex\(b\.bytes\)/.test(sh10) && /C\.fileRead\(CM\.st,got\)/.test(sh10) && /if\(\/\^composer:file:\/\.test\(a\)&&CM\.st\.file&&CM\.st\.file\.reading===true\)composerReadFile\(\);/.test(sh10));
  }
  /* 1.8.211 (Matthew 2026-12-21, "Do all of them before we try and make our app"; the seventh gap Streaks showed: the setup
   * prompt's components list named the platform's own components, which an agent can read as offered): step 10 is for an
   * instance only and lists only the screens components; the others are named as art's and the platform's, and a screens
   * file that names one fails. */
  { const p11 = CO.steps(), s10 = p11.slice(p11.indexOf('10. Components'), p11.indexOf('11. Facts')), art = CO.artOnly(), EC = W.Exp7Components;
    C.ok('1.8.211: step 10 is for an instance of a built-in only, and lists the props of the screens components alone', /^10\. Components \(an instance of a built-in only\)\./.test(s10)
      && EC.budget.length > 20 && EC.budget.every(n => s10.includes('   ' + n + ': ' + EC.get(n).props.join(', ') + '.')) && art.every(n => !s10.includes('   ' + n + ': ')), s10.slice(0, 300));
    C.ok('...the platform\'s own components and the art pieces\' are named as not parts, and an app made from views is sent to step 8',
      ['TopBar', 'ChromeButton', 'Avatar', 'AppsPanel', 'AppCard', 'Gizmo', 'FocusRing', 'Panel', 'Chip'].every(n => art.includes(n) && !EC.budget.includes(n)) && s10.includes('(' + art.join(', ') + ')')
      && /they are not parts, and a screens file\s+that names one fails/.test(s10) && /An app made from views uses none of this step: its parts are only those step 8 names\./.test(s10)
      && art.length + EC.budget.length === EC.names().length);
    const sfOf = c => ({ pieces: {}, screens: { home: { parts: [{ c: c, key: 'k', component: 'TopBar', h: 44, slots: {} }] } } });
    C.ok('...a screens file that names a platform or art component fails with why; a screens component still passes', /a TopBar, which is a component for art and the platform, not a part of a screens file/.test(W.Exp7Screens.propsWhy(sfOf('TopBar')))
      && /a Gizmo, which is a component for art/.test(W.Exp7Screens.propsWhy(sfOf('Gizmo'))) && W.Exp7Screens.propsWhy({ pieces: {}, screens: { home: { parts: [{ c: 'Note', key: 'n', text: 'x' }] } } }) === '');
  }
  /* 1.8.212 (Matthew 2026-12-21, "I should not need to brief the agent that I approved"): the bridge script's --watch waits
   * until the drafts leave the agent work and tells it once; the prompt tells the agent to run it; a stage waiting on the
   * agent says the agent picks it up by itself. Made-up drafts in a made-up folder. */
  { const { spawnSync } = await import('node:child_process');
    const wd = mkdtempSync(join(tmpdir(), 'exp7-watch-')), wpy = join(wd, 'exp7-bridge.py'), wdr = join(wd, 'drafts');
    writeFileSync(wpy, CO.script()); mkdirSync(join(wdr, 'apps'), { recursive: true });
    const H = c => c.repeat(64), stg = c => ({ input: H(c), result: { text: 't', files: [] } });
    const run = (stages, approved, asked) => ({ id: 'run1', brief: 'b', stages, approved, asked });
    const put = (r) => writeFileSync(join(wdr, 'view1.json'), JSON.stringify({ format: 'exp7-view-draft/6', id: 'view1', name: 'V', board: BD, layers: [{ id: 'layer1', name: 'L', box: { x: 0, y: 0, w: 10, h: 10, turn: 0 }, depth: 1, run: r }] }));
    const W8 = (n) => Array(8).fill(null).map((x, i) => i < n ? H('a') : null);
    const watch = (secs) => { const r = spawnSync('python3', [wpy, '--watch', '--wait', String(secs), '--dir', wdr], { encoding: 'utf8', timeout: 20000 }); let v = null; try { v = JSON.parse(r.stdout); } catch (e) { v = null; } return { code: r.status, v, err: r.stderr }; };
    put(run([stg('a')].concat(Array(7).fill(null)), W8(1), null));
    const w1 = watch(2);
    C.ok('1.8.212: --watch tells the agent at once that the stage after an approved one is its to do (exit 0)', w1.code === 0 && !!w1.v && w1.v.waiting.length === 1
      && JSON.stringify(w1.v.waiting[0]) === JSON.stringify({ view: 'view1', layer: 'layer1', run: 'run1', stage: 2, why: 'next' }), JSON.stringify(w1));
    const w2 = watch(1);
    C.ok('...told once: watching again with nothing new waits and exits 3 with nothing, saying so', w2.code === 3 && !!w2.v && w2.v.waiting.length === 0 && /nothing new waits on you in 1 seconds/.test(w2.err), JSON.stringify(w2));
    put(run([stg('a'), stg('b')].concat(Array(6).fill(null)), W8(1), { stage: 1, text: 'Warmer' }));
    const w3 = watch(2);
    C.ok('...a change the person asks for is told, with its words', w3.code === 0 && w3.v.waiting.length === 1 && w3.v.waiting[0].why === 'asked' && w3.v.waiting[0].text === 'Warmer' && w3.v.waiting[0].stage === 2, JSON.stringify(w3));
    put(run([stg('a'), stg('c')].concat(Array(6).fill(null)), W8(1), { stage: 1, text: 'Warmer' }));
    const w4 = watch(1);
    C.ok('...the ask the agent has answered is not told again while the draft still holds it', w4.code === 3 && w4.v.waiting.length === 0, JSON.stringify(w4));
    put(run([stg('a'), stg('c')].concat(Array(6).fill(null)), W8(2), null));
    const APS = (approved, asked, result) => JSON.stringify({ format: 'exp7-app-draft/5', id: 'app1', name: 'A', run: { id: 'run1', brief: 'b', section: null, from: {}, stages: approved.map(a => a === null ? null : stg('s')), approved, asked, result } });
    writeFileSync(join(wdr, 'apps', 'app1.json'), APS([null, null, null, null], null, null));
    writeFileSync(join(wdr, 'broken.json'), '{ not json');
    const w5 = watch(2), why5 = w5.v ? w5.v.waiting.map(x => (x.view || x.app) + ':' + x.why + (x.stage ? x.stage : '')).sort().join() : '';
    C.ok('...approving the next stage and an app\'s first stage are each told; a draft that is not JSON is left out alone', w5.code === 0 && why5 === 'app1:next1,view1:next3', JSON.stringify(w5));
    writeFileSync(join(wdr, 'apps', 'app1.json'), APS(['x', 'x', 'x', 'x'], null, null));
    const w5b = watch(2);
    C.ok('1.8.215: an app with all four stages approved and no result is told its result is next', w5b.code === 0 && w5b.v.waiting.length === 1 && w5b.v.waiting[0].app === 'app1' && w5b.v.waiting[0].why === 'result', JSON.stringify(w5b));
    writeFileSync(join(wdr, 'apps', 'app1.json'), APS(['x', 'x', 'x', 'x'], { round: 1, text: 'Bigger' }, { round: 0 }));
    const w6 = watch(2);
    C.ok('...an app ask above the result\'s round is told', w6.code === 0 && w6.v.waiting.length === 1 && w6.v.waiting[0].app === 'app1' && w6.v.waiting[0].round === 1, JSON.stringify(w6));
    const w7 = spawnSync('python3', [wpy, '--watch', '--wait', '0', '--dir', wdr], { encoding: 'utf8' });
    C.ok('...--wait is 1 to 3600 seconds, else it stops and says so', w7.status === 1 && /--wait is 1 to 3600 seconds/.test(w7.stderr));
    rmSync(wd, { recursive: true, force: true });
    const pw = CO.steps().replace(/\s+/g, ' ');
    C.ok('1.8.212: the prompt tells the agent to run --watch after each stage or app result and never to wait to be told', /run python3 ~\/Exp7\/exp7-bridge\.py --watch after you set a stage or an app result/.test(pw) && /it exits 3 with nothing after 540 seconds, and then you run it again/.test(pw)
      && /Never stop to wait for the person to tell you in your chat to carry on/.test(pw));
    const ws = CO.start(); CO.act(ws, 'composer:dismiss'); ws.fields.view = 'V'; CO.act(ws, 'composer:newview'); ws.fields.layer = 'L'; CO.act(ws, 'composer:add'); CO.act(ws, 'composer:open:layer1'); ws.fields.brief = 'A card'; CO.act(ws, 'composer:brief');
    const gw = await lay(ws, 390);
    C.ok('...a stage waiting on the agent says the agent picks it up by itself', !gw.failed && texts(gw.L).filter(t => t === 'Your agent picks this up by itself: there is no need to tell it.').length === 1);
  }
  /* 1.8.213 (Matthew 2026-12-21: "the svg file attached needs to render when I press open"): an opened .svg stage file draws as
   * its picture in Exp7's own drawing, its text placed over it; what is not drawn is named. Made-up files. */
  { const enc = t => new TextEncoder().encode(t), hex = async u => Buffer.from(await crypto.subtle.digest('SHA-256', u)).toString('hex');
    const sv = '<?xml version="1.0"?>\n<!-- a sketch -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">'
      + '<title>t</title><rect width="200" height="100" fill="#fbf7ee"/><g transform="translate(10,10)" style="stroke:#2b2722; stroke-width:2"><rect x="0" y="0" width="40" height="30" rx="6" fill="rgb(207,232,201)" stroke-dasharray="6 4"/>'
      + '<circle cx="80" cy="15" r="15" fill="red" opacity="0.5"/><path d="M100 0 h20 v20 a10 10 0 0 1 -20 0 z" fill="none"/></g>'
      + '<text x="100" y="90" font-size="14" text-anchor="middle">December &amp; 2026</text><linearGradient id="g"/><rect x="0" y="0" width="5" height="5" fill="url(#g)"/></svg>\n';
    const a = CO.svgArt(sv);
    C.ok('1.8.213: an SVG reads as its viewBox, its shapes as paths and strokes in it, its text and what is not drawn', typeof a === 'object' && JSON.stringify(a.vb) === '[0,0,200,100]'
      && a.items.filter(i => i[0] === 'path').length === 3 && a.items.filter(i => i[0] === 'stroke').length === 3 && a.texts.length === 1 && a.texts[0].text === 'December & 2026' && a.texts[0].align === 'center'
      && JSON.stringify(a.left) === JSON.stringify([{ what: '<linearGradient>', count: 1 }, { what: 'a fill that is not a plain colour', count: 1 }]), JSON.stringify(a));
    const red = a.items.find(i => i[0] === 'path' && /^#ff0000/.test(i[2])), dash = a.items.find(i => i[0] === 'stroke' && i[3].dash);
    C.ok('...colours as #rrggbbaa with opacity in them, the group\'s transform and stroke taken in, a dash kept', !!red && red[2] === '#ff000080' && red[1][0][1] === 105 && !!dash && JSON.stringify(dash[3].dash) === '[6,4]' && dash[3].width === 2
      && CO.svgColour('#abc', 1) === '#aabbccff' && CO.svgColour('none', 1) === 'none' && CO.svgColour('hsl(0,0%,0%)', 1) === null && CO.svgColour('rgb(300,0,0)', 1) === null);
    const arcP = CO.svgPath('M0 0 A10 10 0 0 1 20 0'), last = arcP[arcP.length - 1];
    C.ok('...a path\'s every command: relative and absolute, H and V, S and T, and an arc as curves ending where it should', CO.svgPath('m10 10 l5 0 h5 v5 H0 V0 z').map(c => c.join(',')).join(' ') === 'M,10,10 L,15,10 L,20,10 L,20,15 L,0,15 L,0,0 Z'
      && CO.svgPath('M0 0 C1 1 2 2 3 3 S5 5 6 6 Q7 7 8 8 T10 10').map(c => c[0]).join('') === 'MCCQQ' && arcP.length === 3 && Math.abs(last[5] - 20) < 1e-9 && Math.abs(last[6]) < 1e-9
      && CO.svgPath('L0 0') === null && CO.svgPath('M0 0 L1') === null && CO.svgPath('M0 0 X') === null);
    C.ok('...transforms: translate, scale, rotate about a point, matrix; anything else is not one', JSON.stringify(CO.svgTransform('translate(3,4) scale(2)')) === '[2,0,0,2,3,4]'
      && CO.svgTransform('rotate(90 10 10)').map(v => Math.round(v)).join() === '0,1,-1,0,20,0' && CO.svgTransform('skewX(10)') === null && CO.svgTransform('matrix(1,0,0,1)') === null);
    const bads = { 'not XML': '<svg viewBox="0 0 1 1"><g></svg>', 'no svg root': '<html></html>', 'no size': '<svg></svg>', 'a bad viewBox': '<svg viewBox="0 0 0 5"></svg>', 'two roots': '<svg width="1" height="1"/><svg width="1" height="1"/>' };
    const bw = Object.entries(bads).map(([k, v]) => [k, CO.svgArt(v)]);
    C.ok('...a file that is not XML with an svg at its root, or has no size, does not draw, and says why', bw.every(([k, v]) => typeof v === 'string'), JSON.stringify(bw));
    const deep = '<svg width="1" height="1">' + '<g>'.repeat(40) + '</g>'.repeat(40) + '</svg>', many = '<svg width="1" height="1">' + '<rect width="1" height="1"/>'.repeat(CO.SVG_ART.elements + 1) + '</svg>';
    C.ok('...bound driven: at most ' + CO.SVG_ART.depth + ' deep and ' + CO.SVG_ART.elements + ' elements', /deeper than 32/.test(CO.svgArt(deep)) && /more than 4096 elements/.test(CO.svgArt(many)));
    /* in the composer: Open on a .svg draws it */
    const sB = enc(sv), sH = await hex(sB), bB = enc('<svg><g></svg>'), bH = await hex(bB);
    const o3 = CO.start(); CO.act(o3, 'composer:dismiss'); o3.fields.view = 'V'; CO.act(o3, 'composer:newview'); o3.fields.layer = 'L'; CO.act(o3, 'composer:add'); CO.act(o3, 'composer:open:layer1'); o3.fields.brief = 'b'; CO.act(o3, 'composer:brief');
    const od = CO.draft(o3, 'view1'); od.layers[0].run.stages[0] = { input: 'a'.repeat(64), result: { text: 'r', files: [{ name: 'month-sketch.svg', sha256: sH }, { name: 'bad.svg', sha256: bH }] } }; CO.take(o3, [{ id: 'view1', value: od }], []);
    C.ok('...Open on an .svg reads it from the bridge, not as a picture it can\'t draw', CO.act(o3, 'composer:file:0_0') === true && o3.file.reading === true);
    C.ok('...and it draws', CO.fileRead(o3, { path: o3.file.path, bytes: sB, sha256: sH }) === true && !!o3.file.svg && o3.file.svg.items.length === 6);
    for (const w of [390, 1240]) { const g = await lay(o3, w), stn = g.failed ? null : g.L.nodes.find(n => Array.isArray(n.stage) && n.key.endsWith('/svg')), tx = g.failed ? [] : texts(g.L);
      const wide = stn ? stn.stage[2] : 0, k = Math.min(1, wide / 200);
      C.ok('...at ' + w + ': the picture is as tall as its width makes it (never grown), its six items drawn, its text placed over it, and what is not drawn named; nothing is recorded',
        !g.failed && g.records.length === 0 && !!stn && stn.items.length === 6 && Math.abs(stn.stage[3] - Math.round(100 * k)) <= 1 && g.L.nodes.some(n => n.items.some(it => (it[0] === 'rich' || it[0] === 'text') && /December & 2026/.test(JSON.stringify(it))))
        && tx.includes('Not drawn: <linearGradient>, a fill that is not a plain colour.'), JSON.stringify(g.failed ? g.records : [stn && stn.stage, stn && stn.items.length, tx.slice(-3)])); }
    CO.act(o3, 'composer:file:0_1'); F.clear();
    C.ok('...an .svg that does not draw fails (composer:file) and shows why', CO.fileRead(o3, { path: o3.file.path, bytes: bB, sha256: bH }) === F.FAIL && /bad\.svg does not draw: it is not XML: <\/svg> comes while <g> is open/.test(o3.file.why) && F.records().some(x => x.context === 'composer:file'), o3.file.why);
  }
  /* 1.8.214 (Matthew 2026-12-21: "we need to do mark down rendering"): an opened .md file draws as Markdown: headings,
   * paragraphs, lists, quotes, code, bold, inline code and links; what is not drawn is named with its line. Made-up text. */
  { const enc = t => new TextEncoder().encode(t), hex = async u => Buffer.from(await crypto.subtle.digest('SHA-256', u)).toString('hex');
    const md = '# References\n\nBrief, as **written**:\n> a calendar that is\n> a monthly view\n\n## Choices\n- green: `#cfe8c9`, a *big* change\n  that won\'t affect\n  - nested\n1. first\n2) second\n\n---\n```\nconst x = 1;\n  kept\n```\n| a | b |\n|---|---|\n<div>x</div>\nSee [the sketch](month-sketch.svg) and ![pic](p.png) \\*not bold\\*.\n';
    const B = CO.mdBlocks(md), kinds = B.blocks.map(b => b.kind + (b.level ? b.level : '')).join(' ');
    C.ok('1.8.214: Markdown reads as blocks: a title, a quote, a heading, list items (nested and numbered), code and paragraphs', kinds === 'h1 p quote h2 li li1 li li code p', kinds);
    const tx = b => b.runs ? b.runs.map(r => r.text).join('') : b.text;
    C.ok('...in the text: bold, inline code in the accent ink, italic marks taken off, a link\'s address after its text in muted ink, an escaped mark kept, and a list item that goes on', B.blocks[1].runs.some(r => r.text === 'written' && r.bold)
      && B.blocks[4].runs.some(r => r.text === '#cfe8c9' && r.color === 'accent') && tx(B.blocks[4]) === 'green: #cfe8c9, a big change that won\'t affect' && B.blocks[4].mark === '\u2022' && B.blocks[5].mark === '\u2013'
      && B.blocks[6].mark === '1.' && B.blocks[7].mark === '2.' && B.blocks[8].text === 'const x = 1;\n  kept' && tx(B.blocks[9]) === 'See the sketch (month-sketch.svg) and  *not bold*.' && B.blocks[9].runs.some(r => r.text === ' (month-sketch.svg)' && r.color === 'muted')
      && tx(B.blocks[2]) === 'a calendar that is a monthly view', JSON.stringify(B.blocks.map(tx)));
    C.ok('...a table, HTML and a picture are left out and named with their line', JSON.stringify(B.left) === JSON.stringify([{ what: 'a table', line: 19 }, { what: 'HTML', line: 21 }, { what: 'a picture', line: 22 }]) && B.more === 0, JSON.stringify(B.left));
    const many = Array.from({ length: CO.MD.blocks + 5 }, (_, i) => '# h' + i).join('\n');
    C.ok('...bound driven: at most ' + CO.MD.blocks + ' blocks, and how many more is said', CO.mdBlocks(many).blocks.length === CO.MD.blocks && CO.mdBlocks(many).more === 5 && /5 more blocks/.test(JSON.stringify(CO.mdNodes(CO.mdBlocks(many)))));
    const mB = enc(md), mH = await hex(mB);
    const o4 = CO.start(); CO.act(o4, 'composer:dismiss'); o4.fields.view = 'V'; CO.act(o4, 'composer:newview'); o4.fields.layer = 'L'; CO.act(o4, 'composer:add'); CO.act(o4, 'composer:open:layer1'); o4.fields.brief = 'b'; CO.act(o4, 'composer:brief');
    const od = CO.draft(o4, 'view1'); od.layers[0].run.stages[0] = { input: 'a'.repeat(64), result: { text: 'r', files: [{ name: 'references.md', sha256: mH }] } }; CO.take(o4, [{ id: 'view1', value: od }], []);
    CO.act(o4, 'composer:file:0_0');
    C.ok('...Open on an .md file keeps its blocks', CO.fileRead(o4, { path: o4.file.path, bytes: mB, sha256: mH }) === true && !!o4.file.md && o4.file.md.blocks.length === 10);
    for (const w of [390, 1240]) { const g = await lay(o4, w), nn = g.failed ? [] : g.L.nodes, tt = g.failed ? [] : texts(g.L);
      const rich = nn.filter(n => n.items.some(it => it[0] === 'rich')).map(n => n.items.find(it => it[0] === 'rich')[3].map(r => r.text).join(''));
      C.ok('...at ' + w + ': it draws as Markdown, not its source: the title and heading, a bullet item, the quote, the code; what is left out named; nothing is recorded',
        !g.failed && g.records.length === 0 && rich.includes('References') && rich.includes('Choices') && rich.some(t => t.startsWith('\u2022 green: #cfe8c9')) && rich.includes('a calendar that is a monthly view')
        && tt.includes('const x = 1;\n  kept') && !tt.some(t => /^# References/.test(t)) && tt.includes('Not drawn: a table (line 19), HTML (line 21), a picture (line 22).') && tt.includes('22 lines.'), JSON.stringify(g.failed ? g.records : [rich.slice(0, 6), tt.slice(-4)])); }
  }

  /* 1.8.215 (composer 12; Matthew 2026-12-21: "We need stages for the entire app itself alongside they layers themselves
   * having stages", then "Build both that way"): an app run has four stages (Plan, Data, Circuit, Screens), each written by
   * the agent and approved or sent back by the person like a layer's; the app's result is its agent's turn only once all
   * four are approved. Made-up content only. */
  { const enc = t => new TextEncoder().encode(t), hex = async u => Buffer.from(await crypto.subtle.digest('SHA-256', u)).toString('hex');
    const wrec = { format: 'exp7-app/3', id: 'water', name: 'Water', language: L.version(), owns: [], using: [], uses: [], views: ['view1'], circuit: '', base: null };
    const s = CO.start(); CO.act(s, 'composer:dismiss'); F.clear();
    CO.yours(s, [{ id: 'water', name: 'Water', kind: 'views' }]); CO.mine(s, [{ id: 'water', name: 'Water', kind: 'views' }]);
    CO.act(s, 'composer:appedit:water'); CO.appRepo(s, 'water', { record: JSON.parse(JSON.stringify(wrec)), screens: null, art: null }); s.bridge = true;
    s.fields.brief = 'Count the glasses of water I drink';
    C.ok('1.8.215: an app run has four stages: Plan, Data, Circuit, Screens', CO.APP_STAGES.map(g => g.name).join() === 'Plan,Data,Circuit,Screens' && CO.act(s, 'composer:appbrief') === true);
    C.ok('...a new run waits on its stages: the first is the agent\'s, the rest come later', CO.appState(s, 'water') === 'stages'
      && [0, 1, 2, 3].map(k => CO.appStageState(s, 'water', k)).join() === 'agent,later,later,later');
    for (const w of [390, 1240]) { const g = await lay(s, w), tt = g.failed ? [] : texts(g.L);
      C.ok('...at ' + w + ': the app screen lists its stages, says the agent picks the first up by itself, and offers no Approve yet', !g.failed && g.records.length === 0
        && ['Stages', '1. Plan', '2. Data', '3. Circuit', '4. Screens'].every(t => tt.includes(t)) && tt.includes('Its stages come first: your agent writes the app once you approve all 4.')
        && tt.filter(t => t === 'Your agent picks this up by itself: there is no need to tell it.').length === 1 && !g.hits.some(h => /^composer:appok:/.test(h)), JSON.stringify(tt)); }
    const md = '# Plan\n\nA counter with **one** button.\n', mB = enc(md), mH = await hex(mB);
    const write = (k, c, extra) => { const d = JSON.parse(JSON.stringify(CO.appDraft(s, 'water'))); d.run.stages[k] = { input: c.repeat(64), result: { text: 'Stage ' + (k + 1), files: k === 0 ? [{ name: 'plan.md', sha256: mH }] : [] } };
      Object.assign(d.run, extra || {}); return CO.appTake(s, [{ id: 'water', value: d }], []); };
    const t1 = write(0, 'a', { approved: ['a'.repeat(64), null, null, null] });
    C.ok('...the agent writes Plan: it waits for your review, and approvals in the file are not taken from it', t1.taken.join() === 'water' && CO.appStageState(s, 'water', 0) === 'review' && CO.appApprovedTo(s, 'water', 0) === false);
    const g1 = await lay(s, 390);
    C.ok('...its card has Open on its file, Approve and Ask for changes', !g1.failed && ['composer:appok:0', 'composer:appredo:0', 'composer:file:0_0'].every(h => g1.hits.includes(h)), JSON.stringify(g1.hits));
    C.ok('...Open on an app stage\'s file reads it from art/APP/app/RUN', CO.act(s, 'composer:file:0_0') === true && s.file.path === '/art/water/app/run1/plan.md');
    C.ok('...and draws it (here as Markdown)', CO.fileRead(s, { path: s.file.path, bytes: mB, sha256: mH }) === true && !!s.file.md && s.file.md.blocks.length === 2);
    const g2 = await lay(s, 390);
    C.ok('...the opened file shows on the stage\'s card with Close', !g2.failed && g2.records.length === 0 && g2.hits.includes('composer:closefile'), JSON.stringify(g2.records));
    CO.act(s, 'composer:closefile');
    C.ok('...Approve on a stage that is not waiting for review is refused and says so', CO.act(s, 'composer:appok:1') === F.FAIL && /stage 2 is not waiting for your review/.test(JSON.stringify(s.note)));
    C.ok('...and so is a stage the app does not have', CO.act(s, 'composer:appok:4') === F.FAIL);
    s.fields.ask = '';
    C.ok('...Ask for changes with nothing said is refused', CO.act(s, 'composer:appredo:0') === F.FAIL);
    s.fields.ask = 'Two buttons';
    C.ok('...Ask for changes records your words: the stage is back with the agent and the draft carries the ask', CO.act(s, 'composer:appredo:0') === true && CO.appStageState(s, 'water', 0) === 'changes'
      && JSON.stringify(CO.appDraft(s, 'water').run.asked) === JSON.stringify({ stage: 0, text: 'Two buttons' }));
    const g3 = await lay(s, 390);
    C.ok('...the card says what you asked and that the agent picks it up by itself', !g3.failed && texts(g3.L).includes('You asked: Two buttons') && texts(g3.L).includes('Your agent picks this up by itself: there is no need to tell it.'));
    const kept = JSON.parse(JSON.stringify(CO.decisions(s)));
    C.ok('...your app asks are kept with your decisions (exp7-composer-decisions/3)', kept.format === 'exp7-composer-decisions/3' && kept.appAsks.water.text === 'Two buttons');
    write(0, 'b');
    C.ok('...the agent writes Plan again: it waits for your review and the old ask no longer stands', CO.appStageState(s, 'water', 0) === 'review' && CO.appDraft(s, 'water').run.asked === null);
    C.ok('...Approve passes Plan and Data becomes the agent\'s; the draft carries what you approved', CO.act(s, 'composer:appok:0') === true && CO.appStageState(s, 'water', 0) === 'approved'
      && CO.appStageState(s, 'water', 1) === 'agent' && JSON.stringify(CO.appDraft(s, 'water').run.approved) === JSON.stringify(['b'.repeat(64), null, null, null]));
    const k2 = JSON.parse(JSON.stringify(CO.decisions(s))), s2 = CO.start(); s2.yours = JSON.parse(JSON.stringify(s.yours)); s2.mine = JSON.parse(JSON.stringify(s.mine)); s2.apps = JSON.parse(JSON.stringify(s.apps));
    C.ok('...your app approvals are read back from the browser as they were', CO.restore(s2, k2) === true && CO.appApprovedTo(s2, 'water', 0) === true);
    const s3 = CO.start();
    C.ok('...a kept app approval that is not whole counts for nothing', CO.restore(s3, Object.assign({}, k2, { appApproved: { water: { run: 'run1', brief: 'b', inputs: [null] } } })) === F.FAIL && Object.keys(s3.appApproved).length === 0);
    const WC = 'atlas := struct{glasses:?int}\nfacts := struct{count:int, said:string}\nCount()<reads>:int =\n  if (G := Atlas.glasses?):\n    G\n  else:\n    0\n'
      + 'Facts()<reads>:facts = facts{count := Count(), said := "{Count()} glasses so far"}\nAddGlass()<transacts><decides>:void = { set Atlas.glasses = option{Count() + 1} }\nAdd.Subscribe(AddGlass)\n';
    const scr = { format: 'exp7-screens/1', pieces: {}, screens: { view1: { facts: { fn: 'Facts', args: {} }, parts: [{ c: 'Heading', key: 't', text: { $: 'said' } }, { c: 'Button', key: 'add', label: 'Add a glass', fires: 'Add' }] } } };
    const res = { round: 0, text: 'A water counter', circuit: WC, owns: ['glasses'], screens: scr, art: null };
    { const d = JSON.parse(JSON.stringify(CO.appDraft(s, 'water'))); d.run.result = res; CO.appTake(s, [{ id: 'water', value: d }], []); }
    C.ok('...a result written before all four stages are approved waits: the run still says its stages come first and Try it has nothing', CO.appState(s, 'water') === 'stages' && CO.appTry(s) === F.FAIL);
    for (const [k, c] of [[1, 'c'], [2, 'd'], [3, 'e']]) { write(k, c); CO.act(s, 'composer:appok:' + k); }
    C.ok('...with Data, Circuit and Screens approved, the result already written waits for your review and Try it opens it', [0, 1, 2, 3].every(k => CO.appStageState(s, 'water', k) === 'approved') && CO.appState(s, 'water') === 'review' && CO.appTry(s) !== F.FAIL, CO.appState(s, 'water'));
    write(1, 'f');
    C.ok('...an earlier stage written again takes back its approval and every one after it', CO.appStageState(s, 'water', 1) === 'review' && CO.appStageState(s, 'water', 2) === 'later' && CO.appState(s, 'water') === 'stages');
    const s4 = CO.start(); CO.act(s4, 'composer:dismiss');
    C.ok('...Approve off the app screen is refused', CO.act(s4, 'composer:appok:0') === F.FAIL);
    C.ok('...an app draft from composer 11 (exp7-app-draft/4) is not read', CO.fromAppDraft('water', { format: 'exp7-app-draft/4', id: 'water', name: 'Water', run: null }) === F.FAIL);
    const pr = CO.steps().replace(/\s+/g, ' ');
    C.ok('...the setup prompt tells the agent to write the app\'s four stages before its result', /Plan/.test(pr) && /Screens/.test(pr) && /exp7-app-draft\/5/.test(pr));
  }

  /* 1.8.216 (composer 13; Matthew 2026-12-21: "we need a artboard that we can size relatively, the artboard will always fit
   * within the bounds of the spot where we can place views, where we can place views can snap to the artboard grid and size
   * will be relative to the artboard", then "Build both that way"): each view has an artboard set by a ratio, phone portrait to
   * start, 1200 units wide, 12 columns and square rows; the stage, an app and the viewer show it whole, shrunk to fit. */
  { const s = CO.start(); CO.act(s, 'composer:dismiss'); F.clear(); s.fields.view = 'Board'; CO.act(s, 'composer:newview');
    C.ok('1.8.216: a new view\'s artboard is phone portrait, 9:19.5', JSON.stringify(s.boards.view1) === JSON.stringify({ w: 9, h: 19.5 }) && JSON.stringify(CO.BOARD.first) === '{"w":9,"h":19.5}'
      && JSON.stringify(CO.boardRect(s.boards.view1)) === '[0,0,1200,2600]');
    for (const w of [390, 1240]) { const g = await lay(s, w), tt = g.failed ? [] : texts(g.L), stn = g.failed ? null : g.L.nodes.find(n => Array.isArray(n.stage)), S = stn ? stn.stage : [0, 0, 0, 0];
      const f = s.shown.frame, a = [f.ox, f.oy, f.ox + 1200 * f.s, f.oy + 2600 * f.s];
      C.ok('...at ' + w + ': the layers view says the artboard, offers its presets and a ratio, and the stage shows the whole artboard inside it', !g.failed && g.records.length === 0
        && tt.includes('Artboard 9:19.5 (phone portrait), 12 columns and 26 rows of 100 units. Sizes are kept relative to it.')
        && CO.BOARD.presets.every(p => g.hits.includes('composer:board:' + p.id)) && g.hits.includes('composer:ratio') && g.L.nodes.some(n => n.tf === 'ratio')
        && a[0] >= S[0] - 1e-6 && a[1] >= S[1] - 1e-6 && a[2] <= S[0] + S[2] + 1e-6 && a[3] <= S[1] + S[3] + 1e-6 && f.s <= 1, JSON.stringify([g.records, S, a])); }
    s.fields.layer = 'Top'; CO.act(s, 'composer:add'); CO.place(s, 'layer1', { x: 0, y: 0, w: 600, h: 300, turn: 0 });
    C.ok('...a preset sets the ratio, and the layers keep their boxes: half the artboard across stays half', CO.act(s, 'composer:board:desktop') === true && JSON.stringify(s.boards.view1) === '{"w":16,"h":9}'
      && JSON.stringify(s.atlas.views.view1.layers[0].box) === JSON.stringify({ x: 0, y: 0, w: 600, h: 300, turn: 0 }) && JSON.stringify(CO.boardRect(s.boards.view1)) === '[0,0,1200,675]');
    C.ok('...its rows follow the ratio: a desktop artboard has 6.75 rows', CO.boardSays(s.boards.view1) === 'Artboard 16:9 (desktop), 12 columns and 6.75 rows of 100 units. Sizes are kept relative to it.');
    s.fields.ratio = '4:5';
    C.ok('...a ratio typed as W:H sets it, and the field empties', CO.act(s, 'composer:ratio') === true && JSON.stringify(s.boards.view1) === '{"w":4,"h":5}' && s.fields.ratio === '' && /^Artboard 4:5, 12 columns and 15 rows/.test(CO.boardSays(s.boards.view1)));
    for (const [t, why] of [['4x5', 'a ratio is W:H, like 9:19.5'], ['1:11', 'an artboard is at most 10 times as tall as it is wide, or as wide as it is tall'], ['101:100', 'an artboard\'s w and h are numbers above 0 and at most 100'], ['0:1', 'an artboard\'s w and h are numbers above 0 and at most 100']]) {
      F.clear(); s.fields.ratio = t;
      C.ok('...a ratio of ' + t + ' is refused, says why, and the artboard stays', CO.act(s, 'composer:ratio') === F.FAIL && JSON.stringify(s.boards.view1) === '{"w":4,"h":5}' && s.note.text === 'The artboard did not change: ' + why + '.', s.note.text); }
    C.ok('...a preset that is not one is refused', CO.act(s, 'composer:board:tv') === F.FAIL);
    const d = CO.draft(s, 'view1');
    C.ok('...the draft carries the artboard, exp7-view-draft/6, and is read back with it', d.format === 'exp7-view-draft/6' && JSON.stringify(d.board) === '{"w":4,"h":5}' && Object.keys(d).join() === 'format,id,name,board,layers'
      && JSON.stringify(CO.fromDraft('view1', JSON.parse(JSON.stringify(d))).board) === '{"w":4,"h":5}');
    const t2 = CO.start(); CO.act(t2, 'composer:dismiss'); CO.take(t2, [{ id: 'view1', value: JSON.parse(JSON.stringify(d)) }], []);
    C.ok('...a draft read after a reload brings its artboard', JSON.stringify(t2.boards.view1) === '{"w":4,"h":5}' && JSON.stringify(CO.draft(t2, 'view1')) === JSON.stringify(d));
    CO.take(t2, [], ['view1']);
    C.ok('...and a draft whose file is gone takes it away', !('view1' in t2.boards));
    /* an established view: its artboard goes to the repo, and a new ratio is sent at once */
    const r = CO.start(); CO.act(r, 'composer:dismiss'); CO.repo(r, [{ id: 'home', value: vf('home', 'Home', [['a', 'A']]) }]); r.view = 'home';
    C.ok('...a repo view brings its artboard, and nothing is sent while it is the same', JSON.stringify(r.boards.home) === JSON.stringify(BD) && CO.toPush(r).length === 0);
    CO.act(r, 'composer:board:square'); const tp = CO.toPush(r);
    C.ok('...a new ratio on an established view is sent at once, exp7-view/6 with the artboard', tp.length === 1 && tp[0].file.format === 'exp7-view/6' && JSON.stringify(tp[0].file.board) === '{"w":1,"h":1}' && tp[0].send.length === 0, JSON.stringify(tp));
    CO.pushed(r, 'home', tp[0].file);
    C.ok('...and once the repo holds it, nothing more is sent', CO.toPush(r).length === 0);
    CO.repo(r, [{ id: 'home', value: Object.assign(vf('home', 'Home', [['a', 'A']]), { board: { w: 3, h: 4 } }) }]);
    C.ok('...another computer\'s new ratio comes in when this computer did not change it', JSON.stringify(r.boards.home) === '{"w":3,"h":4}' && CO.toPush(r).length === 0);
    CO.act(r, 'composer:board:phonewide'); CO.repo(r, [{ id: 'home', value: Object.assign(vf('home', 'Home', [['a', 'A']]), { board: { w: 3, h: 4 } }) }]);
    C.ok('...and this computer\'s ratio, changed since, is kept and sent', JSON.stringify(r.boards.home) === '{"w":19.5,"h":9}' && CO.toPush(r).length === 1);
    /* the grid snaps to columns */
    C.ok('...a column is 100 units: with the grid shown, a move snaps the corner to a column and row line', (CO.act(r, 'composer:grid'), r.grid === true) && JSON.stringify(CO.moveBox({ x: 0, y: 0, w: 100, h: 100, turn: 0 }, { s: 1, ox: 0, oy: 0 }, [0, 0], [140, 260], 100)) === JSON.stringify({ x: 100, y: 300, w: 100, h: 100, turn: 0 }));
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
    const pr = CO.steps().replace(/\s+/g, ' ');
    C.ok('...the setup prompt tells the agent the draft\'s artboard and that a box is in artboard units', /exactly \{ format, id, name, board, layers \}/.test(pr) && /board its artboard, exactly \{ w, h \}: its ratio/.test(pr)
      && /1200 units wide and 1200 x h \/ w high, with 12 columns of 100 units and square rows/.test(pr) && /in artboard units from its top-left corner/.test(pr));
  }

  /* 1.8.218: the setup prompt tells the agent about the planners, and the two circuits it shows load and work as written */
  { const p12 = CO.steps(), s12 = p12.slice(p12.indexOf('12. Planning')), L = W.Exp7Lang, one = s12.replace(/\s+/g, ' ');
    C.ok('1.8.218: the setup prompt has the planners after the facts, called from a handler, and says a failed search proves nothing', p12.indexOf('12. Planning') > p12.indexOf('11. Facts') && /rather than searching in loops of its own/.test(one)
      && /Call it in a handler a Button fires/.test(one) && /when it fails say none was found, never that none exists/.test(one));
    const code = s12.split('\n').reduce((a, l) => { if (/^ {6}/.test(l)) { if (!a.open) { a.out.push([]); a.open = true; } a.out[a.out.length - 1].push(l.slice(6)); } else a.open = false; return a; }, { out: [], open: false }).out.map(l => l.join('\n') + '\n');
    const sc = L.load('prompt-schedule', code[0], [], ['jobs', 'free', 'plan'], []), pl = L.load('prompt-plan', code[1], [], ['stocks', 'layers', 'held'], []);
    C.ok('...both circuits it shows load with nothing left out', code.length === 2 && sc !== F.FAIL && sc.invalid.length === 0 && pl !== F.FAIL && pl.invalid.length === 0, JSON.stringify([sc.invalid, pl.invalid]));
    const jb = (length, after, to, more) => Object.assign({ choices: [{ rank: 0, miss: 0, length, uses: { me: 1 }, needs: [] }], after, windows: [{ from: 0, to }] }, more);
    const day = to => ({ jobs: { cook: jb(2, ['shop'], to), shop: jb(2, [], to), rest: jb(1, [], to, { pin: 0 }) }, free: { me: [1, 1, 1, 0, 1, 1] }, plan: { old: { choice: 0, start: 9 } } });
    const A = day(6); F.clear(); const o = L.fire(sc, 'PlanPressed', {}, A, L.apply(A));
    C.ok('...pressed, the schedule one puts each job in its window, in order, one at a time, and the plan before is gone', o !== F.FAIL && JSON.stringify(Object.entries(A.plan).sort()) === '[["cook",{"choice":0,"start":4}],["rest",{"choice":0,"start":0}],["shop",{"choice":0,"start":1}]]', JSON.stringify(A.plan));
    const B = day(5); F.clear(); L.fire(sc, 'PlanPressed', {}, B, L.apply(B));
    C.ok('...with no room it fails alone (SCHEDULE) and the plan stays as it was', JSON.stringify(B.plan) === '{"old":{"choice":0,"start":9}}' && F.records().some(r => /SCHEDULE|no place was found/.test(JSON.stringify(r))), JSON.stringify(F.records().slice(-1)));
    const act = (name, x, y, after) => ({ act: Object.assign({ name, by: 'indirect', scale: 0, from: 'energy', to: 'money', x, y }, after ? { after } : {}) });
    const chain = [act('Sleep', -8, 0), act('Shop', 1, 20, 'Sleep')], loose = [act('Shop', -1, 20), act('Sleep', -8, 0)];
    const go = (steps, money, down, atomic) => { const m = { stocks: [{ name: 'energy', start: 0, down: false }, { name: 'money', start: money, down }], layers: [{ name: 'Day', atomic, repeat: 1, steps }, { name: 'Month', atomic: false, repeat: 30, steps: [{ run: 'Day' }] }], held: {} }; L.fire(pl, 'RunPressed', {}, m, L.apply(m)); return JSON.stringify(m.held); };
    C.ok('...the routine one sums a month up, and fails when a fixed order runs out', go(chain, 1000, false, true) === '{"energy":210,"money":400}' && go(chain, 500, false, false) === '{}', go(chain, 1000, false, true) + go(chain, 500, false, false));
    C.ok('...with no fixed order an act that can\'t be done is left out, or fails an atomic layer; down lets a stock go below 0 only there', go(loose, 0, false, false) === '{"energy":240,"money":0}' && go(loose, 0, false, true) === '{}'
      && go(loose, 0, true, true) === '{"energy":270,"money":-600}' && go(chain, 0, true, true) === '{}', [go(loose, 0, false, false), go(loose, 0, false, true), go(loose, 0, true, true), go(chain, 0, true, true)].join(' '));
    F.clear();
  }
  return C;
}
