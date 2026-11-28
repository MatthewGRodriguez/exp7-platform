/* Shared composer embed used by exp7-workflow.html pb11 and composer-webkit-probe.html.
 * Preload the pack as blob: URLs in the parent, inject __COMPOSER_* into composer.html,
 * apply via srcdoc (the file:// path that reported 31 pass / 0 fail in Safari 27.3).
 * applyBlobUrl and applyDocWrite are the same helper's other proven methods.
 * This file must not contain a raw script-closer sequence (it is also inlined in the workflow page).
 */
(function (global) {
  var PACK_FILES = [
    "composer-lib.mjs", "fixtures-budget.mjs", "proof-run.mjs",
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

  function buildSrcdoc(html, pack, params, blobs) {
    html = rewriteImport(html, "./fixtures-budget.mjs", blobs[pack + "fixtures-budget.mjs"]);
    html = rewriteImport(html, pack + "fixtures-budget.mjs", blobs[pack + "fixtures-budget.mjs"]);
    html = rewriteImport(html, "./composer-lib.mjs", blobs[pack + "composer-lib.mjs"]);
    html = rewriteImport(html, pack + "composer-lib.mjs", blobs[pack + "composer-lib.mjs"]);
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

  async function embed(frame, opts) {
    opts = opts || {};
    var pack = opts.pack;
    var params = opts.params || {};
    var method = opts.method || "srcdoc";
    try { frame.allow = "gpu; webgpu"; frame.setAttribute("allow", "gpu; webgpu"); } catch (e) {}
    var pre = await preloadPack(pack);
    var html = buildSrcdoc(pre.html, pack, params, pre.blobs);
    if (method === "blobUrl") applyBlobUrl(frame, html);
    else if (method === "docWrite") applyDocWrite(frame, html);
    else applySrcdoc(frame, html);
    return { html: html, blobs: pre.blobs, files: pre.files, method: method };
  }

  global.Exp7ComposerEmbed = {
    PACK_FILES: PACK_FILES,
    mimeOf: mimeOf,
    preloadPack: preloadPack,
    buildSrcdoc: buildSrcdoc,
    applySrcdoc: applySrcdoc,
    applyBlobUrl: applyBlobUrl,
    applyDocWrite: applyDocWrite,
    embed: embed
  };
})(typeof window !== "undefined" ? window : globalThis);
