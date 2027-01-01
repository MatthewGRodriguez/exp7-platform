/* Exp7ComposerPieces: a box that another box draws (Matthew 2026-12-29: "Pieces is next"). The playing field of a game stays one box, so nothing in it lags; what
 * flies about in it (the firefly, the rain) are boxes too, each by the box that draws it, with a brief, a size and a place of its own. What is built for a
 * piece is one script, in the page of the box that draws it, and nothing else:
 *   <script> exp7.piece({ look(c, w, h, t, o) { ... }, ... }) </script>
 *     look draws the thing on the canvas context c, its middle at 0, 0, as wide and high as w and h, at t seconds; o is the one drawn, or nothing when it is shown
 *     by itself, as it is in its own box while he edits. What else is in it (how it moves, what touching it does) is between it and the box that draws it.
 * That box has, on top of exp7 (link.js):
 *   exp7.pieces()               its pieces, the front one first: { id, name, x, y, w, h, turn, state?, def }, x and y its middle in the box's own pixels, state the
 *                               one of the group's it is in, def what its script gave
 *   exp7.on('pieces', f)        f(the same list) when one is moved, sized, renamed or put in another state; one built, added or taken away starts the box afresh
 * It is all put in the built page (page, below), here and when a layout is finished, so the platform runs an app with pieces as any other. Strict fail and carry
 * on: a piece whose script fails is not in the list; the others are. */
