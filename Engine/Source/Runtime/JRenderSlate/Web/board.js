/* Runs Exp7's own page code with no browser: the Expense board's state, layout, looks, text fields and patches are the shipped
 * page's (JRViews.View, buildModel, hostFormAct, hostBoardAct, attachFormFields). Its scene is the native JRender core's, through
 * __jr, which the host provides: run(code, name), log(level, text), put(Uint8Array), font(Uint8Array), names(), call(i, ...),
 * events(scene). Everything here runs on one thread; timers run from Exp7Board.tick(). */
(function (G) {
  'use strict';
  const N = G.__jr, noop = () => {};
  const text = a => a.map(x => x && x.stack ? x.message + '\n' + x.stack : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ');
  G.console = { log: (...a) => N.log(0, text(a)), info: (...a) => N.log(0, text(a)), debug: noop, warn: (...a) => N.log(1, text(a)), error: (...a) => N.log(2, text(a)) };

  // ---- the few browser globals the page's scripts read ----
  const wall = Date.now; let now = 0, ticked = wall(), seq = 1; // one clock for timers, frames and performance.now: the host's tick
  const timers = new Map(); // id -> { at, f, every }
  const timer = (f, ms, every) => { const id = seq++; timers.set(id, { at: now + Math.max(0, +ms || 0), f, every: every ? Math.max(1, +ms || 0) : 0 }); return id; };
  class Target {
    constructor() { this.on = {}; }
    addEventListener(t, f) { (this.on[t] ||= []).push(f); }
    removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter(g => g !== f); }
    dispatch(t, e = {}) { e.type = t; e.target = this; e.preventDefault = () => { e.defaultPrevented = true; }; for (const f of (this.on[t] || []).slice()) f(e); return e; }
  }
  let area = null; // JRender's one hidden textarea: it holds the keyboard focus of the text fields
  class Element extends Target {
    constructor(tag) { super(); this.tagName = String(tag).toUpperCase(); this.style = {}; this.attrs = {}; this.dataset = {}; this.children = []; this.value = ''; this.selectionStart = this.selectionEnd = 0;
      this.classList = { add: noop, remove: noop, contains: () => false, toggle: noop }; if (this.tagName === 'TEXTAREA') area = this; }
    setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
    appendChild(c) { this.children.push(c); return c; } remove() {} querySelector() { return null; } querySelectorAll() { return []; }
    getBoundingClientRect() { return { left: 0, top: 0, right: W, bottom: H, width: W, height: H }; }
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
    focus() { const was = doc.activeElement; if (was === this) return; doc.activeElement = this; if (was && was.dispatch) was.dispatch('blur'); this.dispatch('focus'); }
    blur() { if (doc.activeElement !== this) return; doc.activeElement = doc.body; this.dispatch('blur'); }
  }
  const resources = {}, doc = Object.assign(new Target(), { hidden: false, createElement: t => new Element(t), getElementById: id => resources[id] || null,
    querySelector: q => /^textarea/.test(q) ? area : null, querySelectorAll: () => [] });
  doc.head = new Element('head'); doc.body = new Element('body'); doc.documentElement = new Element('html'); doc.activeElement = doc.body;
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const utf8 = { enc(s) { const o = []; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c < 128) o.push(c); else if (c < 2048) o.push(192 | c >> 6, 128 | c & 63); else if (c < 65536) o.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63); else o.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63); } return new Uint8Array(o); },
    dec(b) { let s = ''; for (let i = 0; i < b.length;) { const c = b[i++]; s += c < 128 ? String.fromCharCode(c) : c < 224 ? String.fromCharCode((c & 31) << 6 | b[i++] & 63) : c < 240 ? String.fromCharCode((c & 15) << 12 | (b[i++] & 63) << 6 | b[i++] & 63) : String.fromCodePoint((c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | b[i++] & 63); } return s; } };
  const env = {
    document: doc, navigator: { userAgent: 'Exp7 Slate host' }, location: { search: '', href: 'about:blank', protocol: 'about:' }, devicePixelRatio: 1, screen: { width: 0, height: 0 },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, performance: { now: () => now + Math.min(100, Math.max(0, wall() - ticked)) },
    setTimeout: (f, ms) => timer(f, ms, false), setInterval: (f, ms) => timer(f, ms, true), clearTimeout: id => { timers.delete(id); }, clearInterval: id => { timers.delete(id); },
    requestAnimationFrame: f => timer(() => f(now), 0, false), cancelAnimationFrame: id => { timers.delete(id); }, queueMicrotask: f => { Promise.resolve().then(f); },
    addEventListener: noop, removeEventListener: noop, structuredClone: v => v === undefined ? v : JSON.parse(JSON.stringify(v)), matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    TextEncoder: class { encode(s) { return utf8.enc(s); } }, TextDecoder: class { decode(b) { return utf8.dec(b instanceof Uint8Array ? b : new Uint8Array(b.buffer || b, b.byteOffset || 0, b.byteLength)); } },
    atob(s) { let o = '', b = 0, k = 0; for (const c of String(s)) { const v = B64.indexOf(c); if (v < 0) continue; b = b << 6 | v; k += 6; if (k >= 8) { k -= 8; o += String.fromCharCode(b >> k & 255); } } return o; },
    btoa(s) { let o = ''; for (let i = 0; i < s.length; i += 3) { const n = s.length - i, v = s.charCodeAt(i) << 16 | (n > 1 ? s.charCodeAt(i + 1) << 8 : 0) | (n > 2 ? s.charCodeAt(i + 2) : 0); o += B64[v >> 18] + B64[v >> 12 & 63] + (n > 1 ? B64[v >> 6 & 63] : '=') + (n > 2 ? B64[v & 63] : '='); } return o; } };
  for (const k of Object.keys(env)) if (k === 'document' || typeof G[k] === 'undefined' || /Timeout|Interval|AnimationFrame|^performance$/.test(k)) Object.defineProperty(G, k, { value: env[k], writable: true, configurable: true });
  G.window = G; G.self = G;
  // compile on this thread: the engine's async compile answers on a run loop this host does not spin
  WebAssembly.instantiate = async (b, i) => { if (b instanceof WebAssembly.Module) return new WebAssembly.Instance(b, i); const module = new WebAssembly.Module(b); return { module, instance: new WebAssembly.Instance(module, i) }; };

  // ---- the board ----
  let W = 0, H = 0, V = null, R = null, core = null; const ID = 'slate-board';
  function nativeCore(C) { // a Core whose scenes are the native core's; text measuring stays with the page's own core, same fonts and ids
    const x = {}, names = JSON.parse(N.names()); let last = 0; names.forEach((n, i) => { x[n] = (...a) => N.call(i, ...a); });
    x.jrd_ptr = h => { last = h; return 0; }; x.memory = { get buffer() { return N.events(last); } }; // only ever read for buffer 5, the events
    const c = Object.create(C); c.x = x; c.put = b => N.put(b.slice()); return c; }
  function renderer(C, canvas) { // the page's Renderer, for its text fields and scene list; drawing is the host's
    return Object.assign(Object.create(G.JRender.Renderer.prototype), { core: C, c: canvas, entries: [], fields: [], dpr: G.devicePixelRatio, cw: W, chh: H, keepFocus: false,
      draw: () => 0, request: noop, present: () => 0, attach: noop, resize(w, h, dpr) { this.cw = w; this.chh = h; this.dpr = dpr; }, createScene(w, h) { const s = core.createScene(w, h, this.dpr); s.vo = [0, 0]; return s; } }); }
  async function draw() {
    const model = G.buildModel(V, V.sess); G.Exp7Fail.clear();
    let r; V._tfTear = 1; try { r = await V.view.show(V.view.c, model, W, { maxVH: H }); } finally { V._tfTear = 0; }
    if (r.mode === 'failed') { console.error('board not laid out', G.Exp7Fail.records()); return; }
    G.attachFormFields(V); }
  function act(el, a, n) { // as the page's setView routes a board's actions
    const vm = n && n.vm; if (!vm) return; a = String(vm.act || ''); if (!a) return; G.blurTextFields(V);
    if (a === 'act:new') { V.form = { kind: 'newitem', name: '', jreq: '', reqOpen: false, usesIds: {} }; V.formFocus = 'name'; return V.queue(V.sess, 'form'); }
    if (/^(form|pick):/.test(a)) return G.hostFormAct(V, a);
    if (/^(use|res|alt|brd):/.test(a)) return G.hostBoardAct(V, a);
    console.warn('not connected yet: ' + a); }
  const mods = m => ({ shiftKey: !!(m & 1), ctrlKey: !!(m & 2), altKey: !!(m & 4), metaKey: !!(m & 8) }), typing = () => !!area && doc.activeElement === area;
  const guard = f => (...a) => { try { return f(...a); } catch (e) { console.error(e); return false; } };

  G.Exp7Board = {
    state: 'starting',
    start(html, w, h, dpr, from) { (async () => {
      if (from) { const Real = Date, shift = new Real(from).getTime() - Real.now(); // for checks: the clock starts at this local time and runs on
        G.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }; }
      W = w; H = h; G.devicePixelRatio = dpr; const scripts = []; let m; const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
      while ((m = re.exec(html))) { const at = k => { const q = new RegExp('(?:^|\\s)' + k + '="([^"]+)"').exec(m[1]); return q && q[1]; }, code = m[2], id = at('id'), type = at('type'), enc = at('data-enc'), key = at('data-exp7-shared');
        if (type === 'text/plain' && id) resources[id] = { textContent: code, getAttribute: k => k === 'data-enc' && enc ? enc : null }; else if (key && !type) scripts.push([key, code]); }
      for (const [key, code] of scripts) N.run(code, 'exp7/' + key + '.js');
      const font = G.JRender.Core.prototype.font; G.JRender.Core.prototype.font = function (b) { const id = font.call(this, b), n = N.font(b.slice()); if (id !== n) throw Error('font ids differ: page ' + id + ', native ' + n); return id; };
      // JRViews.boot() wants a GPU device; nothing here draws with it
      G.navigator.gpu = { getPreferredCanvasFormat: () => 'bgra8unorm', requestAdapter: async () => ({ requestDevice: async () => ({ addEventListener: noop, destroy: noop, limits: {}, queue: {}, lost: new Promise(noop) }) }) };
      await G.JRViews.boot(); const C = await G.JRViews.core(); core = nativeCore(C);
      const A = G.Exp7Fixture.fixtureAtlas(G, 'ordinary'); A.meta = Object.assign({}, A.meta); delete A.meta.budget; // the stock Exp7 look
      G.__budgetUi = { tab: 'cal', boardTab: 'expense', pick: '' };
      let chain = Promise.resolve();
      V = { id: ID, root: ['comp:board_expense'], atlasW: A, open: {}, n: 0, sess: { s: A }, view: new G.JRViews.View(), tf: {}, clicks: 0, cb: null, queue: () => (chain = chain.then(draw).catch(e => console.error(e))) };
      // a write is proposed, as in the page; here the proposal is applied to the made-up data in memory and saved nowhere
      (G.__exp7ViewsPropose ||= {})[ID] = ops => { G.Exp7Journal.journalApplyOps(ops, A); A.rev = (A.rev || 0) + 1; V.queue(); return { r: { ok: true } }; };
      const canvas = new Element('canvas'); V.view.c = canvas; V.view.r = renderer(C, canvas); V.view.onact = act; R = V.view.r;
      await V.queue(); this.state = V.view.s ? 'ready' : 'failed';
    })().catch(e => { this.state = 'failed'; console.error(e); }); },
    scene() { return V && V.view.s ? V.view.s.h : 0; },
    tick: guard(ms => { now = ms; ticked = wall(); for (const [id, t] of [...timers]) if (t.at <= now && timers.has(id)) { if (t.every) t.at = now + t.every; else timers.delete(id); t.f(); } }),
    scale: guard(dpr => { G.devicePixelRatio = R.dpr = dpr; V.view.s.resize(V.view.L.W, V.view.L.VH, dpr); }),
    // kind 0 move, 1 down, 2 up, 3 leave, 4 cancel
    pointer: guard((kind, x, y, buttons, m) => { R.keepFocus = false; V.view.s.pointer(kind, x, y, buttons, 1, m); if (kind === 1 && !R.keepFocus && typing()) area.blur(); return true; }),
    wheel: guard((x, y, dx, dy) => { V.view.s.wheel(x, y, dx, dy); return true; }),
    // a key goes to the focused text field, or else to the scene; true when a field used it
    key: guard((down, name, code, m) => { if (!typing()) { V.view.s.key(!!down, code); return false; } return !!down && !!area.dispatch('keydown', Object.assign({ key: name, keyCode: 0 }, mods(m))).defaultPrevented; }),
    char: guard(t => { if (!typing()) return false; const v = area.value, a = area.selectionStart, b = area.selectionEnd; area.value = v.slice(0, a) + t + v.slice(b); area.setSelectionRange(a + t.length, a + t.length); area.dispatch('input', { inputType: 'insertText', data: t }); return true; }),
    paste: guard(t => { if (!typing()) return false; area.dispatch('paste', { clipboardData: { getData: () => t } }); return true; }),
    copy: guard(cut => { let s = ''; if (typing()) area.dispatch(cut ? 'cut' : 'copy', { clipboardData: { setData: (k, t) => { s = t; } } }); return s; }),
    // for checks: where an action's button is in the view (its centre), and what the board holds
    where: guard(a => { const n = V.view.L.nodes.find(q => q.hit && q.vm && q.vm.act === a); if (!n) return ''; const sp = V.view.s.scrollPos(G.JRViews.GID); return JSON.stringify([n.hit[0] + n.hit[2] / 2, n.hit[1] + n.hit[3] / 2 - sp[1]]); }),
    report: guard(() => { const v = V.view, A = V.atlasW; return JSON.stringify({ H: v.L.H, VH: v.L.VH, nodes: v.L.nodes.length, loads: v.loads, patches: v.patches, form: V.form && { kind: V.form.kind, name: V.form.name }, typing: typing(), typed: V.tf.name ? V.tf.name.value : null,
      hover: v.hov ? v.hov.key : null, pressed: v.down ? v.down.key : null, scroll: v.s.scrollPos(G.JRViews.GID)[1], note: V.note || null, rows: A.components.board_expense.items.map(r => A.items[String(r).replace(/^item:/, '')].name) }); }),
    fullDL: () => G.JRViews.fullDL(V.view.L, V.view.L.W, V.view.L.VH).bytes()
  };
})(globalThis);
