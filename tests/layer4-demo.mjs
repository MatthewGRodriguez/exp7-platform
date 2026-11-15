/* The Exp7 demo on canvas (design system phase 4, parts 4a and 4b, 1.8.84 and 1.8.85; docs/design-system.md section 10).
 * The demo package (the lean's apppkg) runs in the Node vm on a small stand-in page: elements by id, a width for the two canvas
 * boxes, a clipboard that records what it is given, and View.show laying out without a GPU (displayListOnly). Checks:
 * - the demo boots and says it is ready, with nothing in Exp7Fail.records();
 * - the frame and each canvas tab (Atlas, Proposal console, Two writers, Storage, Circuit language, About) lay out at 320, 390 and 1024 with no failure, inside the
 *   width, with every control's act handled by the screen and every button as tall as the button token (tap targets never
 *   shrink);
 * - the acts do what the HTML did: pick, pref, unavailable, clear, method, joy steps (bounded 0…10), dates (a text that is not a
 *   date is refused with a note), console ops, fill, examples, submit, pre-fill from a path, copy a path, diagnostics;
 * - About keeps every paragraph of the HTML it replaces;
 * - Two writers (4b): edits are binary segments, Sync, offline, auto-sync, a trip name from its field, the scenario's contested path,
 *   the replica views under the screen (setView is recorded here, layer views draws views), the path writes, the inspector, and the
 *   localized editing demo (append, hold offline, label, exchange, move, a bad index, an engine refusal recorded and shown);
 * - Storage (4b): the log's rows and bytes, the 5000-op batch's round-trip, the per-path counts;
 * - Circuit language (4b): the default source parses with its rules as chips, Run rule, a rule's arguments, arguments that are not
 *   JSON, the demo sequence, a source that does not parse (the last good score stays), the score's graph;
 * - fail first: an unknown tab, an act with no handler, a pre-fill from an unknown path, a character the fonts lack, a screen with no box and a screen whose model names an unknown ink each
 *   fail with the right code, and nothing is drawn in their place;
 * - what part 4a removed stays removed: the codec estimates, the clipboard's execCommand fallback, the boot steps that kept
 *   going after a failure, and the demo's Budget mode; what part 4b removed: the HTML Two writers, Storage and Circuit, their
 *   renderers, and the editing demo's own Doc and Panel helpers. */
import { leanPath, blocksOf } from './lib/lean.mjs';
import { Checks } from './lib/check.mjs';

const WIDTHS = [320, 390, 1024], CANVAS_TABS = ['atlas', 'console', 'sync', 'storage', 'circuit', 'about'];
const tick = () => new Promise(r => setTimeout(r, 0));

export function appOf(W) { const b = W.__blocks.find(x => x.id === 'apppkg'); return new TextDecoder().decode(Uint8Array.from(atob(b.code.trim()), c => c.charCodeAt(0))); }

/* the stand-in page: every id in the demo's HTML is an element; vf-* (the view canvases) are left out, so the HTML view tabs stay
 * idle (layer views tests them) */