(function (root) {
  'use strict';
  /* draws(html): the page draws its pieces, which is what it asks exp7.pieces for */
  function draws(html) { return /\bexp7\s*\.\s*pieces\b/.test(html); }
  /* source(html) -> the script of a piece, or null when that is no piece: one script element, with nothing beside it, that calls exp7.piece */
  function source(html) { var m = /^\s*<script>([\s\S]*)<\/script\s*>\s*$/i.exec(html); return m && !/<\/?script/i.test(m[1]) && /\bexp7\.piece\s*\(/.test(m[1]) ? m[1] : null; }

  /* host(list), alone(): run in the built page after exp7 is there and before anything else; they can use nothing from outside themselves */
  function host(list) {
    var old = globalThis.exp7, defs = {}, told = [];
    function more(x) { return Object.freeze(Object.assign({}, old, x)); }
    function all() { return list.filter(function (p) { return defs[p.id]; }).map(function (p) { return Object.assign({}, p, { def: defs[p.id] }); }); }
    globalThis.exp7 = more({ pieces: all, on: function (name, f) { if (name === 'pieces') told.push(f); else old.on(name, f); } });
    globalThis.exp7Piece = function (id, make) {
      make(more({ box: id, piece: function (d) { if (!d || typeof d.look !== 'function') throw new TypeError('piece ' + id + ' has no look'); defs[id] = d; } }));
    };
    old.on('exp7.pieces', function (l) { list = l; told.forEach(function (f) { try { f(all()); } catch (e) { console.error(e); } }); });
  }
  function alone() {
    globalThis.exp7Piece = function (id, make) {
      make(Object.freeze(Object.assign({}, globalThis.exp7, { piece: function (d) {
        if (!d || typeof d.look !== 'function') throw new TypeError('piece ' + id + ' has no look');
        var v = document.getElementById('piece'), c = v.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        function draw(now) {
          var w = innerWidth, h = innerHeight; if (w && h) { if (v.width !== w || v.height !== h) { v.width = w; v.height = h; } c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2); c.save(); d.look(c, w, h, still ? 0 : now / 1000); c.restore(); }
          if (!still) requestAnimationFrame(draw);
        }
        addEventListener('resize', function () { if (still) draw(0); }); requestAnimationFrame(draw);
      } })));
    };
  }
  /* report(): runs first in a built page while it is in the composer (not on the platform): what fails in it is told to the composer, five times at most. A piece's script
   * has its name on it (sourceURL), so what fails in one is told as that piece's */
  function report() {
    var n = 0; function say(why, file) { var of = /exp7-piece-(\w+)$/.exec(file || ''); why = String(why).replace(/^Uncaught (\(in promise\) )?/, '').slice(0, 300); if (/^ResizeObserver loop/.test(why) || ++n > 5) return; parent.postMessage({ exp7: 'failed', why: why, of: of ? of[1] : undefined }, '*'); }
    addEventListener('error', function (e) { if (e.message) say(e.message, e.filename); });
    addEventListener('unhandledrejection', function (e) { say(e.reason && e.reason.message || e.reason); });
    var old = console.error; console.error = function () { say(Array.prototype.map.call(arguments, function (a) { return a && a.message || String(a); }).join(' ')); old.apply(console, arguments); };
  }
  function json(x) { return JSON.stringify(x).replace(/</g, '\\u003c'); }
  /* each piece in a function of its own, in a script of its own: two that name a thing alike do not meet, and one that does not parse fails alone */
  function call(id, src) { return '<script>exp7Piece(' + json(id) + ', function (exp7) {' + src + '\n});\n//# sourceURL=exp7-piece-' + id + '<\/script>'; }
  /* page(html, id, list, watched) -> the built page of box id as it runs, telling what fails in it when it is watched: with its pieces in it ({ place, html } each), or, when it is a piece itself, one that shows it by itself */
  function page(html, id, list, watched) {
    var src = source(html), first = watched ? '<script>(' + report.toString() + ')()<\/script>' : '';
    if (src !== null) return '<!doctype html>' + first + '<title>A piece</title><style>html,body{margin:0;height:100%;overflow:hidden}canvas{position:absolute;inset:0;width:100%;height:100%}</style><canvas id="piece"></canvas><script>(' + alone.toString() + ')()<\/script>' + call(id, src);
    var at = /^(\s|<!--[\s\S]*?-->)*<!doctype[^>]*>/i.exec(html), n = at ? at[0].length : 0;
    if (!list.length && !draws(html)) return html.slice(0, n) + first + html.slice(n);
    return html.slice(0, n) + first + '<script>(' + host.toString() + ')(' + json(list.map(function (p) { return p.place; })) + ')<\/script>' + list.map(function (p) { return call(p.place.id, source(p.html)); }).join('') + html.slice(n);
  }
  /* place(h, b): piece b, as the box h that draws it is told of it: its middle in h's own pixels, from h's top left corner, as h is turned */
  function place(h, b) {
    var t = -h.box.turn * Math.PI / 180, dx = b.box.x + b.box.w / 2 - h.box.x - h.box.w / 2, dy = b.box.y + b.box.h / 2 - h.box.y - h.box.h / 2, r = function (v) { return Math.round(v * 100) / 100; };
    return Object.assign({ id: b.id, name: b.name, x: r(h.box.w / 2 + dx * Math.cos(t) - dy * Math.sin(t)), y: r(h.box.h / 2 + dx * Math.sin(t) + dy * Math.cos(t)), w: b.box.w, h: b.box.h, turn: r(b.box.turn - h.box.turn) }, b.state === undefined ? {} : { state: b.state });
  }
  /* apart(html) -> what page made it of: { html, list: [{ place, html }] }, or null for a page with nothing put in it. An app's page is taken apart so when it is opened in the
   * composer. The code put in is found by its shape and not word for word, since an older composer's is a little different; one that does not come apart throws */
  function apart(html) {
    var end = '<\/script>', solo = /^<!doctype html><title>A piece<\/title>/.test(html), at = /^(\s|<!--[\s\S]*?-->)*<!doctype[^>]*>/i.exec(html), n = at ? at[0].length : 0, list = [], places = [];
    function take() { var m = /^<script>exp7Piece\(("[A-Za-z][A-Za-z0-9_]*"), function \(exp7\) \{/.exec(html.slice(n, n + 200)); if (!m) return null; var e = html.indexOf(end, n), s = html.slice(n + m[0].length, e), t = s.lastIndexOf('\n});\n//# sourceURL='); if (e < 0 || t < 0) throw new Error('its pieces do not come apart'); n = e + end.length; return { id: JSON.parse(m[1]), html: '<script>' + s.slice(0, t) + end }; }
    if (solo) { n = html.indexOf('<script>exp7Piece('); var p = n < 0 ? null : take(); if (!p || n !== html.length || source(p.html) === null) throw new Error('its piece does not come apart'); return { html: p.html, list: [] }; }
    if (html.slice(n, n + 28) !== '<script>(function host(list)') return null;
    var e = html.indexOf(end, n), s = html.slice(n, e), c = s.indexOf('})(['); if (e < 0 || c < 0 || s.slice(-1) !== ')') throw new Error('its pieces do not come apart');
    places = JSON.parse(s.slice(c + 3, -1)); n = e + end.length;
    for (var i = 0; i < places.length; i++) { var q = take(); if (!q || q.id !== places[i].id || source(q.html) === null) throw new Error('its pieces do not come apart'); list.push({ place: places[i], html: q.html }); }
    return { html: html.slice(0, at ? at[0].length : 0) + html.slice(n), list: list };
  }
  /* back(h, p): the box of a piece from where it is in box h: place, the other way, finer than place rounds so it gives the same again */
  function back(h, p) {
    var t = -h.turn * Math.PI / 180, x = p.x - h.w / 2, y = p.y - h.h / 2, r = function (v) { return Math.round(v * 10000) / 10000; }, u = p.turn + h.turn;
    return { x: r(h.x + h.w / 2 + x * Math.cos(t) + y * Math.sin(t) - p.w / 2), y: r(h.y + h.h / 2 - x * Math.sin(t) + y * Math.cos(t) - p.h / 2), w: p.w, h: p.h, turn: r(u - 360 * Math.round(u / 360)) };
  }
  root.Exp7ComposerPieces = Object.freeze({ apart: apart, back: back, source: source, draws: draws, page: page, place: place });
})(globalThis);
