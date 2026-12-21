/* Shared composer embed used by exp7-workflow.html pb11 and composer-webkit-probe.html.
 * Official default: iframe-free in-document mount (Shortcuts WKWebView is the acceptance host).
 * srcdoc / blobUrl / docWrite remain for Safari-supporting checks only and are never a silent fake.
 * This file must not contain a raw script-closer sequence (it is also inlined in the workflow page).
 */
(function (global) {
  var PACK_FILES = [
    "composer-app.mjs", "composer-lib.mjs", "fixtures-budget.mjs", "proof-run.mjs",
    "gizmo-art/gizmo-parts.json", "gizmo-art/cursors.json",
    "exp7-jrender/src/jrender.js", "exp7-jrender/src/jrender-images.js", "exp7-jrender/src/jrender.wasm",
    "exp7-jrender/src/fonts/jr-font.jrf", "exp7-jrender/src/fonts/jr-font-bold.jrf",
    "exp7-jrender/src/fonts/jr-font-ss3.jrf", "exp7-jrender/src/fonts/jr-font-ss3-semibold.jrf",
    "gizmo-probe/lean-1.8.125.html"
  ];
  ["distort", "move", "perspective", "pivot", "rotate-ne", "rotate-nw", "rotate-se", "rotate-sw", "scale-ew", "scale-nesw", "scale-ns", "scale-nwse", "skew-x", "skew-y"].forEach(function (id) {
    PACK_FILES.push("gizmo-art/png32/" + id + ".png");
    PACK_FILES.push("gizmo-art/png64/" + id + "@2x.png");
  });

  function mimeOf(path) {
    if (/\.mjs$|\.js$/.test(path)) return "text/javascript";
    if (/\.json$/.test(path)) return "application/json";
    if (/\.wasm$/.test(path)) return "application/wasm";
    if (/\.png$/.test(path)) return "image/png";
    if (/\.html$/.test(path)) return "text/html";
    return "application/octet-stream";
  }

  function rewriteImport(htmlSrc, spec, abs) {
    if (!abs) return htmlSrc;
    return htmlSrc.split("from '" + spec + "'").join("from '" + abs + "'").split('from "' + spec + '"').join('from "' + abs + '"');
  }

  function rewriteModuleImports(src, pack, blobs) {
    src = rewriteImport(src, "./fixtures-budget.mjs", blobs[pack + "fixtures-budget.mjs"]);
    src = rewriteImport(src, pack + "fixtures-budget.mjs", blobs[pack + "fixtures-budget.mjs"]);
    src = rewriteImport(src, "./composer-lib.mjs", blobs[pack + "composer-lib.mjs"]);
    src = rewriteImport(src, pack + "composer-lib.mjs", blobs[pack + "composer-lib.mjs"]);
    src = rewriteImport(src, "./composer-app.mjs", blobs[pack + "composer-app.mjs"]);
    src = rewriteImport(src, pack + "composer-app.mjs", blobs[pack + "composer-app.mjs"]);
    return src;
  }

  async function preloadPack(pack) {
    var html, blobs = {};
    var hr = await fetch(pack + "composer.html?t=" + Date.now(), { cache: "no-store" });
    if (!hr.ok) throw new Error("GET composer.html HTTP " + hr.status);
    html = await hr.text();
    await Promise.all(PACK_FILES.map(async function (rel) {
      var url = pack + rel;
      var r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error("GET " + rel + " HTTP " + r.status);
      var buf = await r.arrayBuffer();
      blobs[url] = URL.createObjectURL(new Blob([buf], { type: mimeOf(rel) }));
    }));
    return { html: html, blobs: blobs, files: Object.keys(blobs).length };
  }

  async function appModuleURL(pack, blobs) {
    var href = pack + "composer-app.mjs";
    var raw = blobs[href];
    if (!raw) throw new Error("composer-app.mjs was not in the preloaded pack");
    var txt = await fetch(raw, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("read composer-app.mjs blob HTTP " + r.status);
      return r.text();
    });
    txt = rewriteModuleImports(txt, pack, blobs);
    return URL.createObjectURL(new Blob([txt], { type: "text/javascript" }));
  }

  function buildSrcdoc(html, pack, params, blobs) {
    html = rewriteModuleImports(html, pack, blobs);
    var closer = "</" + "script>";
    var inject = "<script>window.__COMPOSER_PACK__=" + JSON.stringify(pack) + ";window.__COMPOSER_PARAMS__=" + JSON.stringify(params) + ";window.__COMPOSER_BLOBS__=" + JSON.stringify(blobs) + ";" + closer + "\n";
    if (html.indexOf("<head>") >= 0) html = html.replace("<head>", "<head>\n" + inject);
    else if (html.indexOf("<script type=\"module\">") >= 0) html = html.replace("<script type=\"module\">", inject + "<script type=\"module\">");
    else html = inject + html;
    return html;
  }

  function applySrcdoc(frame, html) {
    try { frame.removeAttribute("src"); } catch (e) {}
    frame.srcdoc = html;
  }

  function applyBlobUrl(frame, html) {
    frame.src = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  }

  function applyDocWrite(frame, html) {
    frame.src = "about:blank";
    frame.addEventListener("load", function once() {
      frame.removeEventListener("load", once);
      var doc = frame.contentDocument;
      doc.open();
      doc.write(html);
      doc.close();
    }, { once: true });
  }

  async function mountInDocument(container, opts) {
    opts = opts || {};
    var pack = opts.pack;
    var params = opts.params || {};
    var pre = opts.pre || await preloadPack(pack);
    var blobs = pre.blobs;
    if (typeof window !== "undefined") {
      window.__COMPOSER_PACK__ = pack;
      window.__COMPOSER_PARAMS__ = params;
      window.__COMPOSER_BLOBS__ = blobs;
    }
    if (!container) throw new Error("mountInDocument needs a container in the host document");
    var shadow = container.shadowRoot || container.attachShadow({ mode: "open" });
    var url = await appModuleURL(pack, blobs);
    var mod = await import(url);
    shadow.innerHTML = mod.composerChromeHTML();
    try { container.dataset.embedMode = "in-document"; } catch (e) {}
    var result = await mod.mountComposer({ root: shadow, pack: pack, params: params, blobs: blobs, report: opts.report });
    return { method: "in-document", files: pre.files, blobs: blobs, result: result };
  }

  async function embed(target, opts) {
    opts = opts || {};
    var pack = opts.pack;
    var params = opts.params || {};
    /* Official default is in-document. iframe methods are Safari-supporting only and must be requested explicitly. */
    var method = opts.method || "in-document";
    if (method === "in-document") {
      return mountInDocument(target, { pack: pack, params: params, report: opts.report, pre: opts.pre });
    }
    try { target.allow = "gpu; webgpu"; target.setAttribute("allow", "gpu; webgpu"); } catch (e) {}
    var pre = opts.pre || await preloadPack(pack);
    var html = buildSrcdoc(pre.html, pack, params, pre.blobs);
    if (method === "blobUrl") applyBlobUrl(target, html);
    else if (method === "docWrite") applyDocWrite(target, html);
    else applySrcdoc(target, html);
    return { html: html, blobs: pre.blobs, files: pre.files, method: method };
  }

  /* Same rule as composer-lib.livePointerPairs: only source=pointer begin+end pairs count. */
  function livePointerPairs(log) {
    var rows = Array.isArray(log) ? log : [];
    var pairs = [];
    var open = null;
    for (var i = 0; i < rows.length; i++) {
      var ev = rows[i];
      if (!ev || ev.source !== "pointer") continue;
      if (ev.type === "begin") open = ev;
      else if (ev.type === "end" && open) {
        pairs.push({ begin: open, end: ev });
        open = null;
      }
    }
    return pairs;
  }

  global.Exp7ComposerEmbed = {
    PACK_FILES: PACK_FILES,
    mimeOf: mimeOf,
    preloadPack: preloadPack,
    buildSrcdoc: buildSrcdoc,
    applySrcdoc: applySrcdoc,
    applyBlobUrl: applyBlobUrl,
    applyDocWrite: applyDocWrite,
    mountInDocument: mountInDocument,
    embed: embed,
    livePointerPairs: livePointerPairs,
    OFFICIAL_METHOD: "in-document",
    ACCEPTANCE_HOST: "shortcuts-wkwebview"
  };
})(typeof window !== "undefined" ? window : globalThis);
