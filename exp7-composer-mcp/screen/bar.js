/* Exp7ComposerBar: the parts of the composer's screen that are boxes of the layout composer (screen/composer.exp7-app.json, or the person's own, pushed). The composer draws nothing of them: it runs those
 * boxes, as any built box runs, tells them how things are, and does what they ask. Here is which boxes they are and where each goes; screen.js runs them.
 *   bar    the toolbar: the box BAR, on the layout's first page, and each box of that page whose middle is on it
 *   foot   the line at the bottom: the box FOOT, and each box whose middle is on it
 *   list   the box list with the pages under it: the box LIST, and each box whose middle is on it
 * A part is made of those boxes only when one of them names what the composer tells that part (TOLD). In a composer pushed before a part was made of boxes that part is a picture, and the composer's own is used.
 *   composer.now  { layouts: [{ id, name }], open, undo, preview, whole, way, drop }: what the boxes are told (exp7.watch). open: the open layout's id; undo: there is something to take back; whole: it has
 *                 the whole window, and way says what a press on that button does; drop: the open layout can be deleted, and not there where that is not offered
 *   composer.line { live, say, bad, buttons: [{ do, label, on, off }], dark, finger }: what the line at the bottom says, and its buttons now. on: it is pressed in, and not there when it is no such button; off: not now.
 *                 dark: the composer is in its dark look; finger: it is for a finger; live: this is the composer, and no picture of it
 *   composer.list { live, form, head, full, title, gone, rows, group: { label, off }, split, pages: { ids, at, least, most }, dark, finger }: the boxes of the page shown, the front one first. A row is
 *                 { key, name, on, in, folded, off, at, mark } (a box or a group; folded only on a group; off: it lies off the artboard; at: a quiet word; mark: how it is with what is built for it),
 *                 { note, in }, or { away, name } (a box left out of this page). gone: the number of a page just removed. form: panel (it scrolls in the height it gets), tall (it is as high as what is
 *                 in it) or pages (the pages alone). full: there is room for group and split
 *   composer.ask  { n, do, id }: what a box asks (exp7.set), n another one each time. do: one of ASKS; id: a layout for open, a row's key for pick, fold and back, a box for here, a page for page
 *   composer.away.ID   true: box ID of the toolbar has nothing to show now, and leaves its place to the others
 *   composer.tall.ID   how high the line at the bottom has to be for what box ID says, in pixels; and the box list, with composer.least.ID the least it can do with. Bound driven: LINE, MOST
 * bar(row, ...): the bar is as high as the composer has it, and the boxes as large as that makes them. The widest one, the tabs, gets the width that is left; what is beside it keeps its size. For a finger
 * each is as tall as a finger needs, and they stand close. foot(row, ...): the box FOOT has all of the line; one on it keeps its size, and its distance from the end it is nearer to. */
(function (root) {
  'use strict';
  var BAR = 'box8', FOOT = 'status', LIST = 'boxes', TOLD = { bar: 'composer.now', foot: 'composer.line', list: 'composer.list' }, MOST = 20000, ASKS = ['open', 'new', 'drop', 'undo', 'preview', 'mode', 'send', 'change', 'real', 'file', 'push', 'refresh', 'again', 'pick', 'fold', 'back', 'here', 'add', 'group', 'split', 'page', 'addpage', 'droppage'], LINE = { least: 34, most: 120, units: 34 }, FINGER = { w: 38, h: 44 };
  /* parts(app) -> { bar, foot, list }, each { base, boxes }; a part that is not made of boxes there is not in it */
  function parts(app) {
    var page = app.pages ? app.pages[0] : undefined, on = app.boxes.filter(function (b) { return b.kind === 'html' && (b.page === undefined || b.page === page || b.all); }), out = {};
    [['bar', BAR], ['foot', FOOT], ['list', LIST]].forEach(function (k) {
      var base = on.filter(function (b) { return b.id === k[1]; })[0]; if (!base) return; var r = base.box;
      var boxes = [base].concat(on.filter(function (b) { var x = b.box.x + b.box.w / 2, y = b.box.y + b.box.h / 2; return b !== base && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }));
      if (boxes.some(function (b) { return String(b.content).indexOf(TOLD[k[0]]) >= 0; })) out[k[0]] = { base: base, boxes: boxes };
    });
    return out;
  }
  /* list(row, W) -> { id: { x, y, w, h } } in pixels of a list W wide, for the boxes on its base */
  function list(row, W) { var B = row.base.box, s = W / B.w, out = {}; row.boxes.forEach(function (b) { var x = b.box; if (b !== row.base) out[b.id] = { x: (x.x - B.x) * s, y: (x.y - B.y) * s, w: x.w * s, h: x.h * s }; }); return out; }
  /* foot(row, W, H) -> { id: { x, y, w, h } } in pixels of a line W x H */
  function foot(row, W, H) {
    var B = row.base.box, s = LINE.units / B.h, out = {};
    row.boxes.forEach(function (b) { var x = b.box, left = (x.x - B.x) * s, right = (B.x + B.w - x.x - x.w) * s; out[b.id] = b === row.base ? { x: 0, y: 0, w: W, h: H } : { x: left <= right ? left : W - right - x.w * s, y: (x.y - B.y) * s + (H - LINE.units) / 2, w: x.w * s, h: x.h * s }; }); return out;
  }
  /* bar(p, W, H, away, finger) -> { id: { x, y, w, h } } in pixels of a bar W x H; a box that is away is not in it */
  function bar(p, W, H, away, finger) {
    var B = p.base.box, s = H / B.h, out = {}, all = [];
    p.boxes.forEach(function (b) { var x = b.box; if (b === p.base) out[b.id] = { x: 0, y: 0, w: W, h: H }; else if (!away[b.id]) all.push({ id: b.id, x: (x.x - B.x) * s, y: (x.y - B.y) * s, w: x.w * s, h: x.h * s }); });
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
  root.Exp7ComposerBar = Object.freeze({ BAR: BAR, FOOT: FOOT, LIST: LIST, TOLD: TOLD, ASKS: ASKS, LINE: LINE, MOST: MOST, parts: parts, bar: bar, foot: foot, list: list });
})(globalThis);
