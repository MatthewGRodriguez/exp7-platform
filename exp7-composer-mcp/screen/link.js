/* Exp7ComposerLink: how what is built in one box does things to other boxes. A built page runs sealed in a frame of its own; wrap
 * puts globalThis.exp7 in it, and each call is a message to the composer, which does it or says why not. Nothing else gets out.
 *   exp7.page(id)               show that page (in Preview only, from a box on the page shown)
 *   exp7.show(group, state)     show that state of that group, whatever page it is on (in Preview only); its boxes hear it, and which it is when they start: exp7.on('state', f(state))
 *   exp7.get(key), set(key, v)  the layout's shared data: one value a key, any JSON; set with no value takes the key away
 *   exp7.watch(key, f)          f(value) now, and each time any box changes it
 *   exp7.send(to, name, v)      to a box, or to every box of a group, on any page
 *   exp7.on(name, f)            f(v, from) when a box sends that here
 *   exp7.on('page', f)          f(id) with the page that is shown, when it starts and at each turn: for a box on every page, that looks another way on some
 *   exp7.ask(what, x)           a promise of what Exp7 itself answers (planner.js), a schedule or a function of the app's own circuit: the answer, or { why } when there is none; it never fails
 * One app with another (apps.js). The app that has the data gives, and the other one takes; it names it outright, exp7.app('todo'):
 *   exp7.lend(key)              other apps may read that key of the shared data, and hear each change
 *   exp7.offer(name, f)         other apps may ask for that: f(value, app) does it, and what it gives back, or a promise of it, is the answer
 *   exp7.app(id).watch(key, f)  f(value) now, and at each change; f(undefined, why) when there is none to be had
 *   exp7.app(id).ask(name, v)   a promise of the answer, or of { why }; it never fails
 *   exp7.apps(kind).list()     a promise of [{ id, name }], the apps here that offer that kind, or of { why }; the kind is named outright, exp7.apps('score')
 *   exp7.apps(kind).ask(id, v)  one of them is asked for that; a promise of the answer, or of { why }
 *   exp7.box                    this box's id
 * A page out of sight (on another page, in another state) stops painting: what it asks to do at the next frame (requestAnimationFrame) waits till it is seen.
 * All else in it goes on, so it can be told what to show before it is shown.
 * The shared data is the composer's, saved with the layout. Strict fail: a call that can't be done changes nothing, and a
 * function of the page's that fails, fails alone. */