function page(W, html) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]).filter(id => !/^vf-/.test(id)));
  const sections = [...html.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]);
  const els = new Map(), on = { doc: {}, win: {} }, P = { width: 390, pubs: [], clip: [], fields: [], observers: [] };
  function el(tag, id) {
    const cls = new Set(), e = { tagName: String(tag || 'div').toUpperCase(), id: id || '', textContent: '', innerHTML: '', value: '', hidden: false, title: '', dataset: {}, style: {}, children: [], parentNode: null,
      classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle(c, f) { const v = f === undefined ? !cls.has(c) : !!f; v ? cls.add(c) : cls.delete(c); return v; } },
      appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, insertBefore(c) { this.children.unshift(c); c.parentNode = this; return c; }, replaceChildren() { this.children = []; },
      remove() {}, addEventListener() {}, removeEventListener() {}, closest() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; },
      focus() {}, select() {}, setAttribute(k, v) { this[k] = v; }, getAttribute(k) { return this[k] == null ? null : this[k]; }, removeAttribute(k) { delete this[k]; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }, get firstChild() { return this.children[0] || null; } };
    Object.defineProperty(e, 'clientWidth', { get() { if (id === 'demoFrame') return P.width + 40; if (id === 'demoBody') return els.get('t-canvas').classList.contains('on') ? P.width : 0; return 0; } });
    return e;
  }
  ids.forEach(id => els.set(id, el(/^t-/.test(id) ? 'section' : 'div', id)));
  els.get('demoMain').children = sections.map(id => els.get(id));
  const doc = W.document, plain = doc.getElementById.bind(doc);
  doc.getElementById = id => els.get(id) || plain(id);
  doc.createElement = t => el(t, '');
  doc.addEventListener = (t, f) => { (on.doc[t] = on.doc[t] || []).push(f); };
  doc.body = el('body', ''); doc.head = el('head', '');
  W.addEventListener = (t, f) => { (on.win[t] = on.win[t] || []).push(f); };
  W.dispatchEvent = e => { (on.win[e.type] || []).forEach(f => f(e)); return true; };
  W.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } };
  W.ResizeObserver = class { constructor(f) { this.f = f; P.observers.push(this); } observe() {} disconnect() {} };
  /* the frame's box has 20 px of padding each side, as in the demo's CSS: the screen is drawn at the width inside it */
  W.getComputedStyle = e => e.id === 'demoFrame' ? { paddingLeft: '20px', paddingRight: '20px' } : { paddingLeft: '0px', paddingRight: '0px' };
  W.history = { replaceState() {} }; W.location.hash = ''; W.isSecureContext = true;
  W.parent = { postMessage(p) { P.pubs.push(p); } };
  W.navigator = { userAgent: 'node (layer demo)', clipboard: { writeText: async s => { P.clip.push(s); } } };
  W.MutationObserver = class { observe() {} disconnect() {} };
  /* View.show lays out without a GPU; a text field records its options (what the screen asked for) */
  const V = W.JRViews.View.prototype, show = V.show;
  /* with no GPU there is no scene: a screen's scene here keeps only where it is scrolled (the body scrolls back to its top on a new tab) */
  V.show = function (c, m, w, o) { if (!this.s) { const pos = [0, 0]; this.s = { scroll(g, x, y) { pos[0] = x; pos[1] = y; }, scrollPos() { return pos.slice(); } }; }
    return show.call(this, c, m, w, Object.assign({}, o, { displayListOnly: true })); };
  V.textField = function (o) { const f = { o, value: o.value, focused: false, m: { a: 0, f: 0, select(a, b) { this.a = a; this.f = b; } }, focus() { this.focused = true; }, render() {}, remove() {} }; P.fields.push(f); return f; };
  /* the standard views on each replica (rv-alice, rv-bob) are JRViews views that layer views tests: here setView records what
   * it is asked to draw, and draws nothing */
  const setView0 = W.setView; P.views = [];
  W.setView = function (id, w, root, cb, ro) { if (!/^rv-/.test(id)) return setView0.apply(this, arguments); P.views.push({ id, rev: w.rev, root, ro, hidden: els.get(id).hidden }); };
  P.els = els; P.on = on;
  return P;
}
/* run the package's scripts in order (the shared ones are already loaded) */
function runApp(W, html) { for (const b of blocksOf(html)) { if (b.key || (b.type && !/javascript/.test(b.type))) continue; W.__vm.runInContext(b.code, W, { filename: 'apppkg/' + (b.id || 'inline') + '.js' }); } }
async function settle(W) { const S = W.Exp7DemoUI.screens(); for (let i = 0; i < 4; i++) { await tick(); await Promise.all(Object.keys(S).map(k => S[k].chain)); } }

/* the laid-out screen: nodes, texts and controls */
function texts(S) { return S.view.L.nodes.map(n => n.items.map(it => it[0] === 'rich' ? it[3].map(r => r.text).join('') : (it[0] === 'text' || it[0] === 'tbox') ? String(it[5]) : '').join('')).join('\n'); }
function controls(S) { return S.view.L.nodes.filter(n => n.hit && n.act === 'vm' && n.vm && n.vm.act); }
function verbOf(a) { const s = String(a), i = s.indexOf(':'); return i < 0 ? s : s.slice(0, i); }

