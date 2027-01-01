/* Exp7ComposerApps: one app working with another (exp7.offer, exp7.lend, exp7.app in link.js). An app owns its data: no other app reads or changes it but in the
 * ways it gives. The owner runs, out of sight, beside the app that works with it, so its own code does each change and what it gives is as it is now.
 *   uses(content) -> the ids of the apps that a built page names, as exp7.app('id'): these it may work with, and no others
 *   kinds(content) -> the kinds of app that a built page names, as exp7.apps('score'): of any app that offers that by name, it may ask that, and nothing else
 *   gives(content) -> what a built page offers by a name written out, as exp7.offer('score', ...): the kinds it is
 *   desk(data, post) -> what one running app gives. data(): its shared data now; post(box, m): to the box of that id
 *     .hear(box, m) -> true when the message was the desk's: a box offers to do something, lends a key, or has done what was asked
 *     .ask(app, name, value) -> a promise of the answer of the box that offers it, or { why }
 *     .look(key, f) f(value) now and at each change, or f(undefined, why) when the app does not lend it
 *     .moved()      its data changed
 *   reach(m, me, other, reply, list) -> true when the message asks for another app; other(id, kind): a promise of { desk } or { why }, kind when it is asked for as one of a kind;
 *     list(kind): the apps of a kind, [{ id, name }], or { why }, or a promise of it
 * The platform's lean file has this word for word (block layout-apps). Strict fail: what can't be done is answered with why, and changes nothing.
 * Bound driven: 4 other apps at a time, 4 kinds, a question or an answer of at most 1 MiB as JSON, 5 seconds for an app to start giving and 10 to answer. */
(function (root) {
  'use strict';
  var MAX = 1048576, MOST = 4, START = 5000, ANSWER = 10000, KEY = /^[A-Za-z][A-Za-z0-9_.]{0,79}$/;
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function found(re, content) { var m, out = []; while ((m = re.exec(content))) if (out.indexOf(m[2]) < 0) out.push(m[2]); return out; }
  function uses(content) { return found(/exp7\s*\.\s*app\s*\(\s*(['"])([A-Za-z][A-Za-z0-9_]{0,39})\1\s*\)/g, content); }
  function kinds(content) { return found(/exp7\s*\.\s*apps\s*\(\s*(['"])([A-Za-z][A-Za-z0-9_]{0,39})\1\s*\)/g, content); }
  function gives(content) { return found(/exp7\s*\.\s*offer\s*\(\s*(['"])([A-Za-z][A-Za-z0-9_]{0,39})\1\s*,/g, content); }
  function fits(v) { try { var t = JSON.stringify(v); return t === undefined || t.length <= MAX; } catch (e) { return false; } }
  function named(k) { return typeof k === 'string' && KEY.test(k); }
  function desk(data, post) {
    var offers = Object.create(null), lent = Object.create(null), calls = Object.create(null), looks = [], count = 0, up = false;
    setTimeout(function () { up = true; looks.forEach(tell); }, START);
    /* tell(l): a look hears the value when it is another than it heard last; or why there is none, once */
    function tell(l) {
      if (lent[l.key]) { var v = own(data(), l.key) ? data()[l.key] : undefined, t = JSON.stringify([v]); if (t !== l.last) { l.last = t; l.f(v); } }
      else if (up && l.last !== null) { l.last = null; l.f(undefined, 'it does not lend ' + l.key); }
    }
    function when(name) { return new Promise(function (ok) { var t0 = Date.now(); (function look() { if (offers[name] !== undefined || up || Date.now() - t0 > START) ok(offers[name]); else setTimeout(look, 25); })(); }); }
    return {
      hear: function (box, m) {
        if (m.exp7 === 'offer') { if (named(m.name)) offers[m.name] = box; }
        else if (m.exp7 === 'lend') { if (named(m.key)) { lent[m.key] = true; looks.forEach(tell); } }
        else if (m.exp7 === 'done') { var c = calls[m.n]; if (c && c.box === box) { delete calls[m.n]; c.ok(m.why !== undefined ? { why: String(m.why) } : fits(m.value) ? m.value : { why: 'the answer is over 1 MB' }); } }
        else return false;
        return true;
      },
      ask: function (app, name, value) {
        if (!named(name)) return Promise.resolve({ why: 'what is asked has a name' }); if (!fits(value)) return Promise.resolve({ why: 'what is asked is over 1 MB' });
        return when(name).then(function (box) {
          if (box === undefined) return { why: 'it offers no ' + name };
          return new Promise(function (ok) { var n = ++count; calls[n] = { box: box, ok: ok }; setTimeout(function () { if (calls[n]) { delete calls[n]; ok({ why: 'it did not answer' }); } }, ANSWER); post(box, { exp7: 'do', n: n, name: name, value: value, app: app }); });
        });
      },
      look: function (key, f) { if (!named(key)) return f(undefined, 'a key is a name'); var l = { key: key, f: f }; looks.push(l); tell(l); },
      moved: function () { looks.forEach(tell); }
    };
  }
  function reach(m, me, other, reply, list) {
    if (m.exp7 === 'kind') {
      Promise.resolve(list && named(m.kind) ? list(m.kind) : { why: 'nothing here reaches another app' }).then(null, function () { return { why: 'the apps could not be read' }; }).then(function (l) { reply({ exp7: 'answer', n: m.n, answer: l }); });
      return true;
    }
    if (m.exp7 !== 'to' && m.exp7 !== 'look') return false;
    var it = typeof m.app === 'string' ? m.app : ''; function no(why) { reply(m.exp7 === 'to' ? { exp7: 'answer', n: m.n, answer: { why: why } } : { exp7: 'lent', n: m.n, why: why }); }
    /* one of a kind is asked for that kind only, whatever else it offers */
    var kind = m.exp7 === 'to' && m.kind !== undefined ? String(m.kind) : undefined;
    other(it, kind).then(function (o) {
      if (o.why !== undefined) return no(o.why);
      if (m.exp7 === 'look') return o.desk.look(m.key, function (v, why) { reply({ exp7: 'lent', n: m.n, value: v, why: why }); });
      return o.desk.ask(me, kind === undefined ? m.name : kind, m.value).then(function (a) { reply({ exp7: 'answer', n: m.n, answer: a }); });
    }).then(null, function () { no('it could not be reached'); });
    return true;
  }
  root.Exp7ComposerApps = Object.freeze({ uses: uses, kinds: kinds, gives: gives, desk: desk, reach: reach, MOST: MOST });
})(globalThis);
