/* Exp7ComposerBar: the composer's toolbar, which is boxes of the layout composer (screen/composer.exp7-app.json, or the person's own, pushed). The composer draws nothing of it: it runs those boxes, as
 * any built box runs, tells them how things are, and does what they ask. Here is which boxes they are and where each goes; screen.js runs them.
 *   the bar      the box BAR, on the layout's first page. The toolbar is it, and each box of that page whose middle is on it
 *   composer.now { layouts: [{ id, name }], open, undo, preview, whole, way, drop }: what the boxes are told (exp7.watch). open: the open layout's id; undo: there is something to take back; whole: it has
 *                the whole window, and way says what a press on that button does; drop: the open layout can be deleted, and not there where that is not offered
 *   composer.ask { n, do, id }: what a box asks (exp7.set), n another one each time. do: open (the layout id), new, drop (it asks first), undo, preview, mode, send
 *   composer.away.ID   true: box ID has nothing to show now, and leaves its place to the others
 * place: the bar is as high as the composer has it, and the boxes as large as that makes them. The widest one, the tabs, gets the width that is left; what is beside it keeps its size. For a finger each is
 * as tall as a finger needs, and they stand close. */
(function (root) {
  'use strict';
  var BAR = 'box8', ASKS = ['open', 'new', 'drop', 'undo', 'preview', 'mode', 'send'], FINGER = { w: 38, h: 44 };
  /* parts(app) -> { bar, boxes }, or why there is none */
  function parts(app) {
    var page = app.pages ? app.pages[0] : undefined, on = app.boxes.filter(function (b) { return b.kind === 'html' && (b.page === undefined || b.page === page || b.all); }), bar = on.filter(function (b) { return b.id === BAR; })[0];
    if (!bar) return 'nothing is built in a box ' + BAR + ', the bar, on its first page'; var r = bar.box;
    var boxes = on.filter(function (b) { var x = b.box.x + b.box.w / 2, y = b.box.y + b.box.h / 2; return b !== bar && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; });
    return boxes.length ? { bar: bar, boxes: [bar].concat(boxes) } : 'no box is on its bar';
  }
  /* place(p, W, H, away, finger) -> { id: { x, y, w, h } } in pixels of a bar W x H; a box that is away is not in it */
  function place(p, W, H, away, finger) {
    var B = p.bar.box, s = H / B.h, out = {}, all = [];
    p.boxes.forEach(function (b) { var x = b.box; if (b === p.bar) out[b.id] = { x: 0, y: 0, w: W, h: H }; else if (!away[b.id]) all.push({ id: b.id, x: (x.x - B.x) * s, y: (x.y - B.y) * s, w: x.w * s, h: x.h * s }); });
    all.sort(function (a, b) { return a.x - b.x; }); if (!all.length) return out;
    var tabs = all.reduce(function (a, b) { return b.w > a.w ? b : a; }), at = all.indexOf(tabs);
    if (finger) all.forEach(function (b) { if (b === tabs) return; b.w = Math.max(b.w, FINGER.w); if (b.h < FINGER.h) { b.y = Math.max(0, b.y + b.h / 2 - FINGER.h / 2); b.h = FINGER.h; } });
    /* gap(a, b): what is between them in the layout, when nothing between them is away */
    var src = {}; p.boxes.forEach(function (b) { src[b.id] = { l: (b.box.x - B.x) * s, r: (b.box.x + b.box.w - B.x) * s }; });
    function gap(a, b) { if (finger) return 0; var some = p.boxes.some(function (x) { return away[x.id] && src[x.id].l >= src[a].l && src[x.id].l <= src[b].l; }); return some ? 0 : Math.max(0, src[b].l - src[a].r); }
    var x = at === 0 ? Math.max(0, src[tabs.id].l) : finger ? 0 : src[all[0].id].l, i; for (i = 0; i < at; i++) { all[i].x = x; x += all[i].w + gap(all[i].id, all[i + 1].id); } tabs.x = x;
    x = W - (at === all.length - 1 ? 0 : finger ? 8 : Math.max(0, B.w * s - src[all[all.length - 1].id].r)); for (i = all.length - 1; i > at; i--) { x -= all[i].w; all[i].x = x; x -= gap(all[i - 1].id, all[i].id); }
    tabs.w = Math.max(0, x - tabs.x); all.forEach(function (b) { out[b.id] = { x: b.x, y: b.y, w: b.w, h: b.h }; }); return out;
  }
  root.Exp7ComposerBar = Object.freeze({ BAR: BAR, ASKS: ASKS, parts: parts, place: place });
})(globalThis);
