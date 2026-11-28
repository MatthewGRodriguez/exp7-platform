/* Composer application: mountComposer({ root, pack, params, blobs, report }).
 * The official path is in-document (Shortcuts WKWebView is the acceptance host).
 * composer.html also calls this for the standalone page / Safari-supporting srcdoc iframe.
 */
import { fixtureAtlas } from './fixtures-budget.mjs';
import * as CL from './composer-lib.mjs';

export const COMPOSER_CHROME_CSS = "/* Page chrome only: the artboard, the layers, the gizmo and every view are drawn by JRender on one canvas. */\n:host,html,body{margin:0;background:#F3F3F5;color:#24232B;font:13px/1.4 system-ui,sans-serif}\n#status{padding:6px 10px;font:12px/1.4 ui-monospace,monospace;color:#4D4C57;white-space:pre-wrap}\n#status.bad{color:#8c3600}\ncanvas{display:block;width:1560px;height:940px;touch-action:none;outline:none}";

export function composerChromeHTML() {
  return "<style>" + COMPOSER_CHROME_CSS + "</style><canvas id=\"c\" width=\"1560\" height=\"940\" tabindex=\"0\"></canvas><div id=\"status\">Loading...</div>";
}

const PAGE_IDS = ["jr-wasm", "jr-font", "jr-font-bold", "jr-font-ss3", "jr-font-ss3-semibold"];
const PAGE_KEYS = ["JRender", "JRViews", "Exp7VM", "buildModel", "hostDayClick", "hostCalAct", "hostBoardAct", "hostFormAct", "planAct", "BudgetFlows", "__budgetUi"];
/* Pack-only globals captured after lean scripts run. PAGE_KEYS is the restore list so
 * stages 8–10 keep the page renderer. fixtureAtlas reads Exp7Views / Exp7Journal off W,
 * not off window, so these must be on the captured object (a window stand-in). */
export const PACK_KEYS = PAGE_KEYS.concat([
  "Exp7Views", "Exp7Journal", "startRuntime", "livePins",
  "budgetDateKey", "budgetMonthKey", "budgetTodayKey", "budgetPickMonth"
]);

