/* Composer application: mountComposer({ root, pack, params, blobs, report }).
 * The official path is in-document (Shortcuts WKWebView is the acceptance host).
 * composer.html also calls this for the standalone page / Safari-supporting srcdoc iframe.
 */
import { fixtureAtlas } from './fixtures-budget.mjs';
import * as CL from './composer-lib.mjs';

export const COMPOSER_CHROME_CSS = "/* Page chrome only: the artboard, the layers, the gizmo and every view are drawn by JRender on one canvas. */\n:host{display:block;position:relative}\nbody{position:relative}\nhtml,body{margin:0;background:#F3F3F5;color:#24232B;font:13px/1.4 system-ui,sans-serif}\n#status{padding:6px 10px;font:12px/1.4 ui-monospace,monospace;color:#4D4C57;white-space:pre-wrap}\n#status.bad{color:#8c3600}\ncanvas{display:block;width:1560px;height:940px;touch-action:none;outline:none}";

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

  /* One page load can mount the composer many times (a prompt run re-runs stage 11). The lean scripts are classic scripts with top-level
   * const, so they can only be evaluated once per page load: the first mount loads them and keeps the pack globals and the page's own
   * originals here; every later mount disposes the previous composer, puts the pack globals back and reuses them. */
  const HOST = window.__exp7ComposerHost || (window.__exp7ComposerHost = { mounts: 0, pack: null, packNodes: null, pageGlobals: null, pageNodes: null, dispose: null });
  if (typeof HOST.dispose === 'function') { const d = HOST.dispose; HOST.dispose = null; try { d('re-mount'); } catch (e) { try { console.warn('composer dispose: ' + (e && e.message || e)); } catch (e2) {} } }
  try { delete readyEl.dataset.ready; delete readyEl.dataset.proof; delete readyEl.dataset.disposed; } catch (e) {}
  HOST.mounts++;
  const REMOUNT = !!HOST.pack;
  const pageGlobals = HOST.pageGlobals || {};
  const pageNodes = HOST.pageNodes || {};
  if (!REMOUNT) {
    PAGE_KEYS.forEach((k) => { pageGlobals[k] = window[k]; });
    PAGE_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) { pageNodes[id] = el; el.remove(); }
    });
    HOST.pageGlobals = pageGlobals; HOST.pageNodes = pageNodes;
  }
  let disposed = false, rendererRef = null, bootTimer = null;
  const listeners = [];
  const listen = (target, type, fn, o) => { target.addEventListener(type, fn, o); listeners.push([target, type, fn, o]); };
  function capturePackGlobals() {
    if (REMOUNT) {
      /* the lean scripts already ran in this page load: put their globals and font nodes back, then reuse them */
      PACK_KEYS.forEach((k) => { if (HOST.pack[k] !== undefined) window[k] = HOST.pack[k]; });
      (HOST.packNodes || []).forEach((el) => { if (el && !el.isConnected) document.head.appendChild(el); });
      return HOST.pack;
    }
    const W = {};
    PACK_KEYS.forEach((k) => { W[k] = window[k]; });
    HOST.pack = W; HOST.packNodes = PAGE_IDS.map((id) => document.getElementById(id)).filter(Boolean);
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
  /* Tear this composer down so the next mount in the same page load starts clean: no listener, timer, prompt run or renderer of this one stays alive. */
  const disposeThis = (why) => {
    if (disposed) return; 
    try { if (putTimer) { clearTimeout(putTimer); putTimer = null; bridgePut(); } } catch (e) {}
    disposed = true;
    listeners.splice(0).forEach(([t, ty, fn, o]) => { try { t.removeEventListener(ty, fn, o); } catch (e) {} });
    try { if (bootTimer) { clearTimeout(bootTimer); bootTimer = null; } } catch (e) {}
    try { if (livePostTimer) { clearTimeout(livePostTimer); livePostTimer = null; } } catch (e) {}
    try { stopTicker(); } catch (e) {}
    try { if (prompts.tf && prompts.tf.focused) prompts.tf.blur(); } catch (e) {}
    try { if (prompts.gtf && prompts.gtf.focused) prompts.gtf.blur(); } catch (e) {}
    try { if (prompts.unGates) { prompts.unGates(); prompts.unGates = null; } } catch (e) {}
    try { if (stillBox && stillBox.parentNode) stillBox.parentNode.removeChild(stillBox); stillBox = null; stillEls.clear(); } catch (e) {}
    try { if (rendererRef && !rendererRef.destroyed) rendererRef.destroy(); } catch (e) {}
    try { readyEl.dataset.disposed = String(why || 'disposed'); } catch (e) {}
    if (window.__composer && window.__composer.__instance === instanceId) window.__composer = null;
  };
  const instanceId = HOST.mounts;
  HOST.dispose = disposeThis;
  listen(window, 'error', e => { errors.push('error: ' + (e.message || e.error)); });
  listen(window, 'unhandledrejection', e => { errors.push('rejection: ' + ((e.reason && e.reason.message) || e.reason)); reportBootFailure(e.reason || e); });
  bootTimer = setTimeout(() => { if (disposed) return; if (readyEl.dataset.ready !== '1') reportBootFailure(new Error('composer boot timed out after 20 s' + (errors.length ? ' (' + errors.join('; ') + ')' : ''))); }, 20000);
  const P = { artW: 1280, artH: 900, panelW: 280, stripH: 40, handle: 8, hit: 12, rotIn: 6, rotOut: 24, layoutW: 390 };
  const T = { ink: [0x24, 0x23, 0x2B], muted: [0x4D, 0x4C, 0x57], line: [0xDC, 0xDC, 0xE3], page: [255, 255, 255], desk: [0xF3, 0xF3, 0xF5], wash: [0xEC, 0xEA, 0xF3], accent: [0x7D, 0x74, 0xA8] };
  const LAYERS = [['budget', 'Calendar'], ['budget_board', 'Board'], ['reqs', 'Plan'], ['resources', 'Resources'], ['board_expense', 'Expense board'], ['board_income', 'Income board'], ['board_debt', 'Debt board'], ['board_asset', 'Asset board']];

  async function get(u, kind) { const href = blobOr(new URL(u, packBase).href); const r = await fetch(href, { cache: 'no-store' }); if (!r.ok) throw new Error(u + ': HTTP ' + r.status); return kind === 'text' ? r.text() : new Uint8Array(await r.arrayBuffer()); }
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const run = (code, name) => { const s = document.createElement('script'); s.textContent = code + '\n//# sourceURL=' + name; document.body.appendChild(s); };

  /* ---- boot: renderer from SRC, everything else from the lean (as exp7-jrender testpage/shared.js) ---- */
  const FILES = { 'jrender.js': 'jrender', 'jrender-images.js': 'jrender-images', 'jrender.wasm': 'jr-wasm', 'fonts/jr-font.jrf': 'jr-font', 'fonts/jr-font-bold.jrf': 'jr-font-bold', 'fonts/jr-font-ss3.jrf': 'jr-font-ss3', 'fonts/jr-font-ss3-semibold.jrf': 'jr-font-ss3-semibold' };
  if (!REMOUNT) {
  const mine = {}; await Promise.all(Object.keys(FILES).map(async p => { mine[FILES[p]] = await get(SRC + p, 'bin'); }));
  for (const p of Object.keys(FILES)) { if (/\.js$/.test(p)) continue; const t = document.createElement('script'); t.type = 'text/plain'; t.id = FILES[p]; t.textContent = b64(mine[FILES[p]]); document.head.appendChild(t); }
  const lean = new DOMParser().parseFromString(await get(LEAN, 'text'), 'text/html'), dec = new TextDecoder();
  for (const s of lean.querySelectorAll('script[data-exp7-shared]')) { const key = s.getAttribute('data-exp7-shared'), type = s.getAttribute('type');
    if (/^jr-(?:wasm|font)/.test(key)) continue;
    if (type && !/^(?:(?:text|application)\/(?:java|ecma)script)?$/i.test(type.trim())) { const t = document.createElement('script'); for (const a of s.attributes) t.setAttribute(a.name, a.value); t.textContent = s.textContent; document.head.appendChild(t); continue; }
    run(key === 'jrender' || key === 'jrender-images' ? dec.decode(mine[key]) : s.textContent, key + '.js'); }
  }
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
  const r = await JR.Renderer.init({ canvas, core, clear: [0xF3 / 255, 0xF3 / 255, 0xF5 / 255, 1], readback: true }); rendererRef = r;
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
      p.append(parent, (q) => { if (o.multiline) q.node(id).textBox(o.x + pad, o.y + pad + asc, size, color, font, v, maxw, { maxLines: Math.max(1, Math.floor(ih / lh)), ellipsis: true }); else q.node(id).text(x, y, size, color, font, v, { maxw: maxw, ellipsis: true }); });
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
    if (L.art) { L.pivot = CL.vec.mul(CL.vec.add(L.q[0], L.q[2]), 0.5); pose(L); return L; } /* vector art: the transform is the group matrix, nothing to re-flow */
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
  function pose(L) { L.scene.setGroupMatrix(0, H_of(L)); if (L.art && L.scene2) L.scene2.setGroupMatrix(0, H_of(L));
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
      let nw = 80; try { const m = core.measure(FONT, 13, L.name); if (typeof m === 'number' && m > 0) nw = Math.min(m, 120); } catch (e) {}
      d.node(103 + i * 4).text(76, y + 21, 13, col(L.visible ? T.ink : T.muted), FONT, L.name, { maxw: 120, ellipsis: true });
      const ver = (typeof versionOf === 'function') ? versionOf(L.comp) : 0; if (ver > 0) d.node(400 + i).text(76 + nw + 6, y + 21, 11, col(T.muted), FONT, 'v' + ver);
      /* prompt button: opens the layer's prompt window; shows how many prompts are in its chain */
      const act = prompts.open && prompts.viewId === L.comp, cnt = entryCount(L.comp), bx = P.panelW - 38, by = y + 7;
      const nb = d.node(300 + i, JR.NF.HIT).rrect(bx, by, 26, 18, 4, act ? col(T.wash) : col(T.page)).border(bx, by, 26, 18, 4, 1, col(act ? T.accent : T.muted));
      if (cnt > 0) nb.text(bx + 13 - 3.4 * String(cnt).length, by + 13, 11, col(T.ink), FONTB, String(cnt)); else [7, 12, 17].forEach(dx => nb.rrect(bx + dx - 1, by + 8, 3, 3, 1.5, col(T.muted)));
      nb.hit(bx - 4, y + 3, 34, 26); });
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
    if (!L.art && wantW != null && wantW > 0) {
      L.lay = layoutOf(L, wantW);
      loadLayerDL(L);
    }
    if (c.w != null) { L.w = c.w; L.h = c.h; L.originX = c.originX; L.originY = c.originY; }
    else CL.applySourceRect(L, L.lay);
    if (c.boundsW != null) L.boundsW = c.boundsW;
    if (c.fitK != null) L.fitK = c.fitK;
    if (!L.art) attachFields(L);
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
  let inkMeasuring = false;
  function relayout() { const winOpen = prompts.open && !inkMeasuring; r.layout([{ scene: strip, x: 0, y: 0, w: P.artW, h: P.stripH }]
    .concat(layers.filter(L => L.visible).reduce((acc, L) => { acc.push({ scene: L.scene, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }); if (L.art && L.scene2) acc.push({ scene: L.scene2, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }); return acc; }, []))
    .concat(testMarks ? [{ scene: testMarks, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }] : [])
    .concat([{ scene: giz, x: 0, y: P.stripH, w: P.artW, h: P.artH, hit: 'fallthrough' }]).concat(winOpen ? [{ scene: pwBack, x: PW.x, y: PW.y, w: PW.w, h: PW.h }, { scene: pwField, x: PW.x + PWF.x, y: PW.y + PWF.y, w: PWF.w, h: PWF.h }].concat(prompts.noteSlot ? [{ scene: pwNote, x: PW.x + prompts.noteSlot.x, y: PW.y + prompts.noteSlot.y, w: PWN.w, h: PWN.h }] : []) : []).concat([{ scene: panel, x: P.artW, y: 0, w: P.panelW, h: CH }])); }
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
    showGizmo = false; inkMeasuring = true;
    try { hideTestMarks(); } catch (e) {}
    drawGizmo(); /* reload giz as empty so leftover handles cannot pollute ink */
    pose(L);
    relayout();
    await readFrame();
    const ink = await measureArtboardInk();
    layers.forEach((x, i) => { x.visible = vis[i]; });
    showGizmo = g; inkMeasuring = false;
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
  /* Measure one layer's painted pixels on the GPU and hug its source rect and quad to them. */
  async function fitLayerInk(L) {
    const ink = await measureLocalInk(L);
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
    return ink;
  }
  async function fitAllInksAndPlace() {
    const inks = [];
    for (const L of layers) {
      const ink = await fitLayerInk(L);
      inks.push({ view: L.comp, name: L.name, ink });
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
  function commit() { const L = layers[sel]; if (!L) return; L.committed = snapshotPose(L); const s = L.scene.groupScale(0); L.retess = L.scene.retessGroup(0); L.retessScale = s; if (L.art && L.scene2) { try { L.retess2 = L.scene2.retessGroup(0); } catch (e) { errors.push('retess art: ' + (e.message || e)); } } redraw(); }
  function cancel() { const L = layers[sel]; if (!L) return; applySnapshot(L, L.committed || L.start); redraw(); }
  layers.forEach(L => { L.start = snapshotPose(L); L.committed = L.start; attachFields(L); });

  /* ---- layer prompts: a prompt button on every Layers row opens a window with a prompt box and that view's
   *      context chain (newest first). Submitting starts the FULL art workflow for the view with Matthew's real
   *      gate clicks. The store (exp7-view-store/1) is kept in localStorage and on the loopback bridge. ---- */
  const PW = { x: 700, y: 52, w: 560, h: 876 }, PWF = { x: 16, y: 94, w: 528, h: 112 }, PWL = { y: 318, h: 876 - 318 - 36 };
  const PWN = { w: 484, h: 38 };  /* the note field inside a pending gate of the chain */
  const pwBack = r.createScene(PW.w, PW.h), pwField = r.createScene(PWF.w, PWF.h), pwNote = r.createScene(PWN.w, PWN.h);
  /* The live store is 'main'. A proof or test load (?proof=1 or ?resultToken) with no ?pstore gets its own throwaway name, never 'main', so a test can not write into the user's saved prompts. */
  const STORE_NAME = String(qget('pstore') || ((qget('proof') === '1' || qget('resultToken')) ? 'proof-unnamed-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36) : 'main')).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40) || 'proof-unnamed';
  const storeKeyOf = (name) => 'exp7.view-store/1:' + name;
  const BRIDGE_HTTP = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(packBase);
  const nowIso = () => new Date().toISOString();
  const prompts = {
    open: false, viewId: null, scroll: 0, msg: '', expanded: {}, drafts: {}, tf: null, hits: {}, contentH: 0, timer: null, busy: false, ticks: 0,
    gateOpen: {}, scriptOpen: {}, gateNotes: {}, gtf: null, noteSlot: null, noteRects: [], noteActive: null, stills: [], gateMsg: '', gateMsgBad: false, name: STORE_NAME, key: storeKeyOf(STORE_NAME), useBridge: BRIDGE_HTTP, bridge: { ok: null, at: null, error: null }, host: null,
    store: CL.viewStoreLoad((function () { try { return window.localStorage; } catch (e) { return null; } })(), storeKeyOf(STORE_NAME)) || CL.viewStoreEmpty(nowIso())
  };
  const lsOf = () => { try { return window.localStorage || null; } catch (e) { return null; } };
  function bridgeURL(name, extra) { return new URL('/view-store', packBase).href + '?name=' + encodeURIComponent(name) + (extra || ''); }
  async function bridgeGet() {
    if (!prompts.useBridge) return null;
    try {
      const rsp = await fetch(bridgeURL(prompts.name), { cache: 'no-store' }); if (!rsp.ok) throw new Error('HTTP ' + rsp.status);
      const j = await rsp.json(); prompts.bridge = { ok: true, at: nowIso(), error: null };
      return j && j.store ? CL.viewStoreParse(j.store) : null;
    } catch (e) { prompts.bridge = { ok: false, at: nowIso(), error: String((e && e.message) || e) }; return null; }
  }
  async function bridgePut() {
    if (disposed) return false;
    if (!prompts.useBridge) return false;
    try {
      const rsp = await fetch(bridgeURL(prompts.name), { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: CL.viewStoreSerialize(prompts.store) });
      if (!rsp.ok) throw new Error('HTTP ' + rsp.status);
      prompts.bridge = { ok: true, at: nowIso(), error: null }; return true;
    } catch (e) { prompts.bridge = { ok: false, at: nowIso(), error: String((e && e.message) || e) }; return false; }
  }
  let putTimer = null;
  function persist(now) {
    if (disposed) return;
    const ls = lsOf(); prompts.local = ls ? CL.viewStoreSave(ls, prompts.key, prompts.store) : { ok: false, error: 'no localStorage' };
    if (prompts.useBridge) { if (putTimer) clearTimeout(putTimer); putTimer = setTimeout(() => { putTimer = null; bridgePut().then(() => { if (prompts.open) drawPromptWindow(); }); }, 400); }
    drawPanel(); if (prompts.open) drawPromptWindow();
  }
  async function syncFromBridge() {
    const remote = await bridgeGet(); if (!remote) return false;
    const merged = CL.viewStoreMerge(prompts.store, remote); prompts.store = merged;
    await purgeOnce(); return true;
  }
  /* One-shot cleanup list shipped beside the pack (purge.json, exp7-view-purge/1): each item names a view, an entry id and the exact prompt text,
     and removes that entry only when it is cancelled or failed (CL.viewStoreRemoveEntry), leaving a tombstone so no older copy brings it back.
     The pack ships it with an empty list (so there is no 404 in the console); a missing file is still harmless. */
  let purgeDone = false;
  async function purgeOnce() {
    if (purgeDone || !prompts.useBridge) return; purgeDone = true;
    try {
      const rsp = await fetch(new URL('purge.json', packBase).href, { cache: 'no-store' }); if (!rsp.ok) return;
      const j = await rsp.json(); if (!j || j.format !== 'exp7-view-purge/1' || !Array.isArray(j.items)) return;
      let n = 0; j.items.forEach((it) => { const r = CL.viewStoreRemoveEntry(prompts.store, String(it.view), String(it.entry), nowIso(), it.prompt == null ? null : String(it.prompt)); if (r.ok) n++; });
      if (n) persist(true);
    } catch (e) { /* no list, or not readable: nothing to remove */ }
  }
  const entryCount = (comp) => { const v = prompts.store.views[comp]; return v ? v.entries.length : 0; };
  const versionOf = (comp) => CL.viewCurrentN(prompts.store.views[comp]);
  const viewName = (comp) => { const L = layers.find(x => x.comp === comp); return L ? L.name : comp; };
  const rowH = (row) => row.h != null ? row.h : (row.size || 13) + (row.k === 'gap' ? 0 : 4);
  const TONE = { ink: T.ink, muted: T.muted, ok: [0x2F, 0x6B, 0x4F], warn: [0x8C, 0x36, 0x00] };
  function wrapWith(size) { return (text, width) => { try { return core.wrap(FONT, size, String(text), width).lines.map(l => l.text); } catch (e) { return String(text).split('\n'); } }; }
  const isOpen = (id) => { if (prompts.expanded[id] !== undefined) return !!prompts.expanded[id]; if (id === '(agent)') return true; const v = prompts.store.views[prompts.viewId]; return !!(v && v.entries[0] && v.entries[0].id === id); };
  function promptRows() {
    const v = prompts.store.views[prompts.viewId] || { entries: [], versions: [] };
    return CL.historyRows(v, { width: PW.w - 32, wrap: (t, w, s) => wrapWith(s || 13)(t, w), expanded: isOpen, live: liveGates(),
      gateOpen: (eid, g) => prompts.gateOpen[eid + '|' + CL.gateKey(g)], scriptOpen: (eid, g, path) => !!prompts.scriptOpen[eid + '|' + CL.gateKey(g) + '|' + path] });
  }
  /* The page's live gates (the page owns them; the composer only shows them and relays Matthew's click). */
  function liveGates() {
    const h = hostOf(); if (!h.gateInfo) return null;
    try { const gi = h.gateInfo(); if (!gi || !gi.gates) return null; return { briefId: gi.briefId || null, gates: gi.gates, stageNames: gi.stageNames || {}, stillOk: (n) => !!(gi.imgs && gi.imgs[n]) }; } catch (e) { return null; }
  }
  const gateSig = () => { try { const gi = hostOf().gateInfo && hostOf().gateInfo(); return gi ? JSON.stringify(Object.keys(gi.gates || {}).map((k) => { const g = gi.gates[k]; return [g.stage, g.seq, g.state, g.note || '', Object.keys(gi.imgs || {}).length]; })) : ''; } catch (e) { return ''; } };
  function activeRun() { return CL.viewStoreActive(prompts.store); }
  function drawPromptWindow() {
    const d = new JR.DL(), v = prompts.store.views[prompts.viewId], name = viewName(prompts.viewId), act = activeRun();
    prompts.hits = {}; prompts.rects = {};
    d.node(1, JR.NF.HIT).rect(0, 0, PW.w, PW.h, col(T.page)).border(0, 0, PW.w, PW.h, 6, 1, col(T.line)).hit(0, 0, PW.w, PW.h);
    d.node(2).text(16, 29, 15, col(T.ink), FONTB, 'Prompt: ' + name).text(PW.w - 120, 29, 12, col(T.muted), FONT, 'view v' + versionOf(prompts.viewId), { maxw: 80 });
    d.node(3, JR.NF.HIT).stroke([['M', PW.w - 32, 15], ['L', PW.w - 18, 29]], col(T.muted), { width: 1.5, cap: 'round' }).stroke([['M', PW.w - 18, 15], ['L', PW.w - 32, 29]], col(T.muted), { width: 1.5, cap: 'round' }).hit(PW.w - 40, 8, 30, 30);
    prompts.hits[3] = { type: 'close' };
    d.node(4).rect(0, 43, PW.w, 1, col(T.line));
    d.node(5).text(16, 63, 12, col(T.muted), FONT, 'The prompt is the text context used to make this view.', { maxw: PW.w - 32 }).text(16, 79, 12, col(T.muted), FONT, 'Running it does the full workflow, stages 0 to 11. Every gate waits for your click.', { maxw: PW.w - 32 });
    const mine = act && act.viewId === prompts.viewId, busy = !!act;
    d.node(7, JR.NF.HIT).rrect(16, 218, 176, 34, 6, busy ? col(T.wash) : col(T.accent)).text(16 + 18, 218 + 22, 13, busy ? col(T.muted) : col([255, 255, 255]), FONTB, busy ? 'Run in progress' : 'Run full workflow').hit(16, 218, 176, 34);
    prompts.hits[7] = { type: 'submit' };
    if (mine) { d.node(8, JR.NF.HIT).border(204, 218, 104, 34, 6, 1, col(T.muted)).text(204 + 18, 218 + 22, 13, col(T.ink), FONT, 'Cancel run').hit(204, 218, 104, 34); prompts.hits[8] = { type: 'cancel', entry: act.entry.id }; }
    const status = prompts.msg || (act ? ('#' + act.entry.seq + ' on ' + viewName(act.viewId) + ': ' + CL.runStatusLabel(act.entry.status) + (act.entry.detail ? ' - ' + act.entry.detail : '')) : '');
    if (status) d.node(9).text(16, 276, 12, col(prompts.msgBad ? TONE.warn : T.muted), FONT, status, { maxw: PW.w - 32, ellipsis: true });
    d.node(10).text(16, 304, 13, col(T.ink), FONTB, 'Context chain, newest first').text(PW.w - 96, 304, 12, col(T.muted), FONT, (v ? v.entries.length : 0) + ' entries', { maxw: 80 }).rect(0, 310, PW.w, 1, col(T.line));
    const rows = promptRows(); let y = 0, total = 0; rows.forEach(rw => { total += rowH(rw); }); prompts.contentH = total;
    const maxScroll = Math.max(0, total - PWL.h); prompts.scroll = Math.max(0, Math.min(maxScroll, prompts.scroll));
    let drawn = 0, prevEntry = null, noteSlot = null; const stills = [], noteRects = [];
    { let yy = 0; const vis = []; rows.forEach((rw) => { const hh = rowH(rw), tt = yy - prompts.scroll; yy += hh; if (rw.k === 'gate-note' && !(tt < 0 || tt + hh > PWL.h)) vis.push(rw.entry + '|' + CL.gateKey(rw.gate)); });
      prompts.noteActiveNow = vis.indexOf(prompts.noteActive) >= 0 ? prompts.noteActive : (vis[0] || null); }
    rows.forEach((rw, i) => {
      const h = rowH(rw), top = y - prompts.scroll; y += h;
      if (top < 0 || top + h > PWL.h || rw.k === 'gap') return;
      const base = PWL.y + top, id = 100 + i; if (rw.hit) prompts.rects[id] = { x: 0, y: base, w: PW.w, h }; const x0 = 36 + (rw.indent || 0) * 14, c = col(TONE[rw.tone] || T.ink);
      d.node(5000 + i).rect(23, base, 1, h, col(T.line));
      if (rw.k === 'head') { d.node(6000 + i).rrect(19, base + 3, 9, 9, 4.5, c);
        d.node(id, JR.NF.HIT).text(36, base + 13, 13, c, FONTB, rw.text, { maxw: PW.w - 36 - 44, ellipsis: true }).stroke(isOpen(rw.entry) ? [['M', PW.w - 34, base + 11], ['L', PW.w - 28, base + 5], ['L', PW.w - 22, base + 11]] : [['M', PW.w - 34, base + 5], ['L', PW.w - 28, base + 11], ['L', PW.w - 22, base + 5]], col(T.muted), { width: 1.5, cap: 'round', join: 'round' }).hit(24, base, PW.w - 30, h);
        prompts.hits[id] = rw.hit; }
      else if (rw.k === 'result' || rw.k === 'version') { d.node(id, JR.NF.HIT).text(x0, base + 13, 13, c, FONTB, rw.text, { maxw: PW.w - x0 - 16, ellipsis: true }).rect(x0, base + 15, Math.min(PW.w - x0 - 16, 8 * rw.text.length), 1, c).hit(x0, base, PW.w - x0 - 8, h); prompts.hits[id] = rw.hit; }
      else if (rw.k === 'gate' && rw.hit) { d.node(id, JR.NF.HIT).text(x0, base + 13, 12, c, FONTB, (rw.lines || [rw.text])[0], { maxw: PW.w - x0 - 40, ellipsis: true }).stroke(rw.gateOpen ? [['M', PW.w - 34, base + 10], ['L', PW.w - 28, base + 4], ['L', PW.w - 22, base + 10]] : [['M', PW.w - 34, base + 4], ['L', PW.w - 28, base + 10], ['L', PW.w - 22, base + 4]], col(T.muted), { width: 1.5, cap: 'round', join: 'round' }).hit(x0 - 6, base, PW.w - x0 - 6, h);
        (rw.lines || []).slice(1).forEach((ln, j) => { d.node(id + 30000 + j).text(x0, base + 13 + (j + 1) * 14, 12, c, FONTB, ln, { maxw: PW.w - x0 - 40, ellipsis: true }); });
        prompts.hits[id] = rw.hit; prompts.rects[id] = { x: 0, y: base, w: PW.w, h }; }
      else if (rw.k === 'gate-script' && rw.hit) { d.node(id, JR.NF.HIT).text(x0, base + 13, 12, c, FONT, rw.text, { maxw: PW.w - x0 - 16, ellipsis: true }).rect(x0, base + 15, 36, 1, c).hit(x0, base, PW.w - x0 - 8, h); prompts.hits[id] = rw.hit; prompts.rects[id] = { x: 0, y: base, w: PW.w, h }; }
      else if (rw.k === 'gate-stills') {
        CL.gateStillRects(rw.stills.length, PW.w - 32).forEach((q, j) => { const st = rw.stills[j], sx = x0 + q.x, sy = base + q.y;
          d.node(id * 10 + j).rect(sx, sy, q.w, q.h, col(T.wash)).border(sx, sy, q.w, q.h, 3, 1, col(T.line)).text(sx + 6, sy + 16, 11, col(T.muted), FONT, st.name, { maxw: q.w - 12, ellipsis: true });
          if (st.ok) stills.push({ name: st.name, gate: rw.gate, entry: rw.entry, x: sx, y: PWL.y + top + q.y, w: q.w, h: q.h }); }); }
      else if (rw.k === 'gate-note') {
        const nk = rw.entry + '|' + CL.gateKey(rw.gate), act = nk === prompts.noteActiveNow, typed = String(prompts.gateNotes[nk] || '');
        d.node(id).text(x0, base + 12, 12, col(T.muted), FONT, rw.text, { maxw: PW.w - x0 - 16, ellipsis: true }).border(x0 - 1, base + 19, PWN.w + 2, PWN.h + 2, 4, 1, col(act ? T.muted : T.line));
        if (!act) d.node(id + 40000).text(x0 + 8, base + 20 + 22, 13, col(typed ? T.ink : T.muted), FONT, typed || 'Click to write a note for this gate', { maxw: PWN.w - 16, ellipsis: true });
        noteRects.push({ key: nk, x: x0, y: PWL.y + top + 20, w: PWN.w, h: PWN.h }); if (act) noteSlot = { x: x0, y: PWL.y + top + 20, key: nk }; }
      else if (rw.k === 'gate-btns') {
        (rw.buttons || []).forEach((b, j) => { const bx = x0 + j * 164, bid = 20000 + i * 2 + j, prime = j === 0;
          d.node(bid, JR.NF.HIT).rrect(bx, base + 6, 152, 32, 6, prime ? col(T.accent) : col(T.page)).border(bx, base + 6, 152, 32, 6, 1, prime ? col(T.accent) : col(T.muted)).text(bx + 16, base + 27, 13, prime ? col([255, 255, 255]) : col(T.ink), FONTB, b.label, { maxw: 124, ellipsis: true }).hit(bx, base + 6, 152, 32);
          prompts.hits[bid] = b.hit; prompts.rects[bid] = { x: bx, y: base + 6, w: 152, h: 32 }; }); }
      else d.node(id).text(x0, base + (rw.size || 13) , rw.size || 13, c, rw.bold ? FONTB : FONT, rw.text, { maxw: PW.w - x0 - 12, ellipsis: true });
      drawn++;
    });
    if (!rows.length) d.node(90).text(36, PWL.y + 18, 13, col(T.muted), FONT, 'No prompts yet. The first one you run becomes the start of this view\'s chain.', { maxw: PW.w - 52 });
    if (total > PWL.h) { const th = Math.max(24, PWL.h * PWL.h / total), ty = PWL.y + (PWL.h - th) * (prompts.scroll / maxScroll); d.node(91).rrect(PW.w - 6, ty, 3, th, 1.5, col(T.line)); }
    const store = prompts.local && prompts.local.ok ? 'this page' : 'no page storage';
    const br = prompts.useBridge ? (prompts.bridge.ok === true ? ' and the bridge (' + CL.fmtCT(prompts.bridge.at) + ')' : prompts.bridge.ok === false ? ', bridge failed: ' + prompts.bridge.error : ', bridge not synced yet') : '';
    d.node(92).rect(0, PW.h - 30, PW.w, 1, col(T.line)).text(16, PW.h - 11, 11, col(prompts.bridge.ok === false || (prompts.local && !prompts.local.ok) ? TONE.warn : T.muted), FONT, 'Saved to ' + store + br + '. Loopback only.', { maxw: PW.w - 32, ellipsis: true });
    pwBack.load(d);
    prompts.drawn = drawn; prompts.stills = stills;
    const prevKey = prompts.noteSlot && prompts.noteSlot.key, prevY = prompts.noteSlot && prompts.noteSlot.y;
    prompts.noteRects = noteRects; prompts.noteRect = noteSlot ? { x: noteSlot.x, y: noteSlot.y, w: PWN.w, h: PWN.h } : null;
    prompts.noteSlot = noteSlot;
    if (noteSlot) { const g = ensureGateField(); if (g && prevKey !== noteSlot.key) { g.value = prompts.gateNotes[noteSlot.key] || ''; } }
    else if (prompts.gtf && prompts.gtf.focused) { try { prompts.gtf.blur(); } catch (e) {} }
    if ((prevKey || null) !== (noteSlot ? noteSlot.key : null) || prevY !== (noteSlot ? noteSlot.y : undefined)) relayout();
    syncStills();
  }
  let stillBox = null; const stillEls = new Map();
  /* The gate stills are ordinary images laid over the canvas inside the list area (JRender has no bitmap op), clipped to the list, never taking pointer events. */
  function syncStills() {
    const gi = (() => { try { const h = hostOf(); return h.gateInfo ? h.gateInfo() : null; } catch (e) { return null; } })(), imgs = (gi && gi.imgs) || {};
    const want = prompts.open && !disposed ? prompts.stills : [];
    if (!want.length) { if (stillBox) { stillBox.style.display = 'none'; } return; }
    if (!stillBox) { stillBox = document.createElement('div'); stillBox.setAttribute('data-gate-stills', '1'); stillBox.setAttribute('aria-label', 'Gate stills'); stillBox.style.cssText = 'position:absolute;left:0;top:0;overflow:hidden;pointer-events:none;'; (canvas.parentNode || document.body).appendChild(stillBox); }
    stillBox.style.display = 'block'; stillBox.style.left = '0px'; stillBox.style.top = '0px';
    const rc = canvas.getBoundingClientRect(), b0 = stillBox.getBoundingClientRect(), kx = CW > 0 ? rc.width / CW : 1, ky = CH > 0 ? rc.height / CH : 1;
    stillBox.style.left = (rc.left - b0.left + PW.x * kx) + 'px'; stillBox.style.top = (rc.top - b0.top + (PW.y + PWL.y) * ky) + 'px'; stillBox.style.width = (PW.w * kx) + 'px'; stillBox.style.height = (PWL.h * ky) + 'px';
    const used = new Set();
    want.forEach((st) => { const k = st.entry + '|' + CL.gateKey(st.gate) + '|' + st.name, src = imgs[st.name]; if (!src) return; used.add(k);
      let el = stillEls.get(k); if (!el) { el = document.createElement('img'); el.alt = st.name; el.title = st.name; el.setAttribute('data-gate-still', st.name); el.style.cssText = 'position:absolute;object-fit:contain;background:#fff;pointer-events:none;'; stillEls.set(k, el); stillBox.appendChild(el); }
      if (el.getAttribute('src') !== src) el.src = src; if (el.parentNode !== stillBox) stillBox.appendChild(el);
      el.style.display = 'block'; el.style.left = ((st.x + 1) * kx) + 'px'; el.style.top = ((st.y - PWL.y + 1) * ky) + 'px'; el.style.width = ((st.w - 2) * kx) + 'px'; el.style.height = ((st.h - 2) * ky) + 'px'; });
    stillEls.forEach((el, k) => { if (!used.has(k)) el.style.display = 'none'; });
  }
  function ensureGateField() {
    if (prompts.gtf) return prompts.gtf;
    const style = composerFieldStyle(layers[0]); style.size = 13; style.font = FONT;
    prompts.gtf = r.textField(pwNote, Object.assign({ id: 7002, x: 0, y: 0, w: PWN.w, h: PWN.h, multiline: true, maxLength: 400, label: 'Gate note', placeholder: 'What should change? (needed for Request changes)',
      oninput: (val) => { if (prompts.noteSlot) prompts.gateNotes[prompts.noteSlot.key] = val; } }, style));
    hookFieldPaint(prompts.gtf);
    return prompts.gtf;
  }
  function ensureField() {
    if (prompts.tf) return prompts.tf;
    const style = composerFieldStyle(layers[0]); style.size = 14; style.font = FONT;
    prompts.tf = r.textField(pwField, Object.assign({ id: 7001, x: 0, y: 0, w: PWF.w, h: PWF.h, multiline: true, maxLength: 1200, label: 'Layer prompt', placeholder: 'What should this view be? For example: calmer add form, one row per unit.',
      oninput: (val) => { if (prompts.viewId) prompts.drafts[prompts.viewId] = val; prompts.msg = ''; } }, style));
    return prompts.tf;
  }
  function openPrompt(comp) {
    const L = layers.find(x => x.comp === comp); if (!L) return false;
    prompts.viewId = comp; prompts.open = true; prompts.scroll = 0; prompts.msg = ''; prompts.msgBad = false;
    const tf = ensureField(); if (tf) { tf.value = prompts.drafts[comp] || ''; hookFieldPaint(tf); }
    sel = layers.indexOf(L); drawPanel(); drawPromptWindow(); redraw(); return true;
  }
  function closePrompt() { if (prompts.tf) { try { prompts.tf.blur(); } catch (e) {} } if (prompts.gtf) { try { prompts.gtf.blur(); } catch (e) {} } prompts.open = false; prompts.noteSlot = null; prompts.noteRect = null; prompts.noteRects = []; prompts.stills = []; syncStills(); drawPanel(); redraw(); }
  function promptButtons() {
    return layers.map((L, i) => { const k = layers.length - 1 - i; return { i, comp: L.comp, name: L.name, node: 300 + i, count: entryCount(L.comp), rect: [P.artW + 1 + P.panelW - 39, 40 + k * 32 + 7, 26, 18] }; });
  }
  /* ---- the host: the page's own tools (pipeline.*, brief.*) and its What to make field. Tests can swap it. ---- */
  function defaultHost() {
    const ok = () => !!(window.exp7 && window.exp7.modelContext && typeof window.exp7.modelContext.executeTool === 'function');
    return {
      label: 'page', available: ok,
      exec: (name, args) => { if (!ok()) return Promise.reject(new Error('the workflow page tools are not here (standalone composer)')); return window.exp7.modelContext.executeTool(name, args || {}); },
      gates: () => { try { return (window.exp7.pipelineState && window.exp7.pipelineState().gates) || {}; } catch (e) { return {}; } },
      /* everything the chain needs to show gates: the page's live gates, the active spec's brief, stage names, and the loaded reference stills */
      gateInfo: () => { try { const PLs = window.exp7.pipelineState(); const names = {}; (PLs.stageNames || []).forEach((n, i) => { names[i] = n; }); return { briefId: PLs.spec && PLs.spec.briefId || null, gates: PLs.gates || {}, imgs: PLs.refImgs || {}, stageNames: names }; } catch (e) { return null; } },
      decideGate: (stage, seq, state, note, ev) => { if (typeof window.exp7.decideGate !== 'function') return { ok: false, error: 'this page has no decideGate' }; return window.exp7.decideGate(stage, seq, state, note, ev); },
      onGates: (fn) => { try { if (typeof window.exp7.onGates === 'function') return window.exp7.onGates(fn); } catch (e) {} return () => {}; },
      /* the finished stage 8 view store (views.json as the page loaded it), for this brief; the page keeps it in its pipeline state */
      artStore: async (briefId) => {
        const PLs = ok() && typeof window.exp7.pipelineState === 'function' ? window.exp7.pipelineState() : null;
        if (!PLs) throw new Error('the workflow page has no pipeline state here (standalone composer)');
        const v = PLs.view; if (!v || !v.store) throw new Error('the page has no stage 8 view in this page session (run stage 8 again here)');
        if (briefId && v.store.briefId !== briefId) throw new Error('the page\'s stage 8 view is for brief ' + v.store.briefId + ', not ' + briefId);
        return JSON.parse(JSON.stringify(v.store));
      },
      makeBrief: async (text) => {
        const ta = document.getElementById('briefText'), btn = document.getElementById('btnMake');
        if (!ta || !btn || !ok()) throw new Error('the workflow page has no What to make field here');
        const prev = ta.value; ta.value = text; try { btn.click(); } finally { ta.value = prev; }
        const b = await window.exp7.modelContext.executeTool('brief.get', {});
        if (!b || !b.brief || b.brief.text !== text.trim()) throw new Error('the page did not record the brief (Make refused it)');
        return { id: b.brief.id, time: b.brief.time, text: b.brief.text };
      }
    };
  }
  const hostOf = () => prompts.host || defaultHost();
  function patchEntry(id, patch, log) {
    const now = nowIso(), f = CL.viewStoreFind(prompts.store, id); if (!f) return null;
    if (log) CL.entryLog(f.entry, now, log);
    CL.viewStoreUpdateEntry(prompts.store, id, patch, now); persist(now); return f.entry;
  }
  function startTicker() { if (prompts.timer || prompts.noTimer) return; prompts.timer = setInterval(() => { tickPrompts(); }, 2000); }
  function stopTicker() { if (prompts.timer) { clearInterval(prompts.timer); prompts.timer = null; } }
  async function submitPrompt(text, comp) {
    comp = comp || prompts.viewId; const L = layers.find(x => x.comp === comp); const prompt = String(text == null ? (prompts.tf ? prompts.tf.value : '') : text).trim();
    const fail = (m) => { prompts.msg = m; prompts.msgBad = true; if (prompts.open) drawPromptWindow(); return null; };
    if (!L) return fail('No such layer: ' + comp);
    if (!prompt) return fail('Type the prompt first: what should ' + L.name + ' be?');
    const act = activeRun(); if (act) return fail('A run is still going on ' + viewName(act.viewId) + ' (#' + act.entry.seq + '). Cancel it or wait for it to finish.');
    const now = nowIso(), entry = CL.viewStoreAddEntry(prompts.store, comp, L.name, prompt, now);
    CL.entryLog(entry, now, 'submitted'); prompts.msg = 'Submitted as #' + entry.seq + '.'; prompts.msgBad = false; prompts.drafts[comp] = ''; if (prompts.tf && prompts.viewId === comp) prompts.tf.value = '';
    CL.recordInteraction(interactions, { type: 'prompt-submit', view: comp, entry: entry.id, source: 'pointer-or-proof' });
    persist(now);
    await tickPrompts(entry.id); startTicker();
    return CL.viewStoreFind(prompts.store, entry.id).entry;
  }
  /* One step of the workflow for the run in flight. Never approves a gate: the plan only runs a gated stage when its
     gate was opened for this run and Matthew's click set it to approved (CL.runnerPlan). */
  async function tickPrompts(onlyId) {
    if (disposed || prompts.busy) return false; if (prompts.open) { const gs = gateSig(); if (gs !== prompts.gsig) { prompts.gsig = gs; drawPromptWindow(); } } prompts.busy = true; prompts.ticks++;
    try {
      if (prompts.useBridge && (prompts.ticks % 3 === 1)) { const was = CL.viewStoreSerialize(prompts.store); if (await syncFromBridge() && CL.viewStoreSerialize(prompts.store) !== was) persist(nowIso()); }
      const act = activeRun(); if (!act) { stopTicker(); return false; }
      const e = act.entry, host = hostOf(), id = e.id;
      if (!e.brief || !e.brief.id) {
        const view = prompts.store.views[act.viewId], text = CL.briefTextFor(view, e);
        try { const b = await host.makeBrief(text); patchEntry(id, { brief: { id: b.id, text: b.text, time: b.time || nowIso() }, status: 'briefed', detail: 'brief ' + b.id + ' recorded through the page\'s Make path' }, 'brief ' + b.id + ' recorded'); }
        catch (err) { patchEntry(id, { status: 'failed', detail: 'brief failed: ' + ((err && err.message) || err) }, 'brief failed: ' + ((err && err.message) || err)); }
        return true;
      }
      let ps; try { ps = await host.exec('pipeline.status', {}); } catch (err) { patchEntry(id, { status: 'failed', detail: 'pipeline.status failed: ' + ((err && err.message) || err) }, 'pipeline.status failed'); return true; }
      const cur = CL.viewStoreFind(prompts.store, id).entry, plan = CL.runnerPlan({ entry: cur, pipeline: ps, gates: host.gates() });
      const patch = CL.runnerPatch(cur, plan, nowIso());
      if (plan.action === 'set-spec') {
        try { const spec = Object.assign({}, cur.specDraft, { briefId: cur.brief.id }); await host.exec('pipeline.set_spec', { spec }); patchEntry(id, { specSetAt: nowIso(), status: 'briefed', detail: 'spec set through pipeline.set_spec' }, 'spec set through pipeline.set_spec'); }
        catch (err) { patchEntry(id, { specSetAt: nowIso(), status: 'failed', detail: 'pipeline.set_spec refused the spec: ' + ((err && err.message) || err) }, 'set_spec failed: ' + ((err && err.message) || err)); }
        return true;
      }
      if (plan.action === 'run') {
        patchEntry(id, Object.assign(patch, { status: 'running', detail: 'running ' + plan.reason }), 'running ' + plan.reason);
        try { const out = await host.exec('pipeline.run_stage', { stage: plan.stage, waitMs: 90000 }); patchEntry(id, { lastRun: { stage: plan.stage, status: out && out.status, at: nowIso() } }, 'stage ' + plan.stage + ' returned ' + (out && out.status)); }
        catch (err) { patchEntry(id, { status: 'failed', stage: plan.stage, detail: 'stage ' + plan.stage + ' failed: ' + ((err && err.message) || err) }, 'stage ' + plan.stage + ' threw: ' + ((err && err.message) || err)); return true; }
        if (plan.stage === 8 && CL.viewStoreFind(prompts.store, id).entry.lastRun.status === 'PASS') await captureArt(id);
        return true;
      }
      patchEntry(id, patch, plan.reason && (plan.action === 'wait-gate' || plan.action === 'failed' || plan.action === 'blocked') ? plan.reason : null);
      if (plan.action === 'done') { await finishRun(id, cur, ps, act.viewId); }
      return true;
    } finally { prompts.busy = false; if (!activeRun()) stopTicker(); }
  }
  function cancelPrompt(entryId) { const f = CL.viewStoreFind(prompts.store, entryId); if (!f || CL.RUN_TERMINAL.indexOf(f.entry.status) >= 0) return false; patchEntry(entryId, { status: 'cancelled', detail: 'cancelled by you' }, 'cancelled by you (no gate was touched)'); return true; }
  /* Matthew's click on Approve / Request changes inside a chain item. The page checks again that it is a real (trusted) click and sends the gate
     message itself; this never approves anything on its own, and a stage then runs only through the runner's ticker once the page shows it approved. */
  function decideGate(h, e) {
    const say = (m, bad) => { prompts.msg = m; prompts.msgBad = !!bad; drawPromptWindow(); return false; };
    const host = hostOf(); if (typeof host.decideGate !== 'function') return say('The workflow page is not here, so this gate cannot be decided from this window.', true);
    const key = h.entry + '|' + h.stage + ':' + h.seq, note = String(prompts.gateNotes[key] || '').trim();
    if (!e || e.isTrusted !== true) { CL.recordInteraction(interactions, { type: 'gate-click-refused', view: prompts.viewId, stage: h.stage, source: 'not-trusted' }); return say('That click was not a real user click, so gate ' + h.stage + ' was left alone.', true); }
    if (h.state === 'changes' && !note) { try { const g = ensureGateField(); g.focus(); } catch (err) {} return say('Request changes needs a note saying what to change.', true); }
    let out; try { out = host.decideGate(h.stage, h.seq, h.state, note, e); } catch (err) { out = { ok: false, error: String((err && err.message) || err) }; }
    CL.recordInteraction(interactions, { type: 'gate-click', view: prompts.viewId, stage: h.stage, seq: h.seq, state: h.state, ok: !!(out && out.ok), source: 'pointer' }); scheduleLiveInbox();
    if (!out || !out.ok) return say('Gate ' + h.stage + ' ' + (h.state === 'approved' ? 'approve' : 'request changes') + ' not sent: ' + ((out && out.error) || 'no answer from the page'), true);
    if (h.state === 'changes') prompts.gateNotes[key] = '';
    prompts.msg = (h.state === 'approved' ? 'Approval for stage ' : 'Changes requested for stage ') + h.stage + ' sent. ' + (h.state === 'approved' ? 'The stage runs here once the page shows it approved.' : ''); prompts.msgBad = false;
    if (activeRun()) startTicker(); setTimeout(() => { if (!disposed) tickPrompts(); }, 900);
    drawPromptWindow(); return true;
  }
  function promptPointer(p, e) {
    if (!prompts.open) return false;
    const lx = p[0] - PW.x, ly = p[1] - PW.y; if (lx < 0 || ly < 0 || lx >= PW.w || ly >= PW.h) return false;
    if (lx >= PWF.x && ly >= PWF.y && lx < PWF.x + PWF.w && ly < PWF.y + PWF.h) {
      const tf = ensureField(); try { tf.focus(); } catch (err) {} if (r) r.keepFocus = true; placeComposerFields(); try { if (tf.place) tf.place(); } catch (err) {}
      CL.recordInteraction(interactions, { type: 'field-focus', view: 'prompt:' + prompts.viewId, tf: 'Layer prompt', source: 'pointer' }); scheduleLiveInbox(); return true;
    }
    const nr = (prompts.noteRects || []).find((q) => lx >= q.x && ly >= q.y && lx < q.x + q.w && ly < q.y + q.h && ly >= PWL.y && ly < PWL.y + PWL.h);
    if (nr) {
      if (prompts.noteSlot && prompts.noteSlot.key !== nr.key) { prompts.noteActive = nr.key; drawPromptWindow(); }
      const g = ensureGateField(); try { if (prompts.tf && prompts.tf.focused) prompts.tf.blur(); } catch (err) {} try { g.focus(); } catch (err) {} if (r) r.keepFocus = true; placeComposerFields(); try { if (g.place) g.place(); } catch (err) {}
      CL.recordInteraction(interactions, { type: 'field-focus', view: 'prompt:' + prompts.viewId, tf: 'Gate note', source: 'pointer' }); scheduleLiveInbox(); return true;
    }
    if (prompts.tf && prompts.tf.focused) { try { prompts.tf.blur(); } catch (err) {} }
    if (prompts.gtf && prompts.gtf.focused) { try { prompts.gtf.blur(); } catch (err) {} }
    const id = pwBack.hit(lx, ly), h = id != null ? prompts.hits[id] : null; if (!h) return true;
    if (h.type === 'close') closePrompt();
    else if (h.type === 'submit') { submitPrompt(null, prompts.viewId); CL.recordInteraction(interactions, { type: 'prompt-submit-click', view: prompts.viewId, source: 'pointer' }); scheduleLiveInbox(); }
    else if (h.type === 'cancel') cancelPrompt(h.entry);
    else if (h.type === 'use') { useVersion(prompts.viewId, h.n); CL.recordInteraction(interactions, { type: 'prompt-use-version', view: prompts.viewId, n: h.n, source: 'pointer' }); scheduleLiveInbox(); }
    else if (h.type === 'toggle') { prompts.expanded[h.entry] = !isOpen(h.entry); drawPromptWindow(); }
    else if (h.type === 'gate-toggle') { prompts.gateOpen[h.entry + '|' + h.stage + ':' + h.seq] = !h.open; drawPromptWindow(); }
    else if (h.type === 'gate-script') { const k = h.entry + '|' + h.stage + ':' + h.seq + '|' + h.path; prompts.scriptOpen[k] = !prompts.scriptOpen[k]; drawPromptWindow(); }
    else if (h.type === 'gate') decideGate(h, e);
    else if (h.type === 'result') { const f = CL.viewStoreFind(prompts.store, h.entry); const L = f && layers.find(x => x.comp === f.viewId); if (L) { sel = layers.indexOf(L); drawPanel(); redraw(); } }
    return true;
  }
  function promptWheel(e) {
    if (!prompts.open) return; const p = pt(e), lx = p[0] - PW.x, ly = p[1] - PW.y;
    if (lx < 0 || ly < PWL.y || lx >= PW.w || ly >= PWL.y + PWL.h) return;
    prompts.scroll += e.deltaY * (e.deltaMode === 1 ? 16 : 1); drawPromptWindow(); e.preventDefault();
  }
  /* A fresh store from page storage (and the bridge), as a reload would build it. */
  async function reloadPromptStore() {
    prompts.store = CL.viewStoreLoad(lsOf(), prompts.key) || CL.viewStoreEmpty(nowIso());
    await syncFromBridge(); if (prompts.open) drawPromptWindow(); drawPanel(); return prompts.store;
  }


  /* ---- layer art: a finished run replaces the layer's view with the stage 8 output, drawn by this composer ---- */
  const artCache = new Map();
  const artBridgeURL = (name, id, extra) => new URL('/view-art', packBase).href + '?name=' + encodeURIComponent(name) + (id ? '&id=' + encodeURIComponent(id) : '') + (extra || '');
  async function artBridgePut(art) {
    try { const rsp = await fetch(artBridgeURL(prompts.name, art.hash), { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(art) }); if (!rsp.ok) throw new Error('HTTP ' + rsp.status); return { ok: true }; }
    catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }
  async function artBridgeGet(hash) {
    if (!prompts.useBridge) return null;
    try { const rsp = await fetch(artBridgeURL(prompts.name, hash), { cache: 'no-store' }); if (!rsp.ok) throw new Error('HTTP ' + rsp.status); const j = await rsp.json(); return j && j.art ? CL.artParse(j.art) : null; }
    catch (e) { return null; }
  }
  /* page storage first, then the loopback bridge. The art is kept per store name and content hash. */
  async function persistArt(art) {
    artCache.set(art.hash, art);
    const ls = lsOf(), local = ls ? CL.artSave(ls, CL.artKeyOf(prompts.name, art.hash), art) : { ok: false, error: 'no localStorage' };
    const bridge = prompts.useBridge ? await artBridgePut(art) : { ok: null };
    return { page: !!local.ok, pageError: local.ok ? null : local.error, bridge: bridge.ok, bridgeError: bridge.ok === false ? bridge.error : null, bytes: JSON.stringify(art).length };
  }
  async function getArt(hash) {
    if (artCache.has(hash)) return artCache.get(hash);
    const ls = lsOf(); let a = ls ? CL.artLoad(ls, CL.artKeyOf(prompts.name, hash)) : null;
    if (!a) a = await artBridgeGet(hash);
    if (a) artCache.set(hash, a);
    return a;
  }
  async function captureArt(entryId) {
    const f = CL.viewStoreFind(prompts.store, entryId); if (!f || !f.entry.brief) return null;
    try {
      const pageStore = await hostOf().artStore(f.entry.brief.id);
      const art = CL.artFromPageStore(pageStore, { briefId: f.entry.brief.id, now: nowIso() });
      const stored = await persistArt(art);
      patchEntry(entryId, { art: CL.artRef(art, stored.bytes), artStored: stored, artError: null }, 'stage 8 art captured (' + art.kind + ' ' + art.hash + ', ' + Math.round(stored.bytes / 1024) + ' KB, page storage ' + (stored.page ? 'ok' : 'failed') + (prompts.useBridge ? ', bridge ' + (stored.bridge ? 'ok' : 'failed') : '') + ')');
      return art;
    } catch (err) { const m = (err && err.message) || String(err); patchEntry(entryId, { art: null, artError: m }, 'stage 8 art not captured: ' + m); return null; }
  }
  const midOf = (q) => mul(add(q[0], q[2]), 0.5);
  /* Draw the art as the layer's view: remap fonts, load the card and art scenes, hug the quad to the GPU ink. Throws, leaving the
     layer as it was, when anything fails or nothing is drawn. Returns the evidence of what was drawn. */
  async function applyArtToLayer(L, art, o) {
    o = o || {};
    const map = CL.artFontMap(art, (n) => W.JRViews.fontId(n)), dls = CL.artDLs(art, map);
    const prev = L.art ? { art: L.art, snap: snapshotPose(L), start: L.start, committed: L.committed } : null;
    const c = midOf(L.q);
    if (!L.art && !L.base) L.base = { snap: snapshotPose(L), start: L.start, committed: L.committed, fields: (L.fields || []).length };
    try {
      detachFields(L);
      L.scene.load(dls.card);
      if (!L.scene2) L.scene2 = r.createScene(P.artW, P.artH);
      L.scene2.load(dls.over);
      L.scene2.setGroupPose(art.over.group, [1, 0, 0, 1], [0, 0], [CL.artOverlayShift(art), 0], 1);
      L.art = { n: o.n != null ? o.n : 0, id: art.id, hash: art.hash, kind: art.kind, card: art.card.size, over: art.over.size, fontMap: map };
      L.originX = 0; L.originY = 0; L.w = art.card.size.w; L.h = art.card.size.h; L.fitK = 1; delete L.boundsW;
      L.q = [[c[0] - L.w / 2, c[1] - L.h / 2], [c[0] + L.w / 2, c[1] - L.h / 2], [c[0] + L.w / 2, c[1] + L.h / 2], [c[0] - L.w / 2, c[1] + L.h / 2]]; L.pivot = c.slice();
      pose(L); redraw();
      const ink = await fitLayerInk(L);
      if (!ink || ink.empty || !(ink.w > 2 && ink.h > 2)) throw new Error('the layer drew nothing (no ink on the GPU after loading the art)');
      /* the hug moves the quad to the ink's centre; put that centre back where the layer was so showing versions again never drifts */
      { const nc = midOf(L.q), dx = c[0] - nc[0], dy = c[1] - nc[1];
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) { L.q = L.q.map((p) => [p[0] + dx, p[1] + dy]); L.pivot = [L.pivot[0] + dx, L.pivot[1] + dy]; L.start = snapshotPose(L); L.committed = L.start; pose(L); } }
      redraw(); drawPanel();
      return { at: nowIso(), kind: art.kind, hash: art.hash, card: { w: art.card.size.w, h: art.card.size.h }, ink: { w: Math.round(ink.w * 10) / 10, h: Math.round(ink.h * 10) / 10, px: ink.ink }, fonts: map };
    } catch (err) {
      if (prev) { L.art = null; try { const pa = artCache.get(prev.art.hash); if (pa) { await applyArtToLayer(L, pa, { n: prev.art.n, noRollback: true }); } else showBase(L); } catch (e2) { showBase(L); } }
      else showBase(L);
      throw err;
    }
  }
  /* Back to the original Exp7 view (the live layout the layer had before any art). */
  function showBase(L) {
    if (!L.art && !L.base) return false;
    L.art = null;
    if (L.scene2) { try { L.scene2.load(new JR.DL()); } catch (e) {} }
    const b = L.base; L.base = null;
    if (b) {
      applySnapshot(L, b.snap); L.start = b.start; L.committed = b.committed;
    }
    drawPanel(); redraw(); return true;
  }
  const findLayer = (comp) => layers.find((x) => x.comp === comp);
  async function finishRun(id, cur, ps, viewId) {
    const now = nowIso(); let art = null;
    if (cur.art && cur.art.hash) art = await getArt(cur.art.hash);
    if (!art && !cur.artError) art = await captureArt(id);
    const why = art ? null : (CL.viewStoreFind(prompts.store, id).entry.artError || 'no stage 8 art was captured for this run');
    CL.viewStoreComplete(prompts.store, id, { dir: ps && ps.dir || null, briefId: cur.brief.id, replaced: false, note: art ? 'Drawing the stage 8 art on the layer...' : 'Not drawn on the layer: ' + why }, now);
    const ent = CL.viewStoreFind(prompts.store, id).entry;
    CL.viewStoreRecordVersion(prompts.store, id, { art: art ? CL.artRef(art, (ent.artStored && ent.artStored.bytes) || null) : null, error: why, stored: ent.artStored || null }, now);
    CL.entryLog(ent, now, 'run done: view v' + ent.result.version);
    persist(now);
    if (!art) return;
    const L = findLayer(viewId);
    try {
      const drawn = await applyArtToLayer(L, art, { n: ent.result.version });
      const t = nowIso(); CL.viewStoreMarkDrawn(prompts.store, id, drawn, t);
      CL.entryLog(CL.viewStoreFind(prompts.store, id).entry, t, 'view v' + ent.result.version + ' drawn on the ' + L.name + ' layer (ink ' + drawn.ink.w + ' x ' + drawn.ink.h + ' px on the GPU)');
    } catch (err) {
      const m = (err && err.message) || String(err), t = nowIso();
      CL.viewStoreMarkNotDrawn(prompts.store, id, m, t); CL.entryLog(CL.viewStoreFind(prompts.store, id).entry, t, 'view v' + ent.result.version + ' NOT drawn: ' + m);
    }
    persist(nowIso());
  }
  /* Show a kept version again: n = 0 is the original view, n > 0 a finished run's art. Strict: says why when it cannot. */
  async function useVersion(comp, n) {
    const L = findLayer(comp), view = prompts.store.views[comp], fail = (m) => { prompts.msg = m; prompts.msgBad = true; if (prompts.open) drawPromptWindow(); return { ok: false, error: m }; };
    if (!L || !view) return fail('No such view: ' + comp);
    const now = nowIso();
    if (n === 0) { showBase(L); CL.viewStoreSelectVersion(prompts.store, comp, 0, now); prompts.msg = L.name + ' shows the original view again.'; prompts.msgBad = false; persist(now); return { ok: true, n: 0 }; }
    const rec = (view.versions || []).find((x) => x.n === n && x.art); if (!rec) return fail('View v' + n + ' has no art kept (it was not captured).');
    const art = await getArt(rec.art.hash); if (!art) return fail('The art for v' + n + ' is not in page storage or on the bridge any more.');
    try {
      const drawn = await applyArtToLayer(L, art, { n });
      const t = nowIso(); rec.replaced = true; rec.drawn = drawn; rec.drawnAt = t; rec.error = null; CL.viewStoreSelectVersion(prompts.store, comp, n, t);
      const f = CL.viewStoreFind(prompts.store, rec.entry); if (f) { f.entry.result.replaced = true; f.entry.result.drawn = drawn; CL.entryLog(f.entry, t, 'view v' + n + ' shown on the ' + L.name + ' layer again'); f.entry.updatedAt = t; }
      prompts.msg = L.name + ' shows view v' + n + '.'; prompts.msgBad = false; persist(t); return { ok: true, n, drawn };
    } catch (err) { return fail('View v' + n + ' did not draw: ' + ((err && err.message) || err)); }
  }
  /* After a reload: draw each view's current version again from page storage or the bridge. */
  async function restoreArts() {
    const out = [];
    for (const comp of Object.keys(prompts.store.views)) { const v = prompts.store.views[comp]; if (CL.viewCurrentN(v) > 0 && findLayer(comp)) { const res = await useVersion(comp, v.current); out.push(Object.assign({ view: comp }, res)); if (!res.ok) errors.push('restore ' + comp + ': ' + res.error); } }
    return out;
  }
  const artApi = { apply: applyArtToLayer, show: showBase, use: useVersion, restore: restoreArts, capture: captureArt, persist: persistArt, get: getArt, cache: artCache, fit: fitLayerInk, current: (comp) => CL.viewCurrentN(prompts.store.views[comp]), reset: () => { layers.forEach((L) => { if (L.art) showBase(L); }); }, bridgeURL: artBridgeURL,
    deleteBridgeArts: async (name) => { try { const rsp = await fetch(artBridgeURL(name, null, '&delete=1'), { method: 'POST', cache: 'no-store', body: '{}' }); return rsp.ok; } catch (e) { return false; } },
    removeLocal: (name) => { const ls = lsOf(); if (!ls) return 0; const pre = CL.artKeyOf(name, ''); let n = 0; for (const k of Object.keys(ls)) { if (k.indexOf(pre) === 0) { ls.removeItem(k); n++; } } return n; } };

  const promptsApi = {
    state: prompts, PW, PWF, PWL, open: openPrompt, close: closePrompt, isOpen: () => prompts.open, viewId: () => prompts.viewId, buttons: promptButtons,
    submit: submitPrompt, tick: tickPrompts, cancel: cancelPrompt, store: () => prompts.store, rows: promptRows, setHost: (h) => { prompts.host = h; }, hostLabel: () => hostOf().label,
    setNoTimer: (b) => { prompts.noTimer = !!b; if (b) stopTicker(); else if (activeRun()) startTicker(); },
    field: ensureField, fieldRect: () => ({ x: PW.x + PWF.x, y: PW.y + PWF.y, w: PWF.w, h: PWF.h }), art: artApi, reload: reloadPromptStore, persist, draw: drawPromptWindow, syncFromBridge, bridgePut,
    toggle: (id) => { prompts.expanded[id] = !isOpen(id); drawPromptWindow(); },
    sandbox: (name, o) => { const keep = { store: prompts.store, key: prompts.key, name: prompts.name, useBridge: prompts.useBridge, drafts: prompts.drafts, expanded: prompts.expanded, viewId: prompts.viewId, scroll: prompts.scroll, msg: prompts.msg, host: prompts.host, noTimer: prompts.noTimer, bridge: prompts.bridge, local: prompts.local };
      stopTicker(); prompts.name = name; prompts.key = storeKeyOf(name); prompts.store = (o && o.keep) ? (CL.viewStoreLoad(lsOf(), prompts.key) || CL.viewStoreEmpty(nowIso())) : CL.viewStoreEmpty(nowIso()); prompts.useBridge = BRIDGE_HTTP && !!(o && o.bridge); prompts.drafts = {}; prompts.expanded = {}; prompts.scroll = 0; prompts.msg = ''; prompts.host = null; prompts.noTimer = true; prompts.bridge = { ok: null, at: null, error: null };
      const myKey = prompts.key; let done = false; return { name, key: myKey, restore: (opts) => { if (done) return; done = true; if (!(opts && opts.keepData)) { try { lsOf() && lsOf().removeItem(myKey); } catch (e) {} try { artApi.removeLocal(name); } catch (e) {} } stopTicker(); Object.assign(prompts, keep); prompts.noTimer = keep.noTimer; if (prompts.open) { drawPromptWindow(); } drawPanel(); if (activeRun()) startTicker(); } }; },
    deleteBridgeStore: async (name) => { try { const rsp = await fetch(bridgeURL(name, '&delete=1'), { method: 'POST', cache: 'no-store', body: '{}' }); return rsp.ok; } catch (e) { return false; } },
    bridgeURL, qget
  };

  /* ---- pointer routing: panel, gizmo, then the layers from the top (hit fallthrough), taps to the view's own handlers ---- */
  const pt = e => CL.eventToCanvas(e, canvas.getBoundingClientRect(), CW, CH);
  async function tapAt(a) { for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; if (!L.visible || L.locked) continue;
      if (L.art) { const id2 = L.scene2 ? L.scene2.hit(a[0], a[1]) : null, id1 = id2 == null ? L.scene.hit(a[0], a[1]) : null; if (id2 == null && id1 == null) continue; return { layer: i, id: id2 != null ? id2 : id1, art: true, part: id2 != null ? 'art' : 'card', n: L.art.n, key: null, act: null }; }
      const id = L.scene.hit(a[0], a[1]); if (id == null) continue;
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
  listen(canvas, 'pointerdown', async e => { const p = pt(e);
    if (promptPointer(p, e)) { if (!(r && r.keepFocus)) canvas.focus(); return; }
    if (p[0] >= P.artW) { if (!(r && r.keepFocus)) canvas.focus(); const id = panel.hit(p[0] - P.artW, p[1]); if (id == null) return;
      if (id >= 300 && id < 400) { const L = layers[id - 300]; if (L) { if (prompts.open && prompts.viewId === L.comp) closePrompt(); else openPrompt(L.comp); CL.recordInteraction(interactions, { type: 'prompt-open', view: L.comp, source: 'pointer' }); scheduleLiveInbox(); } return; }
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
  listen(canvas, 'mousedown', e => { if (r && r.keepFocus) e.preventDefault(); });
  listen(canvas, 'pointermove', e => { const p = pt(e), a = [p[0], p[1] - P.stripH]; if (drag) { move(a, e); return; }
    if (prompts.open && p[0] >= PW.x && p[0] < PW.x + PW.w && p[1] >= PW.y && p[1] < PW.y + PW.h) { canvas.removeAttribute('data-jr-cursor'); const lx = p[0] - PW.x, ly = p[1] - PW.y, inF = lx >= PWF.x && ly >= PWF.y && lx < PWF.x + PWF.w && ly < PWF.y + PWF.h, hid = pwBack.hit(lx, ly), nr = prompts.noteRect, inN = (prompts.noteRects || []).some((q) => lx >= q.x && ly >= q.y && lx < q.x + q.w && ly < q.y + q.h); canvas.style.cursor = (inF || inN) ? 'text' : (hid != null && prompts.hits[hid] ? 'pointer' : 'default'); return; }
    if (canvas.style.cursor) canvas.style.cursor = '';
    const g = p[0] < P.artW ? hitGizmo(a) : null, h = g && g.kind === 'handle' ? HID.h(g.i) : null;
    const cur = CL.cursorForHit(g, modsOf(e));
    if (cur) canvas.setAttribute('data-jr-cursor', cur); else canvas.removeAttribute('data-jr-cursor');
    canvas.style.cursor = cur ? '' : '';
    if (h !== hover) { hover = h; redraw(); } });
  listen(canvas, "pointerup", () => { endDrag({ source: "pointer" }); });
  listen(canvas, 'wheel', promptWheel, { passive: false });
  listen(canvas, 'dblclick', () => commit());
  listen(canvas, 'keydown', e => { if (taIsActive()) return; const L = layers[sel]; if (!L) return;
    if (prompts.open && e.key === 'Escape') { closePrompt(); e.preventDefault(); return; }
    if (e.key === 'Enter') commit(); else if (e.key === 'Escape') cancel();
    else if (/^Arrow/.test(e.key)) { const k = e.shiftKey ? 10 : 1, v = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key]; L.q = L.q.map(c => add(c, v)); L.pivot = add(L.pivot, v); pose(L); redraw(); e.preventDefault(); } });

  /* ---- save / load (exp7-composition/1) ---- */
  function save() { return CL.saveComposition(layers, { w: P.artW, h: P.artH }, { interactions: interactions.slice() }); }
  function load(c) { CL.loadComposition(c, layers); layers.forEach(pose); drawPanel(); redraw(); }
  function setCursor(name) { if (name) canvas.setAttribute('data-jr-cursor', name); else canvas.removeAttribute('data-jr-cursor'); }
  window.__composer = { appURL: import.meta.url, __instance: instanceId, mountArgs: { root, pack: PACK, params: PARAMS, blobs }, mounts: () => HOST.mounts, isDisposed: () => disposed, dispose: disposeThis, errorsList: () => errors, gizmo: on => { showGizmo = !!on; redraw(); }, r, layers, save, load, commit, cancel, select: i => { sel = i; drawPanel(); redraw(); }, H_of, begin: (p, e, rec) => begin(p, e, rec || { source: "proof" }), move, end: (rec) => endDrag(rec || { source: "proof" }), tapAt, hitGizmo, P, errors, interactions, paintOrder: () => CL.paintOrder(layers), reorder: (from, to, rec) => { const next = CL.reorderLayer(layers, from, to); layers.splice(0, layers.length, ...next); const source = gestureSource(rec); CL.recordInteraction(interactions, { type: "reorder", from: from, to: to, order: layers.map(L => L.comp), source: source }); if (source === "pointer") scheduleLiveInbox(); drawPanel(); redraw(); }, capability: cap,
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
    fieldAt, focusComposerField, taIsActive, prompts: promptsApi,
    packURL: (rel) => packURL(rel).href, fieldRecords: L => CL.fieldRecords(L), fieldValueOf: (L, n) => CL.fieldValueOf(L, n) };
  try { await reloadPromptStore(); if (activeRun()) startTicker(); } catch (e) { errors.push('prompt store: ' + (e && e.message || e)); }
  try { const hh = hostOf(); if (hh.onGates) prompts.unGates = hh.onGates(() => { if (disposed) return; if (prompts.open) drawPromptWindow(); if (activeRun()) startTicker(); }); } catch (e) { errors.push('gate listener: ' + (e && e.message || e)); }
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
    let res, coreSent = null;
    /* The core proofs are posted as soon as they finish (the page's stage 11 waits 120 s for composer-proof-result); the layer-prompt and
       layer-art proofs run after and are posted as composer-proof-extra, with their own counts. */
    const sendCore = async (coreRes) => {
      const cf = coreRes.filter(x => !x.pass);
      const pl = { type: 'composer-proof-result', format: 'exp7-composer-proof/1', passed: coreRes.length - cf.length, failed: cf.length, ms: Math.round(performance.now() - t0), results: coreRes, capability: cap, interactions: interactions.slice(), livePairs: CL.livePointerPairs(interactions).length };
      const cp = { type: 'composer-composition', rec: save(), capability: cap, interactions: interactions.slice() };
      coreSent = { n: coreRes.length, payload: pl };
      if (source) { try { source.postMessage(pl, reply || '*'); source.postMessage(cp, reply || '*'); } catch (e) {} }
      reportToParent(pl); reportToParent(cp); await postInbox(pl); await postInbox(cp);
    };
    try {
      res = await (await import(packURL('proof-run.mjs').href)).runProof({ afterCore: sendCore });
    } catch (err) {
      const msg = (err && (err.message || String(err))) || 'runProof threw';
      errors.push('proof: ' + msg);
      res = [{ name: 'runProof', pass: false, d: { error: msg, errors: errors.slice() } }];
    }
    const failed = res.filter(x => !x.pass);
    const payload = { type: 'composer-proof-result', format: 'exp7-composer-proof/1', passed: res.length - failed.length, failed: failed.length, ms: Math.round(performance.now() - t0), results: res, capability: cap, interactions: interactions.slice(), livePairs: CL.livePointerPairs(interactions).length };
    if (coreSent) {
      const ex = res.slice(coreSent.n), ef = ex.filter(x => !x.pass);
      const xp = { type: 'composer-proof-extra', format: 'exp7-composer-proof-extra/1', of: 'composer-proof-result', passed: ex.length - ef.length, failed: ef.length, ms: Math.round(performance.now() - t0), results: ex };
      if (source) { try { source.postMessage(xp, reply || '*'); } catch (e) {} }
      reportToParent(xp); await postInbox(xp);
    } else {
      const comp = { type: 'composer-composition', rec: save(), capability: cap, interactions: interactions.slice() };
      if (source) { try { source.postMessage(payload, reply || '*'); source.postMessage(comp, reply || '*'); } catch (e) {} }
      reportToParent(payload);
      reportToParent(comp);
      await postInbox(payload);
      await postInbox(comp);
    }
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
  listen(window, 'message', async ev => {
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
  /* After the proofs (which run on the original views), draw each view's kept stage 8 art again. */
  try { const restored = await restoreArts(); if (restored.length) status('Composer: ' + restored.length + ' layer(s) show their finished stage 8 art again: ' + restored.map(x => x.view + (x.ok ? ' v' + x.n : ' failed')).join(', ')); } catch (e) { errors.push('restore art: ' + (e && e.message || e)); }
  } finally {
    /* Do not restore on a successful mount: live drags after proofs still need pack JRViews. */
    if (readyEl.dataset.ready !== "1") {
      try { restorePageGlobals(); } catch (e) {}
    }
  }

  return { composer: window.__composer, capability: window.__composer && window.__composer.capability, embedMode: "in-document" };
}