export async function layer4demo(load) {
  const C = Checks('demo'), W = await load(), F = W.Exp7Fail, FAIL = F.FAIL;
  const html = appOf(W);
  W.__vm = (await import('node:vm')).default;
  const P = page(W, html);
  F.clear();
  let bootErr = null; try { runApp(W, html); } catch (e) { bootErr = e; }
  C.ok('the demo package runs', !bootErr, bootErr && (bootErr.stack || bootErr));
  if (bootErr) return C;
  await settle(W);
  const UI = W.Exp7DemoUI, S = UI.screens(), FRAME = S.frame, BODY = S.body;
  const ready = P.pubs.find(p => p.type === 'exp7-app-ready'), err = P.pubs.find(p => p.type === 'exp7-app-error');
  C.ok('the demo says it is ready, on the Atlas tab, with the 10 tabs', !!ready && !err && ready.tabs === 10 && ready.sectionOn === 't-canvas' && ready.tab === 'atlas', JSON.stringify(err || ready));
  C.ok('nothing failed while the demo booted', F.records().length === 0, JSON.stringify(F.records()));
  C.ok('the demo has two canvas screens, the frame and the body', !!FRAME && !!BODY && Object.keys(S).length === 2, Object.keys(S || {}).join(','));
  if (!FRAME || !BODY) return C;
  const T = FRAME.view.L.tokens, btnH = Math.round(T.btnH * T.density);

  /* every screen at every width */
  for (const w of WIDTHS) for (const tab of CANVAS_TABS) {
    P.width = w; F.clear(); W.exp7show(tab); await settle(W);
    for (const [name, Sc] of [['frame', FRAME], [tab, BODY]]) {
      if (name === 'frame' && tab !== 'atlas') continue;
      const L = Sc.view.L, at = name + ' at ' + w;
      C.ok(at + ' lays out with no failure', Sc.w === w && F.records().length === 0, JSON.stringify(F.records()) + ' drawn at ' + Sc.w);
      const out = L.nodes.filter(n => n.hit && (n.hit[0] < -0.5 || n.hit[0] + n.hit[2] > w + 0.5));
      C.ok(at + ': every control and row is inside the width', out.length === 0, out.slice(0, 3).map(n => n.key + ' ' + n.hit.map(Math.round)).join('; '));
      const cs = controls(Sc), unknown = cs.filter(n => typeof Sc.acts[verbOf(n.vm.act)] !== 'function');
      C.ok(at + ': every control\'s act has a handler (' + cs.length + ' controls)', (cs.length > 0 || tab === 'about') && unknown.length === 0, unknown.slice(0, 5).map(n => n.vm.act).join(', '));
      const short = L.nodes.filter(n => n.vm && n.vm.t === 'btn' && n.hit && n.key.slice(-3) !== ':sh' && Math.abs(n.hit[3] - btnH) > 0.5);
      C.ok(at + ': every button is ' + btnH + ' px tall (tap targets never shrink)', short.length === 0, short.slice(0, 3).map(n => n.key + ' ' + n.hit[3]).join('; '));
    }
  }
  /* a resize: the observer redraws both screens at the new width in the next frame, with no failure */
  { P.width = 500; F.clear(); P.observers.forEach(o => o.f([])); await new Promise(r => setTimeout(r, 5)); await settle(W);
    const S2 = W.Exp7DemoUI.screens(); C.ok('a resize redraws the frame and the open screen at the width inside their boxes (500)', S2.frame.w === 500 && S2.body.w === 500 && F.records().length === 0, S2.frame.w + ' ' + S2.body.w + ' ' + JSON.stringify(F.records())); }
  P.width = 390; F.clear(); W.exp7show('atlas'); await settle(W);
  { const tabs = controls(FRAME).filter(n => /^tab:/.test(n.vm.act));
    C.ok('the frame has a tab button for each of the 10 tabs, the shown one on', tabs.length === 10 && tabs.filter(n => n.vm.on).length === 1 && tabs.find(n => n.vm.on).vm.act === 'tab:atlas', tabs.map(n => n.vm.act + (n.vm.on ? '*' : '')).join(','));
    C.ok('the frame says the codec is loaded', /binary atlas\/1 codec: loaded \(real\)/.test(texts(FRAME))); }

  /* the acts */
  const X = W.exp7, A = () => X.W(), body = () => texts(BODY);
  const act = async (Sc, a) => { const r = Sc.act(a); await settle(W); return r; };
  await act(BODY, 'pick:item:train_bus');
  C.ok('pick: tapping an alternative picks it, and Last proposal shows it accepted', A().items.getthere.state.userPick === 'item:train_bus' && /pick item:train_bus/.test(body()) && /Accepted/.test(body()), A().items.getthere.state.userPick);
  await act(BODY, 'pref:item:train_bus');
  C.ok('Prefer sets the preference, and tapping it again clears it', A().items.getthere.alts.pref === 'item:train_bus' && (await act(BODY, 'pref:item:train_bus'), A().items.getthere.alts.pref === null), A().items.getthere.alts.pref);
  await act(BODY, 'un:item:train_bus');
  C.ok('Unavailable adds the alternative to unavail, and again removes it', A().items.getthere.alts.unavail.indexOf('item:train_bus') >= 0 && (await act(BODY, 'un:item:train_bus'), A().items.getthere.alts.unavail.indexOf('item:train_bus') < 0));
  await act(BODY, 'clearpick');
  C.ok('Clear my pick clears userPick', A().items.getthere.state.userPick === null, String(A().items.getthere.state.userPick));
  { const m0 = A().items.getthere.alts.method; await act(BODY, 'method'); C.ok('the method button toggles best / sim', A().items.getthere.alts.method !== m0 && (m0 === 'sim' ? 'best' : 'sim') === A().items.getthere.alts.method); }
  { const v0 = A().joys.comfort.value; await act(BODY, 'joy:comfort:1');
    C.ok('a joy steps by one', A().joys.comfort.value === v0 + 1, v0 + ' → ' + A().joys.comfort.value);
    while (A().joys.comfort.value < 10) await act(BODY, 'joy:comfort:1');
    F.clear(); const r = await act(BODY, 'joy:comfort:1');
    const up = controls(BODY).find(n => n.vm.act === 'joy:comfort:1'), up0 = BODY.view.L.nodes.find(n => n.vm && n.vm.act === 'joy:comfort:1');
    C.ok('a joy stops at 10: + is disabled there, and a step past it fails with BOUNDS_UNSAT', r === FAIL && F.records().some(x => x.code === 'BOUNDS_UNSAT') && A().joys.comfort.value === 10 && !up && !!up0 && up0.vm.disabled, JSON.stringify(F.records())); }
  { const before = A().items.getthere.values.date; BODY.form.dGo = '2027-13-40'; await act(BODY, 'date:dGo');
    C.ok('a date that is not a date is refused with a note, and nothing is sent', A().items.getthere.values.date === before && /is not a date/.test(body()));
    BODY.form.dGo = '2027-04-09'; await act(BODY, 'date:dGo');
    C.ok('a date typed as YYYY-MM-DD is set, and the note goes', A().items.getthere.values.date === '2027-04-09' && !/is not a date/.test(body()), A().items.getthere.values.date); }

  F.clear(); W.exp7show('console'); await settle(W);
  { const json0 = JSON.stringify(A()); await act(BODY, 'ex:0');
    C.ok('example "Missing path": rejected, nothing applied, the note says which op', JSON.stringify(A()) === json0 && /Rejected/.test(body()) && /#1/.test(body()) && /identical/.test(body()));
    await act(BODY, 'ex:11'); C.ok('example "Valid: 3-op batch": accepted', /Accepted 3 ops/.test(body()) && A().items.getthere.state.userPick === 'item:train_bus'); }
  { const exb = controls(BODY).filter(n => /^ex:/.test(n.vm.act));
    C.ok('the 13 examples are buttons, the invalid ones marked', exb.length === 13 && exb.filter(n => n.vm.invalid).length === 9, exb.length + ' / ' + exb.filter(n => n.vm.invalid).length); }
  await act(BODY, 'prefill:joys/fun/value');
  { const ops = controls(BODY).filter(n => /^op:/.test(n.vm.act)).map(n => n.vm.label);
    C.ok('pre-fill from a number path: the ops are delta and set, the fields path and 1', ops.join(',') === 'delta,set' && BODY.form.cPath === 'joys/fun/value' && BODY.form.cVal === '1' && /pre-filled from path joys\/fun\/value/.test(body()), ops + ' ' + BODY.form.cPath + ' ' + BODY.form.cVal);
    await act(BODY, 'op:set'); C.ok('picking set puts the current value in the value field', BODY.form.cVal === JSON.stringify(A().joys.fun.value), BODY.form.cVal);
    await act(BODY, 'cpath:cPath'); C.ok('typing in the path field gives back every op', controls(BODY).filter(n => /^op:/.test(n.vm.act)).length === 5); }
  { await act(BODY, 'clearbatch'); BODY.form.cPath = 'joys/fun/value'; BODY.form.cVal = '2'; await act(BODY, 'op:delta'); await act(BODY, 'add');
    const v0 = A().joys.fun.value; await act(BODY, 'submit');
    C.ok('+ add op then Submit: a one-op batch, accepted', A().joys.fun.value === v0 + 2 && /Accepted 1 ops/.test(body()), v0 + ' → ' + A().joys.fun.value); }
  for (const bad of ['abc', '6001', '-1', '2.5']) { BODY.form.cN = bad; await act(BODY, 'fill');
    C.ok('fill refuses "' + bad + '"', /Fill takes a whole number from 0 to 6000/.test(body())); }
  BODY.form.cN = '1000'; await act(BODY, 'fill');
  C.ok('fill 1000 makes a 1000-op batch', /1,000 ops in batch/.test(body()) && !/Fill takes/.test(body()));
  await act(BODY, 'copy:joys/fun/value');
  C.ok('copy puts the path on the clipboard, and its button says copied', P.clip[P.clip.length - 1] === 'joys/fun/value' && controls(BODY).some(n => n.vm.label === 'copied' && n.vm.act === 'copy:joys/fun/value'));
  { const save = W.navigator.clipboard; W.navigator.clipboard = undefined; await act(BODY, 'copy:joys/clock/value'); W.navigator.clipboard = save;
    C.ok('a frame with no clipboard: copy says so in a note', /Copy failed: this frame has no clipboard/.test(body())); }
  BODY.form.insConsoleF = 'motto'; await act(BODY, 'ins:insConsoleF');
  { const rows = BODY.view.L.nodes.filter(n => n.vm && /^prefill:/.test(n.vm.act || '')).map(n => n.vm.act);
    C.ok('the path inspector finds the paths that match the search', rows.length >= 1 && rows.every(a => /motto/.test(a)), rows.join(',')); }
  await act(FRAME, 'diag');
  C.ok('Copy diagnostics: the text goes to the clipboard and shows in a field in the frame', /^Exp7 demo diagnostics/.test(P.clip[P.clip.length - 1]) && /demo screen body: drawn/.test(P.clip[P.clip.length - 1]) && FRAME.view.L.nodes.some(n => n.tf === 'diag'));
  await act(FRAME, 'diaghide'); C.ok('Hide diagnostics closes it', !FRAME.view.L.nodes.some(n => n.tf === 'diag'));
  await act(FRAME, 'tab:about'); await settle(W);
  { const t = body(), want = [...html.matchAll(/\["(?:p|li)", \d, (?:null|\d+), \[(.*?)\]\]\]?,?\n/g)].length;
    const paras = BODY.view.L.nodes.filter(n => n.vm && n.vm.runs).length;
    C.ok('About: every paragraph and list item of the HTML is there (29)', paras === 29 && /Binary atlas\/1 is the only write format/.test(t) && /Real engine code/.test(t), paras + ' ' + want); }

  /* 3 Two writers */
  F.clear(); W.exp7show('sync'); await settle(W);
  const WR = () => X.WR(), known = w => Object.keys(WR()[w].files).length;
  C.ok('Two writers: the replica views show under the screen, Alice\'s drawn read-only, Bob\'s hidden', !P.els.get('demoReplicas').hidden && !P.els.get('rv-alice').hidden && P.els.get('rv-bob').hidden
    && P.views.some(v => v.id === 'rv-alice' && v.ro === true && v.root.join() === 'comp:reqs,comp:trip_calendar_board') && !P.views.some(v => v.id === 'rv-bob'), JSON.stringify(P.views.slice(-2)));
  await act(BODY, 'reset'); const log0 = X.LOG.length;
  await act(BODY, 'wedit:alice:comfort');
  C.ok('a writer\'s edit is a binary segment in its own repo and the log; the replicas diverge', known('alice') === 1 && known('bob') === 0 && X.LOG.length === log0 + 1 && X.LOG[X.LOG.length - 1].kind === 'segment' && /diverged: /.test(body()) && /1 own segs, 1 known/.test(body()));
  await act(BODY, 'sync');
  C.ok('Sync now: each pulls the other\'s segments, and they converge with the same hash', known('bob') === 1 && /converged: identical atlas bytes/.test(body()) && /pulled 1 segment/.test(body()));
  await act(BODY, 'net'); await act(BODY, 'wedit:bob:late'); await act(BODY, 'sync');
  C.ok('offline: Sync exchanges nothing and says so, and the replicas stay apart', known('alice') === 1 && known('bob') === 2 && /offline/.test(body()) && /diverged: /.test(body()) && /network: offline/.test(body()));
  await act(BODY, 'net'); await act(BODY, 'auto'); await act(BODY, 'wedit:alice:note');
  C.ok('auto-sync: online, an edit goes to both writers at once', known('alice') === 3 && known('bob') === 3 && /converged/.test(body()));
  await act(BODY, 'auto');
  BODY.form.nm_bob = 'Synthetic road trip'; await act(BODY, 'wname:nm_bob'); await act(BODY, 'sync');
  C.ok('a writer\'s trip name, set from its field, reaches both replicas', X.replica('alice').A.items.trip.name === 'Synthetic road trip' && /Synthetic road trip/.test(body()));
  await act(BODY, 'scenario');
  C.ok('the scenario: concurrent offline edits converge, and the trip name is contested', /converged/.test(body()) && /contested paths: .*items\/trip\/name winner/.test(body()) && /overwrote/.test(body()), (body().match(/contested paths: [^\n]*/) || [''])[0]);
  { const v0 = P.views.length; await act(BODY, 'repv:bob');
    C.ok('Show Bob\'s views draws them under the screen, once per change to the replicas', !P.els.get('rv-bob').hidden && P.views.slice(v0).filter(v => v.id === 'rv-bob').length === 1 && (await act(BODY, 'ins:insSyncF'), P.views.slice(v0).filter(v => v.id === 'rv-bob').length === 1)); }
  await act(BODY, 'repv:bob'); C.ok('Hide Bob\'s views hides them', P.els.get('rv-bob').hidden);
  { const rows = () => BODY.view.L.nodes.filter(n => n.vm && n.vm.t === 'table' && n.key.indexOf('t_bob') >= 0).length; await act(BODY, 'repw:bob');
    C.ok('the path writes of Bob\'s replica open and close', /Bob replica: path writes in merge order/.test(body()) && /from owner|no prior owner/.test(body())); await act(BODY, 'repw:bob'); }
  F.clear(); C.ok('a writer edit the demo does not have fails with COMPONENT_INVALID, and nothing is written', (n => BODY.act('wedit:alice:nope') === FAIL && known('alice') === n)(known('alice')) && F.records().some(r => r.code === 'COMPONENT_INVALID'));
  BODY.form.insSyncF = 'trip/name'; await act(BODY, 'ins:insSyncF');
  { const rows = BODY.view.L.nodes.filter(n => n.vm && /^prefill:/.test(n.vm.act || '')).map(n => n.vm.act);
    C.ok('the Two writers path inspector finds the paths that match the search', rows.length >= 1 && rows.every(a => /trip\/name/.test(a)), rows.join(',')); }
  /* the localized editing demo */
  { const CO = W.Exp7CollabDemo, task = W.exp7.W().components.reqs.items[1].slice(5); F.clear();
    await act(BODY, 'cotask:' + task); BODY.form.coText = 'synthetic note'; await act(BODY, 'coappend');
    C.ok('Append note: alice\'s RGA note reaches both replicas and the atlas, as one proposal', CO.replicas.bob.text('items/' + task + '/values/collab/notes').value === 'synthetic note' && A().items[task].values.collab.notes === 'synthetic note' && /converged=true/.test(body()) && /Live projected note: synthetic note/.test(body()), JSON.stringify(F.records()));
    await act(BODY, 'cooffline'); await act(BODY, 'cowriter:bob'); BODY.form.coLabel = 'tentative'; await act(BODY, 'colabel');
    C.ok('held offline: bob\'s label stays on bob\'s replica', CO.replicas.bob.register('items/' + task + '/values/collab/label').value === 'tentative' && CO.replicas.alice.register('items/' + task + '/values/collab/label').value === '' && A().items[task].values.collab.label === '');
    await act(BODY, 'coexchange');
    C.ok('Exchange: the held label merges into alice\'s replica and the atlas', CO.replicas.alice.register('items/' + task + '/values/collab/label').value === 'tentative' && A().items[task].values.collab.label === 'tentative');
    await act(BODY, 'cooffline'); await act(BODY, 'cobefore:'); await act(BODY, 'comove');
    C.ok('Move before At end: the task goes last in the stable order, on both replicas', CO.replicas.alice.list().map(x => x.id).slice(-1)[0] === task && JSON.stringify(A().components.reqs.collab.order).indexOf(task) >= 0);
    BODY.form.coIndex = 'x'; await act(BODY, 'codelete');
    C.ok('Delete refuses an index that is not a whole number, in a note', /Delete takes a whole number/.test(body()));
    /* a scope another writer has locked (set here by hand: the demo has no lock control): the engine refuses the projection */
    F.clear(); await act(BODY, 'cowriter:alice'); A().items[task].values.collab.lockedBy = 'bob'; BODY.form.coText = ' more'; await act(BODY, 'coappend');
    C.ok('a scope bob has locked: the engine refuses alice\'s note, the refusal is recorded and shown, and the atlas keeps its note', /Append note refused: Protected shared scope/.test(body()) && F.records().some(r => r.code === 'CONTEXT_FAILED' && /demo\.collab/.test(r.context)) && A().items[task].values.collab.notes === 'synthetic note', JSON.stringify(F.records()));
    A().items[task].values.collab.lockedBy = null; }

  /* 4 Storage */
  { const s = BODY.view.s; s.scroll(W.JRViews.GID, 0, 300); const before = s.scrollPos(W.JRViews.GID)[1];
    F.clear(); W.exp7show('storage'); await settle(W); await BODY.chain;
    C.ok('another tab opens at its top (the body scrolls back)', before > 0 && s.scrollPos(W.JRViews.GID)[1] === 0, before + ' to ' + s.scrollPos(W.JRViews.GID)[1]);
    s.scroll(W.JRViews.GID, 0, 120); await act(BODY, 'gen5k'); const kept = s.scrollPos(W.JRViews.GID)[1];
    C.ok('a redraw on the same tab keeps where it is scrolled', kept === 120, String(kept)); s.scroll(W.JRViews.GID, 0, 0); }
  { const rows = BODY.view.L.nodes.filter(n => /^l\d+$/.test(String(n.vm && n.vm.k))).length;
    C.ok('Storage: the session log has a row per accepted batch and segment, with its JSON and atlas/1 bytes', new RegExp(X.LOG.length + ' accepted batches').test(body()) && /x smaller/.test(body()), rows + ' rows, log ' + X.LOG.length); }
  await act(BODY, 'gen5k');
  C.ok('Generate and encode: the 5000-op batch encodes, decodes to the same segment, and is smaller', /decode round-trip identical/.test(body()) && /Binary atlas\/1 \(/.test(body()), (body().match(/decode round-trip [^\n]*/) || [''])[0]);
  C.ok('Session log per path counts ops by path', /Session log per path/.test(body()) && /joys\/fun\/value/.test(body()) && /delta x\d/.test(body()));

  /* 5 Circuit language */
  F.clear(); W.exp7show('circuit'); await settle(W);
  { const rules = controls(BODY).filter(n => /^rule:/.test(n.vm.act));
    C.ok('Circuit: the default source parses, prints the same both ways, and lists its rules as chips', /Parsed 5 statements \(1 score, 4 on\)/.test(body()) && /AST equal/.test(body()) && rules.length === 4 && BODY.form.evArgs === '{"group":"getthere","opt":"item:fl_layover"}', rules.length + ' ' + BODY.form.evArgs); }
  { /* bound driven: the source field is as high as the lines its text wraps to (at least 13), so the live field never scrolls text out of its box */
    const fieldBox = () => BODY.view.L.nodes.find(n => n.tf === 'src'), Tk = BODY.view.L.tokens, core = W.JRViews.__core(), font = W.JRViews.font(), lh = Tk.fieldSize * 1.25;
    const wrapped = (v, iw) => String(v).split('\n').reduce((k, seg) => k + (seg ? core.wrap(font, Tk.fieldSize, seg, iw).lines.length : 1), 0);
    const fits = () => { const n = fieldBox(), iw = n.hit[2] - 2 * Tk.fieldPad, k = Math.max(13, wrapped(BODY.form.src, iw));
      return { k, ok: Math.abs(n.hit[3] - Math.round(k * lh + 2 * Tk.fieldPad)) <= 1 && n.items.filter(it => it[0] === 'text').length === wrapped(BODY.form.src, iw) - String(BODY.form.src).split('\n').filter(x => !x).length, h: n.hit[3] }; };
    const f0 = fits(); C.ok('the Circuit source field is as high as every line its text wraps to, and shows them all', f0.ok && f0.k > 13, JSON.stringify(f0));
    const src0 = BODY.form.src; BODY.form.src = src0 + '\n\n\n'; await act(BODY, 'src:src'); const f1 = fits();
    C.ok('typing more lines into the source grows its field', f1.ok && f1.h > f0.h && f1.k === f0.k + 3, JSON.stringify([f0, f1]));
    BODY.form.src = 'score fit = 1'; await act(BODY, 'src:src'); const f2 = fits();
    C.ok('a short source keeps the field its 13 rows', f2.ok && f2.k === 13, JSON.stringify(f2));
    BODY.form.src = src0; await act(BODY, 'src:src'); }
  await act(BODY, 'fire');
  C.ok('Run rule: pick(group, opt) proposes a ref, accepted, and the pick changes', A().items.getthere.state.userPick === 'item:fl_layover' && /pick\(\{"group":"getthere","opt":"item:fl_layover"\}\) to /.test(body()) && /Accepted 1 ops/.test(body()));
  await act(BODY, 'rule:1'); C.ok('picking the rate rule fills its arguments', BODY.form.evArgs === '{"j":"comfort","amt":2}', BODY.form.evArgs);
  BODY.form.evArgs = '{bad'; await act(BODY, 'fire'); C.ok('arguments that are not JSON are refused in a note', /args must be JSON/.test(body()));
  await act(BODY, 'fireall');
  { const t = body(); C.ok('Run demo sequence: each of the 4 rules runs and shows its proposal', ['pick', 'rate', 'unavailable', 'tick'].every(r => new RegExp('\\b' + r + '\\(\\{').test(t)), (t.match(/(pick|rate|unavailable|tick)\(\{[^\n]{0,40}|when-condition[^\n]*|tick: [^\n]*/g) || []).join(' | ')); }
  { const sc0 = W.Exp7ExperimentalBridge.scoreStatement().score, src0 = BODY.form.src; BODY.form.src = 'score fit = ('; await act(BODY, 'src:src');
    C.ok('a source that does not parse says where, and keeps the last good score', /Error on line 1: /.test(body()) && W.Exp7ExperimentalBridge.scoreStatement().score === sc0);
    BODY.form.src = src0; await act(BODY, 'src:src'); C.ok('the source parses again once it is fixed', /Parsed 5 statements/.test(body()) && !/Error on line/.test(body())); }
  await act(BODY, 'graph'); C.ok('Show graph shows the score\'s JBlueprint graph', /"nodes":\[/.test(body())); await act(BODY, 'graph');

  /* fail first */
  F.clear(); C.ok('an unknown tab fails with COMPONENT_INVALID and nothing changes', W.exp7show('nope') === FAIL && F.records().some(r => r.code === 'COMPONENT_INVALID'));
  F.clear(); C.ok('an act with no handler fails with COMPONENT_INVALID', BODY.act('nope:1') === FAIL && F.records().some(r => r.code === 'COMPONENT_INVALID'));
  F.clear(); C.ok('a pre-fill from a path the atlas does not have fails with DATA_MISSING', BODY.act('prefill:no/such/path') === FAIL && F.records().some(r => r.code === 'DATA_MISSING'));
  F.clear(); C.ok('a screen with no box fails with DATA_MISSING', UI.screen('nobox', null, () => [], {}) === FAIL && F.records().some(r => r.code === 'DATA_MISSING'));
  { F.clear(); const box = P.els.get('demoFrame'), Sx = UI.screen('badink', box, () => [{ t: 'text', k: 'a', text: 'x', color: 'nope' }], {});
    let rejected = null; Sx.drawn.then(() => { rejected = false; }, e => { rejected = e; }); await Sx.draw(); await tick();
    C.ok('a screen whose model names an unknown ink fails with TOKEN_UNKNOWN, and is not drawn', !!rejected && Sx.draws === 0 && F.records().some(r => r.code === 'TOKEN_UNKNOWN'), JSON.stringify(F.records())); }

  { F.clear(); const box = P.els.get('demoFrame'), Sg = UI.screen('noglyph', box, () => [{ t: 'btn', k: 'b', label: '\u2298 off', act: 'x' }], {});
    let rejected = null; Sg.drawn.then(() => { rejected = false; }, e => { rejected = e; }); await Sg.draw(); await tick();
    C.ok('a screen with a character the fonts lack fails with GLYPH_MISSING, and is not drawn (no notdef box)', !!rejected && Sg.draws === 0 && F.records().some(r => r.code === 'GLYPH_MISSING' && /U\+2298/.test(r.detail)), JSON.stringify(F.records())); }

  { F.clear(); const box = P.els.get('demoFrame'), Sj = UI.screen('nojournalglyph', box, () => [{ t: 'text', k: 't', text: 'a \u2192 b' }], {});
    let rejected = null; Sj.drawn.then(() => { rejected = false; }, e => { rejected = e; }); await Sj.draw(); await tick();
    C.ok('the journal fonts are set, and a character only the views\' own fonts have (U+2192) fails too, because JRViews draws text in the journal fonts', !!W.__jrJournalFonts && !!rejected && Sj.draws === 0 && F.records().some(r => r.code === 'GLYPH_MISSING' && /U\+2192/.test(r.detail)), JSON.stringify(W.__jrJournalFonts) + ' ' + JSON.stringify(F.records())); }

  /* what part 4a removed */
  { const src = html.slice(html.indexOf('/* Exp7 demo consumer */'));
    const gone = { 'the codec estimates': /\(est\.\)|codecErr|estimated binary/, 'the clipboard\'s execCommand fallback': /execCommand/, 'boot steps that keep going': /bootStep|bootErrs/,
      'Budget mode': /budget-mode|enterBudgetMode|legacyBudgetApi|__appMode|mkBudgetAtlas/, 'the HTML header, tabs, Atlas, console and About': /id="(tabs|alts|bestBox|cBatch|cRes|about|codecStat)"/,
      'the HTML Two writers, Storage and Circuit (4b)': /id="(writers|syncDiff|insSync|logT|g5k|pathStats|src|evSel|fireRes|co-append|xp-collab)"/,
      'their HTML renderers and the editing demo\'s own Doc and Panel (4b)': /renderSync|renderLog|renderScores|renderInspector|renderPathStats|Exp7Experiments|collabDoc/ }; /* copyDiag stays: the early boot script's panel for a boot that fails */
    for (const [k, re] of Object.entries(gone)) C.ok('removed: ' + k, !re.test(/^the HTML /.test(k) ? html : src), (re.exec(/^the HTML /.test(k) ? html : src) || [''])[0]);
    const ui = (html.match(/<script>\/\* Exp7 demo canvas[\s\S]*?<\/script>/) || [''])[0];
    C.ok('Exp7DemoUI has no try or catch', !!ui && !/\btry\b|\bcatch\s*\(/.test(ui)); }
  C.info('demo screens', Object.keys(S).map(k => k + ' drawn ' + S[k].draws + 'x').join(', '));
  return C;
}