export async function mountComposer(opts) {
  opts = opts || {};
  const root = opts.root || document;
  const $ = (id) => {
    if (root.getElementById) return root.getElementById(id);
    if (root.querySelector) return root.querySelector("#" + id);
    return document.getElementById(id);
  };
  const readyEl = root.dataset ? root : (root.host && root.host.dataset ? root.host : (document.body || document.documentElement));
  const PACK = opts.pack || (typeof window !== "undefined" && window.__COMPOSER_PACK__) || new URL(".", import.meta.url).href;
  const PARAMS = opts.params || (typeof window !== "undefined" && window.__COMPOSER_PARAMS__) || {};
  const blobs = opts.blobs || (typeof window !== "undefined" && window.__COMPOSER_BLOBS__) || {};
  const Q = new URLSearchParams((typeof location !== "undefined" && location.search) || "");
  const qget = (k, d) => { const v = PARAMS[k]; return (v != null && v !== "") ? v : (Q.get(k) || d); };
  const SRC = (qget("src") || new URL("exp7-jrender/src/", PACK).href).replace(/\/?$/, "/");
  const LEAN = qget("lean") || new URL("gizmo-probe/lean-1.8.125.html", PACK).href;
  const packBase = PACK.endsWith("/") ? PACK : PACK + "/";
  function blobOr(href) { return blobs[href] || href; }
  const packURL = (rel) => new URL(blobOr(new URL(rel, packBase).href));

  function report(payload) {
    if (typeof opts.report === "function") { try { opts.report(payload); } catch (e) {} }
    try { window.dispatchEvent(new CustomEvent("exp7-composer", { detail: payload })); } catch (e) {}
    try { window.postMessage(payload, "*"); } catch (e) {}
    if (window.parent && window.parent !== window) try { window.parent.postMessage(payload, "*"); } catch (e) {}
  }

  const pageGlobals = {};
  PAGE_KEYS.forEach((k) => { pageGlobals[k] = window[k]; });
  const pageNodes = {};
  PAGE_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) { pageNodes[id] = el; el.remove(); }
  });
  function capturePackGlobals() {
    const W = {};
    PACK_KEYS.forEach((k) => { W[k] = window[k]; });
    return W;
  }
  function restorePageGlobals() {
    PAGE_IDS.forEach((id) => {
      const cur = document.getElementById(id);
      if (cur && pageNodes[id] && cur !== pageNodes[id]) cur.remove();
      if (pageNodes[id] && !pageNodes[id].isConnected) document.head.appendChild(pageNodes[id]);
    });
    PAGE_KEYS.forEach((k) => {
      if (pageGlobals[k] === undefined) {
        try { delete window[k]; } catch (e) { window[k] = undefined; }
      } else {
        window[k] = pageGlobals[k];
      }
    });
  }

  try {
    const token0 = qget("resultToken");
    if (token0 && PACK) {
      const u = new URL("/composer-result", packBase).href;
      fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ token: token0, payload: { type: "composer-html-executed" } }) });
    }
  } catch (e) {}

  try {
  const statusEl = $("status"), errors = []; if (!statusEl) throw new Error('composer mount is missing #status');
  const status = (t, bad) => { statusEl.textContent = t + (errors.length ? '\nErrors:\n' + errors.join('\n') : ''); statusEl.className = bad || errors.length ? 'bad' : ''; };
  let bootReported = false, proofsRan = false;
  function reportToParent(payload) { report(payload); }
  async function postInbox(payload) {
    const token = qget('resultToken');
    if (!token) return;
    try {
      const inbox = new URL('/composer-result', packBase).href;
      await fetch(inbox, { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify({ token, payload }) });
    } catch (e) { errors.push('inbox: ' + (e.message || e)); }
  }
  let livePostTimer = null;
  function scheduleLiveInbox() {
    if (livePostTimer) clearTimeout(livePostTimer);
    livePostTimer = setTimeout(function () { livePostTimer = null; postLiveInbox(); }, 250);
  }
  function postLiveInbox() {
    const live = interactions.filter(function (x) { return x && x.source === "pointer"; });
    if (!live.length) return;
    postInbox({ type: "composer-live-interactions", interactions: live.slice(), livePairs: CL.livePointerPairs(live).length });
  }
  function reportBootFailure(err) {
    if (bootReported || readyEl.dataset.ready === '1') return;
    bootReported = true;
    const msg = (err && (err.message || String(err))) || 'unknown boot failure';
    const cap = (window.JRender && typeof CL !== 'undefined' && CL.projectiveCapability) ? CL.projectiveCapability(window.JRender) : { hasQuadMatrix: false, detail: msg };
    const results = [{ name: 'boot', pass: false, d: { error: msg, errors: errors.slice() } }];
    const payload = { type: 'composer-proof-result', format: 'exp7-composer-proof/1', passed: 0, failed: 1, ms: 0, results, capability: cap, interactions: [], error: msg };
    try { status('Composer failed to boot: ' + msg, true); } catch (e) {}
    reportToParent(payload);
    reportToParent({ type: 'composer-ready', error: msg, capability: cap, layers: [] });
    postInbox(payload);
    try { restorePageGlobals(); } catch (e) {}
  }
  addEventListener('error', e => { errors.push('error: ' + (e.message || e.error)); });
  addEventListener('unhandledrejection', e => { errors.push('rejection: ' + ((e.reason && e.reason.message) || e.reason)); reportBootFailure(e.reason || e); });
  setTimeout(() => { if (readyEl.dataset.ready !== '1') reportBootFailure(new Error('composer boot timed out after 20 s' + (errors.length ? ' (' + errors.join('; ') + ')' : ''))); }, 20000);
  const P = { artW: 1280, artH: 900, panelW: 280, stripH: 40, handle: 8, hit: 12, rotIn: 6, rotOut: 24, layoutW: 390 };
  const T = { ink: [0x24, 0x23, 0x2B], muted: [0x4D, 0x4C, 0x57], line: [0xDC, 0xDC, 0xE3], page: [255, 255, 255], desk: [0xF3, 0xF3, 0xF5], wash: [0xEC, 0xEA, 0xF3], accent: [0x7D, 0x74, 0xA8] };
  const LAYERS = [['budget', 'Calendar'], ['budget_board', 'Board'], ['reqs', 'Plan'], ['resources', 'Resources'], ['board_expense', 'Expense board'], ['board_income', 'Income board'], ['board_debt', 'Debt board'], ['board_asset', 'Asset board']];

  async function get(u, kind) { const href = blobOr(new URL(u, packBase).href); const r = await fetch(href, { cache: 'no-store' }); if (!r.ok) throw new Error(u + ': HTTP ' + r.status); return kind === 'text' ? r.text() : new Uint8Array(await r.arrayBuffer()); }
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const run = (code, name) => { const s = document.createElement('script'); s.textContent = code + '\n//# sourceURL=' + name; document.body.appendChild(s); };

  /* ---- boot: renderer from SRC, everything else from the lean (as exp7-jrender testpage/shared.js) ---- */
  const FILES = { 'jrender.js': 'jrender', 'jrender-images.js': 'jrender-images', 'jrender.wasm': 'jr-wasm', 'fonts/jr-font.jrf': 'jr-font', 'fonts/jr-font-bold.jrf': 'jr-font-bold', 'fonts/jr-font-ss3.jrf': 'jr-font-ss3', 'fonts/jr-font-ss3-semibold.jrf': 'jr-font-ss3-semibold' };
  const mine = {}; await Promise.all(Object.keys(FILES).map(async p => { mine[FILES[p]] = await get(SRC + p, 'bin'); }));
  for (const p of Object.keys(FILES)) { if (/\.js$/.test(p)) continue; const t = document.createElement('script'); t.type = 'text/plain'; t.id = FILES[p]; t.textContent = b64(mine[FILES[p]]); document.head.appendChild(t); }
  const lean = new DOMParser().parseFromString(await get(LEAN, 'text'), 'text/html'), dec = new TextDecoder();
  for (const s of lean.querySelectorAll('script[data-exp7-shared]')) { const key = s.getAttribute('data-exp7-shared'), type = s.getAttribute('type');
    if (/^jr-(?:wasm|font)/.test(key)) continue;
    if (type && !/^(?:(?:text|application)\/(?:java|ecma)script)?$/i.test(type.trim())) { const t = document.createElement('script'); for (const a of s.attributes) t.setAttribute(a.name, a.value); t.textContent = s.textContent; document.head.appendChild(t); continue; }
    run(key === 'jrender' || key === 'jrender-images' ? dec.decode(mine[key]) : s.textContent, key + '.js'); }
  const W = capturePackGlobals();
    const missing = PACK_KEYS.filter((k) => k !== "__budgetUi" && W[k] == null);
    if (missing.length) throw new Error("pack globals missing after in-document load: " + missing.join(", "));
    const JR = W.JRender; if (!JR || !JR.quadMatrix) throw new Error('the renderer at ' + SRC + ' has no projective groups (JRender.quadMatrix)');
    const cap = CL.projectiveCapability(JR); if (!cap.hasQuadMatrix) throw new Error(cap.detail);
    /* Leave pack globals on window while the composer is mounted. Lean scripts
     * (Exp7Views) look up JRViews at call time on window, not on W. Restoring
     * the page renderer here deletes or replaces those bindings and boots fail
     * with "Exp7Views missing dependency: JRViews". restorePageGlobals runs
     * only if boot fails (finally / reportBootFailure). Stages 8–10 already
     * ran before official stage 11. */
    window.__exp7RestoreComposerPageGlobals = restorePageGlobals;
  const GIZMO_PARTS = await (await fetch(packURL('gizmo-art/gizmo-parts.json'))).json();
  const CURSOR_MANIFEST = await (await fetch(packURL('gizmo-art/cursors.json'))).json();
  function cursorUrl(val, kind, id) {
    if (val && val.length > 80 && val.indexOf('/') < 0 && val.indexOf('.') < 0) return 'url("data:image/png;base64,' + val + '")';
    const file = (val && /\.png$/i.test(val)) ? val.replace(/^.*\//, '') : (id + '.png');
    const dir = kind === 'png64' ? 'gizmo-art/png64/' : 'gizmo-art/png32/';
    return 'url("' + packURL(dir + file).href + '")';
  }
  function installComposerCursors(manifest) {
    const list = Array.isArray(manifest.cursors) ? manifest.cursors : Object.entries(manifest.cursors || {}).map(([id, c]) => Object.assign({ id }, c));
    let css = '';
    for (const c of list) {
      const id = c.id || c.name, hs = (c.hotspot[0] + ' ' + c.hotspot[1]);
      const u1 = cursorUrl(c.png32, 'png32', id), u2 = cursorUrl(c.png64, 'png64', id);
      css += '[data-jr-cursor="' + id + '"]{cursor:' + u1 + ' ' + hs + ', auto;cursor:-webkit-image-set(' + u1 + ' 1x, ' + u2 + ' 2x) ' + hs + ', auto;cursor:image-set(' + u1 + ' 1x, ' + u2 + ' 2x) ' + hs + ', auto;}';
    }
    let el = root.getElementById ? root.getElementById('exp7-gizmo-cursors') : root.querySelector('#exp7-gizmo-cursors');
    if (!el) { el = document.createElement('style'); el.id = 'exp7-gizmo-cursors'; (root.head || root).appendChild(el); }
    el.textContent = css; return css;
  }
  installComposerCursors(CURSOR_MANIFEST);
  function parsePath(d) {
    const out = []; const re = /([MLZmlz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/g; let typ = null, nums = [];
    const flush = () => {
      if (!typ) return;
      const T = typ.toUpperCase();
      if (T === 'Z') { out.push(['Z']); typ = null; nums = []; return; }
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const op = (T === 'M' && i === 0) ? 'M' : 'L';
        out.push([op, nums[i], nums[i + 1]]);
      }
      typ = null; nums = [];
    };
    let m; while ((m = re.exec(d))) { if (m[1]) { flush(); typ = m[1]; if (typ === 'Z' || typ === 'z') flush(); } else nums.push(+m[2]); }
    flush(); return out;
  }
  function hexColor(fill, a = 255) {
    if (!fill || fill[0] !== '#') return null;
    let h = fill.slice(1), aa = a;
    if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
    if (h.length === 8) { aa = parseInt(h.slice(6, 8), 16); h = h.slice(0, 6); }
    if (h.length !== 6) return null;
    return JR.rgba(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), aa);
  }
  function xformCmds(cmds, pl) {
    return cmds.map(k => {
      if (k[0] === 'Z') return ['Z'];
      const p = CL.transformPoint(pl, k[1], k[2]);
      return k.length === 3 ? [k[0], p[0], p[1]] : k;
    });
  }
  const core = await W.JRViews.core(), FONT = W.JRViews.fontId('jr-font-ss3'), FONTB = W.JRViews.fontId('jr-font-ss3-semibold');
  const canvas = $("c"), CW = P.artW + P.panelW, CH = P.artH + P.stripH, wantProof = qget('proof') === '1' || !!qget('resultToken'), dpr = CL.resolveDisplayDpr({ explicit: qget('dpr'), devicePixelRatio: (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) }); if (!canvas) throw new Error('composer mount is missing canvas #c');
  const r = await JR.Renderer.init({ canvas, core, clear: [0xF3 / 255, 0xF3 / 255, 0xF5 / 255, 1], readback: true });
  r.resize(CW, CH, dpr, Math.round(CW * dpr), Math.round(CH * dpr));
  /* Forward canvas pointer/key events into JRender so TextField.ev can focus
     the hidden textarea in the same user-gesture turn. Without this, only the
     composer's listeners run and a field click never calls tf.focus(). */
  if (typeof r.attach === 'function') { try { r.attach(); } catch (e) {} }
  installTextFieldPlace();
  const col = (c, a = 255) => JR.rgba(c[0], c[1], c[2], a);

  /* ---- live views on the fixture atlas ---- */
  function freshView(comp) { const A = fixtureAtlas(W, 'ordinary'); A.meta = Object.assign({}, A.meta); delete A.meta.budget;
    /* The lean's normalizeDemoViews gives its demo components (budget, budget_board, budget_plan) a dark demo theme (bg #121212); in the stock
     * look only their inner sections take it, so a Board drew a black Resources section on a light card. ?themes=demo keeps those themes. */
    if (qget('themes') !== 'demo') Object.values(A.components).forEach(c => { if (c.view && c.view.theme) delete c.view.theme; }); W.__budgetUi = window.__budgetUi = { tab: 'cal', boardTab: 'expense', pick: '' };
    const S = { s: A }, V = { id: 'v-' + comp, root: ['comp:' + comp], atlasW: A, open: {}, n: 0, sess: S, queue: () => Promise.resolve(), view: {}, clicks: 0, cb: null }; V.plan = comp === 'reqs'; return { A, S, V }; }
  function layoutWidthOf(L) { const w = L.boundsW || Math.hypot((L.q && L.q[1][0] - L.q[0][0]) || 0, (L.q && L.q[1][1] - L.q[0][1]) || 0); return (w > 0) ? w : P.layoutW; }
  function layoutOf(L, width) { const hostW = (width != null && width > 0) ? width : layoutWidthOf(L); const m = W.buildModel(L.V, L.S), lay = W.Exp7VM.layout(m, hostW); if (lay === 'FAIL' || !lay || !lay.nodes) throw new Error(L.name + ': layout failed'); L.boundsW = hostW; return lay; }
  function loadLayerDL(L) { const hostW = L.boundsW || P.layoutW; L.scene.load(W.JRViews.fullDL(L.lay, hostW, L.lay.H)); }
  let fieldLabelSeq = 0;
  function paintFieldLabel(tf) {
    if (!tf || !JR || !JR.Patch || !tf.s) return;
    const id = tf.__labelId || (tf.__labelId = (0x51000000 + (fieldLabelSeq++)) >>> 0);
    try { const rm = new JR.Patch(); rm.remove(id); tf.s.patch(rm); } catch (e) {}
    if (tf.focused) return;
    const o = tf.o || {}, v = String(tf.value || '');
    if (!v) return;
    const font = (o.font && o.font !== 0) ? o.font : FONT;
    const size = (o.size > 0) ? o.size : 13;
    const pad = (o.pad != null) ? o.pad : 6;
    const color = (typeof o.color === 'number') ? o.color : (JR.rgba ? JR.rgba(36, 35, 43, 255) : 0xFF24232B);
    const asc = (isFinite(tf.asc) && tf.asc > 0) ? tf.asc : size * 0.8;
    const lh = size * 1.25, ih = Math.max(0, (o.h || 0) - pad * 2);
    const fc = Math.max(0, (ih - lh) / 2) + (lh - size) / 4;
    const x = o.x + pad, y = o.y + pad + asc + fc, maxw = Math.max(1, (o.w || 0) - pad * 2);
    const parent = (o.parent != null) ? o.parent : 0;
    try {
      const p = new JR.Patch();
      p.append(parent, (q) => { q.node(id).text(x, y, size, color, font, v, { maxw: maxw, ellipsis: true }); });
      tf.s.patch(p);
      if (tf.r && tf.r.request) tf.r.request();
    } catch (e) {}
  }
  function hookFieldPaint(tf) {
    if (!tf || tf.__composerLabelHook) return;
    tf.__composerLabelHook = true;
    const orig = tf.render;
    if (typeof orig === 'function') {
      tf.render = function () { const out = orig.apply(this, arguments); paintFieldLabel(this); return out; };
    }
    const ofo = tf.focus, obl = tf.blur;
    if (typeof ofo === 'function') tf.focus = function () { const out = ofo.apply(this, arguments); paintFieldLabel(this); return out; };
    if (typeof obl === 'function') tf.blur = function () { const out = obl.apply(this, arguments); paintFieldLabel(this); return out; };
  }
  function detachFields(L) {
    (L.fields || []).forEach(tf => {
      try {
        if (tf && tf.__labelId && JR && JR.Patch && tf.s) { const p = new JR.Patch(); p.remove(tf.__labelId); tf.s.patch(p); }
      } catch (e) {}
      try { if (tf && tf.remove) tf.remove(); } catch (e) {}
    });
    L.fields = [];
  }
  function composerFieldStyle(L) {
    const T = L && L.lay && L.lay.tokens;
    let s = {};
    try {
      if (W.Exp7VM && typeof W.Exp7VM.fieldStyle === 'function' && T)
        s = Object.assign({}, W.Exp7VM.fieldStyle(T));
    } catch (e) {}
    const rgba = (JR && JR.rgba) ? JR.rgba.bind(JR) : ((r, g, b, a) => (a == null ? 255 : a) * 0x1000000 + ((r & 255) << 16) + ((g & 255) << 8) + (b & 255));
    /* Font ids are per JRender core. fieldStyle uses Exp7VM's JRViews, which may
       not be the core bound to this composer's renderer; a foreign id paints the
       opaque field background but no glyphs (empty white boxes). Always use the
       font id from this mount's core, the same FONT the strip already draws with. */
    s.font = FONT;
    if (!(s.size > 0)) s.size = (T && T.fieldSize) || 16;
    if (typeof s.color !== 'number') s.color = rgba(36, 35, 43, 255);
    if (typeof s.bg !== 'number') s.bg = rgba(255, 255, 255, 255);
    if (typeof s.border !== 'number') s.border = rgba(138, 150, 170, 255);
    if (typeof s.focusBorder !== 'number') s.focusBorder = rgba(36, 88, 166, 255);
    if (typeof s.caretColor !== 'number') s.caretColor = s.color;
    if (typeof s.placeholderColor !== 'number') s.placeholderColor = rgba(73, 85, 106, 255);
    if (s.radius == null && T && T.fieldRadius != null) s.radius = T.fieldRadius;
    if (s.pad == null && T && T.fieldPad != null) s.pad = T.fieldPad;
    return s;
  }
  function attachFields(L) {
    detachFields(L);
    if (!r || typeof r.textField !== 'function') return;
    const nodes = (L.lay && L.lay.nodes) || [];
    const gid = (W.JRViews && W.JRViews.GID != null) ? W.JRViews.GID : 0;
    const style = composerFieldStyle(L);
    for (const n of nodes) {
      if (!CL.shouldAttachField(L, n)) continue;
      const x = +n.hit[0], y = +n.hit[1], w = +n.hit[2], h = +n.hit[3], f = String(n.tf);
      const cur = CL.fieldValueOf(L, n);
      const ren = f.indexOf('ren:') === 0 ? f.slice(4) : null;
      const tf = r.textField(L.scene, Object.assign({
        x: x, y: y, w: Math.max(28, w), h: Math.max(28, h),
        parent: gid,
        value: String(cur == null ? '' : cur), placeholder: n.ph || (f === 'name' ? 'New item' : f),
        oninput: (v) => {
          if (ren) { if (!L.V.ren) L.V.ren = {}; L.V.ren[ren] = v; }
          else if (L.V && L.V.form) L.V.form[f] = v;
        },
        onsubmit: () => { if (W.hostFormAct && !ren) W.hostFormAct(L.V, 'form:ok'); relayoutToBounds(L, { mode: 'hug' }); redraw(); },
        onfocus: () => { if (L.V) L.V.formFocus = f; },
        onblur: () => {}
      }, style));
      if (tf) { tf.__composerLayer = L; hookFieldPaint(tf); paintFieldLabel(tf); L.fields.push(tf); }
    }
    placeComposerFields();
  }
  function installTextFieldPlace() {
    const TF = JR && JR.TextField;
    if (!TF || !TF.prototype || TF.prototype.__exp7ComposerPlace) return;
    const orig = TF.prototype.place;
    TF.prototype.__exp7ComposerPlace = orig;
    TF.prototype.place = function () {
      const L = this.__composerLayer;
      if (!L || !this.focused) { if (orig) return orig.call(this); return; }
      const t = TF.ta && TF.ta(); if (!t) { if (orig) return orig.call(this); return; }
      const rc = canvas.getBoundingClientRect(), kx = CW > 0 ? rc.width / CW : 1, ky = CH > 0 ? rc.height / CH : 1;
      const o = this.o || {};
      const x0 = +o.x || 0, y0 = +o.y || 0, w0 = Math.max(8, +o.w || 2), h0 = Math.max(16, +o.h || 20);
      const corners = [[x0, y0], [x0 + w0, y0], [x0 + w0, y0 + h0], [x0, y0 + h0]].map(p => CL.apply(H_of(L), p[0], p[1]));
      const xs = corners.map(p => rc.left + p[0] * kx), ys = corners.map(p => rc.top + (p[1] + P.stripH) * ky);
      const left = Math.min.apply(null, xs), top = Math.min.apply(null, ys);
      const width = Math.max(8, Math.max.apply(null, xs) - left), height = Math.max(16, Math.max.apply(null, ys) - top);
      if (top < rc.top - 2 || left < rc.left - 2 || top > rc.bottom + 2 || left > rc.right + 2) { t.style.left = '-200px'; t.style.top = '-200px'; return; }
      t.style.position = 'fixed';
      t.style.left = Math.round(left) + 'px';
      t.style.top = Math.round(top) + 'px';
      t.style.width = Math.round(width) + 'px';
      t.style.height = Math.round(height) + 'px';
      if (o.size > 0) t.style.fontSize = (o.size * ky) + 'px';
    };
  }
  function placeComposerFields() { layers.forEach(L => (L.fields || []).forEach(tf => { try { if (tf.place) tf.place(); } catch (e) {} })); }
  function relayoutToBounds(L, opts) {
    if (!L || !L.q) return L;
    const mode = (opts && opts.mode) || 'hug';
    const boxW = Math.hypot(L.q[1][0] - L.q[0][0], L.q[1][1] - L.q[0][1]);
    const boxQ = L.q.map(c => c.slice());
    L.lay = layoutOf(L, boxW);
    CL.applySourceRect(L, L.lay);
    const fit = mode === 'fit' ? CL.fittedContentQuad(boxQ, L.w, L.h) : CL.hugContentQuad(boxQ, L.w, L.h);
    L.q = fit.quad; L.fitK = fit.k;
    L.pivot = CL.vec.mul(CL.vec.add(L.q[0], L.q[2]), 0.5);
    loadLayerDL(L); pose(L); attachFields(L); return L;
  }
  async function tap(L, n) { const V = L.V, vm = n.vm; if (vm.t === 'day') { W.hostDayClick(V, vm.day, {}); return true; } const a = vm.act || ''; if (!a) return false;
    if (a.startsWith('budget:') || a.startsWith('plat:')) return false;
    if (W.BudgetFlows && W.BudgetFlows.handles(a)) W.BudgetFlows.act(V, a); else if (a === 'act:new') { V.form = { kind: 'newitem', name: '', jreq: '', reqOpen: false, usesIds: {} }; V.formFocus = 'name'; }
    else if (a === 'reqrow') V.sel = vm.item; else if (a.startsWith('cal:')) W.hostCalAct(V, a); else if (/^(use|res|alt|brd):/.test(a)) W.hostBoardAct(V, a);
    else if (/^(form|pick):/.test(a)) W.hostFormAct(V, a); else await W.planAct(V, a); return true; }

  /* ---- 3x3 helpers (row-major) — same Heckbert matrix as JRender.quadMatrix ---- */
  const apply = CL.apply, inv3 = CL.inv3;
  const sub = CL.vec.sub, add = CL.vec.add, mul = CL.vec.mul, dot = CL.vec.dot;

  /* ---- layers ---- */
  const layers = [];
  for (let i = 0; i < LAYERS.length; i++) { const [comp, name] = LAYERS[i], f = freshView(comp), L = { comp, name, ...f, visible: true, locked: false, scene: null, lay: null };
    L.lay = layoutOf(L, P.layoutW); L.w = P.layoutW; L.h = Math.max(40, Math.ceil(L.lay.H));
    CL.applySourceRect(L, L.lay);
    const k = Math.min(1, 420 / L.h), col4 = i % 4, row = Math.floor(i / 4), x = 24 + col4 * 314, y = 24 + row * 440;
    L.q = [[x, y], [x + L.w * k, y], [x + L.w * k, y + L.h * k], [x, y + L.h * k]]; L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
    L.scene = r.createScene(P.artW, P.artH); loadLayerDL(L); L.fields = []; layers.push(L); }
  const H_of = L => CL.H_of(L);
  let testMarks = null, testMarksFor = null;
  function pose(L) { L.scene.setGroupMatrix(0, H_of(L));
    if (testMarks && testMarksFor === L && testMarks.setGroupMatrix) testMarks.setGroupMatrix(0, H_of(L)); }
  layers.forEach(pose);

  /* ---- gizmo scene (screen-size handles, drawn live) and layers panel scene ---- */
  const giz = r.createScene(P.artW, P.artH), panel = r.createScene(P.panelW, CH), strip = r.createScene(P.artW, P.stripH);
  let sel = 0, drag = null, hover = null, lastGizmoDrawn = [], inksFitted = false;
  const HID = { box: 9000, pivot: 9100, h: i => 9010 + i, rot: i => 9020 + i };
  function quadPath(q) { return [['M', ...q[0]], ['L', ...q[1]], ['L', ...q[2]], ['L', ...q[3]], ['Z']]; }
  function handles(L) { return CL.handlesOf(L.q); }
  let showGizmo = true;
  const interactions = [];
  function drawGizmo() { const d = new JR.DL(), L = layers[sel];
    /* no backdrop: empty gizmo space is see-through */
    d.node(1).rect(0, 0, 0, 0, 0);
    lastGizmoDrawn = [];
    if (L && L.visible && showGizmo) {
      d.node(HID.box).stroke(quadPath(L.q), col(T.page), { width: 3, join: 'miter' }).stroke(quadPath(L.q), col(T.accent), { width: 1, join: 'miter' });
      const places = CL.gizmoPlacements(L, GIZMO_PARTS.parts);
      lastGizmoDrawn = [];
      places.forEach((pl, n) => {
        /* Rotate zones are hit areas only — never painted. */
        if (pl.kind === 'rotate' || pl.draw === false) return;
        const part = GIZMO_PARTS.parts[pl.part] || GIZMO_PARTS.parts.Handle;
        if (!part) return;
        const id = pl.kind === 'handle' ? HID.h(pl.i) : pl.kind === 'pivot' ? HID.pivot : HID.rot(pl.i);
        const node = d.node(id);
        (part.paths || []).forEach(rec => {
          const fill = hexColor(rec.fill);
          if (!fill) return; /* gradient fills drop to the solid paths already in the pack */
          const cmds = xformCmds(parsePath(rec.d), pl);
          node.path(cmds, fill, rec.fillRule === 'evenodd');
        });
        const szPart = part;
        const sz = CL.gizmoScreenSize(szPart, pl.scale);
        lastGizmoDrawn.push({ kind: pl.kind, i: pl.i, at: pl.at && pl.at.slice(), size: sz.max, view: L.comp });
      });
      if (drag && drag.readout) { const t = drag.readout, x = drag.at[0] + 16, y = drag.at[1] + 16, w = 12 + 7 * t.length;
        d.node(9200).rrect(x, y, w, 22, 4, col(T.page)).border(x, y, w, 22, 4, 1, col(T.line)).text(x + 6, y + 15, 12, col(T.ink), FONT, t); } }
    /* Identity group matrix so leftover or inherited layer poses cannot shift or scale the gizmo. load() replaces the draw list (no stale nodes from a prior layer or selection). */
    if (giz.setGroupMatrix) { try { giz.setGroupMatrix(0, [1, 0, 0, 0, 1, 0, 0, 0, 1]); } catch (e) {} }
    giz.load(d); }
  function drawPanel() { const d = new JR.DL(); d.node(1).rect(0, 0, P.panelW, CH, col(T.page)).rect(0, 0, 1, CH, col(T.line)).text(14, 26, 14, col(T.ink), FONTB, 'Layers');
    const rows = layers.slice().map((L, i) => i).reverse(); rows.forEach((i, k) => { const L = layers[i], y = 40 + k * 32;
      d.node(100 + i * 4, JR.NF.HIT).rect(1, y, P.panelW - 1, 32, i === sel ? col(T.wash) : col(T.page)).rect(1, y + 31, P.panelW - 1, 1, col(T.line)).hit(1, y, P.panelW - 1, 32);
      d.node(101 + i * 4, JR.NF.HIT).border(10, y + 10, 14, 10, 5, 1, col(T.muted)).rrect(14, y + 12, 6, 6, 3, L.visible ? col(T.ink) : col(T.page)).hit(6, y + 4, 22, 24);
      d.node(102 + i * 4, JR.NF.HIT).border(32, y + 14, 12, 9, 2, 1, L.locked ? col(T.ink) : col(T.line)).stroke([['M', 35, y + 14], ['L', 35, y + 10], ['Q', 38, y + 6, 41, y + 10], ['L', 41, y + 14]], L.locked ? col(T.ink) : col(T.line), { width: 1 }).hit(28, y + 4, 20, 24);
      d.node(200 + i * 2, JR.NF.HIT).stroke([['M', 54, y + 16], ['L', 60, y + 10], ['L', 66, y + 16]], col(T.muted), { width: 1.5, cap: 'round', join: 'round' }).hit(50, y + 4, 20, 14);
      d.node(201 + i * 2, JR.NF.HIT).stroke([['M', 54, y + 20], ['L', 60, y + 26], ['L', 66, y + 20]], col(T.muted), { width: 1.5, cap: 'round', join: 'round' }).hit(50, y + 16, 20, 14);
      d.node(103 + i * 4).text(76, y + 21, 13, col(L.visible ? T.ink : T.muted), FONT, L.name); });
    panel.load(d); }
  function drawStrip(t) { const d = new JR.DL(); d.node(1).rect(0, 0, P.artW, P.stripH, col(T.page)).rect(0, P.stripH - 1, P.artW, 1, col(T.line)).text(12, 25, 13, col(T.muted), FONT, t || ''); strip.load(d); }
  function showTestMarks(L, rgb) {
    const color = (rgb && rgb.length) ? rgb : [255, 0, 170];
    const GID = (W.JRViews && W.JRViews.GID != null) ? W.JRViews.GID : 7;
    if (!testMarks) testMarks = r.createScene(P.artW, P.artH);
    const d = new JR.DL();
    const fill = JR.rgba(color[0], color[1], color[2], 255);
    /* Same root-group pattern as JRViews.fullDL: content lives in GID, pose() applies setGroupMatrix(0, H). */
    const clipW = Math.max(P.layoutW, L.boundsW || 0, (L.originX || 0) + L.w + 16);
    const clipH = Math.max(L.lay && L.lay.H || 0, (L.originY || 0) + L.h + 16, L.boundsW || 0);
    d.group(GID, 0, 0, 0, clipW, clipH, clipW, clipH);
    const hs = CL.localHandlePoints(L);
    const t0 = 2;
    hs.forEach((p, i) => { d.node(99000 + i).rect(p[0] - t0, p[1] - t0, t0 * 2, t0 * 2, fill); });
    d.end();
    testMarks.load(d);
    if (testMarks.setGroupMatrix) testMarks.setGroupMatrix(0, H_of(L));
    testMarksFor = L;
    relayout();
    return { gid: GID, color: color, locals: hs };
  }
  function hideTestMarks() { testMarksFor = null; testMarks = null; relayout(); }
  function snapshotPose(L) {
    return {
      q: L.q.map(c => c.slice()), pivot: L.pivot.slice(),
      w: L.w, h: L.h, originX: L.originX || 0, originY: L.originY || 0,
      boundsW: L.boundsW, fitK: L.fitK
    };
  }
  function applySnapshot(L, c) {
    if (!L || !c) return;
    L.q = c.q.map(x => x.slice());
    L.pivot = c.pivot.slice();
    if (L.V) {
      if (c.form) L.V.form = c.form; else { L.V.form = null; L.V.formFocus = null; }
      if (c.ren) L.V.ren = c.ren;
    }
    const wantW = c.boundsW != null ? c.boundsW : c.w;
    if (wantW != null && wantW > 0) {
      L.lay = layoutOf(L, wantW);
      loadLayerDL(L);
    }
    if (c.w != null) { L.w = c.w; L.h = c.h; L.originX = c.originX; L.originY = c.originY; }
    else CL.applySourceRect(L, L.lay);
    if (c.boundsW != null) L.boundsW = c.boundsW;
    if (c.fitK != null) L.fitK = c.fitK;
    attachFields(L);
    pose(L);
  }
  function nodeForTap(L, id, artPt) {
    const nodes = (L.lay && L.lay.nodes) || [];
    const cand = x => x && x.vm && (x.flags & 1);
    let n = nodes.find(x => x.id === id);
    if (cand(n)) return n;
    const byId = new Map(nodes.map(x => [x.id, x]));
    let cur = n;
    for (let i = 0; i < 8 && cur; i++) {
      const p = cur.parent != null ? cur.parent : (cur.pid != null ? cur.pid : cur.owner);
      cur = (p && typeof p === 'object') ? p : byId.get(p);
      if (cand(cur)) return cur;
    }
    if (artPt) {
      const loc = apply(inv3(H_of(L)), artPt[0], artPt[1]);
      for (const x of nodes) {
        if (!cand(x) || !x.hit || x.hit.length < 4) continue;
        const hx = +x.hit[0], hy = +x.hit[1], hw = +x.hit[2], hh = +x.hit[3];
        if (loc[0] >= hx && loc[1] >= hy && loc[0] < hx + hw && loc[1] < hy + hh) return x;
      }
    }
    return n;
  }
  function resetPoses() {
    layers.forEach(L => {
      if (!L.start) return;
      applySnapshot(L, L.start);
      L.committed = snapshotPose(L);
    });
    hideTestMarks();
    drawPanel();
    redraw();
  }
  function relayout() { r.layout([{ scene: strip, x: 0, y: 0, w: P.artW, h: P.stripH }]
    .concat(layers.filter(L => L.visible).map(L => ({ scene: L.scene, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' })))
    .concat(testMarks ? [{ scene: testMarks, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }] : [])
    .concat([{ scene: giz, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }, { scene: panel, x: P.artW, y: 0, w: P.panelW, h: CH }])); }
  function info() { const L = layers[sel]; if (!L) return ''; const q = L.q, w = Math.hypot(...sub(q[1], q[0])), h = Math.hypot(...sub(q[3], q[0])), a = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180 / Math.PI;
    return L.name + '   X ' + q[0][0].toFixed(0) + '  Y ' + q[0][1].toFixed(0) + '   W ' + w.toFixed(0) + '  H ' + h.toFixed(0) + '   angle ' + a.toFixed(1) + ' deg   ' + (drag ? drag.mode : 'Enter commits, Esc cancels'); }
  function redraw() { drawGizmo(); drawStrip(info()); relayout(); placeComposerFields(); }

  const DESK = [0xF3, 0xF3, 0xF5];
  const readFrame = async () => {
    await new Promise(f => { let done = false; const go = () => { if (!done) { done = true; f(); } }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 50); });
    return r.read();
  };
  const pxAt = (buf, x, y) => {
    const dprN = Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CW * CH)) || 1));
    const bw = CW * dprN, i = (Math.round(y * dprN) * bw + Math.round(x * dprN)) * 4;
    return [buf[i], buf[i + 1], buf[i + 2], buf[i + 3]];
  };
  /* Composite a readback pixel over the desk. r.read() RGB of a transparent
   * texel can be stale or a hidden source-rect fill; on screen those pixels
   * are the desk, so they must not inflate the ink box. */
  const visAt = (buf, x, y) => {
    const c = pxAt(buf, x, y);
    const a = (c[3] == null ? 255 : c[3]) / 255;
    if (!(a > 0.05)) return DESK;
    return [c[0] * a + DESK[0] * (1 - a), c[1] * a + DESK[1] * (1 - a), c[2] * a + DESK[2] * (1 - a)];
  };
  /* GPU ink AABB of whatever is currently visible on the artboard (no gizmo). Artboard coords.
   * Pixels are composited over the desk using their alpha so a transparent
   * source-rect fill (Board's 364-wide layout box vs a ~314 painted card)
   * cannot inflate the box. tightInkBounds then drops stray clip-edge specks. */
  async function measureArtboardInk() {
    const buf = await readFrame();
    const col = new Uint32Array(P.artW), row = new Uint32Array(P.artH);
    let ink = 0;
    for (let y = 0; y < P.artH; y++) for (let x = 0; x < P.artW; x++) {
      const c = visAt(buf, x, y + P.stripH);
      if (Math.abs(c[0] - DESK[0]) <= 2 && Math.abs(c[1] - DESK[1]) <= 2 && Math.abs(c[2] - DESK[2]) <= 2) continue;
      ink++; col[x]++; row[y]++;
    }
    return CL.tightInkBounds(col, row, P.artW, P.artH, ink);
  }
    /* Measure one layer's painted pixels at its current pose and invert through H
   * to a tight source rect in layout space. Snap L.q to the artboard ink AABB
   * when the pose is axis-aligned (the initial grid). */
  async function measureLocalInk(L) {
    const vis = layers.map(x => x.visible);
    const g = showGizmo;
    layers.forEach(x => { x.visible = x === L; });
    showGizmo = false;
    try { hideTestMarks(); } catch (e) {}
    drawGizmo(); /* reload giz as empty so leftover handles cannot pollute ink */
    pose(L);
    relayout();
    await readFrame();
    const ink = await measureArtboardInk();
    layers.forEach((x, i) => { x.visible = vis[i]; });
    showGizmo = g;
    if (!ink.ink || ink.w < 2 || ink.h < 2) return { x: 0, y: 0, w: 0, h: 0, ink: 0, empty: true };
    const Hi = inv3(H_of(L));
    const corners = [
      apply(Hi, ink.x, ink.y),
      apply(Hi, ink.x + ink.w, ink.y),
      apply(Hi, ink.x + ink.w, ink.y + ink.h),
      apply(Hi, ink.x, ink.y + ink.h)
    ];
    const lx = Math.min(corners[0][0], corners[1][0], corners[2][0], corners[3][0]);
    const ly = Math.min(corners[0][1], corners[1][1], corners[2][1], corners[3][1]);
    const lw = Math.max(corners[0][0], corners[1][0], corners[2][0], corners[3][0]) - lx;
    const lh = Math.max(corners[0][1], corners[1][1], corners[2][1], corners[3][1]) - ly;
    return { x: lx, y: ly, w: lw, h: lh, ink: ink.ink, empty: false, art: ink };
  }
  async function fitAllInksAndPlace() {
    const inks = [];
    for (const L of layers) {
      const ink = await measureLocalInk(L);
      inks.push({ view: L.comp, name: L.name, ink });
      if (ink && !ink.empty && ink.w > 2 && ink.h > 2) {
        L.originX = ink.x; L.originY = ink.y; L.w = ink.w; L.h = ink.h; L.ink = ink;
        if (ink.art && ink.art.w > 2 && ink.art.h > 2) {
          const a = ink.art;
          L.q = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]];
          L.pivot = mul(add(L.q[0], L.q[2]), 0.5);
        }
      }
      L.start = snapshotPose(L);
      L.committed = L.start;
      pose(L);
    }
    inksFitted = true;
    showGizmo = true;
    layers.forEach(L => { L.visible = true; });
    drawPanel(); redraw();
    return inks;
  }

  /* ---- free transform ---- */
  // the layer's local frame from three corners (exact for every affine pose; a distorted quad is treated through it)
  function frame(L) { const q = L.q, ex = mul(sub(q[1], q[0]), 1 / L.w), ey = mul(sub(q[3], q[0]), 1 / L.h), det = ex[0] * ey[1] - ex[1] * ey[0];
    return { o: q[0], ex, ey, toL: p => { const v = sub(p, q[0]); return [(v[0] * ey[1] - v[1] * ey[0]) / det, (ex[0] * v[1] - ex[1] * v[0]) / det]; }, toA: l => add(q[0], add(mul(ex, l[0]), mul(ey, l[1]))) }; }
  const LOCAL = L => [[0, 0], [L.w / 2, 0], [L.w, 0], [L.w, L.h / 2], [L.w, L.h], [L.w / 2, L.h], [0, L.h], [0, L.h / 2]];
  const CORNER_OF = { 0: 0, 2: 1, 4: 2, 6: 3 };
  function hitGizmo(p) { return CL.hitGizmo(p, layers[sel], P); }
  function modsOf(e) { return { shift: !!(e && e.shiftKey), alt: !!(e && e.altKey), cmd: !!(e && (e.metaKey || e.ctrlKey)) }; }
  function gestureSource(rec) { return (rec && rec.source) || "proof"; }
  function begin(p, e, rec) { const L = layers[sel], g = hitGizmo(p); if (!g) return false;
    drag = CL.beginDrag(L, p, g, modsOf(e));
    const source = gestureSource(rec);
    CL.recordInteraction(interactions, { type: 'begin', mode: drag.mode, view: L.comp, h: drag.h, source: source });
    if (source === "pointer") scheduleLiveInbox();
    return true; }
  function endDrag(rec) {
    if (!drag) return;
    const source = gestureSource(rec);
    const L = layers[sel];
    CL.recordInteraction(interactions, { type: 'end', mode: drag.mode, view: L && L.comp, readout: drag.readout, source: source });
    drag = null; redraw();
    if (source === "pointer") scheduleLiveInbox();
  }
  function move(p, e) { const L = layers[sel]; if (!drag || !L) return;
    try {
      CL.applyDrag(L, drag, p, modsOf(e));
      if (drag.mode === 'scale') relayoutToBounds(L, { mode: 'fit' });
      else pose(L);
    } catch (err) { L.q = drag.q0.map(c => c.slice()); pose(L); errors.push(String(err.message || err)); }
    redraw(); placeComposerFields(); }
  function commit() { const L = layers[sel]; if (!L) return; L.committed = snapshotPose(L); const s = L.scene.groupScale(0); L.retess = L.scene.retessGroup(0); L.retessScale = s; redraw(); }
  function cancel() { const L = layers[sel]; if (!L) return; applySnapshot(L, L.committed || L.start); redraw(); }
  layers.forEach(L => { L.start = snapshotPose(L); L.committed = L.start; attachFields(L); });

  /* ---- pointer routing: panel, gizmo, then the layers from the top (hit fallthrough), taps to the view's own handlers ---- */
  const pt = e => CL.eventToCanvas(e, canvas.getBoundingClientRect(), CW, CH);
  async function tapAt(a) { for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; if (!L.visible || L.locked) continue; const id = L.scene.hit(a[0], a[1]); if (id == null) continue;
      const n = nodeForTap(L, id, a); if (n && n.vm && (n.flags & 1) && await tap(L, n)) { relayoutToBounds(L); L.taps = (L.taps || 0) + 1; }
      return { layer: i, id, key: n && n.key, act: n && n.vm && n.vm.act }; } return null; }
  function fieldAt(canvasPt) {
    const art = [canvasPt[0], canvasPt[1] - P.stripH];
    if (art[1] < 0) return null;
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i]; if (!L.visible || L.locked) continue;
      const loc = apply(inv3(H_of(L)), art[0], art[1]);
      const fields = L.fields || [];
      for (let j = 0; j < fields.length; j++) {
        const tf = fields[j], o = (tf && tf.o) || {};
        const x = +o.x || 0, y = +o.y || 0, w = +o.w || 0, h = +o.h || 0;
        if (w > 0 && h > 0 && loc[0] >= x && loc[1] >= y && loc[0] < x + w && loc[1] < y + h) return { tf, L, i, loc };
      }
    }
    return null;
  }
  function taIsActive() {
    const ta = JR.TextField && JR.TextField.ta && JR.TextField.ta();
    if (!ta) return false;
    if (document.activeElement === ta) return true;
    const root = ta.getRootNode && ta.getRootNode();
    if (root && root.activeElement === ta) return true;
    const host = document.activeElement;
    return !!(host && host.shadowRoot && host.shadowRoot.activeElement === ta);
  }
  function focusComposerField(hit, rec) {
    if (!hit || !hit.tf) return false;
    try { if (typeof hit.tf.focus === 'function') hit.tf.focus(); } catch (err) {}
    if (r) r.keepFocus = true;
    placeComposerFields();
    const source = gestureSource(rec);
    CL.recordInteraction(interactions, { type: 'field-focus', view: hit.L && hit.L.comp, tf: hit.tf.o && (hit.tf.o.label || hit.tf.o.placeholder), source: source });
    if (source === 'pointer') scheduleLiveInbox();
    return !!hit.tf.focused;
  }
  canvas.addEventListener('pointerdown', async e => { const p = pt(e);
    if (p[0] >= P.artW) { if (!(r && r.keepFocus)) canvas.focus(); const id = panel.hit(p[0] - P.artW, p[1]); if (id == null) return;
      if (id >= 200) { const i = Math.floor((id - 200) / 2), up = (id - 200) % 2 === 0, from = i, to = i + (up ? 1 : -1);
        if (to >= 0 && to < layers.length) { const next = CL.reorderLayer(layers, from, to); layers.splice(0, layers.length, ...next); if (sel === from) sel = to; else if (sel === to) sel = from;
          CL.recordInteraction(interactions, { type: "reorder", from: from, to: to, order: layers.map(L => L.comp), source: "pointer" }); scheduleLiveInbox(); }
        drawPanel(); redraw(); return; }
      const i = Math.floor((id - 100) / 4), k = (id - 100) % 4, L = layers[i];
      if (k === 1) L.visible = !L.visible; else if (k === 2) L.locked = !L.locked; else sel = i; drawPanel(); redraw(); return; }
    const a = [p[0], p[1] - P.stripH]; if (a[1] < 0) { if (!(r && r.keepFocus)) canvas.focus(); return; }
    if (begin(a, e, { source: "pointer" })) { if (!(r && r.keepFocus)) canvas.focus(); canvas.setPointerCapture(e.pointerId); redraw(); return; }
    /* Focus the TextField in this user-gesture turn. JRender.pick used to return
       the gizmo scene (default hit policy 'capture' over the whole artboard) and
       r.attach() was never called, so TextField.ev/focus never ran on a real click. */
    const hit = fieldAt(p);
    if (hit) { focusComposerField(hit, { source: "pointer" }); redraw(); return; }
    if (!(r && r.keepFocus)) canvas.focus();
    const t = await tapAt(a); window.__composer.lastTap = t; redraw(); });
  canvas.addEventListener('mousedown', e => { if (r && r.keepFocus) e.preventDefault(); });
  canvas.addEventListener('pointermove', e => { const p = pt(e), a = [p[0], p[1] - P.stripH]; if (drag) { move(a, e); return; }
    const g = p[0] < P.artW ? hitGizmo(a) : null, h = g && g.kind === 'handle' ? HID.h(g.i) : null;
    const cur = CL.cursorForHit(g, modsOf(e));
    if (cur) canvas.setAttribute('data-jr-cursor', cur); else canvas.removeAttribute('data-jr-cursor');
    canvas.style.cursor = cur ? '' : '';
    if (h !== hover) { hover = h; redraw(); } });
  canvas.addEventListener("pointerup", () => { endDrag({ source: "pointer" }); });
  canvas.addEventListener('dblclick', () => commit());
  canvas.addEventListener('keydown', e => { if (taIsActive()) return; const L = layers[sel]; if (!L) return;
    if (e.key === 'Enter') commit(); else if (e.key === 'Escape') cancel();
    else if (/^Arrow/.test(e.key)) { const k = e.shiftKey ? 10 : 1, v = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key]; L.q = L.q.map(c => add(c, v)); L.pivot = add(L.pivot, v); pose(L); redraw(); e.preventDefault(); } });

  /* ---- save / load (exp7-composition/1) ---- */
  function save() { return CL.saveComposition(layers, { w: P.artW, h: P.artH }, { interactions: interactions.slice() }); }
  function load(c) { CL.loadComposition(c, layers); layers.forEach(pose); drawPanel(); redraw(); }
  function setCursor(name) { if (name) canvas.setAttribute('data-jr-cursor', name); else canvas.removeAttribute('data-jr-cursor'); }
  window.__composer = { gizmo: on => { showGizmo = !!on; redraw(); }, r, layers, save, load, commit, cancel, select: i => { sel = i; drawPanel(); redraw(); }, H_of, begin: (p, e, rec) => begin(p, e, rec || { source: "proof" }), move, end: (rec) => endDrag(rec || { source: "proof" }), tapAt, hitGizmo, P, errors, interactions, paintOrder: () => CL.paintOrder(layers), reorder: (from, to, rec) => { const next = CL.reorderLayer(layers, from, to); layers.splice(0, layers.length, ...next); const source = gestureSource(rec); CL.recordInteraction(interactions, { type: "reorder", from: from, to: to, order: layers.map(L => L.comp), source: source }); if (source === "pointer") scheduleLiveInbox(); drawPanel(); redraw(); }, capability: cap,
    gizmoHandlePoints: L => CL.gizmoHandlePoints(L || layers[sel]),
    layoutContentBounds: lay => CL.layoutContentBounds(lay),
    sourceRect: L => CL.sourceRect(L || layers[sel]),
    gizmoPlacements: L => CL.gizmoPlacements(L || layers[sel], GIZMO_PARTS.parts),
    showTestMarks, hideTestMarks, resetPoses, dpr, stripH: P.stripH, artSize: { w: CW, h: CH },
    gizmoDrawn: () => lastGizmoDrawn.slice(),
    measureArtboardInk, measureLocalInk, fitAllInksAndPlace,
    eventToCanvas: pt, canvasToClient: (x, y) => CL.canvasToClient(x, y, canvas.getBoundingClientRect(), CW, CH),
    relayoutToBounds, layoutWidthOf, resolveDisplayDpr: () => dpr, canvasEl: canvas,
    attachFields, detachFields, placeComposerFields, snapshotPose, applySnapshot, nodeForTap,
    fieldAt, focusComposerField, taIsActive,
    fieldRecords: L => CL.fieldRecords(L), fieldValueOf: (L, n) => CL.fieldValueOf(L, n) };
  drawPanel(); redraw();
  status('Composer: ' + layers.length + ' live views (made-up fixtures) from ' + LEAN + ', renderer ' + SRC + ', dpr ' + dpr + ', authored gizmos + 14 cursors, empty space see-through, projective ' + cap.hasQuadMatrix);
  readyEl.dataset.ready = '1';
  /* ?proof=1: run the composer proofs (proof-run.mjs) in this browser, show them, and POST them to /proof-result (serve.mjs). */
  async function runProofsAndReport(source, reply) {
    if (proofsRan) return null;
    proofsRan = true;
    const t0 = performance.now();
    status('Running the proofs...');
    if (!inksFitted) { try { await fitAllInksAndPlace(); } catch (e) { errors.push('fitAllInksAndPlace: ' + (e && e.message || e)); } }
    let res;
    try {
      res = await (await import(packURL('proof-run.mjs').href)).runProof();
    } catch (err) {
      const msg = (err && (err.message || String(err))) || 'runProof threw';
      errors.push('proof: ' + msg);
      res = [{ name: 'runProof', pass: false, d: { error: msg, errors: errors.slice() } }];
    }
    const failed = res.filter(x => !x.pass);
    const payload = { type: 'composer-proof-result', format: 'exp7-composer-proof/1', passed: res.length - failed.length, failed: failed.length, ms: Math.round(performance.now() - t0), results: res, capability: cap, interactions: interactions.slice(), livePairs: CL.livePointerPairs(interactions).length };
    const comp = { type: 'composer-composition', rec: save(), capability: cap, interactions: interactions.slice() };
    if (source) { try { source.postMessage(payload, reply || '*'); source.postMessage(comp, reply || '*'); } catch (e) {} }
    reportToParent(payload);
    reportToParent(comp);
    await postInbox(payload);
    await postInbox(comp);
    try { hideTestMarks(); } catch (e) {}
    try { resetPoses(); } catch (e) { errors.push('resetPoses: ' + (e && e.message || e)); }
    layers.forEach(L => { L.visible = true; });
    showGizmo = true; sel = 0;
    if (qget('proof') === '1') {
      try {
        const board = layers.find(L => L.comp === 'budget_board') || layers.find(L => L.name === 'Board');
        if (board && board.V) {
          board.V.form = { kind: 'newitem', name: '', jreq: '', reqOpen: false, usesIds: {} };
          board.V.formFocus = 'name';
          relayoutToBounds(board, { mode: 'hug' });
          sel = layers.indexOf(board);
        }
      } catch (e) { errors.push('reviewPose: ' + (e && e.message || e)); }
    }
    drawPanel(); redraw();
    status((failed.length ? 'PROOF FAILED: ' : 'PROOF PASSED: ') + payload.passed + ' passed, ' + payload.failed + ' failed (' + payload.ms + ' ms)\n' + res.map(x => (x.pass ? 'PASS ' : 'FAIL ') + x.name + (x.pass ? '' : ' ' + JSON.stringify(x.d).slice(0, 300))).join('\n'), failed.length > 0);
    readyEl.dataset.proof = failed.length ? 'fail' : 'pass';
    return payload;
  }
  window.addEventListener('message', async ev => {
    const okOrig = ev.origin === 'null' || ev.origin === '' || ev.origin === 'file://' || /^https?:\/\/(127\.0\.0\.1|localhost)(?::\d+)?$/.test(ev.origin);
    if (!okOrig) return;
    const m = ev.data || {}, reply = ev.origin === 'null' || ev.origin === '' ? '*' : ev.origin;
    if (m.type === 'composer-proof') {
      await runProofsAndReport(ev.source, reply);
    } else if (m.type === 'composer-save') {
      const comp = { type: 'composer-composition', rec: save(), capability: cap, interactions: interactions.slice() };
      ev.source.postMessage(comp, reply);
      await postInbox(comp);
    } else if (m.type === 'composer-load' && m.rec) { load(m.rec); ev.source.postMessage({ type: 'composer-loaded', rec: save() }, reply); }
  });
  try { await fitAllInksAndPlace(); } catch (e) { errors.push('fitAllInksAndPlace: ' + (e && e.message || e)); }
  report({ type: 'composer-ready', capability: cap, layers: layers.map(L => L.comp) });
  await postInbox({ type: 'composer-ready', capability: cap, layers: layers.map(L => L.comp) });
  if (qget('proof') === '1' || qget('resultToken')) {
    await runProofsAndReport(window, '*');
    if (qget('proof') === '1') {
      const post = await fetch('/proof-result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'exp7-composer-proof/1', ua: navigator.userAgent, dpr: devicePixelRatio, at: new Date().toISOString() }) }).then(r => r.ok ? 'saved' : 'HTTP ' + r.status, e => e.message);
      statusEl.textContent += '\nresult file: ' + post;
    }
  }
  } finally {
    /* Do not restore on a successful mount: live drags after proofs still need pack JRViews. */
    if (readyEl.dataset.ready !== "1") {
      try { restorePageGlobals(); } catch (e) {}
    }
  }

  return { composer: window.__composer, capability: window.__composer && window.__composer.capability, embedMode: "in-document" };
}
