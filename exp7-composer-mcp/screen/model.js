/* Exp7ComposerModel: what the screen can do to a layout, with no page. Every change is an op, a plain object; run(G, layout, op)
 * gives the changed layout, the same layout when the op is already so, or a string saying why it can't be done. An op names what
 * it was made from (was), so the ops not saved yet can be run again on a layout that was changed elsewhere: each one works or
 * fails alone. Boxes are listed front first. G is Exp7ComposerGeometry. */
(function (root) {
  'use strict';
  function sorted(v) { return Array.isArray(v) ? v.map(sorted) : v !== null && typeof v === 'object' ? Object.keys(v).sort().reduce(function (o, k) { o[k] = sorted(v[k]); return o; }, {}) : v; }
  function same(a, b) { return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)); }
  function boxOf(L, id) { return L.boxes.filter(function (b) { return b.id === id; })[0]; }
  function groupOf(L, id) { return (L.groups || []).filter(function (g) { return g.id === id; })[0]; }
  function members(L, gid) { return L.boxes.filter(function (b) { return b.group === gid; }); }
  /* pages: a layout with pages lists their ids, and each box is on one of them; a layout without is one page, '' here. pageOf(b):
   * the page a box is on. on(L, p): the boxes of page p, front first. The list and the depths run through the whole layout, so a
   * page keeps its order whatever happens on another */
  function pages(L) { return L.pages || ['']; }
  function pageOf(b) { return b.page === undefined ? '' : b.page; }
  /* On every page (Matthew 2026-12-31: "a check box for a group / layer to be in every page, and if a page wants to change it for a specific one it can"): a box with all: true is
   * one box, seen on every page but those in its but. page stays the one it was made on. A page's own version of it is a box of that page alone, like the shared one (its id).
   * What is together goes together (kin): a group, and pieces with the box that draws them. isOn(b, p): whether page p has box b */
  function isOn(b, p) { return b.all === true ? (b.but || []).indexOf(p) < 0 : pageOf(b) === p; }
  function on(L, p) { return L.boxes.filter(function (b) { return isOn(b, p); }); }
  /* pageFor(L, b, p): page p when it has the box, or else the first that does */
  function pageFor(L, b, p) { return isOn(b, p) ? p : pages(L).filter(function (x) { return isOn(b, x); })[0] || pageOf(b); }
  function where(b) { return JSON.stringify(b.all === true ? [true, (b.but || []).slice().sort()] : pageOf(b)); }
  function placed1(b, as) { var c = without(without(without(b, 'all'), 'but'), 'page'); if (as.page !== undefined) c.page = as.page; if (as.all) c.all = true; if (as.but) c.but = as.but; return c; }
  /* kin(L, ids): these boxes and all that goes with them, front first */
  function kin(L, ids) {
    var has = {}, more = true; ids.forEach(function (i) { has[i] = true; });
    while (more) { more = false; L.boxes.forEach(function (b) { if (!has[b.id] && L.boxes.some(function (x) { return has[x.id] && ((b.group !== undefined && x.group === b.group) || x.by === b.id || b.by === x.id); })) has[b.id] = more = true; }); }
    return L.boxes.filter(function (b) { return has[b.id]; });
  }
  /* away(L, p): what is shared and left out of page p, with no version of its own there: a list of kins */
  function away(L, p) { var out = [], had = {}; L.boxes.forEach(function (b) { if (b.all !== true || isOn(b, p) || had[b.id]) return; var k = kin(L, [b.id]); k.forEach(function (x) { had[x.id] = true; }); if (!L.boxes.some(function (x) { return isOn(x, p) && k.some(function (y) { return x.like === y.id; }); })) out.push(k); }); return out; }
  /* A group can have states (Matthew 2026-12-29: "a page like feature but for each individual layer / group"): a list of { id, name, brief? }, of which one is
   * shown, the first to begin with. A box of the group is in one of them (its state), or in every one (none). shows(L, b, at): whether box b is seen
   * when group g is at state at(g) */
  function statesOf(g) { return (g && g.states) || []; }
  function stateOf(g, id) { return statesOf(g).filter(function (s) { return s.id === id; })[0]; }
  function shows(L, b, at) { return b.state === undefined || at(groupOf(L, b.group)) === b.state; }
  /* paged(L, more): a layout without pages, on page1, with these after it. A page's brief is in briefs, by page id */
  function paged(L, more) { return Object.assign({}, L, { pages: ['page1'].concat(more), boxes: L.boxes.map(function (b) { return Object.assign({}, b, { page: 'page1' }); }) }); }
  function pageBrief(L, p) { return L.briefs && Object.prototype.hasOwnProperty.call(L.briefs, p) ? L.briefs[p] : ''; }
  function briefed(L, all) { var out = without(L, 'briefs'); if (Object.keys(all).length) out.briefs = all; return out; }
  /* pieces (screen/pieces.js): a box by another one (by, its id) is drawn by it, inside its page. That one is on the same page, and by none itself. piecesOf(L, id): the
   * pieces of box id, front first. drawers(L, b): the boxes that could draw b, which draws none itself */
  function piecesOf(L, id) { return L.boxes.filter(function (b) { return b.by === id; }); }
  function drawers(L, b) { return piecesOf(L, b.id).length ? [] : L.boxes.filter(function (h) { return where(h) === where(b) && h.id !== b.id && h.by === undefined; }); }
  function without(o, k) { var c = Object.assign({}, o); delete c[k]; return c; }

  /* built(G, L, boxes, groups): the layout with these boxes and groups. A group of fewer than 2 goes, one with states when it has none; a box is in no state its group has not, and by no box that can't draw it. Depths stay when the
   * composer takes them; else each box gets its own, in the order listed. */
  function built(G, L, boxes, groups) {
    var used = (groups || []).filter(function (g) { return boxes.filter(function (b) { return b.group === g.id; }).length > (statesOf(g).length ? 0 : 1); });
    boxes = boxes.map(function (b) { var g = used.filter(function (g) { return g.id === b.group; })[0]; if (b.group !== undefined && !g) b = without(b, 'group'); return b.state === undefined || stateOf(g, b.state) ? b : without(b, 'state'); });
    /* a box put in a group, or drawn by a box, that is on every page is there too; one like a box that is gone, or not shared any more, is just a box */
    function as(b, h) { return h && h.all === true && where(h) !== where(b) ? placed1(b, h) : b; }
    boxes = boxes.map(function (b) { return b.group === undefined ? b : as(b, boxes.filter(function (x) { return x.group === b.group && x.all === true; })[0]); });
    boxes = boxes.map(function (b) { return b.by === undefined ? b : as(b, boxes.filter(function (x) { return x.id === b.by; })[0]); });
    boxes = boxes.map(function (b) { return b.like === undefined || (b.all !== true && boxes.some(function (x) { return x.id === b.like && x.all === true && !isOn(x, pageOf(b)); })) ? b : without(b, 'like'); });
    boxes = boxes.map(function (b) { return b.by === undefined || boxes.some(function (h) { return h.id === b.by && h.by === undefined && where(h) === where(b); }) ? b : without(b, 'by'); });
    var out = without(Object.assign({}, L, { boxes: boxes }), 'groups');
    if (used.length) out.groups = used;
    if (boxes.length && G.depthWhy(boxes) !== null) out.boxes = boxes.map(function (b, i) { return Object.assign({}, b, { depth: boxes.length - i }); });
    return out;
  }
  function put(G, L, id, f) { return built(G, L, L.boxes.map(function (b) { return b.id === id ? f(b) : b; }), L.groups); }
  /* units(boxes): one page's boxes as they are stacked: a box alone, or a run of one group's boxes */
  function units(boxes) {
    var out = [];
    boxes.forEach(function (b) { var u = out[out.length - 1]; if (b.group !== undefined && u && u.group === b.group) u.boxes.push(b); else out.push({ group: b.group, boxes: [b] }); });
    return out;
  }
  function flat(us) { return us.reduce(function (a, u) { return a.concat(u.boxes); }, []); }
  function swap(a, i, j) { var c = a.slice(), t = c[i]; c[i] = c[j]; c[j] = t; return c; }
  function moved(a, i, j) { var c = a.slice(), x = c.splice(i, 1)[0]; c.splice(j, 0, x); return c; }
  function newDepths(boxes) { return boxes.map(function (b, i) { return Object.assign({}, b, { depth: boxes.length - i }); }); }

  var OPS = {
    /* move { boxes: [{ id, was, to }] }: where boxes are, their size and turn. Left, top, width, height and turn are a field each: the ones not changed here stay as they are there by now */
    move: function (G, L, op) {
      var why = null, out = L.boxes.slice();
      op.boxes.forEach(function (m) {
        var i = out.findIndex(function (b) { return b.id === m.id; }); if (why) return;
        if (i < 0) { why = 'that box is gone'; return; }
        var is = out[i].box, to = Object.assign({}, m.to), two = false; if (same(is, m.to)) return;
        Object.keys(to).forEach(function (k) { if (is[k] === m.was[k] || is[k] === to[k]) return; if (to[k] === m.was[k]) to[k] = is[k]; else two = true; }); if (two) { why = out[i].name + ' was moved elsewhere'; return; }
        why = G.boxWhy(to); if (!why) out[i] = Object.assign({}, out[i], { box: to });
      });
      return why || (same(out, L.boxes) ? L : built(G, L, out, L.groups));
    },
    /* text { id, field: name | brief, was, to } */
    text: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone';
      if (b[op.field] === op.to) return L;
      if (b[op.field] !== op.was) return 'the ' + op.field + ' of ' + b.name + ' was changed elsewhere';
      if (op.field === 'name' && (!op.to.trim() || op.to.length > G.NAME)) return 'a name is 1 to ' + G.NAME + ' characters';
      return put(G, L, op.id, function (x) { var c = Object.assign({}, x); c[op.field] = op.to; return c; });
    },
    groupname: function (G, L, op) {
      var g = groupOf(L, op.id); if (!g) return 'that group is gone';
      if (g.name === op.to) return L;
      if (g.name !== op.was) return 'the name of ' + g.name + ' was changed elsewhere';
      if (!op.to.trim() || op.to.length > G.NAME) return 'a name is 1 to ' + G.NAME + ' characters';
      return Object.assign({}, L, { groups: L.groups.map(function (x) { return x.id === op.id ? Object.assign({}, x, { name: op.to }) : x; }) });
    },
    /* groupbrief { id, was, to }, pagebrief { id, was, to }: a brief for a whole group or page. An empty one goes. A layout without
     * pages (id '') gets page1 to put it on */
    groupbrief: function (G, L, op) {
      var g = groupOf(L, op.id), has = g && (g.brief || ''); if (!g) return 'that group is gone';
      if (has === op.to) return L;
      if (has !== op.was) return 'the brief of ' + g.name + ' was changed elsewhere';
      return Object.assign({}, L, { groups: L.groups.map(function (x) { return x !== g ? x : op.to.trim() ? Object.assign({}, x, { brief: op.to }) : without(x, 'brief'); }) });
    },
    pagebrief: function (G, L, op) {
      if (pages(L).indexOf(op.id) < 0) return 'that page is gone';
      var has = pageBrief(L, op.id); if (has === op.to) return L;
      if (has !== op.was) return 'the brief of that page was changed elsewhere';
      var out = L.pages ? L : paged(L, []), all = without(out.briefs || {}, op.id || 'page1'); if (op.to.trim()) all[op.id || 'page1'] = op.to;
      return briefed(out, all);
    },
    add: function (G, L, op) {
      if (boxOf(L, op.box.id)) return same(without(boxOf(L, op.box.id), 'depth'), without(op.box, 'depth')) ? L : 'there is another box ' + op.box.id;
      if (pages(L).indexOf(pageOf(op.box)) < 0) return 'the page of ' + op.box.name + ' is gone';
      if (op.box.group !== undefined && (!groupOf(L, op.box.group) || (op.box.state !== undefined && !stateOf(groupOf(L, op.box.group), op.box.state)))) return 'the state of ' + op.box.name + ' is gone';
      if (L.boxes.length >= G.MAX) return 'a layout holds at most ' + G.MAX + ' boxes';
      /* a box of a group goes in front of the group's, where they are */
      var at = op.box.group === undefined ? 0 : L.boxes.findIndex(function (b) { return b.group === op.box.group; }), out = L.boxes.slice(); out.splice(at, 0, op.box);
      return built(G, L, newDepths(out), L.groups);
    },
    remove: function (G, L, op) {
      var left = L.boxes.filter(function (b) { return op.ids.indexOf(b.id) < 0; });
      return left.length === L.boxes.length ? L : built(G, L, left, L.groups);
    },
    /* order { id | group, by: -1 forward | 1 backward, page }: past the next box or group on that page (its own, when it says none); a box in a group moves inside it */
    order: function (G, L, op) {
      var b = op.group !== undefined ? members(L, op.group)[0] : boxOf(L, op.id); if (!b) return 'that box is gone';
      var p = pageFor(L, b, op.page), us = units(on(L, p)), i = us.findIndex(function (u) { return op.group !== undefined ? u.group === op.group : u.boxes.some(function (b) { return b.id === op.id; }); });
      if (op.group === undefined && us[i].boxes.length > 1) {
        /* past the next one that can be seen with it: not one of another state */
        var j = us[i].boxes.findIndex(function (b) { return b.id === op.id; }), k = j + op.by, apart = function (x) { return x && x.state !== undefined && b.state !== undefined && x.state !== b.state; }; while (apart(us[i].boxes[k])) k += op.by;
        if (k < 0 || k >= us[i].boxes.length) return us[i].boxes[j].name + ' is already at the ' + (op.by < 0 ? 'front' : 'back') + ' of its group';
        us[i] = { group: us[i].group, boxes: moved(us[i].boxes, j, k) };
      } else {
        if (i + op.by < 0 || i + op.by >= us.length) return 'it is already at the ' + (op.by < 0 ? 'front' : 'back');
        us = swap(us, i, i + op.by);
      }
      /* the page's boxes, in their new order, in the places its boxes have in the whole list */
      var next = flat(us);
      return built(G, L, newDepths(L.boxes.map(function (x) { return isOn(x, p) ? next.shift() : x; })), L.groups);
    },
    /* group { ids, group: { id, name }, state }: these boxes become one group, together where the front one is; with a group that is
     * there already, they join it, in this state of it */
    group: function (G, L, op) {
      var gone = op.ids.filter(function (id) { return !boxOf(L, id); }); if (gone.length) return 'a box of that group is gone';
      var into = groupOf(L, op.group.id), isIn = function (b) { return op.ids.indexOf(b.id) >= 0 || (into && b.group === into.id); };
      var all = L.boxes.filter(isIn).map(function (b) { return into && b.group === into.id ? b : Object.assign(without(b, 'state'), { group: op.group.id }, op.state === undefined ? {} : { state: op.state }); });
      if (all.length < 2) return 'a group is 2 boxes or more';
      if (all.some(function (b) { return where(b) !== where(all[0]); })) return all.some(function (b) { return b.all; }) ? 'the boxes of a group are all on every page, or none is' : 'a group is on one page';
      var at = L.boxes.findIndex(isIn), out = L.boxes.slice(0, at).concat(all, L.boxes.slice(at).filter(function (b) { return !isIn(b); }));
      return built(G, L, newDepths(out), (L.groups || []).concat(into ? [] : [op.group]));
    },
    /* split { id, stays, boxes, group: { id, name }, first: { id, name }, own: [{ id, name, brief, boxes, there }], states: [{ page, brief, group: { id, name }, boxes }] }: what is in the box becomes
     * boxes of their own, each { id, name, box: { x, y, w, h }, brief, every, by }, front first, placed in the box's own pixels, from its top left corner. They are a group, in the box's
     * place in the list, or join the box's group. One by another of them, or by the box, is a piece of it. With stays the box is one of them still, behind the others, as it is: what is
     * built in it, its brief and what sends to it; else it goes, its brief, with the changes asked for, is the group's (the page's, when one box is all there is), and from says which box it
     * was, with the names of its reference images, which are in that box's folder still: it is on each new group, and on a new box that is in none of these.
     * A state that takes the box's place (a game's end, a settings screen) is a page of its own, after the box's, with its boxes a group there and a brief that says when it shows. A
     * state of a part, while the rest goes on (own: a level, a pause), is one of the group's: one it has (there), or a new one, after the one called first when it had none. boxes are in
     * the state the box is in, or in that first one, but for those in every one */
    split: function (G, L, op) {
      var b = boxOf(L, op.id), why = null, ids = L.boxes.map(function (x) { return x.id; }); if (!b) return 'there is no box ' + op.id;
      var mine = op.boxes.concat.apply(op.boxes, op.own.map(function (s) { return s.boxes; })), sets = [mine].concat(op.states.map(function (s) { return s.boxes; })), all = [].concat.apply([], sets);
      if (b.by !== undefined) return b.name + ' is a piece of ' + boxOf(L, b.by).name + ', and stays one box'; if (!op.stays && piecesOf(L, b.id).length) return b.name + ' draws its pieces, so it stays';
      if (op.stays ? !all.length : all.length < 2 || !op.boxes.some(function (p) { return p.by === undefined; })) return op.stays ? 'there is nothing to take out of it' : 'a box is split into 2 boxes or more, one at least on its own page that shows itself';
      if (L.boxes.length - (op.stays ? 0 : 1) + all.length > G.MAX) return 'a layout holds at most ' + G.MAX + ' boxes';
      if (pages(L).length + op.states.length > G.MAX) return 'a layout has at most ' + G.MAX + ' pages';
      all.forEach(function (p, i) {
        var x = p.box, is = 'box ' + (i + 1) + (p.name ? ' (' + p.name + ')' : ''); if (why) return;
        if (ids.indexOf(p.id) >= 0) why = 'there is another box ' + p.id;
        else if (!p.name.trim() || p.name.length > G.NAME) why = is + ': a name is 1 to ' + G.NAME + ' characters';
        else if (!p.brief.trim()) why = is + ': a brief is a text';
        else if (!(x.w >= 1 && x.h >= 1 && x.x >= 0 && x.y >= 0 && x.x + x.w <= b.box.w + 0.01 && x.y + x.h <= b.box.h + 0.01)) why = is + ' is not inside the box, which is ' + b.box.w + ' x ' + b.box.h;
        else if (p.by !== undefined && !(op.stays && p.by === b.id && mine.indexOf(p) >= 0) && !sets.filter(function (l) { return l.indexOf(p) >= 0; })[0].some(function (h) { return h.id === p.by && h.by === undefined; })) why = is + ' is by ' + p.by + ', which is no box on its page that shows itself';
        ids.push(p.id);
      });
      var g0 = groupOf(L, b.group), had = statesOf(g0), fresh = op.own.filter(function (s) { return !s.there; });
      if (!why && fresh.length && !had.length && !op.first.name.trim()) return 'the first state needs a name';
      if (had.length + fresh.length + (had.length ? 0 : 1) > G.MAX) return 'a group has at most ' + G.MAX + ' states';
      op.own.forEach(function (s, i) { var is = 'state ' + (i + 1) + ' of the group'; if (why) return; if (!s.boxes.length) why = is + ' has no box'; else if (s.there ? !stateOf(g0, s.id) : stateOf(g0, s.id)) why = is + ' was changed elsewhere'; else if (s.there) return; else if (!s.name.trim() || s.name.length > G.NAME) why = is + ': a name is 1 to ' + G.NAME + ' characters'; else if (!s.brief.trim()) why = is + ': a brief is a text'; });
      op.states.forEach(function (s, i) {
        var is = 'state ' + (i + 1) + (s.group.name ? ' (' + s.group.name + ')' : ''); if (why) return;
        if (!s.boxes.length) why = is + ' has no box'; else if (pages(L).indexOf(s.page) >= 0) why = 'there is another page ' + s.page;
        else if (!s.group.name.trim() || s.group.name.length > G.NAME) why = is + ': a name is 1 to ' + G.NAME + ' characters';
        else if (!s.brief.trim()) why = is + ': a brief is a text';
        else if (groupOf(L, s.group.id)) why = 'there is another group ' + s.group.id;
      });
      if (why) return why;
      if (op.states.length && !L.pages) { L = paged(L, []); b = boxOf(L, op.id); }
      var into = b.group, from = Object.assign({ box: b.id }, b.images ? { images: b.images } : {}), brief = !op.stays && b.brief.trim() ? b.brief : '', groups = L.groups || [];
      if (b.changes && !op.stays) brief = (brief ? brief + '\n\n' : '') + b.changes.map(function (c) { return '- ' + c; }).join('\n');
      if (into === undefined && groupOf(L, op.group.id)) return 'there is another group ' + op.group.id;
      function put(ps, page, gid, own, state) { return ps.map(function (p) { return Object.assign({ id: p.id, name: p.name, box: placed(G, b.box, p.box), depth: 1, brief: p.brief }, gid === undefined ? {} : { group: gid }, page === undefined ? {} : { page: page }, page === b.page && b.all ? { all: true } : {}, page === b.page && b.but ? { but: b.but } : {}, own ? { from: from } : {}, state === undefined || p.every ? {} : { state: state }, p.by === undefined ? {} : { by: p.by }); }); }
      /* alone: no group is needed: one box is all there is, or the box stays and what is new are pieces of it, in no state */
      var alone = into === undefined && !op.own.length && (op.stays ? mine.every(function (p) { return p.by === b.id; }) : op.boxes.length === 1), gid = into !== undefined ? into : alone ? undefined : op.group.id;
      var made = put(op.boxes, b.page, gid, !op.stays && (into !== undefined || alone), had.length ? b.state : fresh.length ? op.first.id : undefined), briefs = Object.assign({}, L.briefs || {});
      if (alone && brief) { brief = (pageBrief(L, b.page) ? pageBrief(L, b.page) + '\n\n' : '') + brief; briefs[b.page] = brief; }
      var states = fresh.length ? { states: (had.length ? had : [op.first]).concat(fresh.map(function (s) { return { id: s.id, name: s.name, brief: s.brief }; })) } : {};
      if (into !== undefined) groups = groups.map(function (g) { return g.id === into ? Object.assign({}, g, states) : g; });
      else if (!alone) groups = groups.concat([Object.assign({ id: op.group.id, name: op.group.name }, brief ? { brief: brief } : {}, states, op.stays ? {} : { from: from })]);
      /* the other states' boxes are in front of what is behind all of them: the last ones that are in every state */
      var back = op.boxes.length; while (back && op.boxes[back - 1].every) back--;
      made = made.slice(0, back).concat([].concat.apply([], op.own.map(function (s) { return put(s.boxes, b.page, gid, !op.stays && into !== undefined, s.id); })), made.slice(back));
      /* a box that stays and draws something in another state is there in every one */
      var kept = !op.stays ? [] : [gid === undefined ? b : Object.assign(op.own.some(function (s) { return s.boxes.some(function (p) { return p.by === b.id; }); }) ? without(b, 'state') : Object.assign({}, b), { group: gid })];
      made = made.concat(kept);
      op.states.forEach(function (s) {
        var one = s.boxes.length === 1; made = made.concat(put(s.boxes, s.page, one ? undefined : s.group.id, one && !op.stays)); briefs[s.page] = s.brief;
        if (!one) groups = groups.concat([Object.assign({ id: s.group.id, name: s.group.name }, op.stays ? {} : { from: from })]);
      });
      var at = L.boxes.indexOf(b), out = L.boxes.slice(0, at).concat(made, L.boxes.slice(at + 1));
      if (op.states.length) { var n = L.pages.indexOf(b.page) + 1; L = Object.assign({}, L, { pages: L.pages.slice(0, n).concat(op.states.map(function (s) { return s.page; }), L.pages.slice(n)) }); }
      return built(G, briefed(L, briefs), newDepths(out), groups);
    },
    /* drawnby { id, by }: the box a piece of that one, or, with no by, a box that shows itself */
    drawnby: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone'; if (b.by === op.by) return L;
      if (op.by !== undefined && !drawers(L, b).some(function (h) { return h.id === op.by; })) return boxOf(L, op.by) ? 'that box can\'t draw ' + b.name : 'that box is gone';
      return put(G, L, op.id, function (x) { return op.by === undefined ? without(x, 'by') : Object.assign({}, x, { by: op.by }); });
    },
    /* ungroup { group }, leave { id }: out of the group, standing where they stand (a box that leaves goes in front of it) */
    ungroup: function (G, L, op) { return groupOf(L, op.group) ? built(G, L, L.boxes.map(function (b) { return b.group === op.group ? without(without(b, 'group'), 'state') : b; }), L.groups) : L; },
    leave: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone'; if (b.group === undefined) return L;
      var at = L.boxes.findIndex(function (x) { return x.group === b.group; }), rest = L.boxes.filter(function (x) { return x.id !== b.id; });
      rest.splice(at, 0, without(without(b, 'group'), 'state'));
      return built(G, L, newDepths(rest), L.groups);
    },
    /* addstate { group: { id, name }, box, first, state }: one more state of the group, after the others, with nothing in it yet. The first time, the boxes there are go
     * in one called first. A box in no group (box) becomes a group of its own for it, with its name */
    addstate: function (G, L, op) {
      var g = groupOf(L, op.group.id), b = op.box !== undefined ? boxOf(L, op.box) : null; if (g && stateOf(g, op.state.id)) return L;
      if (!g && (!b || b.group !== undefined)) return op.box === undefined ? 'that group is gone' : b ? b.name + ' is in a group already' : 'that box is gone';
      if (statesOf(g).length >= G.MAX) return 'a group has at most ' + G.MAX + ' states';
      var next = Object.assign({}, g || op.group, { states: (statesOf(g).length ? g.states : [op.first]).concat([op.state]) }), isIn = function (x) { return g ? x.group === g.id : x === b; };
      return built(G, L, statesOf(g).length ? L.boxes : L.boxes.map(function (x) { return isIn(x) ? Object.assign({}, x, { group: next.id, state: op.first.id }) : x; }), g ? L.groups.map(function (x) { return x === g ? next : x; }) : (L.groups || []).concat([next]));
    },
    /* removestate { group, id, ids }: the state and its boxes, which are these. When one is left the group has no states, and its boxes are just its boxes */
    removestate: function (G, L, op) {
      var g = groupOf(L, op.group); if (!stateOf(g, op.id)) return L;
      var gone = members(L, g.id).filter(function (b) { return b.state === op.id; }), left = g.states.filter(function (s) { return s.id !== op.id; });
      if (gone.some(function (b) { return op.ids.indexOf(b.id) < 0; })) return 'a box was put in that state elsewhere, so it stays';
      var next = left.length > 1 ? Object.assign({}, g, { states: left }) : without(g, 'states'), rest = L.boxes.filter(function (b) { return gone.indexOf(b) < 0; });
      if (!rest.some(function (b) { return b.group === g.id; })) return 'the other states have no box, so this one stays';
      return built(G, L, rest, L.groups.map(function (x) { return x === g ? next : x; }));
    },
    /* statetext { group, id, field: name | brief, was, to }: an empty brief goes */
    statetext: function (G, L, op) {
      var g = groupOf(L, op.group), s = stateOf(g, op.id); if (!s) return 'that state is gone'; var has = s[op.field] || '';
      if (has === op.to) return L; if (has !== op.was) return 'the ' + op.field + ' of ' + s.name + ' was changed elsewhere';
      if (op.field === 'name' && (!op.to.trim() || op.to.length > G.NAME)) return 'a name is 1 to ' + G.NAME + ' characters';
      var n = Object.assign({}, s); n[op.field] = op.to; if (op.field === 'brief' && !op.to.trim()) delete n.brief;
      return Object.assign({}, L, { groups: L.groups.map(function (x) { return x !== g ? x : Object.assign({}, g, { states: g.states.map(function (y) { return y === s ? n : y; }) }); }) });
    },
    /* instate { id, state }: the box in this state of its group; with none, in every state */
    instate: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone'; if (b.state === op.state) return L;
      if (op.state !== undefined && !stateOf(groupOf(L, b.group), op.state)) return 'that state is gone';
      return put(G, L, op.id, function (x) { return op.state === undefined ? without(x, 'state') : Object.assign({}, x, { state: op.state }); });
    },
    /* image { id, name, on: true | false }: a reference image's file name on or off a box */
    image: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone';
      var has = b.images || [], is = has.indexOf(op.name) >= 0; if (is === op.on) return L;
      if (op.on && has.length >= IMAGES) return 'a box has at most ' + IMAGES + ' reference images';
      var next = op.on ? has.concat([op.name]) : has.filter(function (n) { return n !== op.name; });
      return put(G, L, op.id, function (x) { return next.length ? Object.assign({}, x, { images: next }) : without(x, 'images'); });
    },
    /* groupimage { group, name, on, from }: a reference image on or off a group, for all its boxes together. from: off the ones of the box it was made of */
    groupimage: function (G, L, op) {
      var g = groupOf(L, op.group); if (!g) return 'that group is gone';
      var own = g.images || [], old = (g.from && g.from.images) || [], has = op.from ? old : own, off = has.filter(function (n) { return n !== op.name; });
      if (op.on) { if (own.concat(old).indexOf(op.name) >= 0) return L; if (own.length + old.length >= IMAGES) return 'a group has at most ' + IMAGES + ' reference images'; off = own.concat([op.name]); } else if (off.length === has.length) return L;
      var next = op.from ? Object.assign({}, g, { from: off.length ? Object.assign({}, g.from, { images: off }) : without(g.from, 'images') }) : off.length ? Object.assign({}, g, { images: off }) : without(g, 'images');
      return Object.assign({}, L, { groups: L.groups.map(function (x) { return x === g ? next : x; }) });
    },
    /* ask { id, at, text }: one more change asked for, the at-th (0 first). unask { id, at, text }: that one taken back */
    ask: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone';
      var has = b.changes || []; if (has[op.at] === op.text) return L;
      if (!op.text.trim()) return 'a change is a text';
      if (has.length >= CHANGES) return b.name + ' has ' + CHANGES + ' changes already: put them in its brief, and take them off here';
      return put(G, L, op.id, function (x) { return Object.assign({}, x, { changes: has.concat([op.text]) }); });
    },
    unask: function (G, L, op) {
      var b = boxOf(L, op.id); if (!b) return 'that box is gone';
      var has = b.changes || []; if (has[op.at] !== op.text) return 'the changes of ' + b.name + ' were changed elsewhere';
      var next = has.filter(function (c, i) { return i !== op.at; }); return put(G, L, op.id, function (x) { return next.length ? Object.assign({}, x, { changes: next }) : without(x, 'changes'); });
    },
    /* layoutname { was, to }: the layout's name, the app's on the platform */
    layoutname: function (G, L, op) {
      if (L.name === op.to) return L; if (L.name !== op.was) return 'the name of the layout was changed elsewhere';
      if (!op.to.trim() || op.to.length > G.NAME) return 'a name is 1 to ' + G.NAME + ' characters';
      return Object.assign({}, L, { name: op.to });
    },
    /* shape { keep }: on the platform the app keeps the artboard's shape; else it fills the window */
    shape: function (G, L, op) { return (L.shape === 'keep') === op.keep ? L : op.keep ? Object.assign({}, L, { shape: 'keep' }) : without(L, 'shape'); },
    /* addpage { id }: one more page, after the others, with nothing on it. The first time, the boxes there are go on page1 */
    addpage: function (G, L, op) {
      if (pages(L).indexOf(op.id) >= 0) return L;
      if (pages(L).length >= G.MAX) return 'a layout has at most ' + G.MAX + ' pages';
      return L.pages ? Object.assign({}, L, { pages: L.pages.concat([op.id]) }) : paged(L, [op.id]);
    },
    /* everypage { ids, on, page }: these boxes, with all that goes with them, are on every page; or, off, on this one alone. A page's own version of them is then just its box */
    everypage: function (G, L, op) {
      var all = kin(L, op.ids), has = {}; if (!all.length || op.ids.some(function (i) { return !boxOf(L, i); })) return 'that box is gone'; if (!L.pages) return 'the layout has one page';
      if (L.pages.indexOf(op.page) < 0) return 'that page is gone'; all.forEach(function (b) { has[b.id] = true; }); if (all.every(function (b) { return (b.all === true) === op.on; })) return L;
      return built(G, L, L.boxes.map(function (b) { return !has[b.id] ? b : op.on ? without(Object.assign({}, b, { all: true }), 'like') : placed1(b, { page: op.page }); }), L.groups);
    },
    /* ownpage { ids, page, boxes: { id: new id }, groups: { id: new id } }: page gets its own version of these shared boxes, to be changed there alone; the others keep the shared one */
    ownpage: function (G, L, op) {
      var all = kin(L, op.ids); if (!all.length || all.some(function (b) { return b.all !== true; })) return 'that is not on every page any more'; if (pages(L).indexOf(op.page) < 0) return 'that page is gone';
      if (all.some(function (b) { return !isOn(b, op.page); })) return 'that page has its own already'; if (L.boxes.length + all.length > G.MAX) return 'a layout holds at most ' + G.MAX + ' boxes';
      if (all.some(function (b) { return !op.boxes[b.id] || boxOf(L, op.boxes[b.id]); })) return 'the boxes were changed elsewhere'; var gs = (L.groups || []).filter(function (g) { return all.some(function (b) { return b.group === g.id; }); }); if (gs.some(function (g) { return !op.groups[g.id] || groupOf(L, op.groups[g.id]); })) return 'the groups were changed elsewhere';
      var mine = all.map(function (b) { var c = Object.assign(placed1(without(b, 'from'), { page: op.page }), { id: op.boxes[b.id], like: b.id }); if (b.group !== undefined) c.group = op.groups[b.group]; if (b.by !== undefined) c.by = op.boxes[b.by]; return c; });
      var last = L.boxes.lastIndexOf(all[all.length - 1]), out = L.boxes.map(function (b) { return all.indexOf(b) >= 0 ? Object.assign({}, b, { but: (b.but || []).concat([op.page]) }) : b; }); out.splice.apply(out, [last + 1, 0].concat(mine));
      return built(G, L, newDepths(out), (L.groups || []).concat(gs.map(function (g) { return Object.assign(without(g, 'from'), { id: op.groups[g.id] }); })));
    },
    /* onpage { ids, page, on, own }: these shared boxes are left out of page (on: false), or are there again (on: true), in place of its own version, own, which goes */
    onpage: function (G, L, op) {
      var all = kin(L, op.ids), own = op.own || []; if (!all.length || all.some(function (b) { return b.all !== true; })) return 'that is not on every page any more'; if (pages(L).indexOf(op.page) < 0) return 'that page is gone';
      if (all.every(function (b) { return isOn(b, op.page) === op.on; })) return L; var gone = L.boxes.filter(function (b) { return op.on && pageOf(b) === op.page && all.some(function (x) { return x.id === b.like; }); }); gone = gone.length ? kin(L, gone.map(function (b) { return b.id; })) : [];
      if (gone.some(function (b) { return own.indexOf(b.id) < 0; })) return 'a box was put with it elsewhere, so it stays'; if (!op.on && pages(L).filter(function (p) { return isOn(all[0], p); }).length < 2) return 'it is on this page alone: delete it instead';
      return built(G, L, L.boxes.filter(function (b) { return gone.indexOf(b) < 0; }).map(function (b) { if (all.indexOf(b) < 0) return b; var but = op.on ? (b.but || []).filter(function (p) { return p !== op.page; }) : (b.but || []).concat([op.page]); return but.length ? Object.assign({}, b, { but: but }) : without(b, 'but'); }), L.groups);
    },
    /* removepage { id, ids }: the page and its boxes, which are these; the last page stays, and so does what is on every page */
    removepage: function (G, L, op) {
      if (!L.pages || L.pages.indexOf(op.id) < 0) return L;
      if (L.pages.length < 2) return 'a layout has one page or more';
      function own(b) { return b.all !== true && pageOf(b) === op.id; }
      if (L.boxes.some(function (b) { return own(b) && op.ids.indexOf(b.id) < 0; })) return 'a box was put on that page elsewhere, so it stays';
      var left = L.pages.filter(function (p) { return p !== op.id; });
      return built(G, Object.assign({}, briefed(L, without(L.briefs || {}, op.id)), { pages: left }), L.boxes.filter(function (b) { return !own(b); }).map(function (b) {
        if (b.all !== true) return b; var but = (b.but || []).filter(function (p) { return p !== op.id; }), c = without(b, 'but'); if (but.length) c.but = but; if (c.page === op.id) c = Object.assign({}, c, { page: left.filter(function (p) { return isOn(c, p); })[0] || left[0] }); return c; }), L.groups);
    },
    /* restore { was, to }: undo, only on the layout it is an undo of */
    restore: function (G, L, op) { return same(L, op.to) ? L : same(L, op.was) ? op.to : 'the layout was changed elsewhere, so there is nothing to undo'; }
  };
  var IMAGES = 6, CHANGES = 12;
  function run(G, L, op) { return OPS[op.do](G, L, op); }

  /* ---- two at once ----
   * rebase(G, base, L, ops, taken) -> { layout, kept, clash: [{ op, why }], ids: [{ kind, from, to, group }] }: what was done here (ops, in order, on base) done on L, which somebody else changed since base. Each op names what it was made
   * from, so one on another box, or on another field, goes on top; one on a field that was changed there too does not, and is in clash with why. A box that is deleted here and was changed there is a clash
   * too: what was written in it would be gone. What was made new on both sides under one id (box2, group1, page2) is two things, so the one made here gets a free id (ids: which); but for an op that may
   * be there already, since it was sent and no answer came (maybe). kept: the ops that did something,
   * as they are then. taken: ids no new box may have (as added's) */
  function rebase(G, base, L, ops, taken) {
    var theirs = L, own = {}, kept = [], clash = [], ids = [], made = {}; ops = ops.slice(); taken = taken || []; ops.forEach(function (o) { makes(base, o).forEach(function (m) { made[m.kind + ' ' + (m.group || '') + ' ' + m.id] = true; }); });
    function is(M, kind, id, g) { return kind === 'box' ? !!boxOf(M, id) : kind === 'group' ? !!groupOf(M, id) : kind === 'page' ? (M.pages || ['page1']).indexOf(id) >= 0 : !!stateOf(groupOf(M, g), id); }
    function fresh(kind, g) { var n = 1, u = kind === 'box' ? taken : []; while (u.indexOf(kind + n) >= 0 || is(L, kind, kind + n, g) || is(base, kind, kind + n, g) || own[kind + ' ' + (g || '') + ' ' + kind + n] || made[kind + ' ' + (g || '') + ' ' + kind + n]) n++; return kind + n; }
    for (var i = 0; i < ops.length; i++) {
      if (!base.pages && L.pages) ops[i] = onPage1(ops[i]);
      makes(base, ops[i]).forEach(function (m) {
        var k = m.kind + ' ' + (m.group || '') + ' ' + m.id; if (own[k] || is(base, m.kind, m.id, m.group)) return; var to = m.id;
        if (is(L, m.kind, m.id, m.group) && !ops[i].maybe) { to = fresh(m.kind, m.group); ids.push({ kind: m.kind, from: m.id, to: to, group: m.group }); for (var j = i; j < ops.length; j++) ops[j] = renamed(ops[j], m.kind, m.id, to, m.group, L); }
        own[m.kind + ' ' + (m.group || '') + ' ' + to] = true;
      });
      var op = ops[i], lost = op.do === 'remove' || op.do === 'removepage' || op.do === 'removestate' ? op.ids.map(function (id) { return [boxOf(base, id), boxOf(theirs, id)]; }).filter(function (p) { return p[0] && p[1] && !same(without(p[0], 'depth'), without(p[1], 'depth')); })[0] : null;
      var n = lost ? lost[1].name + ' was changed elsewhere, so it was not deleted' : run(G, L, op);
      /* one that wanted to the front and is there is done */
      if (typeof n === 'string') { if (op.do !== 'order' || !/ already at the /.test(n)) clash.push({ op: op, why: n }); } else if (n !== L) { L = n; kept.push(op); }
    }
    return { layout: L, kept: kept, clash: clash, ids: ids };
  }
  /* makes(base, op): the ids an op gives to something that may be new */
  function makes(base, op) {
    function v(o, kind) { return Object.keys(o).map(function (k) { return { kind: kind, id: o[k] }; }); }
    return op.do === 'add' ? [{ kind: 'box', id: op.box.id }] : op.do === 'group' ? [{ kind: 'group', id: op.group.id }] : op.do === 'addpage' ? [{ kind: 'page', id: op.id }] : op.do === 'ownpage' ? v(op.boxes, 'box').concat(v(op.groups, 'group')) :
      op.do === 'addstate' ? [{ kind: 'group', id: op.group.id }].concat(groupOf(base, op.group.id) ? [{ kind: 'state', id: op.state.id, group: op.group.id }] : []) : [];
  }
  /* renamed(op, kind, from, to, g, L): the op with that id another one, wherever it names it */
  function renamed(op, kind, from, to, g, L) {
    var o = JSON.parse(JSON.stringify(op)), d = o.do; function one(x, k) { if (x && x[k] === from) x[k] = to; } function list(x, k) { if (x && x[k]) x[k] = x[k].map(function (i) { return i === from ? to : i; }); } function keys(x, k) { if (x[k]) Object.keys(x[k]).forEach(function (a) { var b = x[k][a] === from ? to : x[k][a]; delete x[k][a]; x[k][a === from ? to : a] = b; }); }
    if (kind === 'box') { if ('text order image ask unask drawnby leave instate'.split(' ').indexOf(d) >= 0) one(o, 'id'); list(o, 'ids'); list(o, 'own'); one(o, 'by'); if (d === 'move') o.boxes.forEach(function (b) { one(b, 'id'); }); if (d === 'add') { one(o.box, 'id'); one(o.box, 'by'); one(o.box, 'like'); } if (d === 'addstate') one(o, 'box'); if (d === 'ownpage') keys(o, 'boxes'); }
    if (kind === 'group') { if (d === 'groupname' || d === 'groupbrief') one(o, 'id'); if (typeof o.group === 'string') one(o, 'group'); else one(o.group, 'id'); if (d === 'add') one(o.box, 'group'); if (d === 'ownpage') keys(o, 'groups'); }
    if (kind === 'page') { if (d === 'pagebrief' || d === 'addpage' || d === 'removepage') one(o, 'id'); one(o, 'page'); if (d === 'add') one(o.box, 'page'); }
    if (kind === 'state') { if ((d === 'statetext' || d === 'removestate') && o.group === g) one(o, 'id'); if (d === 'addstate' && o.group.id === g) one(o.state, 'id'); if (d === 'group' && o.group.id === g) one(o, 'state'); if (d === 'add' && o.box.group === g) one(o.box, 'state'); if (d === 'instate' && (boxOf(L, o.id) || {}).group === g) one(o, 'state'); }
    return o;
  }
  /* onPage1(op): an op on a layout that was one page then and has pages now: what there was is on page1 */
  function onPage1(op) { var o = Object.assign({}, op); if (o.do === 'pagebrief' && o.id === '') o.id = 'page1'; if (o.page === '') o.page = 'page1'; if (o.do === 'add' && o.box.page === undefined) o.box = Object.assign({}, o.box, { page: 'page1' }); return o; }
  /* differs(a, b) -> what somebody did between layout a and b, as [{ id, name, what: [words] }]: a box each, with its id; then a group, and the layout itself */
  function differs(a, b) {
    var out = [], by = function (x, y, all) { return all.filter(function (k) { return !same(x[k[0]] === undefined ? null : x[k[0]], y[k[0]] === undefined ? null : y[k[0]]); }).map(function (k) { return k[1]; }).filter(function (w, i, l) { return l.indexOf(w) === i; }); };
    b.boxes.forEach(function (y) { var x = boxOf(a, y.id), w = x ? by(x, y, [['name', 'name'], ['brief', 'brief'], ['changes', 'changes asked for'], ['images', 'reference images'], ['box', 'place or size'], ['group', 'group'], ['state', 'state'], ['page', 'page'], ['all', 'page'], ['but', 'page'], ['by', 'drawn by'], ['like', 'page']]) : ['new']; if (w.length) out.push({ id: y.id, name: y.name, what: w }); });
    a.boxes.forEach(function (x) { if (!boxOf(b, x.id)) out.push({ id: x.id, name: x.name, what: ['deleted'] }); });
    (b.groups || []).forEach(function (y) { var x = groupOf(a, y.id), w = x ? by(x, y, [['name', 'name'], ['brief', 'brief'], ['images', 'reference images'], ['states', 'states']]) : []; if (w.length) out.push({ name: 'the group ' + y.name, what: w }); });
    var w = by(a, b, [['name', 'name'], ['pages', 'pages'], ['briefs', 'page briefs'], ['shape', 'shape']]), ids = function (x, y) { return x.boxes.map(function (q) { return q.id; }).filter(function (i) { return boxOf(y, i); }); }; if (!same(ids(a, b), ids(b, a))) w.push('which box is in front'); if (!same(a.board, b.board)) w.push('artboard'); if (w.length) out.push({ name: 'the layout', what: w }); return out;
  }

  /* placed(G, x, p): p, in the pixels of box x from its top left corner, as a box on the artboard, turned as x is */
  function placed(G, x, p) {
    var t = x.turn * Math.PI / 180, dx = p.x + p.w / 2 - x.w / 2, dy = p.y + p.h / 2 - x.h / 2, cx = x.x + x.w / 2 + dx * Math.cos(t) - dy * Math.sin(t), cy = x.y + x.h / 2 + dx * Math.sin(t) + dy * Math.cos(t);
    return { x: G.snap(cx - p.w / 2, 0.01), y: G.snap(cy - p.h / 2, 0.01), w: G.snap(p.w, 0.01), h: G.snap(p.h, 0.01), turn: x.turn };
  }
  /* split(L, b, boxes, states, taken, first, stays): the op that splits box b into these ({ name, box, brief, every, by }), and these states ({ name, brief, boxes, of }) on pages of
   * their own, or, of 'group', as states of its group (the one it has of that name, or a new one, after the one called first), with ids that are free. by: the name of the box that
   * draws it: one of these on its page, or b, when it stays. taken: as added's */
  function split(L, b, boxes, states, taken, first, stays) {
    var used = L.boxes.map(function (x) { return x.id; }).concat(taken), gs = (L.groups || []).map(function (g) { return g.id; }), ps = L.pages || ['page1'], had = statesOf(groupOf(L, b.group)), ss = had.length ? had.map(function (s) { return s.id; }) : ['state1'];
    function next(prefix, all) { var id = prefix + free(prefix, all); all.push(id); return id; } ps = ps.slice();
    function named(list) { return list.map(function (p) { return Object.assign({ id: next('box', used), name: p.name, box: p.box, brief: p.brief }, p.every ? { every: true } : {}, p.by === undefined ? {} : { by: p.by }); }); }
    /* the names in by, as ids; one that is no box there stays the name, and is refused */
    function drawn(sets, self) { var all = [].concat.apply([], sets), shows = all.filter(function (p) { return p.by === undefined; }).map(function (p) { return [p.name, p.id]; }).concat(self ? [[b.name, b.id]] : []); all.forEach(function (p) { if (p.by === undefined) return; var h = shows.filter(function (x) { return x[0] === p.by; })[0]; if (h) p.by = h[1]; }); }
    var mine = named(boxes), own = states.filter(function (s) { return s.of === 'group'; }).map(function (s) { var is = had.filter(function (h) { return h.name === s.name; })[0]; return Object.assign({ id: is ? is.id : next('state', ss), name: s.name, brief: s.brief, boxes: named(s.boxes) }, is ? { there: true } : {}); });
    var group = { id: next('group', gs), name: b.name }, away = states.filter(function (s) { return s.of !== 'group'; }).map(function (s) { return { page: next('page', ps), brief: s.brief, group: { id: next('group', gs), name: s.name }, boxes: named(s.boxes) }; });
    drawn([mine].concat(own.map(function (s) { return s.boxes; })), !!stays); away.forEach(function (s) { drawn([s.boxes], false); });
    return { do: 'split', id: b.id, stays: !!stays, boxes: mine, group: group, first: { id: 'state1', name: first || 'State 1' }, own: own, states: away };
  }
  function free(prefix, taken) { for (var n = 1; ; n++) if (taken.indexOf(prefix + n) < 0) return n; }
  /* newPage(L): an id for one more page (page1 is the page a layout without pages is) */
  function newPage(L) { return 'page' + free('page', L.pages || ['page1']); }
  function newState(g) { var n = free('state', statesOf(g).length ? g.states.map(function (s) { return s.id; }) : ['state1']); return { id: 'state' + n, name: 'State ' + n }; }
  /* added(G, L, taken, page, group, state, by): a new box in the middle of the artboard, on this page (in this state of this group, a piece of box by, when given), off any box there that has its very place. taken: ids it can't have (a
   * box that failed to read, a box deleted before whose result is still there) */
  function added(G, L, taken, page, group, state, by) {
    var there = on(L, page), a = G.boardRect(L.board), n = free('box', L.boxes.map(function (b) { return b.id; }).concat(taken)), w = Math.min(600, a[2] / 2, a[3] / 2);
    var box = { x: G.snap((a[2] - w) / 2, 10), y: G.snap((a[3] - w) / 2, 10), w: G.snap(w, 10), h: G.snap(w, 10), turn: 0 };
    for (var i = 0; i < there.length && there.some(function (b) { return b.box.x === box.x && b.box.y === box.y; }); i++) box = Object.assign({}, box, { x: box.x + 50, y: box.y + 50 });
    return { do: 'add', box: Object.assign({ id: 'box' + n, name: 'Box ' + n, box: box, depth: 1, brief: '' }, page === '' ? {} : { page: page }, group === undefined ? {} : { group: group }, state === undefined ? {} : { state: state }, by === undefined ? {} : { by: by }) };
  }
  /* owned(L, ids, page, taken): the op that gives page its own version of these shared boxes, with ids that are free */
  function owned(L, ids, page, taken) {
    var used = L.boxes.map(function (b) { return b.id; }).concat(taken), gs = (L.groups || []).map(function (g) { return g.id; }), op = { do: 'ownpage', ids: ids, page: page, boxes: {}, groups: {} };
    kin(L, ids).forEach(function (b) { var n = 'box' + free('box', used); used.push(n); op.boxes[b.id] = n; if (b.group !== undefined && !op.groups[b.group]) { var g = 'group' + free('group', gs); gs.push(g); op.groups[b.group] = g; } }); return op;
  }
  function newGroup(L) { var n = free('group', (L.groups || []).map(function (g) { return g.id; })); return { id: 'group' + n, name: 'Group ' + n }; }
  /* parked(G, L, b): no part of the box is on the artboard. back(G, L, b): the box moved just far enough to be on it whole
   * (or from its left and top edge, when it is bigger) */
  function parked(G, L, b) { var a = G.boardRect(L.board); return G.apart(b.box, { x: a[0], y: a[1], w: a[2] - a[0], h: a[3] - a[1], turn: 0 }); }
  function back(G, L, b) {
    var a = G.boardRect(L.board), r = G.reach([b.box]);
    function by(lo, hi, from, to) { return lo < from || hi - lo > to - from ? from - lo : hi > to ? to - hi : 0; }
    return Object.assign({}, b.box, { x: G.snap(b.box.x + by(r[0], r[2], a[0], a[2]), 0.01), y: G.snap(b.box.y + by(r[1], r[3], a[1], a[3]), 0.01) });
  }
  function noBrief(L) { return L.boxes.filter(function (b) { return !b.brief.trim(); }); }
  /* state(b, asks, results, changes): none (no brief), new (nothing built), change (built, but for changes asked for since), old (built
   * from another brief) or built */
  function state(b, asks, results, changes) { var r = Object.prototype.hasOwnProperty.call(results, b.id) ? results[b.id] : null; return !b.brief.trim() ? 'none' : !r ? 'new' : r.ask !== asks[b.id] ? changes && Object.prototype.hasOwnProperty.call(changes, b.id) ? 'change' : 'old' : 'built'; }
  function toBuild(L, asks, results, changes) { return L.boxes.filter(function (b) { var s = state(b, asks, results, changes); return s === 'new' || s === 'old' || s === 'change'; }); }
  /* sendText(L, asks, results, changes, only): the message Send posts: the boxes to build, the ones to change, the ones built from the brief they have now, and the
   * ones with no brief, which are skipped. only: the id of the one box it is about */
  function sendText(L, asks, results, changes, only) {
    function ids(bs) { return bs.map(function (b) { return b.id; }).join(', ') + '.'; }
    var is = function (b) { return state(b, asks, results, changes); }, all = toBuild(L, asks, results, changes).filter(function (b) { return !only || b.id === only; }), alter = all.filter(function (b) { return is(b) === 'change'; }), go = all.filter(function (b) { return is(b) !== 'change'; });
    var none = only ? [] : noBrief(L), done = only ? [] : L.boxes.filter(function (b) { return is(b) === 'built'; });
    return 'The Exp7 composer sent layout ' + L.id + ' (' + L.name + ').' + (go.length || !alter.length ? ' To build: ' + ids(go) : '') + (alter.length ? ' To change: ' + ids(alter) : '') + (done.length ? ' Built already: ' + ids(done) : '') + (none.length ? ' Skipped, with no brief: ' + ids(none) : '') + ' Read it with read_layout.';
  }
  /* fixText(L, b, errors): the message Ask for a fix posts, with the first thing that failed */
  function fixText(L, b, errors) { return 'The Exp7 composer asks to fix box ' + b.id + ' (' + b.name + ') of layout ' + L.id + ' (' + L.name + '): what is built in it fails (' + JSON.stringify(errors[0]) + '). Read its errors with read_layout and what is built with read_result, and mend that alone.'; }
  /* newId(name, taken): a layout id from a name: its letters and digits, with a number after when that is taken */
  function newId(name, taken) { var s = name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^[^A-Za-z]+|_+$/g, '').toLowerCase().slice(0, 32) || 'layout', n = 1, id = s; while (taken.indexOf(id) >= 0) id = s + '_' + (++n); return id; }
  /* splitText(L, b, results): the message Split into boxes posts: by what is built in the box, or by its brief when nothing is yet */
  function splitText(L, b, results) { return 'The Exp7 composer asks to split box ' + b.id + ' (' + b.name + ') of layout ' + L.id + ' (' + L.name + ') into boxes, with pieces, states and pages where it has them, by ' + (Object.prototype.hasOwnProperty.call(results, b.id) ? 'what is built in it' : 'its brief') + '. Read it with read_layout, then use split_box.'; }
  /* splitSays(was, now, id): what a split of box id made, in a line: how many boxes, pieces, states and pages */
  function splitSays(was, now, id) {
    function n(k, one) { return k + ' ' + one + (k === 1 ? '' : one === 'box' ? 'es' : 's'); }
    function all(L) { return (L.groups || []).reduce(function (k, g) { return k + statesOf(g).length; }, 0); }
    var made = now.boxes.filter(function (b) { return !boxOf(was, b.id); }), ps = made.filter(function (b) { return b.by !== undefined; }).length, bs = made.length - ps, st = all(now) - all(was), pg = pages(now).length - pages(was).length, stays = !!boxOf(now, id);
    var also = [stays && bs ? n(bs, 'box') : '', ps ? n(ps, 'piece') : '', st > 0 ? n(st, 'state') : ''].filter(Boolean);
    return boxOf(was, id).name + (stays ? ' stays' : ' is ' + n(bs, 'box') + ' now') + (also.length ? ', with ' + (also.length > 1 ? also.slice(0, -1).join(', ') + ' and ' : '') + also[also.length - 1] + (stays ? ' more' : '') : '') + (pg ? ', on ' + (pg + 1) + ' pages' : '') + '. Undo puts it back.';
  }
  /* boardFrame(G, L, w, h): the artboard, and only it, fitted in a stage w by h: a box dragged off it shrinks nothing */
  function boardFrame(G, L, w, h) { return G.frameOf({ name: L.name, layers: [], board: L.board }, [0, 0, w, h], null, 16); }
  root.Exp7ComposerModel = Object.freeze({ IMAGES: IMAGES, CHANGES: CHANGES, same: same, run: run, rebase: rebase, renamed: renamed, differs: differs, pages: pages, pageOf: pageOf, isOn: isOn, pageFor: pageFor, kin: kin, away: away, owned: owned, where: where, pageBrief: pageBrief, on: on, newPage: newPage, statesOf: statesOf, stateOf: stateOf, shows: shows, newState: newState, units: units, boxOf: boxOf, groupOf: groupOf, members: members, added: added, split: split, piecesOf: piecesOf, drawers: drawers, newGroup: newGroup, parked: parked, back: back, noBrief: noBrief, state: state, toBuild: toBuild, sendText: sendText, splitText: splitText, splitSays: splitSays, fixText: fixText, newId: newId, boardFrame: boardFrame });
})(globalThis);
