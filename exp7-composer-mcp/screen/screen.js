/* The composer's screen, step 3: one layout's boxes, edited and saved through the server's tools, each showing what was built
 * for it. After Send the screen asks every few seconds what is built, until all it sent is. Every change is an op of
 * Exp7ComposerModel; it shows at once and is saved with the ones made since the last save, one save at a time.
 * Nothing is kept in the browser. A save names the file it was made from (rev). When that file was changed elsewhere, it is read
 * again and the ops not saved yet are run on it: each works, or fails alone and is named. A chat opened again reads the file, not
 * the result the chat holds. Send waits for the save, then posts a message naming the boxes to build.
 * In the Exp7 app this same screen has no chat and no agent beside it (IN, screen/host.js). There what is sent waits in the layout for an agent to ask for; it looks for what others changed by itself
 * (live, below); a change that clashes with one made elsewhere stops and offers Reload, and is never put over it; what is built runs apart, as an app does there; and the Trash is beside the layouts. */
(function () {
  'use strict';
  var G = globalThis.Exp7ComposerGeometry, Md = globalThis.Exp7ComposerModel, Lk = globalThis.Exp7ComposerLink, Pc = globalThis.Exp7ComposerPieces, Ap = globalThis.Exp7ComposerApps, Br = globalThis.Exp7ComposerBar, M = globalThis.Exp7McpApps, IN = globalThis.Exp7ComposerHost || null;
  /* $(id): an element of this page, or a field of the panel (Field, below), which is used as an element is */
  var fields = {}, $ = function (id) { return Object.prototype.hasOwnProperty.call(fields, id) ? fields[id] : document.getElementById(id); };
  /* bound driven: inline the composer is this tall; fullscreen it is the window. PANEL: the panel's width beside the artboard */
  var INLINE_H = 603, PANEL = 272, WIDE = 900, GRID = G.BOARD.across / G.BOARD.columns, TRIES = 5, IMAGE_MAX = 1048576, IMAGE_SIDE = 1600, ASK_MS = 3000, ASK_FOR = 30 * 60000, NEW_MS = 4000, DATA_MS = 400, TAP = 'Tap the layout to edit it.', DRAG = 'Drag a box to move it. Changes save as you make them.';
  /* base: the layout as it was last read or saved, which what is not saved yet was made from. working: the boxes an agent is on. fresh: when a built box came, by id */
  /* said: what the line at the bottom says. again: what its button says when a save waits for a press, or nothing. off: what is being done, so its button waits */
  var st = { focus: '', said: { t: 'Connecting to the host…', bad: false }, again: '', off: {}, dark: false, base: null, working: [], fresh: {}, layout: null, failed: [], rev: null, open: null, page: '', gone: null, mode: 'inline', sel: null, folded: {}, grouping: false, drag: null, frame: null,
    wait: [], saving: false, tries: 0, undo: [], typing: null, sendNext: false, notes: [], shots: {}, asked: 0,
    asks: {}, results: {}, changes: {}, built: {}, preview: false, picking: false, changing: null, words: {}, from: false, platform: null, canReal: null, real: null, pushing: false, pushNext: false, up: false, phone: false, modes: [], inset: { top: 0, right: 0, bottom: 0, left: 0 }, watch: null, layouts: [], data: {}, loading: {}, dirty: {}, shut: {}, at: {}, taken: [], fails: {}, sent: [], stale: '', whole: false, offer: null };
  var app = new M.App({ name: 'Exp7 composer', version: '0.42.0' }, {}, { autoResize: true });

  /* ---- the panel's fields. The boxes of the panel show them (bar.js); here each is what it holds. What is set is told to its box; what the person does there comes back as the event it is ----
   * up: the field it is in. n: the number of the last word typed in it. items: what is in a list, each with press(), which is not told */
  function Field(part, id, up) { this.part = part; this.id = id; this.up = up; this.v = {}; this.n = 0; this.on = {}; }
  ['hidden', 'textContent', 'value', 'checked', 'disabled', 'maxLength', 'items'].forEach(function (k) {
    Object.defineProperty(Field.prototype, k, { get: function () { var v = this.v[k]; return v !== undefined ? v : k === 'value' || k === 'textContent' ? '' : k === 'items' ? [] : false; }, set: function (v) { if (k === 'value' || k === 'textContent') v = String(v); var was = this.v[k]; this.v[k] = v; if (k === 'items' || was !== v) partTell(this.part); } });
  });
  Field.prototype.addEventListener = function (k, f) { (this.on[k] = this.on[k] || []).push(f); };
  Field.prototype.fire = function (k) { (this.on[k] || []).forEach(function (f) { f(); }); };
  Field.prototype.click = function () { this.fire('click'); };
  Field.prototype.focus = function () { want(this.id); }; Field.prototype.select = function () { want(this.id, true); }; Field.prototype.blur = function () { if (st.focus === this.id) want(''); };
  /* seen: it is there to be used: it and what it is in are not hidden */
  Field.prototype.seen = function () { return !this.hidden && (!this.up || this.up.seen()); };
  Object.keys(Br.FIELDS).forEach(function (part) { Br.FIELDS[part].split(' ').forEach(function (x) { var a = x.split('>'), id = a[a.length - 1]; fields[id] = new Field(part, id, a.length > 1 ? fields[a[0]] : null); }); });
  ['stateField', 'allField', 'ownRow', 'hereRow', 'byField', 'fixField', 'changeIt', 'changeField', 'newField', 'appsField', 'binField', 'dropField', 'pushField', 'sendField', 'fileField', 'answerField'].forEach(function (id) { fields[id].v.hidden = true; });
  ['boxName', 'by', 'brief', 'change', 'newName', 'appName', 'sendNote', 'nx', 'ny', 'nw', 'nh', 'nturn'].forEach(function (id) { fields[id].v.value = ''; }); fields.snap.v.checked = true; ['every', 'allPages', 'appKeep'].forEach(function (id) { fields[id].v.checked = false; });
  var WRITTEN = /^(boxName|brief|change|newName|appName|sendNote|n[xywh]|nturn)$/;

  /* hint(t): said by itself, so not in the place of something that went wrong */
  function hint(t) { if (t && !st.said.bad) say(t); }
  function say(t, bad) { st.said = { t: String(t), bad: !!bad }; lineTell(); }
  function text(r) { return (r.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join(' '); }
  function tool(name, args) { return app.callServerTool({ name: name, arguments: args }); }
  function leftOut() { return st.failed.length ? 'Left out: ' + st.failed.map(function (b) { return 'box ' + b.box + ', ' + b.why; }).join('; ') + ' (kept in the file as it is).' : ''; }
  /* here(): the boxes that can be seen: on this page, and in the state their group is at. at(g): that state's id, the first when none was shown yet */
  function at0(g) { var s = Md.statesOf(g), id = g && st.at[st.layout.id + '/' + g.id]; return !s.length ? undefined : Md.stateOf(g, id) ? id : s[0].id; }
  function seen(b) { return Md.isOn(b, st.page) && Md.shows(st.layout, b, at0); }
  function here() { return st.layout.boxes.filter(seen); }
  /* show1(g, id, from): group g is at state id now, and its built boxes hear it */
  function show1(g, id, from) {
    if (at0(g) === id) return; st.at[st.layout.id + '/' + g.id] = id;
    frames().forEach(function (f) { var b = Md.boxOf(st.layout, f.id); if (b && b.group === g.id) f.win.postMessage({ exp7: 'got', name: 'state', value: id, from: from }, '*'); });
  }
  /* called(b): the box's name, and its page when that is not the one shown */
  function called(b) { var p = Md.pageFor(st.layout, b, st.page); return b.name + (p === st.page ? '' : ' on page ' + (Md.pages(st.layout).indexOf(p) + 1)); }
  function first1() { var b = here()[0]; return b ? { box: b.id } : null; }
  /* turn(p): page p is the one shown, or the first when there is no p (any more); what is picked is on it */
  function turn(p) {
    var all = Md.pages(st.layout); if (all.indexOf(p) < 0) p = all[0]; if (p === st.page) return;
    /* a layout that gets its first pages is on the same page as before, so what is picked, or not, stays */
    var same = st.page === ''; st.page = p; st.grouping = false; if (!same) frames().forEach(function (f) { f.win.postMessage({ exp7: 'got', name: 'page', value: p, from: f.id }, '*'); }); if (selBoxes().some(function (b) { return !Md.isOn(b, p); }) || (!same && !selBoxes().length)) st.sel = first1();
  }
  function selBox() { return st.sel && st.sel.box !== undefined ? Md.boxOf(st.layout, st.sel.box) : undefined; }
  function selGroup() { return st.sel && st.sel.group !== undefined ? Md.groupOf(st.layout, st.sel.group) : undefined; }
  function selState() { return st.sel && st.sel.state !== undefined ? Md.stateOf(selGroup(), st.sel.state) : undefined; }
  /* whole(): the group what is picked is about: the one picked, or the picked box's */
  function whole() { var b = selBox(); return selGroup() || (b && b.group !== undefined ? Md.groupOf(st.layout, b.group) : undefined); }
  function selBoxes() { var b = selBox(); return b ? [b] : selGroup() ? Md.members(st.layout, st.sel.group) : []; }

  /* ---- saving ---- */
  /* change(op): the op on the layout shown, saved; false, saying why, when it can't be done */
  function change(op) {
    var r = Md.run(G, st.layout, op); if (typeof r === 'string') { say(r.charAt(0).toUpperCase() + r.slice(1) + '.', true); return false; }
    if (r === st.layout) return true;
    if (op.do !== 'restore') st.undo.push({ was: st.layout, to: r, page: st.page });
    st.gone = op.do === 'removepage' ? { n: Md.pages(st.layout).indexOf(op.id) + 1 } : null; st.layout = r; turn(st.page); st.wait.push(op); draw(); flush(); return true;
  }
  function flush() {
    if (st.saving || !st.wait.length) return; if (st.stale) { say(st.stale, true); return; }
    var ops = st.wait; st.wait = []; st.saving = true; st.asked++; st.again = ''; say('Saving…');
    tool('save_layout', { layout: st.layout, rev: st.rev }).then(function (r) {
      if (r.isError && r.structuredContent && r.structuredContent.changed) { rebase(ops); return; }
      if (r.isError) { rebase(ops, text(r)); return; }
      st.saving = false; st.tries = 0; take1(r.structuredContent);
      if (st.wait.length) flush(); else { draw(); saved(); }
    }, function (e) { unsent(ops, e); });
  }
  function take1(read) { st.rev = read.rev; st.base = read.layout; st.working = read.working || []; st.failed = read.failed; st.asks = read.asks; st.results = read.results; st.changes = read.changes; st.taken = read.taken; st.opened = read.opened || null; st.sent = read.sent || []; }
  /* stale(ops, why): the same thing was changed here and somewhere else. Nothing was written; the changes wait, and Reload puts on it the ones that fit */
  function stale(ops, why) { st.wait = ops; st.saving = false; st.stale = 'Not saved: ' + why + '. Reload shows the layout as it is now, and puts your other changes on it.'; st.sendNext = st.pushNext = false; offerAgain('Reload'); say(st.stale, true); }
  function offerAgain(label) { st.again = label; lineTell(); }
  /* unsent: the host did not pass it on. The ops wait; Try again, or the next change, sends them all */
  function unsent(ops, e) { ops.forEach(function (op) { op.maybe = true; }); st.wait = ops.concat(st.wait); st.saving = false; st.sendNext = st.pushNext = false; offerAgain('Try again'); say('Not saved yet: the host did not pass it on (' + e.message + ').', true); }
  function saved() {
    var notes = st.notes; st.notes = [];
    if (notes.length) { st.sendNext = st.pushNext = st.joined = false; say('Not saved: ' + notes.join('; ') + '. This is the layout as it is now.', true); return; }
    if (st.pushNext) { st.pushNext = false; push(); return; }
    if (st.sendNext) { var only = st.sendNext; st.sendNext = false; if (typeof only === 'object') splitIt(only.split); else send(only === true ? undefined : only); return; }
    var none = Md.noBrief(st.layout), n = none.length === 1 ? called(none[0]) + ' still needs a brief.' : none.length ? none.length + ' boxes still need a brief.' : '';
    say([st.joined ? 'Saved, with what was changed somewhere else.' : 'Saved.', n, leftOut()].filter(Boolean).join(' '), st.failed.length > 0); st.joined = false;
  }
  /* rebase(ops, no, yes): the file as it is now, with the ops not saved yet run on it, each on its own (Exp7ComposerModel.rebase). In the Exp7 app one that clashes stops them all, till he pressed Reload (yes).
   * no: why the save was refused, when it was not because the file is another one: those ops are not run again. When the file can't be read either, they wait for Try again */
  function rebase(ops, no, yes) {
    var all0 = no ? ops.concat(st.wait) : ops; if (no) { ops = []; st.wait = []; }
    tool('read_layout', { layout: st.open }).then(function (r) {
      if (r.isError) { st.wait = all0.concat(st.wait); st.saving = false; st.sendNext = st.pushNext = false; offerAgain('Try again'); say('Not saved yet, and ' + st.open + ' did not read back: ' + text(r), true); return; }
      if (no) st.notes.push(no);
      var all = ops.concat(st.wait), n = r.structuredContent, m = Md.rebase(G, st.base, n.layout, all, n.failed.map(function (f) { return f.box; }).concat(Object.keys(n.results), n.taken)), L = m.layout, kept = m.kept, typed = null;
      if (IN && m.clash.length && !yes) { stale(all, m.clash.slice(0, 3).map(function (c) { return c.why; }).join('; ') + (m.clash.length > 3 ? '; and ' + (m.clash.length - 3) + ' more' : '')); return; }
      m.clash.forEach(function (c) { st.notes.push(c.why); if (WORDS[c.op.do]) typed = c.op; }); follow(m.ids, L); st.joined = st.joined || (!no && n.rev !== st.rev);
      st.saving = false; take1(n); st.layout = L; st.undo = []; st.gone = null; st.wait = kept; turn(st.page);
      if (st.drag && st.drag.boxes.some(function (d) { var b = Md.boxOf(L, d.id); return !b || !Md.same(b.box, d.was); })) letGo();
      if (typed) keepTyped(typed);
      draw();
      if (kept.length && ++st.tries <= TRIES) flush(); else if (kept.length) unsent([], { message: 'the file keeps changing' }); else { st.tries = 0; saved(); }
    }, function (e) { unsent(all0, e); });
  }
  /* follow(ids, L): what was made here got another id, since its own was taken elsewhere meanwhile: what is picked and what is being typed are about that one still */
  function follow(ids, L) {
    ids.forEach(function (m) {
      if (m.kind === 'box') { if (st.sel && st.sel.box === m.from) st.sel = { box: m.to }; if (st.changing === m.from) st.changing = m.to; } else if (m.kind === 'group') { if (st.sel && st.sel.group === m.from) st.sel = Object.assign({}, st.sel, { group: m.to }); }
      else if (m.kind === 'page') { if (st.page === m.from) st.page = m.to; } else if (st.sel && st.sel.group === m.group && st.sel.state === m.from) st.sel = { group: m.group, state: m.to };
      if (st.typing) st.typing.op = Md.renamed(st.typing.op, m.kind, m.from, m.to, m.group, L);
    });
  }
  /* the ops that carry words, and the field they were typed in (a text op names its own) */
  var WORDS = { text: 'its own', statetext: 'its own', groupname: 'name', groupbrief: 'brief', pagebrief: 'brief' };
  /* keepTyped: words that could not be saved over someone else's stay in their field; typing on puts them over */
  function keepTyped(op) {
    var L = st.layout, page = op.do === 'pagebrief', inG = op.do === 'statetext' ? Md.groupOf(L, op.group) : undefined;
    if (op.do === 'statetext') { var s = Md.stateOf(inG, op.id); if (!s) return; turn(Md.pageFor(L, Md.members(L, op.group)[0], st.page)); show1(inG, op.id); st.sel = { group: op.group, state: op.id }; held(op, s[op.field] || '', op.field); return; }
    var b = page ? Md.pages(L).indexOf(op.id) >= 0 : op.do === 'text' ? Md.boxOf(L, op.id) : Md.groupOf(L, op.id); if (!b) return;
    turn(page ? op.id : Md.pageFor(L, op.do === 'text' ? b : Md.members(L, op.id)[0], st.page));
    st.sel = page ? null : op.do === 'text' ? { box: op.id } : { group: op.id };
    var field = op.do === 'text' ? op.field : WORDS[op.do];
    if (op.do === 'text' && b.state !== undefined) show1(Md.groupOf(L, b.group), b.state);
    held(op, page ? Md.pageBrief(L, op.id) : b[field] || '', field);
  }
  function held(op, was, field) {
    st.typing = { op: Object.assign({}, op, { was: was }), el: $(field === 'brief' ? 'brief' : 'boxName'), held: true };
    st.typing.el.value = op.to; st.notes.push('your words are still in the field: type on to put them in place of the others');
  }
  /* show(read): a file read afresh, with nothing of ours waiting */
  function show(read) {
    st.drag = null; st.wait = []; st.undo = []; st.gone = null; st.typing = null; take1(read); st.layout = read.layout; var other = st.open !== read.layout.id || !st.drawn; st.drawn = true; if (other) { if (IN) IN.last(read.layout.id); test(); alone(); if (st.pushing) { st.pushing = false; st.up = false; } st.file = null; st.sel = null; st.watch = null; st.page = ''; } st.open = read.layout.id; if (!bar.asked) { bar.asked = true; barMine(); }
    turn(st.page); if ((other || st.sel) && !selBoxes().length) st.sel = first1();
    $('make').hidden = true; $('main').hidden = false;
    draw(); layouts(); say(leftOut() || (glance() ? TAP : DRAG), st.failed.length > 0); if (other) { st.fresh = {}; off = ''; stir(); working([]); }
    /* what was sent before, here or on another device, is waited for again */
    if (other && st.sent.length) { var of = function (d) { return st.sent.filter(function (s) { return s.do === d; }); }, sp = of('split')[0], fx = of('fix')[0]; watch(st.sent.map(function (s) { return s.box; }), sp && sp.box, fx && { id: fx.box, file: fx.file }); }
  }

  /* ---- what of this screen is boxes of the layout composer (bar.js): the toolbar, the line at the bottom, the box list, the panel and the marks on the artboard. A part that the person's own has no boxes for is the one that comes with the composer. They are told how things are, and what they ask is done here: DO, a function for each thing
   * they may ask ---- own: the person's own, as they pushed it, when they have one; given: the one that comes with the composer. mine: which of the two is there. data: what its boxes share, never saved */
  var DO = {}, bar = { own: null, given: globalThis.Exp7ComposerToolbar, mine: false, asked: false, p: null, data: {}, told: {}, grip: null, run: [], hold: 0, want: 0, shown: {} }, PARTS = Object.keys(Br.FIELDS), OVER = { addImage: 'images', fileSave: 'push', fileCopy: 'push' };
  function barPut(app) {
    var given = Br.parts(bar.given), p = Object.assign({}, given, Br.parts(app)); bar.run = []; bar.data = {}; st.focus = ''; bar.told = { 'composer.line': lineNow(), 'composer.board': boardNow() }; if (st.layout) { bar.told['composer.now'] = barNow(); bar.told['composer.list'] = listNow(); } PARTS.forEach(function (k) { bar.told['composer.' + k] = partNow(k); }); mend('');
    bar.p = p; Object.keys(ROWS).forEach(rowPut); barPlace();
  }
  /* rowPut(k): the boxes of that part, begun in their place. An element that is moved on the page takes what runs in it down, so its part is begun again then */
  var ROWS = { bar: 'bar', foot: 'line', list: 'lists', board: 'marks' }; PARTS.forEach(function (k) { ROWS[k] = 'p_' + k; });
  function rowPut(k) {
    var to = $(ROWS[k]); bar.run = bar.run.filter(function (f) { return f.row !== k; }); free(to); to.textContent = ''; if (fields[st.focus] && fields[st.focus].part === k) st.focus = '';
    bar.p[k].boxes.slice().sort(function (a, b) { return a.depth - b.depth; }).forEach(function (b) { var m = document.createElement('iframe'); m.title = b.name; m.dataset.id = b.id; m.style.colorScheme = 'light'; var f = { b: b, el: m, row: k }; bar.run.push(f); start(m, b.content, b.id, known(f), function () { to.appendChild(m); });
      /* in the Exp7 app a box's code can't read what is pasted, but the page it is drawn on is this one's */
      if (IN && PARTS.indexOf(k) >= 0 && m.contentDocument) m.contentDocument.addEventListener('paste', pasted); });
  }
  /* known(f): what the box of f knows when it begins: what they share, and of what the composer tells only what its own code names, so a brief is given to no box that does not ask for it */
  function hears(f, key) { return String(f.b.content).indexOf(key) >= 0; }
  function known(f) { var d = Object.assign({}, bar.data); Object.keys(bar.told).forEach(function (k) { if (hears(f, k)) d[k] = bar.told[k]; }); return d; }
  /* same(a, b): alike, all through; a long text (a picture) that is the same one is not read */
  function same(a, b) { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; var k = Object.keys(a); return k.length === Object.keys(b).length && k.every(function (x) { return Lk.own(b, x) && same(a[x], b[x]); }); }
  /* partNow(k): that part of the panel, as its boxes are told it */
  function asking() { return !!(st.layout && (changing() || st.pushing)); }
  function partNow(k) {
    var all = {}; Object.keys(fields).forEach(function (id) {
      var f = fields[id], o = all[id] = {}; if (f.part !== k) { delete all[id]; return; } if (!f.seen()) o.hidden = true; if (f.v.textContent !== undefined) o.text = f.v.textContent; if (f.v.value !== undefined) { o.value = f.v.value; o.n = f.n; } if (f.v.checked !== undefined) o.checked = !!f.v.checked; if (f.v.disabled) o.disabled = true; if (f.v.maxLength) o.max = f.v.maxLength;
      if (f.v.items) o.items = f.v.items.map(function (i) { var c = Object.assign({}, i); delete c.press; return c; });
    });
    return { live: true, form: st.form && st.form.form === 'panel' ? 'panel' : 'tall', full: !!(st.form && st.form.full), stacked: !!(st.form && st.form.stacked), typing: !!(st.form && st.form.typing), dark: st.dark, finger: st.phone, fields: all };
  }
  /* partSeen(k): it is asked for now. What is picked makes way for what is asked */
  function partSeen(k) { var any = function (l) { return l.some(function (id) { return !fields[id].hidden; }); }; return k === 'brief' ? !asking() : k === 'images' ? !asking() && any(['imageField', 'fixField', 'changeIt']) : k === 'change' ? any(['changeField']) : k === 'fresh' ? any(['newField']) : k === 'position' ? !$('place').hidden : any(['pushField', 'fileField', 'dropField', 'answerField']); }
  function partTell(k) { if (!bar || !bar.p || bar.hold) return; told('composer.' + k, partNow(k)); if (bar.shown[k] !== partSeen(k)) barPlace(); }
  /* want(id, all): that field is to have the focus, and all in it picked; no id: none has it */
  function want(id, all) {
    if (!bar.p) return; var f = id && bar.run.filter(function (x) { return x.row === fields[id].part && hears(x, 'composer.focus'); })[0]; if (f) f.el.focus({ preventScroll: true }); told('composer.focus', { n: ++bar.want, id: id, all: !!all });
  }
  /* barPlace(): where each box of them is. Before there is a layout nothing of the toolbar shows but the bar itself; the line says what goes on */
  function barPlace() {
    if (!bar.p) return; var away = {}, tall = Br.LINE.least, high = 0, least = 0, num = function (k) { var v = bar.data[k]; return Number.isFinite(v) ? Math.max(0, Math.min(Br.MOST, Math.ceil(v))) : 0; }, own = !!bar.own && (!st.preview || !$('mend').hidden);
    bar.run.forEach(function (f) { if (bar.data['composer.away.' + f.b.id] === true) away[f.b.id] = true; var t = bar.data['composer.tall.' + f.b.id]; if (f.row === 'foot' && Number.isFinite(t)) tall = Math.max(tall, Math.min(Br.LINE.most, Math.ceil(t))); if (f.row === 'list') { high = Math.max(high, num('composer.tall.' + f.b.id)); least = Math.max(least, num('composer.least.' + f.b.id)); } });
    Object.assign($('lists').style, { height: (high || 216) + 'px', minHeight: st.form && st.form.form === 'panel' ? Math.min(least, 400) + 'px' : '' });
    $('barThis').hidden = !own; $('barThis').textContent = bar.mine ? 'Use the original' : 'Use my own'; $('line').style.height = tall + 'px';
    var at = { bar: Br.bar(bar.p.bar, $('bar').clientWidth, 52, away, st.phone), foot: Br.foot(bar.p.foot, $('line').clientWidth, tall), list: Br.list(bar.p.list, $('lists').clientWidth), board: Br.list(bar.p.board, $('marks').clientWidth) };
    /* colors for what is drawn here on the artboard: only what is a color */
    var look = bar.data['composer.look'] || {}; Object.keys(Br.LOOK).forEach(function (k) { var v = look[k], ok = typeof v === 'string' && v.length < 200 && window.CSS && CSS.supports('color', v), e = $('left'); if (ok) e.style.setProperty(Br.LOOK[k], v); else e.style.removeProperty(Br.LOOK[k]); });
    PARTS.forEach(function (k) {
      var on = bar.shown[k] = partSeen(k), e = $('p_' + k), t = 0, l = 0; bar.run.forEach(function (f) { if (f.row !== k) return; t = Math.max(t, num('composer.tall.' + f.b.id)); l = Math.max(l, num('composer.least.' + f.b.id)); });
      e.classList.toggle('off', !on); var fill = k === 'brief' && st.form && st.form.form === 'panel'; e.style.height = fill ? '' : (t || 200) + 'px'; e.style.minHeight = fill ? (l || 200) + 'px' : ''; at[k] = Br.list(bar.p[k], e.clientWidth);
    });
    Object.keys(OVER).forEach(function (id) {
      var k = OVER[id], to = $('p_' + k), e = to.querySelector('button.over[data-for="' + id + '"]'), x = bar.data['composer.over.' + id], f = fields[id], ok = bar.shown[k] && f.seen() && !f.disabled && x && ['x', 'y', 'w', 'h'].every(function (c) { return Number.isFinite(x[c]); }) && x.w > 0;
      if (!ok) { if (e) e.remove(); return; } if (!e) { e = document.createElement('button'); e.className = 'over'; e.dataset.for = id; e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); e.addEventListener('click', function () { stir(); if (fields[id].seen() && !fields[id].disabled) fields[id].click(); }); to.appendChild(e); }
      Object.assign(e.style, { left: x.x + 'px', top: x.y + 'px', width: x.w + 'px', height: x.h + 'px' });
    });
    bar.run.forEach(function (f) { if (f.row !== 'bar' && f.row !== 'foot' && f.b === bar.p[f.row].base) { Object.assign(f.el.style, { left: 0, top: 0, width: '100%', height: '100%', visibility: st.layout ? '' : 'hidden' }); return; } var x = at[f.row][f.b.id]; f.el.style.visibility = x && (st.layout || f.row === 'foot' || f.b === bar.p.bar.base) ? '' : 'hidden'; if (x) Object.assign(f.el.style, { left: x.x + 'px', top: x.y + 'px', width: x.w + 'px', height: x.h + 'px', transform: f.b.box.turn ? 'rotate(' + f.b.box.turn + 'deg)' : '' }); });
  }
  function barNow() {
    var L = st.layout, full = st.mode === 'fullscreen', big = IN ? st.whole : full, all = st.layouts.some(function (l) { return l.id === L.id; }) ? st.layouts : [{ id: L.id, name: L.name }].concat(st.layouts);
    var n = { layouts: all.map(function (l) { return { id: l.id, name: l.name }; }), open: L.id, undo: st.undo.length > 0, preview: st.preview, whole: big, way: !big ? 'Fullscreen' : IN ? 'Show the top bar' : 'Back to the chat' }; if (full) n.drop = st.layouts.length > 1; return n;
  }
  /* lineNow(): what the line at the bottom says, and its buttons: each only where it can be pressed */
  function lineNow() {
    var l = [], any = function (bs, f) { return bs.some(function (b) { return Lk.own(st.results, b.id) && (!f || f(st.results[b.id])); }); }, look = !!st.layout && st.preview;
    function add(what, label, when, on) { if (!when) return; var b = { do: what, label: label, off: !!st.off[what] }; if (on !== undefined) b.on = on; l.push(b); }
    if (look) {
      add('change', st.picking ? 'Cancel' : 'Change this', any(here()), st.picking);
      add('real', st.real ? 'Back to test data' : 'My real data', st.canReal && !st.picking && any(st.layout.boxes, function (r) { return r.kind === 'html'; }), !!st.real);
      add('file', 'Finished file', IN && IN.file && !st.picking && !isChange() && any(st.layout.boxes));
      add('push', isChange() ? 'Accept or decline' : 'Push app', !st.picking && st.platform && any(st.layout.boxes));
    }
    add('refresh', 'Refresh', IN && st.layout && !st.preview && !st.again && !st.pushing); add('again', st.again, !!st.again);
    return { live: true, say: st.said.t, bad: st.said.bad, buttons: l, dark: st.dark, finger: st.phone };
  }
  function barSet(key, there, value, from) { bar.run.forEach(function (f) { var w = winOf(f.el); if (w) w.postMessage({ exp7: 'set', key: key, there: there, value: value, yours: f === from }, '*'); }); }
  function told(key, n, again) { if (!again && same(n, bar.told[key])) return; bar.told[key] = n; bar.run.forEach(function (f) { var w = winOf(f.el); if (w && hears(f, key)) w.postMessage({ exp7: 'set', key: key, there: true, value: n, yours: false }, '*'); }); }
  function barTell() { told('composer.now', barNow()); told('composer.list', listNow()); told('composer.board', boardNow()); PARTS.forEach(function (k) { told('composer.' + k, partNow(k)); }); barPlace(); }
  function lineTell() { if (bar.p) told('composer.line', lineNow()); }
  /* mend(t): what a box of this screen failed at, on a line that is the composer's own, since the one at the bottom may be what failed */
  function mend(t) { $('mend').textContent = t; $('mend').hidden = !t; barPlace(); }
  /* barSaid(src, m): what one of these boxes says, done; false when it is not one of them */
  function barSaid(src, m) {
    var from = bar.run.filter(function (f) { return winOf(f.el) === src; })[0]; if (!from) return false; if (!m || typeof m !== 'object' || typeof m.exp7 !== 'string') return true;
    function post(x) { src.postMessage(x, '*'); } function no(why) { mend('The composer\'s own screen, ' + from.b.name + ': ' + why + '.' + (bar.own && bar.mine ? ' Use the original brings back the one that comes with the composer.' : '')); }
    if (m.exp7 === 'hello') { post({ exp7: 'data', data: known(from) }); post({ exp7: 'seen', seen: true }); }
    else if (m.exp7 === 'failed') no('it fails: ' + String(m.why));
    else if (m.exp7 === 'set' && m.key === 'composer.ask') {
      /* what is asked is done and not kept: it can be a word that is typed, or a picture */
      post({ exp7: 'set', key: m.key, there: false, yours: true }); stir(); var a = m.value; if (a && typeof a === 'object' && Br.ASKS.indexOf(a.do) >= 0 && may(a.do)) DO[a.do](a.id, a);
    } else if (m.exp7 === 'set') {
      var next = /^composer\.(now|line|list|focus|board|brief|images|change|fresh|push|position)$/.test(m.key) ? 'what the composer says of itself is not set by a box' : Lk.set(bar.data, m), bad = typeof next === 'string', there; if (bad) no(next); else bar.data = next;
      var now = known(from); there = typeof m.key === 'string' && Lk.own(now, m.key); barSet(m.key, there, there ? now[m.key] : undefined, from); if (bad) return true;
      if (/^composer\.((away|tall|least|over)\.|look$)/.test(m.key)) { barPlace(); if (st.layout && /^composer\.(tall|least)/.test(m.key) && !st.drag) draw(); }
    } else if (m.exp7 === 'send') bar.run.forEach(function (f) { if (f.b.id === m.to || (typeof m.to === 'string' && f.b.group === m.to)) winOf(f.el).postMessage({ exp7: 'got', name: m.name, value: m.value, from: from.b.id }, '*'); });
    else if (m.n !== undefined) post({ exp7: m.exp7 === 'look' ? 'lent' : 'answer', n: m.n, answer: { why: 'this box has only what the composer tells it' }, why: 'this box has only what the composer tells it' });
    return true;
  }
  /* may(what): it can be done now: there is a layout, and what the line at the bottom does has its button there */
  function may(what) { if (!st.layout) return false; return ['change', 'real', 'file', 'push', 'refresh', 'again'].indexOf(what) < 0 || lineNow().buttons.some(function (b) { return b.do === what && !b.off; }); }
  /* ---- what a box of the panel says of its fields ---- */
  /* there(id): the field of that name, when it is there to be used */
  function there(id) { var f = typeof id === 'string' && Lk.own(fields, id) ? fields[id] : null; return f && bar.shown[f.part] && f.seen() && !f.disabled ? f : null; }
  DO.press = function (id, a) {
    var f = there(id); if (!f) return; if (Br.HAND.indexOf(id) >= 0 && !(navigator.userActivation && navigator.userActivation.isActive)) { say('That takes a press of yours.', true); return; }
    if (a.item === undefined) { f.click(); return; } var i = f.items[a.item]; if (i && !i.disabled && i.press) i.press();
  };
  DO.tick = function (id, a) { var f = there(id); if (!f || f.v.checked === undefined) return; f.v.checked = a.on === true; f.fire('change'); told('composer.' + f.part, partNow(f.part), true); };
  /* bound driven: a field's text is at most 200,000 characters, as far as it has no shorter bound */
  DO.type = function (id, a) { var f = there(id); if (!f || f.v.value === undefined || typeof a.text !== 'string') return; f.v.value = a.text.slice(0, f.maxLength || 200000); if (Number.isFinite(a.n)) f.n = a.n; if (f.v.items) { f.fire('change'); told('composer.' + f.part, partNow(f.part), true); } else { f.fire('input'); partTell(f.part); } };
  /* what is typed in a field is meant so: Enter was pressed, or it was left */
  DO.done = function (id, a) { var f = there(id); if (!f || f.v.value === undefined) return; if (typeof a.text === 'string') f.v.value = a.text.slice(0, f.maxLength || 200000); if (Number.isFinite(a.n)) f.n = a.n; f.fire('change'); told('composer.' + f.part, partNow(f.part), true); };
  DO.in = function (id) { if (typeof id !== 'string' || !Lk.own(fields, id) || st.focus === id) return; st.focus = id; if (st.phone) draw(); };
  DO.out = function (id) { if (typeof id !== 'string' || !Lk.own(fields, id)) return; if (st.focus === id) st.focus = ''; fields[id].fire('blur'); if (st.phone) draw(); };
  /* an image pasted in a box of a chat, as the box read it. Bound driven: 8 MB; what is larger than an image may be is made smaller, as a file is */
  DO.paste = function (id, a) { if (asking() || fields.imageField.hidden || typeof a.data !== 'string' || a.data.length > 11200000) return; var m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(a.data), t; if (!m) return; try { t = atob(m[2]); } catch (e) { return; } var b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); addImage(new Blob([b], { type: m[1] })); };
  /* barMine(): the person's own, when they pushed one (the app composer). One that can't be used is said, and the one that comes with the composer stays */
  function barMine() {
    tool('read_screens', {}).then(function (r) {
      var x = r.isError ? null : r.structuredContent.own; if (r.isError) { mend('Your own composer did not read, so this is the original: ' + text(r)); return; } if (!x) return; bar.own = x; bar.mine = true; barPut(x);
    }, function (e) { mend('Your own composer did not read, so this is the original: ' + e.message); });
  }
  $('barThis').addEventListener('click', function () { bar.mine = !bar.mine; barPut(bar.mine ? bar.own : bar.given); say(bar.mine ? 'Your own screen.' : 'The screen that comes with the composer, till you open it again. To change yours, open the layout Composer.'); });

  /* ---- drawing ---- */
  /* glance(): in the chat of a phone that can show it full screen, the layout is shown and a tap opens it. Editing happens there */
  function glance() { return st.phone && st.mode === 'inline' && st.modes.indexOf('fullscreen') >= 0; }
  function shape() {
    /* what is in the line at the bottom comes first: the artboard gets the height that is left */
    lineTell();
    var full = st.mode === 'fullscreen', C = document.documentElement.classList, look = glance(), n = full ? st.inset : { top: 0, right: 0, bottom: 0, left: 0 }, v = IN ? IN.view() : window.visualViewport;
    /* the keyboard covers the page without making it smaller: what is left is the visual viewport's. While it is up, the field has the room */
    var keys = full && st.phone && !!v && window.innerHeight - v.height > 120, typing = keys && (WRITTEN.test(st.focus) || /^(INPUT|TEXTAREA)$/.test(document.activeElement ? document.activeElement.tagName : ''));
    var W = document.documentElement.clientWidth - n.left - n.right, H = (full ? (keys ? v.height : window.innerHeight - n.bottom) - n.top : INLINE_H), a = G.boardRect(st.layout.board), ratio = a[2] / a[3], midH = H - 52 - 34;
    /* full screen on a phone: the sheet under the artboard, unless the artboard is bigger with the panel beside it */
    var beside = Math.min(W - 220 - 32, (midH - 32) * ratio), under = Math.min(W - 32, (midH - 104 - 32) * ratio), sheet = st.phone && full && (typing || W - 220 < 120 || under > beside), stacked = !sheet && !(st.phone && full) && (W < 440 || (ratio > 0.8 && W < WIDE));
    C.toggle('touch', st.phone); C.toggle('glance', look);
    document.documentElement.style.overflow = full ? 'hidden' : '';
    var inPanel = st.phone && full, app0 = $('app'); app0.className = (full ? 'full' : '') + (sheet ? ' sheet' : inPanel ? ' side' : '') + (sheet && (st.up || typing) ? ' up' : '') + (typing ? ' typing' : '') + (inPanel ? ' phone' : '') + (changing() || st.pushing ? ' changing' : '');
    app0.style.height = ((stacked || look) && !full ? 'auto' : H + n.top + (keys ? 0 : n.bottom) + 'px'); app0.style.padding = full ? n.top + 'px ' + n.right + 'px ' + (keys ? 0 : n.bottom) + 'px ' + n.left + 'px' : '';
    app0.style.transform = keys && v.offsetTop ? 'translateY(' + v.offsetTop + 'px)' : '';
    $('main').className = stacked ? 'stacked' : ''; $('main').style.flexDirection = sheet ? 'column' : '';
    /* a phone's artboard has the height to itself: the numbers and the order go under the brief, in the sheet or the panel */
    if (inPanel !== ($('place').parentNode === $('panel'))) { if (inPanel) $('panel').appendChild($('place')); else $('left').insertBefore($('place'), $('openIt')); if (bar.p) rowPut('position'); }
    $('place').hidden = !full || (inPanel && !selBoxes().length); $('sheetTop').hidden = !sheet; $('openIt').hidden = !look; 
    st.form = { form: sheet && !st.up && !typing ? 'pages' : sheet || stacked || inPanel ? 'tall' : 'panel', head: !sheet, full: full, typing: !!typing, stacked: stacked }; $('lists').classList.toggle('tall', st.form.form !== 'panel');
    if (sheet) { var b = selBox(), g = selGroup(); $('sheetAdd').hidden = st.pushing; $('sheetName').textContent = st.pushing ? { app: 'Push app', file: 'Finished file', new: 'New layout', drop: 'Delete layout', answer: 'A change' }[st.pushing] : b ? b.name : g ? g.name + (selState() ? ': ' + selState().name : ' (group)') : 'Page ' + (Md.pages(st.layout).indexOf(st.page) + 1); $('sheetIt').setAttribute('aria-expanded', String(st.up)); $('sheetIt').setAttribute('aria-label', $('sheetName').textContent + (st.up ? ': close' : ': name, brief and more')); $('sheetIcon').setAttribute('d', st.up ? 'M4 7l5 5 5-5' : 'M4 11l5-5 5 5'); }
    $('panel').style.maxHeight = sheet && !typing ? Math.round(midH * 0.6) + 'px' : ''; $('panel').style.height = typing ? '100%' : '';
    var left = stacked || look || sheet ? W : full ? W - (st.phone ? Math.max(220, W - Math.round((midH - 32) * ratio) - 32) : W < WIDE ? PANEL : 320) : Math.min(W - PANEL, Math.max(180, Math.round((midH - 32) * ratio) + 32));
    $('left').style.width = left + 'px'; $('stage').style.flex = stacked || look ? 'none' : ''; $('stage').style.height = stacked || look ? Math.round(Math.min(look ? 420 : 480, (left - 32) / ratio + 32)) + 'px' : '';
  }
  /* what is set while it draws is told once, when it is done */
  function draw() { bar.hold++; try { drawAll(); } finally { bar.hold--; } if (st.layout) barTell(); }
  function drawAll() {
    if (!st.layout) return;
    /* a box out of sight is not the one picked */
    var sb0 = selBox(); if (sb0 && !Md.shows(st.layout, sb0, at0)) st.sel = { group: sb0.group }; if (selState() && at0(selGroup()) !== st.sel.state) st.sel = { group: st.sel.group, state: at0(selGroup()) };
    /* what the panel holds gives it its height on a phone, so it is filled before the artboard is measured */
    shape(); edit();
    var L = st.layout, stage = $('stage'), f = st.frame = Md.boardFrame(G, L, stage.clientWidth, stage.clientHeight), a = G.boardRect(L.board);
    Object.assign($('board').style, { left: f.ox + 'px', top: f.oy + 'px', width: a[2] * f.s + 'px', height: a[3] * f.s + 'px' });
    stage.classList.toggle('preview', st.preview); stage.classList.toggle('real', !!st.real); stage.classList.toggle('picking', st.picking);
    var picked = st.preview || st.pushing || glance() ? [] : selBoxes().map(function (b) { return b.id; }), old = {};
    Array.prototype.forEach.call(stage.querySelectorAll('.box'), function (e) { old[e.dataset.id] = e; });
    /* one element a box, kept between draws; the front box is last. What is built on the other pages is there too, out of sight, and
     * keeps running: turning a page starts nothing over */
    L.boxes.filter(function (b) { return (seen(b) || Lk.own(st.results, b.id)) && !(st.preview && inside(b)); }).reverse().forEach(function (b, i) {
      var e = old[b.id]; delete old[b.id];
      if (!e) { e = document.createElement('div'); e.dataset.id = b.id; e.appendChild(document.createElement('b')); stage.insertBefore(e, $('gizmo')); }
      e.className = 'box' + (seen(b) ? '' : ' away') + (picked.indexOf(b.id) >= 0 ? ' picked' : ''); e.style.zIndex = i + 1; e.firstChild.textContent = b.name; at(e, shown(b)); result(e, b);
    });
    Object.keys(old).forEach(function (k) { free(old[k]); old[k].remove(); });
    gizmo(); numbers();
  }
  /* isOnIt(id): an agent says it is working on the box. isNew(id): it was built a moment ago, in the Exp7 app; in a chat Building… goes. mark(b): that word, for the box on the artboard */
  function isOnIt(id) { return st.working.some(function (w) { return w.box === id; }); }
  function isNew(id) { return !!IN && Lk.own(st.fresh, id) && Date.now() - st.fresh[id] < NEW_MS; }
  function mark(b) { return st.preview || st.pushing ? '' : isOnIt(b.id) ? 'Working…' : isNew(b.id) && !failsOf(b).length ? 'Built' : ''; }
  /* boardNow(): what is on the artboard, as the boxes that draw over it are told it (bar.js) */
  function boardNow() {
    var f = st.frame; if (!st.layout || !f) return { live: true, boxes: [], grip: null }; var a = G.boardRect(st.layout.board), on = st.preview || st.pushing || glance() ? [] : selBoxes().map(function (b) { return b.id; });
    return { live: true, dark: st.dark, finger: st.phone, preview: st.preview, picking: st.picking, dragging: !!(st.drag && st.drag.going), sheet: { x: f.ox, y: f.oy, w: a[2] * f.s, h: a[3] * f.s }, grip: bar.grip,
      boxes: here().filter(function (b) { return !(st.preview && inside(b)); }).reverse().map(function (b) { var x = shown(b); return { id: b.id, name: b.name, x: f.ox + x.x * f.s, y: f.oy + x.y * f.s, w: x.w * f.s, h: x.h * f.s, turn: x.turn || 0, built: Lk.own(st.results, b.id), picked: on.indexOf(b.id) >= 0, mark: mark(b) }; }) };
  }
  /* shown(b): where the box is, or where the drag has it */
  function shown(b) { var d = st.drag && st.drag.boxes.filter(function (x) { return x.id === b.id; })[0]; return d ? d.to : b.box; }
  function at(e, b) { var f = st.frame; Object.assign(e.style, { left: f.ox + b.x * f.s + 'px', top: f.oy + b.y * f.s + 'px', width: b.w * f.s + 'px', height: b.h * f.s + 'px', transform: b.turn ? 'rotate(' + b.turn + 'deg)' : '' }); }
  /* builtFor(b): what is built for the box: its text, null while it is read, undefined when there is nothing (or it does not read). It is read once */
  function builtFor(b) {
    var r = Lk.own(st.results, b.id) ? st.results[b.id] : null, id = st.layout.id, key = r && id + '/' + b.id + '/' + r.file; if (!r) return undefined;
    if (Lk.own(st.built, key)) return st.built[key] === false ? undefined : st.built[key];
    st.built[key] = null;
    tool('read_result', { layout: id, box: b.id }).then(function (n) {
      if (n.isError) { st.built[key] = false; say('What is built for ' + b.name + ' did not read: ' + text(n), true); }
      else { st.built[key] = false; st.built[id + '/' + b.id + '/' + n.structuredContent.file] = n.structuredContent.content; } draw();
    }, function (er) { delete st.built[key]; say('What is built for ' + b.name + ' did not read: ' + er.message, true); });
    return null;
  }
  /* inside(b): the box is a piece, built as one, and there is a page of the box that draws it: in Preview it is seen there, not by itself */
  function inside(b) { var h = b.by !== undefined && Md.boxOf(st.layout, b.by), c = h && drawing(h) && builtFor(b); return !!c && Pc.source(c) !== null; }
  /* drawing(h): what is built in h draws its pieces, as far as it is read */
  function drawing(h) { var c = Lk.own(st.results, h.id) && st.results[h.id].kind === 'html' && builtFor(h); return !!c && Pc.draws(c); }
  /* failsOf(b): what failed in the file that is built for it now */
  function failsOf(b) { var k = Lk.own(st.results, b.id) && st.layout.id + '/' + b.id + '/' + st.results[b.id].file; return k && Lk.own(st.fails, k) ? st.fails[k] : []; }
  /* start(m, html, id, given, put): a built page begins in the frame m. In a chat it is sealed in it, and put in the page after. In the Exp7 app it is put in the page first and its code runs apart
   * (Exp7Apart), since the Shortcuts app runs none in a sealed frame. winOf(m): what is told to it goes to that. free(el): what runs in el stops */
  function start(m, html, id, given, put) {
    if (!IN) { m.setAttribute('sandbox', 'allow-scripts'); m.srcdoc = Lk.wrap(html, id, given); put(); return; }
    put(); var r = null; m.run = { postMessage: function (x) { if (r) r.post(x); }, free: function () { if (r) r.free(); } };
    r = IN.run(m, html, id, given, { said: function (x) { hear(m.run, x); }, failed: function (why) { hear(m.run, { exp7: 'failed', why: why }); } });
  }
  function winOf(m) { return IN ? m.run : m.contentWindow; }
  function free(el) { if (IN) Array.prototype.forEach.call(el.querySelectorAll('iframe'), function (m) { if (m.run) m.run.free(); }); }
  /* result(e, b): what is built for the box, in it: drawn at the box's own size in artboard units and shrunk with the artboard. A page
   * runs in a frame of its own, with no way to the composer, its pieces in it. It stays while it and its pieces are the same files; a piece that is moved is told to it */
  function result(e, b) {
    var r = Object.prototype.hasOwnProperty.call(st.results, b.id) ? st.results[b.id] : null, own = r && r.kind === 'html' ? Md.piecesOf(st.layout, b.id).filter(function (p) { return Lk.own(st.results, p.id); }) : [], key = r && [(st.real ? 'real ' + st.real.n + ' ' : '') + st.layout.id + '/' + b.id + '/' + r.file].concat(own.map(function (p) { return p.id + '/' + st.results[p.id].file; }).sort()).join(' '), d = e.querySelector('.result'), x = shown(b), edge = st.preview ? 0 : 1;
    if (d && d.dataset.key !== key) { free(d); d.remove(); d = null; }
    /* a page starts with the shared data, so that is read first */
    if (r && r.kind === 'html' && !st.data[st.layout.id]) { pull(st.layout.id); return; }
    /* what is built for it and for its pieces, all read first */
    var c = r && builtFor(b), its = own.map(function (p) { return { place: Pc.place(b, p), html: builtFor(p) }; }), wait = its.some(function (p) { return p.html === null; }), places; its = its.filter(function (p) { return p.html && Pc.source(p.html) !== null; }); places = JSON.stringify(its.map(function (p) { return p.place; }));
    if (d && !wait && d.dataset.places !== places && r.kind === 'html') { d.dataset.places = places; winOf(d.firstChild).postMessage({ exp7: 'got', name: 'exp7.pieces', value: JSON.parse(places), from: b.id }, '*'); }
    if (r && !d && c && !wait) {
      d = document.createElement('div'); d.dataset.places = places; d.className = 'result'; d.dataset.key = key; var m;
      if (r.kind === 'html') { m = document.createElement('iframe'); m.tabIndex = -1; }
      else { m = document.createElement('img'); m.src = (r.kind === 'svg' ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(c) : 'data:image/' + (r.kind === 'jpg' ? 'jpeg' : r.kind) + ';base64,' + c); m.alt = ''; }
      if (r.kind === 'html') m.title = b.name; else m.alt = b.name;
      var put = function () { d.appendChild(m); e.appendChild(d); }; if (r.kind === 'html') start(m, Pc.page(c, b.id, its, true), b.id, data(), put); else put();
    }
    e.classList.toggle('full', !!d); if (d) sight(b.id, d);
    if (d) Object.assign(d.style, { left: -edge + 'px', top: -edge + 'px', margin: edge + 'px', width: x.w + 'px', height: x.h + 'px', transform: 'scale(' + (x.w * st.frame.s - 2 * edge) / x.w + ',' + (x.h * st.frame.s - 2 * edge) / x.h + ')' });
  }
  /* sight(id, d): the page in d hears when it comes in sight or goes out of it (link.js: out of sight it does not paint), from when it said hello */
  function sight(id, d) { var b = Md.boxOf(st.layout, id), is = b && seen(b) ? '1' : '0'; if (!d.dataset.seen || d.dataset.seen === is) return; d.dataset.seen = is; winOf(d.firstChild).postMessage({ exp7: 'seen', seen: is === '1' }, '*'); }
  /* failed(id, why): something failed in what is built for box id: said, marked in the list, and noted for the agent */
  function failed(id, why) {
    /* on real data what failed can hold some of it: he sees it, the agent is told only what kind of failure it was */
    if (st.real) { say(((Md.boxOf(st.layout, id) || {}).name || id) + ' fails: ' + why, true); why = 'on real data: ' + plain(why); }
    var b = Md.boxOf(st.layout, id), r = b && Lk.own(st.results, id) && st.results[id]; if (!r) return; var k = st.layout.id + '/' + id + '/' + r.file, all = st.fails[k] || (st.fails[k] = []); if (all.indexOf(why) >= 0 || all.length >= 5) return;
    all.push(why); if (!st.real) say(b.name + ' fails: ' + why, true); draw(); tool('save_errors', { layout: st.layout.id, box: id, file: r.file, errors: all }).then(function () {}, function () { /* the agent does not hear of it; he does */ });
  }
  /* ---- what a built box does to the others (link.js): each message is from a built page of this layout, and is done or named with why ---- */
  function data() { return st.data[st.layout.id]; }
  /* pull(id): the layout's shared data as it is on disk, for the pages to start with, or for the ones running to hear what another
   * composer changed. Data that does not read is left alone: the boxes share what they set till the composer closes */
  function pull(id) {
    if (st.real) return;
    if (st.loading[id] || st.dirty[id]) return; st.loading[id] = true; var before = st.data[id];
    tool('read_data', { layout: id }).then(function (r) {
      st.loading[id] = false; if (st.real) return; if (st.data[id] !== before) return;
      if (r.isError) { if (before) return; st.shut[id] = true; say('The shared data did not read, so it is left as it is and nothing is saved: ' + text(r), true); }
      st.data[id] = r.isError ? {} : r.structuredContent.data;
      if (st.layout.id !== id) return; if (before) frames().forEach(function (f) { f.win.postMessage({ exp7: 'data', data: st.data[id] }, '*'); }); else draw();
    }, function (e) { st.loading[id] = false; say('The shared data did not read: ' + e.message, true); });
  }
  /* store(): every key changed since the last save, with the value it has now; a layout at a time. One that did not get through
   * waits for the next change; one refused is said, and stays as it is here till the composer closes */
  var storing = null, storeAt = null;
  function store() {
    /* on real data nothing is saved; what of the test data still waits is saved when it is back */
    clearTimeout(storeAt); storeAt = null; if (st.real) return Promise.resolve(); if (storing) return storing.then(store);
    var id = Object.keys(st.dirty)[0]; if (id === undefined) return Promise.resolve();
    var keys = Object.keys(st.dirty[id]), all = st.data[id], set = {}, gone = []; delete st.dirty[id];
    keys.forEach(function (k) { if (Lk.own(all, k)) set[k] = all[k]; else gone.push(k); });
    storing = tool('save_data', { layout: id, set: set, gone: gone }).then(function (r) { storing = null; if (r.isError) say('The shared data was not saved: ' + text(r), true); return store(); },
      function (e) { storing = null; keys.forEach(function (k) { (st.dirty[id] = st.dirty[id] || {})[k] = true; }); say('The shared data is not saved yet: ' + e.message, true); });
    return storing;
  }
  function changed(key, of) { if (st.real) return; var id = of || st.layout.id; if (st.shut[id]) return; (st.dirty[id] = st.dirty[id] || {})[key] = true; if (!storeAt) storeAt = setTimeout(store, DATA_MS); }
  function frames() { return Array.prototype.map.call($('stage').querySelectorAll('.result > iframe'), function (f) { return { id: f.closest('.box').dataset.id, win: winOf(f) }; }); }
  if (!IN) window.addEventListener('message', function (ev) { hear(ev.source, ev.data); });
  function hear(src, m) {
    if (barSaid(src, m)) return; if (!st.layout || !m || typeof m !== 'object' || typeof m.exp7 !== 'string') return;
    var all = frames(), from = all.filter(function (f) { return f.win === src; })[0]; if (!from) return besideSaid(src, m);
    function no(why) { say(Md.boxOf(st.layout, from.id).name + ': ' + why + '.', true); }
    function post(f, x) { f.win.postMessage(x, '*'); }
    if (m.exp7 === 'failed') { var of = Md.boxOf(st.layout, m.of); failed(of && of.by === from.id ? of.id : from.id, String(m.why)); return; }
    if (m.exp7 === 'hello') { var its0 = $('stage').querySelector('.box[data-id="' + from.id + '"] > .result'); its0.dataset.seen = '1'; post(from, { exp7: 'data', data: data() }); sight(from.id, its0); var its = Md.groupOf(st.layout, Md.boxOf(st.layout, from.id).group); if (Md.statesOf(its).length) post(from, { exp7: 'got', name: 'state', value: at0(its), from: from.id }); if (st.layout.pages) post(from, { exp7: 'got', name: 'page', value: st.page, from: from.id }); }
    else if (m.exp7 === 'set') {
      var next = Lk.set(data(), m); if (typeof next === 'string') no(next + ', so it was not set'); else if (!Md.same(next, data())) { st.data[st.layout.id] = next; changed(m.key); }
      /* everyone hears it as it is now, the one that set it too: refused, it is back to what it was */
      var there = typeof m.key === 'string' && Lk.own(data(), m.key);
      all.forEach(function (f) { if (f === from || typeof next !== 'string') post(f, { exp7: 'set', key: m.key, there: there, value: there ? data()[m.key] : undefined, yours: f === from }); });
    } else if (m.exp7 === 'send') {
      var to = all.filter(function (f) { return f.id === m.to || (typeof m.to === 'string' && Md.boxOf(st.layout, f.id).group === m.to); });
      if (to.length) to.forEach(function (f) { post(f, { exp7: 'got', name: m.name, value: m.value, from: from.id }); }); else no('nothing built here is ' + String(m.to) + ', so nothing was sent');
    } else if (m.exp7 === 'show') {
      var g = Md.groupOf(st.layout, m.group), s = Md.stateOf(g, m.state);
      if (!s) no(g ? 'there is no state ' + String(m.state) + ' of ' + g.name : 'there is no group ' + String(m.group) + ' in this layout'); else if (st.preview) { take(true); show1(g, s.id, from.id); draw(); }
    } else if (m.exp7 === 'ask') {
      /* the server has the platform's planner (src/planner.ts); what is asked and answered is the box's, and the agent sees none of it */
      askExp7(st.layout.id, m, function (a) { post(from, a); });
    } else if (m.exp7 === 'offer' || m.exp7 === 'lend') {
      /* for other apps, when this one is beside them */
    } else if (Ap.reach(m, st.layout.id, beside, function (a) { post(from, a); }, ofKind)) {
      /* another app, below */
    } else if (m.exp7 === 'page') {
      if (Md.pages(st.layout).indexOf(m.page) < 0) no('there is no page ' + String(m.page) + ' in this layout');
      else if (st.preview && m.page !== st.page && Md.isOn(Md.boxOf(st.layout, from.id), st.page)) { take(true); st.gone = null; turn(m.page); draw(); }
    }
  }
  function askExp7(id, m, reply) { tool('ask_exp7', { layout: id, what: String(m.what), value: m.value }).then(function (r) { return r.isError ? { why: text(r) } : r.structuredContent.answer; }, function () { return { why: 'the composer\'s server did not answer' }; }).then(function (a) { reply({ exp7: 'answer', n: m.n, answer: a }); }); }
  /* ---- another layout that this one works with (apps.js): it runs out of sight as the app it would be, with its own shared data, till another layout is opened ---- */
  var others = { all: {}, run: [] };
  function alone() { others = { all: {}, run: [] }; free($('beside')); $('beside').textContent = ''; }
  /* names(what, x): whether something built in this layout names x outright: what is 'uses', an app, or 'kinds', a kind of app */
  function names(what, x) { return st.layout.boxes.some(function (b) { var c = Lk.own(st.results, b.id) && st.results[b.id].kind === 'html' && builtFor(b); return !!c && Ap[what](c).indexOf(x) >= 0; }); }
  /* ofKind(kind): the other layouts that offer that kind, for one whose boxes name it */
  function ofKind(kind) { return names('kinds', kind) ? tool('apps_of_kind', { layout: st.layout.id, kind: kind }).then(function (r) { return r.isError ? { why: text(r) } : r.structuredContent.apps; }) : { why: 'a kind of app is named outright, as in exp7.apps(\'score\')' }; }
  function beside(id, kind) {
    var L = st.layout;
    if (id === L.id) return Promise.resolve({ why: 'that is this app' });
    if (kind === undefined ? !names('uses', id) : !names('kinds', kind)) return Promise.resolve({ why: kind === undefined ? 'an app is named outright, as in exp7.app(\'todo\')' : 'a kind of app is named outright, as in exp7.apps(\'score\')' });
    if (kind !== undefined) return Promise.resolve(ofKind(kind)).then(function (l) { return l.why ? l : l.some(function (a) { return a.id === id; }) ? run(id) : { why: 'no app ' + id + ' here gives ' + kind }; });
    return run(id);
  }
  /* run(id): that layout running beside the open one, started once */
  function run(id) {
    var now = others; function no(why) { delete now.all[id]; return { why: why }; }
    if (!now.all[id] && Object.keys(now.all).length >= Ap.MOST) return Promise.resolve({ why: 'it works with ' + Ap.MOST + ' other apps already, the most at a time' });
    return now.all[id] || (now.all[id] = Promise.all([tool('read_app', { layout: id }), st.real ? realOf(id) : tool('read_data', { layout: id })]).then(function (r) {
      if (others !== now) return no('another layout was opened'); if (r[0].isError) return no(text(r[0])); if (r[1].isError) return no('the shared data of ' + id + ' did not read: ' + text(r[1]));
      if (st.real || !st.dirty[id]) st.data[id] = r[1].structuredContent.data; var app = r[0].structuredContent.app, g = { id: id, app: app, frames: [] };
      g.desk = Ap.desk(function () { return st.data[id]; }, function (box, m) { g.frames.forEach(function (f) { if (f.b.id === box && winOf(f.el)) winOf(f.el).postMessage(m, '*'); }); }); now.run.push(g);
      app.boxes.forEach(function (b) { if (b.kind !== 'html') return; var m = document.createElement('iframe'); g.frames.push({ b: b, el: m }); m.tabIndex = -1; m.title = app.name + ', ' + b.name; m.style.width = b.box.w + 'px'; m.style.height = b.box.h + 'px'; start(m, b.content, b.id, st.data[id], function () { $('beside').appendChild(m); }); });
      return { desk: g.desk };
    }).then(null, function (e) { return no(e.message); }));
  }
  function besideSaid(src, m) {
    var g = others.run.filter(function (g) { return g.frames.some(function (f) { return winOf(f.el) === src; }); })[0]; if (!g) return;
    var from = g.frames.filter(function (f) { return winOf(f.el) === src; })[0], d = st.data[g.id]; /* one that is gone by the time it is answered hears nothing */
    function post(f, x) { if (winOf(f.el)) winOf(f.el).postMessage(x, '*'); }
    function no(why) { say(g.app.name + ', ' + from.b.name + ': ' + why + '.', true); }
    if (m.exp7 === 'hello') { post(from, { exp7: 'data', data: d }); post(from, { exp7: 'seen', seen: false }); (g.app.groups || []).forEach(function (x) { if (x.id === from.b.group) post(from, { exp7: 'got', name: 'state', value: x.states[0], from: from.b.id }); }); if (g.app.pages) post(from, { exp7: 'got', name: 'page', value: g.app.pages[0], from: from.b.id }); }
    else if (m.exp7 === 'failed') no('it fails: ' + String(m.why));
    else if (m.exp7 === 'set') {
      var next = Lk.set(d, m), bad = typeof next === 'string'; if (bad) no(next + ', so it was not set'); else if (!Md.same(next, d)) { d = st.data[g.id] = next; changed(m.key, g.id); g.desk.moved(); }
      var there = typeof m.key === 'string' && Lk.own(d, m.key); g.frames.forEach(function (f) { if (f === from || !bad) post(f, { exp7: 'set', key: m.key, there: there, value: there ? d[m.key] : undefined, yours: f === from }); });
    } else if (m.exp7 === 'send') g.frames.forEach(function (f) { if (f.b.id === m.to || (typeof m.to === 'string' && f.b.group === m.to)) post(f, { exp7: 'got', name: m.name, value: m.value, from: from.b.id }); });
    else if (m.exp7 === 'ask') askExp7(g.id, m, function (a) { post(from, a); });
    else if (!g.desk.hear(from.b.id, m)) Ap.reach(m, g.id, function () { return Promise.resolve({ why: 'nothing here reaches another app' }); }, function (a) { post(from, a); });
  }
  /* ---- My real data (src/real.ts): Preview on the person's own data, as last backed up. Every page starts over on it; what they change is kept in st.real's copy till it is off again, and is never saved.
   * st.real: null, on test data; or { n, had }: had is the test data of each layout, put back when it ends. It begins off each time, and ends with Preview or another layout ---- */
  var reals = 0;
  /* plain(why): a failure without its words: its kind, and where */
  function plain(why) { var k = /\b([A-Z][A-Za-z]*Error)\b/.exec(why), at = /\bline (\d+)/i.exec(why) || /:(\d+):\d+/.exec(why); return (k ? k[1] : 'it fails') + (at ? ' at line ' + at[1] : ''); }
  /* realOf(id): another app's real data, as run() takes it: one with none, or switched off, is not run on test data in its place */
  function realOf(id) { return tool('read_real', { app: id, layout: st.layout.id }).then(function (r) { var x = r.structuredContent; return !r.isError && x && x.no ? { isError: true, content: [{ type: 'text', text: x.why }] } : r; }); }
  function real() {
    var id = st.layout.id; st.off.real = true; say('Opening your data…');
    Promise.resolve(store()).then(function () { return tool('read_real', { app: id, layout: id }); }).then(function (r) {
      st.off.real = false; if (st.layout.id !== id || !st.preview || st.real) return; if (r.isError) { say('Your data did not open: ' + text(r) + '. This is still test data.', true); return; }
      var x = r.structuredContent, end = ' Nothing you do here is kept.' + (st.canReal === 'online' ? ' It came to this screen over the internet.' : st.canReal === 'app' ? ' It is what this device has, and stays on it.' : ''); st.real = { n: ++reals, had: st.data }; st.data = {}; st.data[id] = x.no ? {} : x.data; alone(); draw();
      say(x.no === 'off' ? 'Your real data, but not of this app: ' + x.why + '.' + end : x.no ? 'Your real data. This app has none yet' + (st.canReal === 'app' ? ' on this device' : '') + ', so it starts empty.' + end : 'Your real data, as saved ' + when(x.saved) + '.' + end);
    }, function (e) { st.off.real = false; say('Your data did not open: ' + e.message + '. This is still test data.', true); });
  }
  function when(t) { var d = new Date(t); return isNaN(d) ? 'last' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  /* test(): back on test data, as it was */
  function test() { if (!st.real) return false; st.data = st.real.had; st.real = null; alone(); if (Object.keys(st.dirty).length && !storeAt) storeAt = setTimeout(store, DATA_MS); return true; }
  DO.real = function () { if (!st.real) return real(); test(); draw(); say('Test data again.'); };
  /* the picked box's handles: 4 corners, and a round one to turn it, inside its bottom edge (under it when the box is short) */
  function gizmo() {
    var b = st.preview || st.pushing || glance() ? undefined : selBox(), g = $('gizmo'); g.hidden = !b; bar.grip = null; if (!b) return;
    var x = shown(b), h = x.h * st.frame.s, up = h >= 60 ? -26 : 26 + Math.max(0, (st.phone ? 72 : 40) - h) / 2; at(g, x); g.style.zIndex = 1000;
    if (!g.children.length) ['0', '1', '2', '3', 'stem', 'turn'].forEach(function (k) { var i = document.createElement('i'); i.dataset.part = k; i.className = isNaN(k) ? k : 'corner'; g.appendChild(i); });
    /* round a small box they stand off it, so there is room between them to take hold of it */
    var min = st.phone ? 72 : 40, dx = Math.max(0, min - x.w * st.frame.s) / 2, dy = Math.max(0, min - h) / 2;
    [[0, 0], [100, 0], [100, 100], [0, 100]].forEach(function (p, k) { g.children[k].style.left = 'calc(' + p[0] + '% + ' + (p[0] ? dx : -dx) + 'px)'; g.children[k].style.top = 'calc(' + p[1] + '% + ' + (p[1] ? dy : -dy) + 'px)'; });
    Object.assign(g.children[4].style, { left: '50%', top: h + Math.min(0, up) + 'px', height: '26px' }); Object.assign(g.children[5].style, { left: '50%', top: h + up + 'px' });
    /* for a finger a corner stands outside the box */
    var out = st.phone ? 7 : 0, W = x.w * st.frame.s, c = function (n, sx, sy) { return { part: String(n), x: (sx ? W : 0) + (sx ? 1 : -1) * (dx + out), y: (sy ? h : 0) + (sy ? 1 : -1) * (dy + out), size: st.phone ? 16 : 12 }; };
    bar.grip = { x: st.frame.ox + x.x * st.frame.s, y: st.frame.oy + x.y * st.frame.s, w: W, h: h, turn: x.turn || 0, handles: [c(0, 0, 0), c(1, 1, 0), c(2, 1, 1), c(3, 0, 1), { part: 'stem', x: W / 2, y: h + Math.min(0, up), size: 26 }, { part: 'turn', x: W / 2, y: h + up, size: st.phone ? 22 : 16 }] };
  }
  /* listNow(): the boxes of the page shown, and what can be done with the one picked, as the box list is told it (bar.js) */
  function listNow() {
    var L = st.layout, rows = [], all = Md.pages(L), sb = selBox();
    if (!Md.on(L, st.page).length) rows.push({ note: 'No boxes on this page yet.' });
    Md.units(Md.on(L, st.page)).forEach(function (u) {
      var g = u.group !== undefined ? Md.groupOf(L, u.group) : undefined;
      if (g) {
        var now = Md.stateOf(g, at0(g)), fold = !!st.folded[g.id]; rows.push({ key: 'group ' + g.id, name: g.name, on: !!selGroup() && st.sel.group === g.id, folded: fold, at: [now && now.name, whereOf(u.boxes[0])].filter(Boolean).join(', ') }); if (fold) return;
        if (!u.boxes.filter(seen).length) rows.push({ note: 'No boxes in ' + now.name + ' yet.', in: true });
      }
      u.boxes.filter(seen).forEach(function (b) {
        var off = Md.parked(G, L, b), is = Md.state(b, st.asks, st.results, st.changes);
        var t = off ? '' : isOnIt(b.id) ? 'Working…' : IN && st.sent.some(function (s) { return s.box === b.id; }) && is !== 'none' ? 'Sent' : st.watch && st.watch.split === b.id ? 'Splitting…' : st.watch && st.watch.fix && st.watch.fix.id === b.id ? 'Fixing…' : failsOf(b).length ? 'Fails' : isNew(b.id) ? 'Built' : is === 'none' ? 'No brief' : st.watch && st.watch.ids.indexOf(b.id) >= 0 && is !== 'built' ? 'Building…' : is === 'change' ? 'Change waiting' : is === 'old' ? 'Brief changed' : b.by !== undefined ? (Lk.own(st.results, b.id) && builtFor(Md.boxOf(L, b.by)) && !drawing(Md.boxOf(L, b.by)) ? 'Not drawn yet' : 'Piece') : g ? '' : whereOf(b);
        rows.push({ key: 'box ' + b.id, name: b.name, on: !!sb && sb.id === b.id, in: !!g, off: !!off, mark: t });
      });
    });
    Md.away(L, st.page).forEach(function (k) { rows.push({ away: k[0].id, name: nameOf(k) }); });
    return Object.assign({ live: true, title: L.pages ? 'Boxes on page ' + (all.indexOf(st.page) + 1) : 'Boxes', gone: st.gone ? st.gone.n : 0, rows: rows, pages: { ids: all, at: st.page, least: all.length < 2, most: all.length >= G.MAX },
      group: { label: st.grouping ? 'Cancel grouping' : selGroup() ? 'Ungroup' : sb && sb.group !== undefined ? 'Take out of group' : 'Group with…', off: !st.grouping && !selBoxes().length }, split: !!sb && !st.grouping && sb.by === undefined, dark: st.dark, finger: st.phone }, st.form);
  }
  /* rowOf(key): the box or the group that row is, when it is there */
  function rowOf(key) { var m = typeof key === 'string' ? /^(box|group) (.+)$/.exec(key) : null, b = m && m[1] === 'box' ? Md.boxOf(st.layout, m[2]) : null; return b && seen(b) ? { box: b.id } : m && m[1] === 'group' && Md.groupOf(st.layout, m[2]) ? { group: m[2] } : null; }
  DO.pick = function (key) { var k = rowOf(key); if (k) pick(k); };
  DO.fold = function (key) { var k = rowOf(key); if (k && k.group !== undefined) { st.folded[k.group] = !st.folded[k.group]; draw(); } };
  DO.back = function (key) { var k = rowOf(key), b = k && k.box !== undefined && Md.boxOf(st.layout, k.box); if (b) change({ do: 'move', boxes: [{ id: b.id, was: b.box, to: Md.back(G, st.layout, b) }] }); };
  DO.here = function (id) { if (!Md.away(st.layout, st.page).some(function (k) { return k[0].id === id; })) return; take(true); change({ do: 'onpage', ids: [id], page: st.page, on: true }); };
  /* the page shown, pressed again, picks the page itself, for its brief */
  DO.page = function (p) { if (Md.pages(st.layout).indexOf(p) < 0) return; take(true); st.gone = null; if (p === st.page) { st.grouping = false; st.sel = null; } else turn(p); draw(); };
  DO.addpage = function () { if (Md.pages(st.layout).length >= G.MAX) return; take(true); st.grouping = false; var id = Md.newPage(st.layout); if (change({ do: 'addpage', id: id })) { turn(id); draw(); } };
  DO.droppage = function () {
    if (Md.pages(st.layout).length < 2) return; take(true); st.grouping = false; st.typing = null; var all = Md.pages(st.layout), i = all.indexOf(st.page), next = all[i > 0 ? i - 1 : 1];
    if (change({ do: 'removepage', id: st.page, ids: Md.on(st.layout, st.page).map(function (b) { return b.id; }) })) { turn(next); draw(); }
  };
  /* ---- On every page: what is picked, with its group and what it draws, is one box on all the pages; a page can have its own version of it, or do without ---- */
  function nameOf(k) { var g = k[0].group !== undefined ? Md.groupOf(st.layout, k[0].group) : undefined; return g ? g.name : (k.filter(function (b) { return b.by === undefined; })[0] || k[0]).name; }
  function whereOf(b) { return b.all ? 'Every page' : b.like !== undefined ? 'This page only' : ''; }
  function pageField() {
    var bs = selBoxes(), many = Md.pages(st.layout).length > 1, k = many && bs.length ? Md.kin(st.layout, [bs[0].id]) : [], all = k.length > 0 && k[0].all === true, own = k.some(function (b) { return b.like !== undefined; }), n = Md.pages(st.layout).indexOf(st.page) + 1; $('allField').hidden = !k.length || !!selState(); if ($('allField').hidden) return;
    $('allPages').checked = all; $('allRow').hidden = $('allPages').disabled = own; $('ownRow').hidden = !own; $('hereRow').hidden = !all; $('allLabel').textContent = 'On every page' + (nameOf(k) !== (selGroup() || bs[0]).name ? ', all of ' + nameOf(k) : ''); $('allNote').textContent = 'Page ' + n + '\u2019s own version';
  }
  function kin1() { var b = selBoxes()[0]; return b ? Md.kin(st.layout, [b.id]) : []; }
  $('allPages').addEventListener('change', function () { var to = $('allPages').checked, k = kin1(); take(true); if (!k.length) return; if (change({ do: 'everypage', ids: [k[0].id], on: to, page: st.page })) say(nameOf(k) + (to ? ' is on every page now.' : ' is on this page only now.')); else draw(); });
  $('ownIt').addEventListener('click', function () {
    take(true); var k = kin1(), b = selBox(), g = selGroup(), op; if (!k.length) return; op = Md.owned(st.layout, [k[0].id], st.page, st.failed.map(function (f) { return f.box; }).concat(Object.keys(st.results), st.taken));
    if (change(op)) { st.sel = b ? { box: op.boxes[b.id] } : { group: op.groups[g.id] }; draw(); say('This page has its own ' + nameOf(k) + ' now: what you change here stays here.'); }
  });
  $('leaveIt').addEventListener('click', function () { take(true); var k = kin1(); if (k.length && change({ do: 'onpage', ids: [k[0].id], page: st.page, on: false })) { st.sel = first1(); draw(); say(nameOf(k) + ' is left out of this page. Bring back, in the list, puts it here again.'); } });
  $('likeIt').addEventListener('click', function () {
    take(true); st.typing = null; var k = kin1(), one = k.filter(function (b) { return b.like !== undefined; })[0], sh = one && Md.boxOf(st.layout, one.like); if (!sh) return;
    if (change({ do: 'onpage', ids: [sh.id], page: st.page, on: true, own: k.map(function (b) { return b.id; }) })) { st.sel = sh.group !== undefined ? { group: sh.group } : { box: sh.id }; draw(); say('This page has the shared ' + nameOf(Md.kin(st.layout, [sh.id])) + ' again. Undo brings its own back.'); }
  });
  /* the states of the group that is picked, or that the picked box is in: as the pages. A press shows a state and picks it, for its name and brief; plus makes one more after
   * the last, and of a box alone a group for it; minus takes the one shown away, with its boxes */
  function stateRow(b) {
    var g = whole(), all = Md.statesOf(g), now = at0(g), box = $('states'); $('stateField').hidden = !(b || g); if (!(b || g)) return;
    $('stateLabel').textContent = g ? 'States of ' + g.name : 'States'; $('stateLess').disabled = all.length < 2; $('stateMore').disabled = all.length >= G.MAX; $('everyRow').hidden = !b || !all.length; if (b) $('every').checked = b.state === undefined;
    box.items = (all.length ? all : [{ id: undefined, name: 'the only one' }]).map(function (s, i) { return { label: String(i + 1), name: s.name, on: s.id === now, press: function () { var g = whole(); take(true); if (s.id === undefined || !g) return; show1(g, s.id); st.sel = { group: g.id, state: s.id }; draw(); } }; });
  }
  $('stateMore').addEventListener('click', function () {
    take(true); var g = whole(), b = selBox(), to = g || Object.assign(Md.newGroup(st.layout), b ? { name: b.name } : {}), s = Md.newState(g); if (!g && !b) return;
    if (!change(Object.assign({ do: 'addstate', group: { id: to.id, name: to.name }, first: { id: 'state1', name: 'State 1' }, state: s }, g ? {} : { box: b.id }))) return;
    show1(Md.groupOf(st.layout, to.id), s.id); st.sel = { group: to.id, state: s.id }; draw(); say(s.name + ' of ' + to.name + ' is empty: Add box puts a box in it.');
  });
  $('stateLess').addEventListener('click', function () {
    take(true); st.typing = null; var g = whole(), all = Md.statesOf(g), i = all.findIndex(function (s) { return s.id === at0(g); }), next = all[i > 0 ? i - 1 : 1]; if (all.length < 2) return;
    if (change({ do: 'removestate', group: g.id, id: all[i].id, ids: Md.members(st.layout, g.id).filter(function (b) { return b.state === all[i].id; }).map(function (b) { return b.id; }) })) { g = Md.groupOf(st.layout, g.id); if (g && Md.stateOf(g, next.id)) show1(g, next.id); st.sel = g ? { group: g.id } : first1(); draw(); }
  });
  $('every').addEventListener('change', function () { var b = selBox(), g = whole(); if (b && g) change(Object.assign({ do: 'instate', id: b.id }, $('every').checked ? {} : { state: at0(g) })); });
  /* fill(el, v): a field shows the layout, unless it holds words not taken yet */
  function fill(el, v) { if (st.typing && st.typing.el === el) return; if (el.value !== v) el.value = v; }
  function edit() {
    var b = selBox(), g = selGroup(), s = selState(); stateRow(b); pageField();
    $('none').hidden = !!(b || g); $('nameField').hidden = !(b || g); $('imageField').hidden = !(b || (g && !s));
    $('briefLabel').textContent = b ? 'Brief' : s ? 'Brief for ' + s.name + ': what it is, and when it shows' : g ? 'Brief for the whole group' : 'Brief for page ' + (Md.pages(st.layout).indexOf(st.page) + 1);
    if (b || g) fill($('boxName'), (b || s || g).name);
    fill($('brief'), b ? b.brief : s ? s.brief || '' : g ? g.brief || '' : Md.pageBrief(st.layout, st.page)); if (b || (g && !s)) images(b, g);
    drawn(b); $('pushField').hidden = st.pushing !== 'app'; $('fileField').hidden = st.pushing !== 'file'; $('answerField').hidden = st.pushing !== 'answer'; $('newField').hidden = st.pushing !== 'new'; $('dropField').hidden = st.pushing !== 'drop'; var bad = b ? failsOf(b) : []; $('fixField').hidden = !bad.length; $('fixWhy').textContent = bad.length ? 'It fails: ' + bad[0] : ''; var c = changing(); $('changeIt').hidden = !b || !Lk.own(st.results, b.id); $('changeField').hidden = !c; if (c) asked(c);
  }
  /* drawn(b): which box draws this one: itself, or one it is a piece of. Asked only where another could */
  function drawn(b) {
    var all = b ? Md.drawers(st.layout, b) : [], box = $('by'); $('byField').hidden = !all.length || st.mode !== 'fullscreen';
    box.items = [{ id: '', label: 'Itself' }].concat(all.map(function (h) { return { id: h.id, label: h.name }; })); box.value = (b && b.by) || '';
  }
  $('by').addEventListener('change', function () { var b = selBox(), to = $('by').value; if (!b) return; take(true); if (change(Object.assign({ do: 'drawnby', id: b.id }, to ? { by: to } : {})) && to) say(b.name + ' is a piece of ' + Md.boxOf(st.layout, to).name + ' now. Press Send to have it built as one.'); });
  /* ---- Change this: what to have different in a built box, sent for that box alone. Its words are kept, box by box, till they are sent ---- */
  function changing() { var b = selBox(); return b && st.changing === b.id && !st.preview && !glance() && Lk.own(st.results, b.id) ? b : null; }
  function wordsOf(b) { return st.layout.id + '/' + b.id; }
  /* asked(b): the changes asked for before, the last first, each with whether it is made yet; one can be taken back */
  function asked(b) {
    $('changeLabel').textContent = 'What should be different in ' + b.name + '?'; var v = st.words[wordsOf(b)] || ''; if ($('change').value !== v) $('change').value = v;
    var all = b.changes || [], is = Md.state(b, st.asks, st.results, st.changes), open = is === 'change' ? st.changes[b.id].length : is === 'built' ? 0 : all.length,
      mine = all.length - open; $('changes').items = all.map(function (c, i) { return { label: c, made: i < mine, press: function () { change({ do: 'unask', id: b.id, at: i, text: c }); } }; }).reverse();
  }
  /* begin(b, from): its words are asked for. from: it was picked in Preview, which comes back after */
  function begin(b, from) {
    take(true); test(); st.preview = false; st.picking = false; st.grouping = false; st.sel = { box: b.id }; st.changing = b.id; st.from = from; st.up = true; if (glance()) mode('fullscreen');
    draw(); $('panel').scrollTop = 0; $('change').focus(); say('Say what should be different in ' + b.name + '.');
  }
  function end() { st.changing = null; st.up = false; if (st.from) st.preview = true; st.from = false; if (st.focus === 'change') $('change').blur(); draw(); }
  $('change').addEventListener('input', function () { var b = changing(); if (b) st.words[wordsOf(b)] = $('change').value; });
  $('changeIt').addEventListener('click', function () { var b = selBox(); if (b) begin(b, false); });
  $('changeNo').addEventListener('click', function () { end(); say('Nothing was sent.'); });
  $('changeGo').addEventListener('click', function () {
    var b = changing(); if (!b) return; var words = $('change').value.trim(); if (!words) { say('Say what should be different first.', true); $('change').focus(); return; }
    st.sendNext = b.id; if (!change({ do: 'ask', id: b.id, at: (b.changes || []).length, text: words })) { st.sendNext = false; return; }
    delete st.words[wordsOf(b)]; end();
  });
  DO.change = function () { st.picking = !st.picking; draw(); say(st.picking ? 'Tap what you want changed.' : 'Preview: what is built, live. Press the eye again to edit.'); };
  /* in Preview, a tap while picking is on a box, not in what is built there */
  $('stage').addEventListener('click', function (ev) {
    if (!st.picking) return; var e = ev.target.closest('.box'), b = e && Md.boxOf(st.layout, e.dataset.id); if (!b) return;
    ev.stopImmediatePropagation(); if (Lk.own(st.results, b.id)) begin(b, true); else say('Nothing is built in ' + b.name + ' yet.', true);
  });
  /* ---- Split into boxes: the agent makes boxes, pieces, states and pages of what is in the picked one. Nothing is asked here: one press, and the message goes ---- */
  DO.split = function () {
    take(true); var b = selBox(); if (!b) return; if (!b.brief.trim() && !Lk.own(st.results, b.id)) { say('There is nothing in ' + b.name + ' to split yet: give it a brief first.', true); return; }
    if (st.saving || st.wait.length) st.sendNext = { split: b.id }; else splitIt(b.id);
  };
  /* tell(words, what) -> why it was not taken, or null. In a chat the words are a message to the agent. In the Exp7 app none is there: what is to be done is kept with the layout, for the one that asks */
  var SENT = 'Sent. Now tell your agent: build what I sent in Exp7.';
  function tell(words, what) {
    if (IN) return tool('send_work', { layout: st.layout.id, what: what }).then(function (r) { if (r.isError) return 'Not sent: ' + text(r); var n = r.structuredContent; if (n.layout.id === st.open && n.rev === st.rev) { take1(n); draw(); } return null; });
    return app.sendMessage({ role: 'user', content: [{ type: 'text', text: words }] }).then(function (r) { return r && r.isError ? 'The host did not take the message.' : null; }, function (e) { return 'The host did not take the message: ' + e.message; });
  }
  function splitIt(id) {
    var b = Md.boxOf(st.layout, id); if (!b) return;
    tell(Md.splitText(st.layout, b, st.results), [{ box: id, do: 'split' }]).then(function (w) { if (w) { say(w, true); return; } watch([id], id); say(IN ? SENT : 'Splitting ' + b.name + ' by what is in it. You can go on meanwhile.'); });
  }
  /* ---- Ask for a fix: what is built in the box fails, and the agent mends it ---- */
  $('fixIt').addEventListener('click', function () {
    var b = selBox(), bad = b ? failsOf(b) : []; if (!bad.length) return; var fix = { id: b.id, file: st.results[b.id].file };
    tell(Md.fixText(st.layout, b, bad), [{ box: b.id, do: 'fix' }]).then(function (w) { if (w) { say(w, true); return; } watch([b.id], undefined, fix); say(IN ? SENT : 'Asked to fix ' + b.name + '.'); });
  });
  /* ---- New layout: a tab more, with a name, asked in the panel ---- */
  function askIn(what) { take(true); test(); st.pushing = what; st.preview = false; st.picking = false; st.changing = null; st.up = true; st.grouping = false; if (glance()) mode('fullscreen'); draw(); $('panel').scrollTop = 0; }
  function askOut() { st.pushing = false; st.up = false; draw(); }
  function busy() { if (!st.saving && !st.wait.length) return false; if (st.stale) say(st.stale, true); else say('Wait for the save to finish, then do it again.', true); return true; }
  $('newName').maxLength = G.NAME;
  DO.new = function () { $('newName').value = ''; askIn('new'); $('newName').focus(); say('A new layout: this one stays as it is.'); appsIn(); if (IN) binIn(); };
  $('newNo').addEventListener('click', function () { askOut(); say('Nothing was made.'); });
  $('newGo').addEventListener('click', function () {
    var name = $('newName').value.trim(); if (!name) { say('Give it a name first.', true); $('newName').focus(); return; } if (busy()) return;
    tool('create_layout', { layout: Md.newId(name, st.layouts.map(function (l) { return l.id; }).concat([st.layout.id])), name: name }).then(function (r) { if (r.isError) { say('Not made: ' + text(r), true); return; } askOut(); st.typing = null; show(r.structuredContent); }, function (e) { say('Not made: ' + e.message, true); });
  });
  /* ---- Open an app: the ones on the platform, his own and those shared with him, under New layout ---- */
  function appSays(a) { return (a.how === 'original' ? 'Exp7\'s own screens: the top bar, the Apps list and the Account page' : a.how === 'own' ? 'Yours' + (a.people ? ', used together with ' + a.people.join(', ') : '') : a.how === 'copy' ? 'Your copy, from ' + a.by : 'By ' + a.by + ', used together') + (a.here ? '. Open in the composer already' : '') + (a.sent ? '. Your change: ' + { waiting: 'not answered yet', accepted: 'accepted', declined: 'declined' }[a.sent] : ''); }
  function appsIn() {
    $('appsField').hidden = !st.platform; if (!st.platform) return; var list = $('appsList'), note = $('appsNote'); list.items = []; note.textContent = 'Looking on the platform…';
    var asked = st.appsAsked = {};
    tool('list_apps', {}).then(function (r) {
      if (st.appsAsked !== asked) return; if (r.isError) { note.textContent = 'The apps could not be read: ' + text(r); return; } var v = r.structuredContent;
      note.textContent = [v.apps.length ? '' : 'There is no app on the platform yet.', v.left.length ? 'Could not be read: ' + v.left.join(', ') + '.' : ''].filter(Boolean).join(' ');
      /* changes that wait for an answer come first */
      var first = [], rest = []; v.apps.forEach(function (a) {
        rest.push({ key: a.id, label: a.name, about: appSays(a), press: function () { appOpen(a); } });
        (a.changes || []).forEach(function (c) { first.push({ key: a.id + '/' + c.by, change: true, label: 'A change to ' + a.name + ' by ' + c.by, about: (c.note || 'With no note') + (c.older ? ' (from an older version of the app)' : ''), press: function () { appOpen(a, c.by); } }); });
      }); list.items = first.concat(rest);
    }, function (e) { if (st.appsAsked === asked) note.textContent = 'The apps could not be read: ' + e.message; });
  }
  function appOpen(a, by) {
    if (busy()) return; $('appsList').disabled = true; say('Opening ' + a.name + '…');
    tool('open_app', by ? { app: a.id, by: by } : { app: a.id }).then(function (r) {
      $('appsList').disabled = false; if (r.isError) { say('Not opened: ' + text(r), true); return; } if (busy()) return; var v = r.structuredContent; askOut(); st.typing = null; show(v.read); layouts();
      if (by) { st.preview = true; draw(); say('This is ' + a.name + ' as ' + by + ' would have it. Try it, then press Accept or decline.' + (v.left.length ? ' A part of it could not be opened, so it can only be declined.' : '')); return; }
      say(v.was === 'here' ? a.name + ' was in the composer already: this is it, as you left it here.' : 'Opened ' + a.name + '. ' + (v.left.length ? 'Not opened: ' + v.left.map(function (f) { return f.box + ' (' + f.why + ')'; }).join(', ') + '. ' : '') + 'It has no briefs, since an app does not hold them.' + (a.how === 'together' ? ' Pushed, it is an app of your own; ' + a.by + '\'s stays as it is, but you can send your change there.' : ''), v.left.length > 0);
    }, function (e) { $('appsList').disabled = false; say('Not opened: ' + e.message, true); });
  }
  /* ---- The Trash, in the Exp7 app: the deleted layouts, under New layout. A press puts one back; all of them go for good in two presses ---- */
  function binIn() {
    $('binField').hidden = true; $('binEmpty').textContent = 'Empty the Trash'; st.emptying = false;
    tool('list_trash', {}).then(function (r) {
      if (st.pushing !== 'new') return; var l = r.isError ? [] : r.structuredContent.layouts; $('binField').hidden = !r.isError && !l.length; $('binEmpty').hidden = !l.length; $('binNote').textContent = r.isError ? 'The Trash could not be read: ' + text(r) : ''; var box = $('binList'); box.disabled = false;
      box.items = l.map(function (x) { return { key: x.id, label: x.title, about: 'Press to put it back', press: function () {
        if (busy()) return; box.disabled = true; say('Putting back ' + x.title + '…'); tool('put_back', { name: x.name }).then(function (n) { box.disabled = false; if (n.isError) { say('Not put back: ' + text(n), true); return; } askOut(); st.typing = null; show(n.structuredContent); say(x.title + ' is back, as it was.'); });
      } }; });
    });
  }
  $('binEmpty').addEventListener('click', function () {
    if (!st.emptying) { st.emptying = true; $('binEmpty').textContent = 'Empty it: they can\u2019t be put back'; return; } $('binEmpty').disabled = true;
    tool('empty_trash', {}).then(function (r) { $('binEmpty').disabled = false; say(r.isError ? text(r) : 'The Trash is empty.', !!r.isError); if (st.pushing === 'new') binIn(); });
  });
  /* ---- Delete layout: full screen only. It asks first, saying what goes; then the whole folder is in the Trash, and the layout beside it is open ---- */
  DO.drop = function () {
    if (st.mode !== 'fullscreen' || st.layouts.length < 2) return; var L = st.layout, n = L.boxes.length, made = L.boxes.filter(function (b) { return Lk.own(st.results, b.id); }).length;
    $('dropWhat').textContent = L.name + ' has ' + n + (n === 1 ? ' box' : ' boxes') + (made ? ', ' + made + ' built' : '') + (IN ? '. All of it goes to the Trash, with what its boxes saved. You can put it back: press +, and it is in the list. If you pushed it as an app, the app stays.' : '. All of it goes to the Trash on your Mac, with what its boxes saved. There is no other copy. If you pushed it as an app, the app stays.');
    askIn('drop'); $('dropNo').focus(); say('Delete ' + L.name + '?');
  };
  $('dropNo').addEventListener('click', function () { askOut(); say('Nothing was deleted.'); });
  $('dropGo').addEventListener('click', function () {
    if (busy()) return; var id = st.layout.id, name = st.layout.name, go = $('dropGo'); go.disabled = true; say('Moving it to the Trash…');
    tool('delete_layout', { layout: id, rev: st.rev }).then(function (r) {
      go.disabled = false; if (r.isError) { askOut(); say('Not deleted: ' + text(r), true); return; }
      st.layouts = st.layouts.filter(function (l) { return l.id !== id; }); askOut(); st.typing = null; show(r.structuredContent); say(name + ' is in the Trash' + (IN ? '' : ' on your Mac') + '. This is ' + st.layout.name + '.');
    }, function (e) { go.disabled = false; say('It is not known if it was deleted: ' + e.message + '. Open the composer again to see.', true); });
  });
  /* ---- Push app: the layout as it is built, put in the person's app repo, from Preview. It asks once, with the name it will have there ---- */
  $('appName').maxLength = G.NAME;
  function shut() { st.pushing = false; st.up = false; st.preview = true; if (st.focus === 'appName') $('appName').blur(); draw(); }
  function isChange() { return !!st.opened && st.opened.how === 'change'; }
  DO.push = function () {
    if (isChange()) { var o = st.opened; $('answerLabel').textContent = 'A change by ' + o.by; $('answerWhat').textContent = 'Accept: this becomes your app ' + o.name + ' on the platform and in your composer, for everyone who uses it with you. Your briefs stay.' + ' Decline: your app stays as it is. Either way ' + o.by + ' can see your answer, and this layout goes to the Trash.'; st.over = false; $('answerGo').textContent = 'Accept'; askIn('answer'); say('Accept the change by ' + o.by + '?'); return; }
    take(true); test(); st.pushing = 'app'; st.preview = false; st.picking = false; st.changing = null; st.up = true; st.grouping = false; if (glance()) mode('fullscreen');
    $('appName').value = st.layout.name; $('appKeep').checked = st.layout.shape === 'keep'; var none = st.layout.boxes.filter(function (b) { return !Lk.own(st.results, b.id); }).length;
    $('pushNote').textContent = 'It goes to your repo ' + st.platform.split('/')[1] + '. If that is public, anyone can see the app; your briefs and saved data stay here.' + (none ? ' ' + none + (none === 1 ? ' box has' : ' boxes have') + ' nothing built, and will be left out.' : '') + (!st.opened || !st.opened.by ? '' : st.opened.how === 'copy' ? ' This is your copy of an app by ' + st.opened.by + ': once you push a change, it no longer takes their updates.' : ' It began as an app by ' + st.opened.by + ': this is one of your own, with its own data, and theirs stays as it is.');
    var to = st.opened && st.opened.how === 'together' ? st.opened.by : ''; $('sendField').hidden = !to; $('sendLabel').textContent = 'Or send it to ' + to + ', to accept or decline'; $('sendIt').textContent = 'Send to ' + to;
    draw(); $('panel').scrollTop = 0; say('Push ' + st.layout.name + ' to the platform?');
  };
  function answer(yes) {
    if (busy()) return; [$('answerGo'), $('answerNo')].forEach(function (b) { b.disabled = true; }); say(yes ? 'Accepting…' : 'Declining…');
    tool('answer_change', yes && st.over ? { layout: st.layout.id, accept: true, over: true } : { layout: st.layout.id, accept: yes }).then(function (r) { [$('answerGo'), $('answerNo')].forEach(function (b) { b.disabled = false; }); if (r.isError && r.structuredContent && r.structuredContent.changed) { st.over = true; $('answerGo').textContent = 'Accept anyway'; say('Not accepted yet: ' + text(r) + '. Press Accept anyway to do it all the same.', true); return; } if (r.isError) { say((yes ? 'Not accepted: ' : 'Not declined: ') + text(r), true); return; } askOut(); st.typing = null; show(r.structuredContent.read); layouts(); say(text(r)); if (IN) IN.pushed(); },
      function (e) { [$('answerGo'), $('answerNo')].forEach(function (b) { b.disabled = false; }); say('It is not known if that went through (' + e.message + '). Press it again.', true); });
  }
  $('answerGo').addEventListener('click', function () { answer(true); }); $('answerNo').addEventListener('click', function () { answer(false); });
  $('answerLater').addEventListener('click', function () { shut(); say('Nothing was answered. The change waits.'); });
  /* Send to the owner: the layout, opened from an app used together with them, as a change to it */
  $('sendIt').addEventListener('click', function () {
    if (busy()) return; var b = $('sendIt'); b.disabled = true; say('Sending it to ' + st.opened.by + '…');
    tool('send_change', { layout: st.layout.id, note: $('sendNote').value.trim() }).then(function (r) { b.disabled = false; if (r.isError) { say('Not sent: ' + text(r), true); return; } $('sendNote').value = ''; shut(); say(text(r)); }, function (e) { b.disabled = false; say('It is not known if it was sent (' + e.message + '). Send it again: the same change twice is one.', true); });
  });
  $('pushNo').addEventListener('click', function () { shut(); say('Nothing was pushed.'); });
  /* ---- Finished file: the app file finish_layout makes, for the person to take away (only in the Exp7 app, whose host saves it: IN.file). It is made first; then Save file or Copy is pressed,
   * because a browser saves or shares only straight from a press. What is in it: what is built in each box, and no brief, reference image or saved data. st.file: it, while the panel shows it ---- */
  function kb(n) { return n < 1024 ? n + ' bytes' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  DO.file = function () {
    var id = st.layout.id; if (busy()) return; st.off.file = true; say('Making the finished app file…');
    Promise.resolve(store()).then(function () { return tool('finished_file', { layout: id }); }).then(function (r) {
      st.off.file = false; lineTell(); if (st.layout.id !== id || !st.preview) return; if (r.isError) { say('No finished file: ' + text(r), true); return; }
      var f = st.file = r.structuredContent, n = new TextEncoder().encode(f.text).length, ways = IN.file.ways(), names = function (l) { return l.map(function (x) { return (Md.boxOf(st.layout, x) || { name: x }).name; }).join(', '); };
      $('fileWhat').textContent = f.name + ', ' + kb(n) + ', with ' + names(f.boxes) + '.' + (f.left.length ? ' Left out, with nothing built: ' + names(f.left) + '.' : '') + (f.older.length ? ' Built from an older brief: ' + names(f.older) + '.' : '') + ' It holds what is built in each box, and no brief, reference image or saved data.';
      $('fileSave').hidden = !ways.length; $('fileNote').textContent = ways[0] === 'share' ? 'Save file opens the share sheet: pick Save to Files, or an app to send it to.' : ways[0] === 'download' ? 'Save file puts it where this browser keeps downloads.' : 'This window can\'t save a file. Copy puts all of it on the clipboard: paste it into a new file named ' + f.name + '.';
      askIn('file'); st.preview = false; say('The finished app file of ' + st.layout.name + ' is ready.');
    }, function (e) { st.off.file = false; say('No finished file: ' + e.message, true); });
  };
  function fileShut(t, bad) { st.file = null; shut(); if (t) say(t, bad); }
  $('fileNo').addEventListener('click', function () { fileShut(''); say('Preview: what is built, live. Press the eye again to edit.'); });
  /* both straight from the press: nothing is waited for before the host is asked */
  $('fileSave').addEventListener('click', function () {
    var f = st.file; if (!f) return; IN.file.save(f.name, f.text).then(function (r) { if (st.file !== f) return; say(r.said, !r.ok); }, function (e) { say('Not saved: ' + e.message, true); });
  });
  $('fileCopy').addEventListener('click', function () {
    var f = st.file; if (!f) return; IN.file.copy(f.text).then(function (ok) { if (st.file !== f) return; say(ok ? 'Copied, all of ' + f.name + '. Paste it into a new file of that name.' : 'It could not be copied here.', !ok); }, function (e) { say('It could not be copied here: ' + e.message, true); });
  });
  $('pushGo').addEventListener('click', function () {
    var to = $('appName').value.trim(); if (!to) { say('Give it a name first.', true); $('appName').focus(); return; }
    st.pushNext = true; if (!change({ do: 'layoutname', was: st.layout.name, to: to }) || !change({ do: 'shape', keep: $('appKeep').checked })) { st.pushNext = false; return; }
    shut(); if (!st.saving && !st.wait.length) { st.pushNext = false; push(); }
  });
  function push() {
    var name = st.layout.name; st.off.push = true; say('Pushing ' + name + ' to the platform…');
    tool('push_app', { layout: st.layout.id }).then(function (r) { st.off.push = false; say(r.isError ? 'Not pushed: ' + text(r) : text(r), !!r.isError); if (IN && !r.isError) IN.pushed(); layouts(); }, function (e) { st.off.push = false; say('It is not known whether ' + name + ' was pushed (' + e.message + '). Push it again: the same app twice changes nothing.', true); });
  }
  function numbers() {
    var b = selBox(), x = b && shown(b);
    ['x', 'y', 'w', 'h', 'turn'].forEach(function (k) { var e = $('n' + k); e.disabled = !b; if (st.focus !== e.id || st.drag) e.value = b ? String(x[k]) : ''; });
    var any = selBoxes().length > 0; $('forward').disabled = $('backward').disabled = $('remove').disabled = !any; $('remove').textContent = any && selBoxes()[0].all ? 'Delete on every page' : selGroup() ? 'Delete group' : 'Delete box';
  }

  /* ---- picking and grouping ---- */
  function pick(sel) {
    /* words held in the field (keepTyped) were for the box that was picked: with another one they go, or what is typed next would go to that box */
    if (st.typing && st.typing.held) st.typing = null; take();
    if (st.grouping) {
      st.grouping = false; var from = selBoxes().map(function (b) { return b.id; }), b = sel.box !== undefined ? Md.boxOf(st.layout, sel.box) : null, gid = sel.group !== undefined ? sel.group : b.group;
      if (sel.box !== undefined && from.indexOf(sel.box) >= 0) { draw(); say('Grouping stopped.'); return; }
      var into = gid !== undefined ? Md.groupOf(st.layout, gid) : Md.newGroup(st.layout);
      if (change(Object.assign({ do: 'group', ids: gid !== undefined ? from : from.concat([sel.box]), group: into }, at0(into) === undefined ? {} : { state: at0(into) }))) st.sel = { group: into.id };
      draw(); return;
    }
    st.sel = sel; st.pushing = false; draw();
  }
  DO.group = function () {
    take(); var b = selBox();
    if (st.grouping) { st.grouping = false; draw(); say('Grouping stopped.'); }
    else if (selGroup()) { var g = st.sel.group, first = Md.members(st.layout, g)[0].id; st.sel = { box: first }; change({ do: 'ungroup', group: g }); }
    else if (b && b.group !== undefined) change({ do: 'leave', id: b.id });
    else if (b) { st.grouping = true; draw(); say('Pick the box or group to put ' + b.name + ' with.'); }
  };

  /* ---- words: taken when typing stops, and before anything else happens ---- */
  var timer = null;
  function typed(el, field) {
    if (!st.typing || st.typing.el !== el) {
      var g = selGroup(), b = selBox(), s = selState();
      st.typing = { el: el, op: s ? { do: 'statetext', group: g.id, id: s.id, field: field, was: s[field] || '' } : g ? (field === 'name' ? { do: 'groupname', id: g.id, was: g.name } : { do: 'groupbrief', id: g.id, was: g.brief || '' }) : !b ? { do: 'pagebrief', id: st.page, was: Md.pageBrief(st.layout, st.page) } : { do: 'text', id: b.id, field: field, was: b[field] } };
    }
    st.typing.held = false; clearTimeout(timer); timer = setTimeout(take, 600);
  }
  /* take(left): the words typed so far become a change; left: the field is left, so words that can't be a name go */
  function take(left) {
    clearTimeout(timer); var t = st.typing; if (!t || t.held) { if (t && left === true) { st.typing = null; draw(); } return true; }
    var op = Object.assign({}, t.op, { to: t.el.value }), ok = change(op);
    if (ok || left === true) { st.typing = null; draw(); }
    return ok;
  }
  [['boxName', 'name'], ['brief', 'brief']].forEach(function (p) {
    $(p[0]).addEventListener('input', function () { typed($(p[0]), p[1]); }); $(p[0]).addEventListener('blur', function () { take(true); });
  });
  $('boxName').maxLength = G.NAME;

  /* ---- the stage ---- */
  function point(ev) { var r = $('stage').getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
  function step() { return $('snap').checked ? GRID : 0; }
  $('stage').addEventListener('pointerdown', function (ev) {
    if (st.drag || !st.layout || ev.button || st.preview || glance()) return;
    ev.preventDefault(); $('stage').focus({ preventScroll: true }); take(true);
    var p = point(ev), f = st.frame, part = ev.target.dataset && ev.target.dataset.part, b = selBox(), how = 'move', k = 0;
    if (part === 'turn' && b) how = 'turn';
    else if (part !== undefined && b) { how = 'size'; k = Number(part); }
    else {
      var on = function (x) { var h = G.hitBox(x, f, p[0], p[1]), q = h && h.part === 'corner' ? G.hitBox(x, f, p[0] + (h.corner === 0 || h.corner === 3 ? 9 : -9), p[1] + (h.corner < 2 ? 9 : -9)) : h; return !!q && q.part !== 'turn'; };
      /* a box smaller than a fingertip is taken from right beside it too, before a bigger one behind it */
      var hit = here().filter(function (x) { return on(x.box); })[0], m = (st.phone ? 40 : 22) / f.s, near = here().filter(function (x) { var b = x.box; return (b.w < m || b.h < m) && on(Object.assign({}, b, { x: b.x - Math.max(0, m - b.w) / 2, y: b.y - Math.max(0, m - b.h) / 2, w: Math.max(b.w, m), h: Math.max(b.h, m) })); })[0];
      if (near && (!hit || near.box.w * near.box.h < hit.box.w * hit.box.h)) hit = near;
      if (!hit) { if (!st.grouping) { st.sel = null; draw(); } return; }
      if (st.grouping) { pick({ box: hit.id }); return; }
      if (!(selGroup() && hit.group === st.sel.group)) { st.sel = { box: hit.id }; draw(); }
    }
    /* a corner is held where it was taken, not at its middle: the box does not jump to the finger */
    var off = [0, 0]; if (how === 'size') { var c = G.corners(b.box)[k], v = G.toView(f, p[0], p[1]); off = [(v[0] - c[0]) * f.s, (v[1] - c[1]) * f.s]; }
    st.drag = { id: ev.pointerId, how: how, corner: k, f: f, from: p, off: off, going: false, boxes: selBoxes().map(function (x) { return { id: x.id, was: x.box, to: x.box }; }) };
    try { $('stage').setPointerCapture(ev.pointerId); } catch (e) { /* a pointer that is gone already: its up or cancel ends the drag */ }
  });
  $('stage').addEventListener('pointermove', function (ev) {
    var d = st.drag; if (!d || ev.pointerId !== d.id) return;
    if (!ev.buttons) { drop(); return; } /* let go where the page could not hear it: it stays where it was last seen */
    var p = point(ev); if (!d.going && Math.abs(p[0] - d.from[0]) < 3 && Math.abs(p[1] - d.from[1]) < 3) return;
    d.going = true; $('stage').classList.add('dragging');
    if (d.how === 'size') d.boxes[0].to = G.scaleBox(d.boxes[0].was, d.f, d.corner, [p[0] - d.off[0], p[1] - d.off[1]], !ev.shiftKey, step());
    else if (d.how === 'turn') d.boxes[0].to = G.turnBox(d.boxes[0].was, d.f, d.from, p, $('snap').checked);
    else {
      /* a group moves as one: by what its first box moves */
      var a = d.boxes[0], n = G.moveBox(a.was, d.f, d.from, p, step()), dx = n.x - a.was.x, dy = n.y - a.was.y;
      d.boxes.forEach(function (b, i) { b.to = i === 0 ? n : Object.assign({}, b.was, { x: G.snap(b.was.x + dx, 0.01), y: G.snap(b.was.y + dy, 0.01) }); });
    }
    draw();
  });
  function letGo() { st.drag = null; $('stage').classList.remove('dragging'); }
  function drop() { var d = st.drag; letGo(); if (d.going) change({ do: 'move', boxes: d.boxes }); draw(); }
  /* a press that starts on the artboard is the artboard's: a phone must not make a scroll of it */
  ['touchstart', 'touchmove'].forEach(function (k) { $('stage').addEventListener(k, function (ev) { if (st.mode === 'fullscreen' && !st.preview && ev.cancelable) ev.preventDefault(); }, { passive: false }); });
  $('stage').addEventListener('click', function () { if (glance() && !st.preview) mode('fullscreen'); });
  $('openIt').addEventListener('click', function () { mode('fullscreen'); });
  $('sheetIt').addEventListener('click', function () { take(true); st.up = !st.up; if (st.up) $('panel').scrollTop = 0; draw(); });
  $('sheetAdd').addEventListener('click', function () { st.up = true; DO.add(); });
  $('stage').addEventListener('pointerup', function (ev) { if (st.drag && ev.pointerId === st.drag.id) drop(); });
  $('stage').addEventListener('pointercancel', function (ev) { if (st.drag && ev.pointerId === st.drag.id) { letGo(); draw(); } });
  function nudge(x, y) { var bs = selBoxes(); if (bs.length) change({ do: 'move', boxes: bs.map(function (b) { return { id: b.id, was: b.box, to: Object.assign({}, b.box, { x: G.snap(b.box.x + x, 0.01), y: G.snap(b.box.y + y, 0.01) }) }; }) }); }
  $('stage').addEventListener('keydown', function (ev) {
    var n = step() || 10, by = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[ev.key];
    if (by) { ev.preventDefault(); nudge(by[0], by[1]); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remove(); }
    else if (ev.key === 'Escape') { st.grouping = false; if (st.drag) letGo(); else st.sel = null; draw(); }
  });

  /* ---- buttons ---- */
  function remove() {
    var bs = selBoxes(); if (!bs.length) return; take();
    var there = here(), at0 = there.findIndex(function (b) { return b.id === bs[0].id; }), ids = bs.map(function (b) { return b.id; }), rest = there.filter(function (b) { return ids.indexOf(b.id) < 0; }), n = rest[Math.min(at0, rest.length - 1)];
    st.typing = null; st.sel = n ? { box: n.id } : null; change({ do: 'remove', ids: ids });
  }
  function order(by) { take(); if (selGroup()) change({ do: 'order', group: st.sel.group, by: by, page: st.page }); else if (selBox()) change({ do: 'order', id: st.sel.box, by: by, page: st.page }); }
  function undo() { take(true); var u = st.undo.pop(); if (!u) return; change({ do: 'restore', was: u.to, to: u.was }); turn(u.page); if (st.sel && !selBoxes().length) st.sel = first1(); draw(); }
  $('remove').addEventListener('click', remove); $('forward').addEventListener('click', function () { order(-1); }); $('backward').addEventListener('click', function () { order(1); });
  DO.undo = undo;
  document.addEventListener('keydown', function (ev) { if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z' && st.layout && !/^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) { ev.preventDefault(); undo(); } });
  /* a box added while a piece is picked, or the box that draws it, is one more piece of it */
  DO.add = function () { take(true); st.grouping = false; var sb = selBox(), by = sb ? (sb.by !== undefined ? sb.by : Md.piecesOf(st.layout, sb.id).length ? sb.id : undefined) : undefined, op = Md.added(G, st.layout, st.failed.map(function (f) { return f.box; }).concat(Object.keys(st.results), st.taken), st.page, Md.statesOf(whole()).length || (by && whole()) ? whole().id : undefined, at0(whole()), by); if (change(op)) { st.sel = { box: op.box.id }; draw(); if (!st.phone) { $('boxName').focus(); $('boxName').select(); } } };
  ['x', 'y', 'w', 'h', 'turn'].forEach(function (k) {
    var e = $('n' + k);
    function set() { var b = selBox(); if (!b) return; var v = e.value.trim(), n = Number(v), to = Object.assign({}, b.box); if (v === String(b.box[k])) return;
      if (v === '' || !isFinite(n)) { say('That is not a number.', true); numbers(); return; } to[k] = G.snap(n, 0.01); if (!change({ do: 'move', boxes: [{ id: b.id, was: b.box, to: to }] })) e.value = String(b.box[k]); }
    e.addEventListener('change', set); e.addEventListener('blur', function () { numbers(); });
  });
  DO.again = function () {
    if (!st.stale) { flush(); return; } var ops = st.wait; st.wait = []; st.stale = ''; st.saving = true; st.asked++; st.again = ''; say('Reading it again…'); rebase(ops, '', true);
  };
  DO.refresh = function () {
    take(true); if (busy()) return; var was = JSON.stringify([st.rev, st.results, st.sent]); say('Looking for changes…'); layouts();
    look('loud').then(function () { if (st.said.t === 'Looking for changes…' || st.said.t === DRAG) say(JSON.stringify([st.rev, st.results, st.sent]) === was ? 'Nothing has changed since.' : 'Up to date with what was changed elsewhere.'); });
  };

  /* ---- reference images: a file the server keeps in the box's folder, named by what is in it ---- */
  /* a box's, or a group's: those are for all its boxes together, first the ones of the box it was made of, which are in that box's folder still */
  function images(b, g) {
    var it = b || g, list = (!b && g.from && g.from.images || []).map(function (n) { return { at: g.from.box, name: n, off: { do: 'groupimage', group: g.id, name: n, on: false, from: true } }; })
      .concat((it.images || []).map(function (n) { return { at: it.id, name: n, off: b ? { do: 'image', id: b.id, name: n, on: false } : { do: 'groupimage', group: g.id, name: n, on: false } }; }));
    $('addImage').disabled = list.length >= Md.IMAGES;
    $('images').items = list.map(function (one) {
      var k = st.layout.id + '/' + one.at + one.name, had = Lk.own(st.shots, k) ? st.shots[k] : null, press = function () { change(one.off); }; if (had !== null) return typeof had === 'string' ? { src: had, press: press } : { why: had.why, press: press };
      st.shots[k] = { why: '' }; function put(v) { st.shots[k] = v; draw(); }
      tool('read_image', { layout: st.layout.id, box: one.at, image: one.name }).then(function (r) { var c = (r.content || []).filter(function (c) { return c.type === 'image'; })[0]; put(r.isError || !c ? { why: text(r) } : 'data:' + c.mimeType + ';base64,' + c.data); }, function (e) { put({ why: 'Not shown: ' + e.message }); });
      return { why: '', press: press };
    });
  }
  function dataUrl(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.readAsDataURL(blob); }); }
  /* small(file): the file as it is when it is a PNG, JPEG or WebP of at most 1 MiB; else drawn at most 1600 across as a JPEG */
  function small(file) {
    if (/^image\/(png|jpeg|webp)$/.test(file.type) && file.size <= IMAGE_MAX) return Promise.resolve(file);
    return createImageBitmap(file).then(function (m) {
      var s = Math.min(1, IMAGE_SIDE / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(m.width * s)); c.height = Math.max(1, Math.round(m.height * s));
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height);
      return new Promise(function (ok, no) { c.toBlob(function (b) { if (b && b.size <= IMAGE_MAX) ok(b); else no(new Error('it is over 1 MB even when shrunk')); }, 'image/jpeg', 0.85); });
    });
  }
  function addImage(file) {
    var b = selBox(), g = b || selState() ? undefined : selGroup(), layout = st.layout.id, id = (b || g || {}).id; if (id === undefined) return; say('Adding the image…');
    small(file).then(dataUrl).then(function (url) {
      return tool('add_image', { layout: layout, box: id, data: url.slice(url.indexOf(',') + 1) }).then(function (r) {
        if (r.isError) { say('Not added: ' + text(r), true); return; }
        var n = r.structuredContent.image; st.shots[layout + '/' + id + n] = url; if (st.layout.id !== layout) { say('Not added: another layout was opened meanwhile.', true); return; }
        if (change(b ? { do: 'image', id: id, name: n, on: true } : { do: 'groupimage', group: id, name: n, on: true }) && !st.saving) saved();
      });
    }).catch(function (e) { say('Not added: ' + (e && e.message || 'the image did not read'), true); });
  }
  $('addImage').addEventListener('click', function () { $('file').click(); });
  $('file').addEventListener('change', function () { var f = $('file').files[0]; $('file').value = ''; if (f) addImage(f); });
  /* an image pasted anywhere on this page, or on one of the panel's boxes, where this page can hear it */
  function pasted(ev) { var f = Array.prototype.filter.call(ev.clipboardData ? ev.clipboardData.files : [], function (x) { return /^image\//.test(x.type); })[0]; if (f && (selBox() || (selGroup() && !selState()))) { ev.preventDefault(); addImage(f); } }
  document.addEventListener('paste', pasted);

  /* ---- Send ---- */
  /* send(only): every box that has something to build or change, or that one box */
  function send(only) {
    var go = Md.toBuild(st.layout, st.asks, st.results, st.changes).map(function (b) { return b.id; }).filter(function (id) { return !only || id === only; });
    if (!go.length) { say(Md.noBrief(st.layout).length === st.layout.boxes.length ? 'Nothing to build: no box has a brief.' : 'Nothing to build: every box with a brief is built. Change a brief to have it built again.'); return; }
    var t = Md.sendText(st.layout, st.asks, st.results, st.changes, only);
    tell(t, go.map(function (id) { return { box: id, do: 'build' }; })).then(function (w) {
      var none = only ? [] : Md.noBrief(st.layout); if (w) { say(w, true); return; } watch(go);
      say((IN ? SENT : 'Sent.') + (none.length ? ' Skipped, with no brief: ' + none.map(called).join(', ') + '.' : ''));
    });
  }
  /* split: the box that is being split; when it is gone, the boxes made of it are the ones waited for, and Undo has it back */
  /* watch(ids): ask what is built until every box sent is (these, and the ones sent before that are not yet), for half an hour at most. look(): once. What changed elsewhere in the
   * layout shows too, when nothing of ours waits */
  /* fix { id, file }: a box whose built file is to be mended: waited for till there is another */
  function watch(ids, split, fix) {
    var before = st.watch ? st.watch.ids.filter(function (id) { return ids.indexOf(id) < 0 && Md.toBuild(st.layout, st.asks, st.results, st.changes).some(function (b) { return b.id === id; }); }) : [], w = st.watch = { ids: before.concat(ids), until: Date.now() + (split ? 600000 : ASK_FOR), split: split || (st.watch && st.watch.split), fix: fix || (st.watch && st.watch.fix) }; draw();
    /* in the Exp7 app it looks by itself all the time */
    if (IN) { stir(); return; }
    (function again() { setTimeout(function () { if (st.watch !== w) return; if (Date.now() > w.until) { st.watch = null; draw(); return; } look().then(again); }, ASK_MS); })();
  }
  /* how: 'loud', he asked for it, so what goes wrong is said; 'live', it looks by itself (below), and gives in how many ms to look again. What is built, sent or worked on shows at once. A layout that is
   * another one waits till he let go of a box and stopped typing, and till what he changed is saved: a save finds out for itself */
  function look(how) {
    var asked = st.asked, id = st.open, next = ASK_MS;
    return tool(how === 'loud' ? 'look_again' : how === 'live' ? 'look_live' : 'read_layout', { layout: id }).then(function (r) {
      if (r.isError && how === 'loud' && st.open === id) say('It could not be read: ' + text(r), true);
      if (how === 'live') { next = r.structuredContent && r.structuredContent.next || (r.isError ? 30000 : ASK_MS); if (st.open === id) next = lost(r, next); if (!r.isError && st.all !== r.structuredContent.all) { if (st.all !== undefined) layouts(); st.all = r.structuredContent.all; } }
      if (r.isError || st.open !== id || st.asked !== asked || st.saving || st.wait.length) return next;
      var n = r.structuredContent, w = st.watch, held = st.typing && st.typing.held ? { typing: st.typing, text: st.typing.el.value, sel: JSON.stringify(st.sel) } : null, was0 = st.working, came = Object.keys(n.results).filter(function (i) { return Md.boxOf(n.layout, i) && !(Lk.own(st.results, i) && st.results[i].file === n.results[i].file); });
      if (n.rev !== st.rev && ((st.typing && !held) || st.drag)) return next;
      came.forEach(function (i) { st.fresh[i] = Date.now(); }); if (came.length) setTimeout(function () { if (st.layout) draw(); }, NEW_MS + 50);
      if (n.rev !== st.rev) {
        var was = st.layout, undo = st.undo, page = st.page, sel0 = st.sel, id0 = w && w.split, there = id0 && Md.boxOf(n.layout, id0), made = id0 && Md.boxOf(was, id0) ? n.layout.boxes.filter(function (b) { return !Md.boxOf(was, b.id); }) : [];
        var bad = how === 'live' && st.said.bad ? st.said.t : ''; show(n); if (bad) say(bad, true); if (held && JSON.stringify(st.sel) === held.sel) { st.typing = held.typing; st.typing.el.value = held.text; }
        if (made.length) {
          st.undo = undo.concat([{ was: was, to: n.layout, page: page }]); w.split = null; w.ids = w.ids.filter(function (i) { return i !== id0; }).concat(made.map(function (b) { return b.id; }));
          if (!there && sel0 && sel0.box === id0) st.sel = made[0].group === undefined ? { box: made[0].id } : { group: made[0].group };
          /* with nothing built in it, nothing is being built now: he sends the new boxes when he likes them */
          if (!Lk.own(st.results, id0)) { w.ids = w.ids.filter(function (i) { return !made.some(function (b) { return b.id === i; }); }); if (!w.ids.length) w = st.watch = null; } draw(); say(Md.splitSays(was, n.layout, id0));
        } else if (how === 'live') hint(elsewhere(was, n.layout));
      } else if (Md.same(n.results, st.results) && Md.same(n.asks, st.asks) && Md.same(n.sent || [], st.sent) && Md.same(n.working || [], st.working)) return next; else { take1(n); draw(); }
      if (came.length) hint('Built: ' + names1(came) + '.'); working(was0, came);
      if (w && w.fix && !(Lk.own(st.results, w.fix.id) && st.results[w.fix.id].file === w.fix.file)) w.fix = null;
      if (w && !w.split && !w.fix && !Md.toBuild(st.layout, st.asks, st.results, st.changes).some(function (b) { return w.ids.indexOf(b.id) >= 0; })) { st.watch = null; draw(); say('Built: ' + (w.ids.length === 1 ? 'the box' : 'all ' + w.ids.length + ' boxes') + ' you sent.'); }
      return next;
    }, function () { /* the next look finds out */ return next; });
  }
  /* names1(ids): boxes by name, three at the most. working(was, came): said when an agent began on a box. elsewhere(a, b): what somebody else did to the layout, in a line */
  function names1(ids) { return ids.slice(0, 3).map(function (i) { return called(Md.boxOf(st.layout, i)); }).join(', ') + (ids.length > 3 ? ' and ' + (ids.length - 3) + ' more' : ''); }
  function working(was, came) { var on = st.working.filter(function (w) { return Md.boxOf(st.layout, w.box) && !was.some(function (x) { return x.box === w.box; }); }).map(function (w) { return w.box; }); if (on.length) hint((came && came.length ? 'Built: ' + names1(came) + '. ' : '') + 'Your agent is working on ' + names1(on) + '.'); }
  function elsewhere(a, b) { var d = Md.differs(a, b); return d.length ? 'Changed somewhere else: ' + d.slice(0, 3).map(function (x) { return x.name + ' (' + x.what.join(', ') + ')'; }).join('; ') + (d.length > 3 ? '; and ' + (d.length - 3) + ' more' : '') + '.' : ''; }
  /* ---- live, in the Exp7 app: what others change shows by itself. There it looks every 3 s (the answer says when: longer when GitHub is not reached or takes no more, src/github.ts LIVE) while it can be
   * seen, and rests after half an hour in which nothing was pressed, typed or changed. One look at a time. In a chat it looks after Send, as before ---- */
  var alive = 0, liveAt = null, looking = false, resting = false, off = '';
  function soon(ms) { clearTimeout(liveAt); liveAt = setTimeout(live, ms); }
  /* stir(): something happens here. When it rested it goes on at once */
  function stir() { if (!IN) return; alive = Date.now(); if (resting) { resting = false; if (st.layout) { say('Looking for changes…'); off = st.said.t; } soon(0); } else if (liveAt === null && !looking) soon(ASK_MS); }
  function live() {
    liveAt = null; if (looking || document.hidden || !st.layout) return; if (st.watch && Date.now() > st.watch.until) { st.watch = null; draw(); }
    if (Date.now() - alive > ASK_FOR) { resting = true; hint('Nothing happened here for half an hour, so it stopped looking for changes. Touch the layout to go on.'); return; }
    var id = st.open, rev = st.rev, was = JSON.stringify([st.results, st.sent, st.working]); looking = true;
    look('live').then(function (next) { looking = false; if (st.open === id && (st.rev !== rev || JSON.stringify([st.results, st.sent, st.working]) !== was)) alive = Date.now(); if (next !== null && liveAt === null) soon(next); });
  }
  /* lost(r, next): that it can't look is said, with why and when it does again, and so is that it can again. Gone: there is nothing to look at any more */
  function lost(r, next) {
    if (!r.isError) { if (off && st.said.t === off) { say(off === 'Looking for changes…' ? 'Up to date.' : 'Up to date again.'); } off = ''; return next; }
    var gone = r.structuredContent && r.structuredContent.gone, s = Math.round(next / 1000), t = gone ? st.layout.name + ' was deleted somewhere else. Open another one above, or make one with +.' : 'Not up to date with what others change: ' + text(r) + '. It looks again in ' + (s < 100 ? s + ' seconds' : Math.round(s / 60) + ' minutes') + '.';
    if (!st.said.bad || st.said.t === off) { say(t, true); off = t; } if (gone) { layouts(); return null; } return next;
  }
  ['pointerdown', 'keydown'].forEach(function (k) { window.addEventListener(k, stir, true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) store(); else if (st.layout) { if (IN) { stir(); soon(0); } else look(); if (st.data[st.layout.id]) pull(st.layout.id); } });
  window.addEventListener('pagehide', store);
  /* the host closes the composer: what is not saved yet goes first */
  app.onteardown = function () { take(true); return settled().then(store).then(function () { return {}; }); };
  /* settled(): what was changed is saved, or waits for him. In a chat the host does not wait for it */
  function settled() { return new Promise(function (ok) { (function again() { if (!IN || !(st.saving || st.wait.length) || st.again) ok(); else setTimeout(again, 50); })(); }); }
  DO.preview = function () { take(true); test(); st.preview = !st.preview; st.picking = false; st.changing = null; st.pushing = false; st.from = false; st.grouping = false; draw(); say(st.preview ? 'Preview: what is built, live. Press the eye again to edit.' : 'Back to editing.'); };

  /* ---- layouts ---- */
  function layouts() { tool('list_layouts', {}).then(function (r) { if (!r.isError) { st.layouts = r.structuredContent.layouts; st.platform = r.structuredContent.platform; st.canReal = r.structuredContent.real || null; draw(); } }, function () { /* the open one is shown all the same */ }); }
  function open(id) {
    if (typeof id !== 'string' || id === st.open || !take()) return;
    if (st.stale) { say(st.stale, true); return; } if (st.saving || st.wait.length) { say('Wait for the save to finish, then open another layout.', true); return; }
    tool('read_layout', { layout: id }).then(function (r) { if (r.isError) say('Not opened: ' + text(r), true); else { st.typing = null; show(r.structuredContent); } }, function (e) { say('Not opened: ' + e.message, true); });
  }
  DO.open = open;
  DO.send = function () { if (!take()) return; if (st.saving || st.wait.length) { st.sendNext = true; say('Saving, then sending…'); flush(); } else send(); };

  /* ---- the host ---- */
  function first(r) {
    var sc = r && r.structuredContent;
    if (sc && sc.layout) { show(sc); return; }
    if (sc && sc.open) { st.open = sc.open; offer('Layout ' + sc.open + ' did not read: ' + sc.why, 'Make this layout', makeIt); return; }
    say('The composer opened without a layout: ' + text(r), true);
  }
  /* opened(r): the tool result the host gives. A chat opened again gives the result it had then, so the file is read too, and shown
   * when it is another one by now (unless a save was asked for meanwhile: that finds out for itself) */
  function opened(r) {
    first(r); if (!st.open) return;
    var asked = st.asked, rev = st.rev;
    tool('read_layout', { layout: st.open }).then(function (n) { if (!n.isError && st.asked === asked && st.rev === rev && !st.wait.length && (n.structuredContent.rev !== rev || !Md.same(n.structuredContent.results, st.results))) show(n.structuredContent); },
      function (e) { say('Could not check that this is the latest layout: ' + e.message, true); });
  }
  /* offer(why, label, f): there is no layout to show, and one thing to press */
  function offer(why, label, f) { $('main').hidden = true; $('make').hidden = false; $('makeWhy').textContent = why; $('makeIt').textContent = label; st.offer = f; say(''); }
  $('makeIt').addEventListener('click', function () { st.offer(); });
  function makeIt() {
    say('Making ' + st.open + '…');
    tool('create_layout', { layout: st.open, name: st.open }).then(function (r) { if (r.isError) say('Not made: ' + text(r), true); else show(r.structuredContent); }, function (e) { say('Not made: ' + e.message, true); });
  }
  /* begin1(): the Exp7 app opens the composer: on the layout that was open last on this device, or the first one */
  function begin1() {
    $('make').hidden = true; say('Opening your layouts…');
    tool('list_layouts', {}).then(function (r) {
      if (r.isError) { offer('Your layouts could not be opened: ' + text(r) + '.', 'Try again', begin1); return; }
      var l = st.layouts = r.structuredContent.layouts, last = IN.last(), one = l.filter(function (x) { return x.id === last; })[0] || l[0];
      if (!one) { offer('You have no layouts yet. A layout is an app you draw: boxes, with a short brief on each. An agent builds what goes in them.', 'Make the first one', function () { say('Making it…'); tool('create_layout', { layout: 'layout1', name: 'Layout 1' }).then(function (n) { if (n.isError) say('Not made: ' + text(n), true); else show(n.structuredContent); }); }); return; }
      tool('read_layout', { layout: one.id }).then(function (n) { if (n.isError) offer(one.name + ' could not be opened: ' + text(n) + '.', 'Try again', begin1); else show(n.structuredContent); });
    });
  }
  function setMode(m) { st.mode = m; var full = m === 'fullscreen'; if (!full) { st.grouping = false; st.up = false; } if (st.said.t === TAP) say(DRAG); draw(); }
  function mode(want) { app.requestDisplayMode({ mode: want }).then(function (r) { setMode(r.mode); if (r.mode !== want) say('The host kept the composer ' + r.mode + '.', true); }, function (e) { say('The host did not change the display mode: ' + e.message, true); }); }
  /* in the Exp7 app the composer fills its place already: fullscreen takes the platform's top bar too */
  DO.mode = function () { if (IN) { st.whole = !st.whole; IN.whole(st.whole); host(IN.context()); setMode(st.mode); return; } mode(st.mode === 'fullscreen' ? 'inline' : 'fullscreen'); };
  /* darkly(theme): the host's look, or the device's; a box of this screen can't ask */
  var night = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function darkly(theme) { st.theme = theme || st.theme; st.dark = st.theme ? st.theme === 'dark' : !!night && night.matches; lineTell(); }
  if (night && night.addEventListener) night.addEventListener('change', function () { darkly(); });
  /* host(c): what the host says of itself: whether this is a phone, how it can show the composer, and what of the full screen it covers */
  function host(c) {
    if (!c) return; if (c.theme) M.applyDocumentTheme(c.theme); darkly(c.theme); st.phone = c.platform === 'mobile'; st.modes = c.availableDisplayModes || [];
    var i = c.safeAreaInsets || {}; ['top', 'right', 'bottom', 'left'].forEach(function (k) { st.inset[k] = Number.isFinite(i[k]) && i[k] > 0 ? i[k] : 0; });
  }
  app.ontoolinput = function (p) { if (p && p.arguments && typeof p.arguments.layout === 'string' && !st.layout) say('Opening ' + p.arguments.layout + '…'); };
  app.ontoolresult = opened;
  app.onhostcontextchanged = function (c) { host(app.getHostContext()); if (c.displayMode) setMode(c.displayMode); else draw(); };
  window.addEventListener('resize', draw);
  if (IN) IN.watch(function () { if (st.layout) { host(IN.context()); draw(); } }); else if (window.visualViewport) ['resize', 'scroll'].forEach(function (k) { window.visualViewport.addEventListener(k, function () { if (st.phone && st.mode === 'fullscreen') draw(); }); });
  darkly(); barPut(bar.given);
  app.connect().then(function () {
    var c = app.getHostContext(); host(c); if (c && c.displayMode) setMode(c.displayMode);
    if (IN) { IN.again = begin1; begin1(); } else if (!st.layout && !st.open) say('Connected. Waiting for the layout…');
  }, function (e) { say('Could not connect to the host: ' + e.message, true); });
})();