(function (root) {
  'use strict';
  /* bound driven: a key is a name of at most 80 characters; the shared data of a layout is at most 1 MiB as JSON */
  var KEY = /^[A-Za-z][A-Za-z0-9_.]{0,79}$/, MAX_DATA = 1048576;
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* runtime(start): runs in the built page, before anything of its own; it can use nothing from outside itself. A key this page
   * has set and not heard back about (mine) keeps its own value till then, so an answer to an older set never undoes a newer one */
  function runtime(start) {
    var data = start.data, watch = {}, on = {}, mine = {}, asks = {}, asked = 0, offers = {}, looks = {}, looked = 0, has = Object.prototype.hasOwnProperty;
    function copy(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
    function get(k) { return has.call(data, k) ? copy(data[k]) : undefined; }
    function run(fs, args) { (fs || []).slice().forEach(function (f) { try { f.apply(null, args()); } catch (e) { console.error(e); } }); }
    function put(k, there, v) {
      if (there ? has.call(data, k) && JSON.stringify(data[k]) === JSON.stringify(v) : !has.call(data, k)) return;
      if (there) data[k] = v; else delete data[k];
      if (has.call(watch, k)) run(watch[k], function () { return [get(k)]; });
    }
    function say(m) { parent.postMessage(m, '*'); }
    function listen(all, k, f) { if (!has.call(all, k)) all[k] = []; all[k].push(f); }
    /* seen: whether it is in sight; later: what waits for that, by the number it was given (below 0, as the browser's own are above); gave: the browser's number since */
    var seen = true, later = [], gave = {}, count = 0, tick = globalThis.requestAnimationFrame, untick = globalThis.cancelAnimationFrame;
    if (typeof tick === 'function') {
      globalThis.requestAnimationFrame = function (f) { if (seen) return tick.call(globalThis, f); later.push({ id: --count, f: f }); return count; };
      globalThis.cancelAnimationFrame = function (id) { if (id < 0) { later = later.filter(function (x) { return x.id !== id; }); id = gave[id]; } if (id !== undefined) untick.call(globalThis, id); };
    }
    function sight(on) { seen = on; if (on) { var l = later; later = []; gave = {}; l.forEach(function (x) { gave[x.id] = tick.call(globalThis, x.f); }); } }
    addEventListener('message', function (e) {
      var m = e.data; if (e.source !== parent || !m) return;
      if (m.exp7 === 'seen') sight(m.seen === true);
      else if (m.exp7 === 'set') { if (m.yours) mine[m.key]--; if (!mine[m.key]) put(m.key, m.there, m.value); }
      else if (m.exp7 === 'data') { Object.keys(data).concat(Object.keys(m.data)).forEach(function (k) { if (!mine[k]) put(k, has.call(m.data, k), m.data[k]); }); }
      else if (m.exp7 === 'answer' && has.call(asks, m.n)) { var give = asks[m.n]; delete asks[m.n]; give(copy(m.answer)); }
      else if (m.exp7 === 'lent' && has.call(looks, m.n)) run([looks[m.n]], function () { return [copy(m.value), m.why]; });
      else if (m.exp7 === 'do') {
        new Promise(function (ok) { if (!has.call(offers, m.name)) throw new Error('it offers no ' + m.name); ok(offers[m.name](copy(m.value), m.app)); })
          .then(function (v) { say({ exp7: 'done', n: m.n, value: copy(v) }); }).then(null, function (e) { console.error(e); say({ exp7: 'done', n: m.n, why: 'it could not be done: ' + String(e && e.message || e) }); });
      }
      else if (m.exp7 === 'got' && has.call(on, m.name)) run(on[m.name], function () { return [copy(m.value), m.from]; });
    });
    function question(m, x) { return new Promise(function (ok) { try { m.value = copy(x); } catch (e) { return ok({ why: 'what is asked is JSON' }); } m.n = ++asked; asks[m.n] = ok; say(m); }); }
    globalThis.exp7 = Object.freeze({
      box: start.box,
      page: function (id) { say({ exp7: 'page', page: id }); },
      show: function (group, state) { say({ exp7: 'show', group: group, state: state }); },
      get: get,
      set: function (k, v) { k = String(k); v = copy(v); mine[k] = (mine[k] || 0) + 1; put(k, v !== undefined, v); say({ exp7: 'set', key: k, there: v !== undefined, value: v }); },
      watch: function (k, f) { listen(watch, k, f); run([f], function () { return [get(k)]; }); },
      send: function (to, name, v) { say({ exp7: 'send', to: to, name: name, value: copy(v) }); },
      on: function (name, f) { listen(on, name, f); },
      ask: function (what, x) { return question({ exp7: 'ask', what: String(what) }, x); },
      lend: function (k) { say({ exp7: 'lend', key: String(k) }); },
      offer: function (name, f) { offers[String(name)] = f; say({ exp7: 'offer', name: String(name) }); },
      app: function (id) { id = String(id); return Object.freeze({
        ask: function (name, v) { return question({ exp7: 'to', app: id, name: String(name) }, v); },
        watch: function (k, f) { looks[++looked] = f; say({ exp7: 'look', app: id, key: String(k), n: looked }); }
      }); },
      apps: function (kind) { kind = String(kind); return Object.freeze({
        list: function () { return question({ exp7: 'kind', kind: kind }); },
        ask: function (id, v) { return question({ exp7: 'to', app: String(id), name: kind, kind: kind }, v); }
      }); }
    });
    say({ exp7: 'hello' });
  }
  /* what a built page may load: what it holds itself, and nothing from anywhere else. (Where it runs must also refuse frames from
   * elsewhere, or a page could go to another address: the platform does, and so does the composer's host) */
  var CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:">';
  /* wrap(html, box, data) -> the page with that and exp7 in it, right after its doctype, so they are there before any script of the
   * page's */
  function wrap(html, box, data) {
    var at = /^(\s|<!--[\s\S]*?-->)*<!doctype[^>]*>/i.exec(html), n = at ? at[0].length : 0;
    /* the data can hold any text, </script> too: no < of it is written as one */
    return html.slice(0, n) + CSP + '<script>(' + runtime.toString() + ')(' + JSON.stringify({ box: box, data: data }).replace(/</g, '\\u003c') + ')</script>' + html.slice(n);
  }
  /* set(data, m) -> the data with that done, or why not */
  function set(data, m) {
    if (typeof m.key !== 'string' || !KEY.test(m.key)) return 'a shared value\'s name is a letter, then letters, digits, _ or ., 80 characters at most';
    var next = Object.assign({}, data); delete next[m.key]; if (m.there) next[m.key] = m.value;
    var text; try { text = JSON.stringify(next); } catch (e) { return 'a shared value is JSON'; }
    return text.length > MAX_DATA ? 'the shared data would be over 1 MB' : JSON.parse(text);
  }
  root.Exp7ComposerLink = Object.freeze({ wrap: wrap, set: set, own: own });
})(globalThis);
