/* Exp7Planner: what a built box can ask Exp7 itself (exp7.ask in link.js). Two things: schedule, the platform's own planner (FindSchedule, in the circuit language), and circuit, a function of the app's own circuit.
 *   ask(L, F, what, x, src) -> the answer, or { why }. L, F: Exp7Lang and Exp7Fail, ready; src: the app's circuit, or undefined when it has none
 *   read(L, F, src) -> { calls, invalid } of a circuit, or { why }: what can be called, each as { name, params, result }, and what is wrong in it, each as a line of text
 * The platform answers its apps with it, and the composer's server the boxes that are being built, both with the circuit language of the platform's lean file, so a
 * box gets the same answer in both. This file is in the lean word for word (block layout-planner).
 *   schedule { slots, jobs, free, early?, effort?, seed? } -> { jobs: { id: { start, end, choice } | { skipped: true } }, given: ranks given up }
 *     Time is in whole slots, from 0 to slots; what a slot is (15 minutes of a day) is the box's own affair.
 *     free: { who or what: how much of it there is }: one number, a list of one for each slot, or a list of [from, to, amount]; none outside those
 *     jobs: { id: { length, uses?, after?, windows?, choices?, only?, pin?, was?, skip? } }
 *       length slots, using { who or what: how much } all the while; after: ids of jobs that end before it starts; windows: a list of [from, to] it lies whole in one of
 *       choices: other ways to do it, in place of length and uses, each { length, uses?, rank?, needs? }: a rank is what it costs to take that one (0 the best), needs { job id: [its choices that will do] }
 *       only: the one choice to take; pin: the slot it starts in; was: { start, choice } it had before, kept where that costs nothing
 *       skip: what it costs to leave it out, when it may be (not for a job that others come after); without it a job that can't be fitted leaves no schedule at all
 *     early: true: each job then starts as early as it can with the rest where they are; the search itself does not care when, inside a window. One with a pin, or found where it was, stays
 *     It gives up as little rank as it can, then moves as few jobs as it can. It is a search: effort 1 to 10 (1) looks longer. The same question has the same answer.
 *   circuit { call, with?, atlas? } -> { value }
 *     call: a <computes> or <reads> function of the app's circuit (M.F for a <public> one of a module); with: { its parameters by name }; atlas: what the circuit reads as Atlas
 *     It works an answer out and changes nothing: the box keeps what it wants kept with exp7.set. A whole number does for a float; an int takes nothing else
 * Strict fail: a question that is not one is answered with why, and nothing is guessed. Bound driven: 200 jobs, 16 choices of one, 5000 slots, 50 of free;
 * a circuit of 256 KiB, and the language's own bounds for each call (200,000 steps). */
(function (root) {
  'use strict';
  var SRC = 'need := struct{of:string, choices:[]int}\nchoice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}\nwindow := struct{from:int, to:int}\nplace := struct{choice:int, start:int}\njob := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}\nspot := struct{job:string, choice:int, start:int}\nGo(Jobs:[string]job, Free:[string][]int, Seed:int, Changes:int)<computes><decides>:[]spot =\n  R := FindSchedule[Jobs, Free, Seed, Changes]\n  for (K : Keys(Jobs), P := R[K]) { spot{job := K, choice := P(0), start := P(1)} }\n';
  var JOBS = 200, CHOICES = 16, SLOTS = 5000, KINDS = 50, CHANGES = 4000, circuits = new WeakMap();
  function whole(n, lo, hi) { return Number.isInteger(n) && n >= lo && n <= hi; }
  function rec(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function only(o, may) { return Object.keys(o).filter(function (k) { return may.indexOf(k) < 0; })[0]; }

  /* asked(x) -> { jobs, free, seed, changes } as FindSchedule takes them, or why not */
  function asked(x) {
    if (!rec(x)) return 'a schedule is asked with { slots, jobs, free }'; var odd = only(x, ['slots', 'jobs', 'free', 'early', 'effort', 'seed']); if (odd) return 'a schedule has no ' + odd;
    if (!whole(x.slots, 1, SLOTS)) return 'slots is a whole number from 1 to ' + SLOTS;
    if (!rec(x.free) || Object.keys(x.free).length > KINDS) return 'free is { who or what: how much }, ' + KINDS + ' at most'; if (!rec(x.jobs)) return 'jobs is { id: job }';
    var ids = Object.keys(x.jobs); if (!ids.length || ids.length > JOBS) return 'there are 1 to ' + JOBS + ' jobs';
    if (x.effort !== undefined && !whole(x.effort, 1, 10)) return 'effort is a whole number from 1 to 10'; if (x.seed !== undefined && !whole(x.seed, 0, 1e9)) return 'seed is a whole number';
    if (x.early !== undefined && typeof x.early !== 'boolean') return 'early is true or false';
    var why = null, free = Object.create(null), jobs = Object.create(null);
    Object.keys(x.free).forEach(function (k) {
      var f = x.free[k], a = []; if (why) return;
      for (var i = 0; i < x.slots; i++) a.push(0);
      if (whole(f, 0, 1e6)) a = a.map(function () { return f; });
      else if (Array.isArray(f) && f.every(function (w) { return Array.isArray(w) && w.length === 3 && whole(w[0], 0, x.slots) && whole(w[1], w[0], x.slots) && whole(w[2], 0, 1e6); })) f.forEach(function (w) { for (var i = w[0]; i < w[1]; i++) a[i] = w[2]; });
      else if (Array.isArray(f) && f.length === x.slots && f.every(function (n) { return whole(n, 0, 1e6); })) a = f.slice();
      else why = 'what is free of ' + k + ' is a number, one for each slot, or a list of [from, to, amount]'; free[k] = a;
    });
    function uses(u, id) { if (u === undefined) return {}; if (!rec(u)) { why = why || 'what ' + id + ' uses is { who or what: how much }'; return {}; } Object.keys(u).forEach(function (k) { if (!own(free, k)) why = why || id + ' uses ' + k + ', which free does not have'; else if (!whole(u[k], 0, 1e6)) why = why || 'how much ' + id + ' uses of ' + k + ' is a whole number'; }); return Object.assign(Object.create(null), u); }
    function span(n, id) { if (!whole(n, 1, x.slots)) why = why || 'the length of ' + id + ' is 1 to ' + x.slots + ' slots'; return n; }
    ids.forEach(function (id) {
      var j = x.jobs[id]; if (why) return; if (!rec(j)) { why = 'job ' + id + ' is { length }, and more'; return; }
      var odd = only(j, ['length', 'uses', 'after', 'windows', 'choices', 'only', 'pin', 'was', 'skip']); if (odd) { why = 'job ' + id + ' has no ' + odd; return; }
      if (j.choices !== undefined ? j.length !== undefined || j.uses !== undefined || !Array.isArray(j.choices) || !j.choices.length || j.choices.length > CHOICES || !j.choices.every(rec) : j.length === undefined) { why = 'job ' + id + ' has a length, or choices, 1 to ' + CHOICES + ' of { length }'; return; }
      var list = (j.choices || [{ length: j.length, uses: j.uses }]).map(function (c) {
        var o = only(c, ['length', 'uses', 'rank', 'needs']); if (o) why = why || 'a choice of ' + id + ' has no ' + o; if (c.rank !== undefined && !whole(c.rank, 0, 1e6)) why = why || 'a rank of ' + id + ' is a whole number';
        var needs = c.needs === undefined ? {} : c.needs; if (!rec(needs) || !Object.keys(needs).every(function (k) { return own(x.jobs, k) && k !== id && Array.isArray(needs[k]) && needs[k].length && needs[k].every(function (n) { return whole(n, 0, CHOICES - 1) && n < ((x.jobs[k].choices || [0]).length || 1); }); })) { why = why || 'what a choice of ' + id + ' needs is { job id: [its choices] }'; needs = {}; }
        return { rank: c.rank || 0, miss: 0, length: span(c.length, id), uses: uses(c.uses, id), needs: Object.keys(needs).map(function (k) { return { of: k, choices: needs[k].slice() }; }) };
      }), after = j.after === undefined ? [] : j.after, windows = j.windows === undefined ? [[0, x.slots]] : j.windows, out;
      if (!Array.isArray(after) || !after.every(function (k) { return typeof k === 'string' && own(x.jobs, k) && k !== id; })) { why = why || 'after, of ' + id + ', is a list of other jobs'; after = []; }
      after.forEach(function (k) { if (rec(x.jobs[k]) && x.jobs[k].skip !== undefined) why = why || id + ' comes after ' + k + ', so ' + k + ' can\'t have a skip'; });
      if (!Array.isArray(windows) || !windows.length || !windows.every(function (w) { return Array.isArray(w) && w.length === 2 && whole(w[0], 0, x.slots) && whole(w[1], w[0] + 1, x.slots); })) { why = why || 'the windows of ' + id + ' are a list of [from, to]'; windows = []; }
      if (j.only !== undefined && !whole(j.only, 0, list.length - 1)) why = why || 'only, of ' + id + ', is one of its choices'; if (j.pin !== undefined && !whole(j.pin, 0, x.slots - 1)) why = why || 'the pin of ' + id + ' is a slot';
      if (j.was !== undefined && !(rec(j.was) && whole(j.was.start, 0, x.slots - 1) && whole(j.was.choice === undefined ? 0 : j.was.choice, 0, list.length - 1))) why = why || 'was, of ' + id + ', is { start, choice }';
      if (j.skip !== undefined) { if (!whole(j.skip, 1, 1e6) || j.only !== undefined) { why = why || 'skip, of ' + id + ', is what leaving it out costs, from 1, and it has no only'; return; } list.push({ rank: j.skip, miss: 0, length: 1, uses: {}, needs: [] }); }
      if (why) return;
      out = { choices: list, after: after.slice(), windows: windows.map(function (w) { return { from: w[0], to: w[1] }; }) };
      if (j.only !== undefined) out.only = j.only; if (j.pin !== undefined) out.pin = j.pin; if (j.was !== undefined) out.was = { choice: j.was.choice === undefined ? 0 : j.was.choice, start: j.was.start }; jobs[id] = out;
    });
    return why || { jobs: jobs, free: free, seed: x.seed === undefined ? 1 : x.seed, changes: CHANGES * (x.effort || 1) };
  }
  /* sooner(q, a): each place in a, the earliest first, moved to the first slot it fits in; what comes after it only gets more room */
  function sooner(q, a) {
    var free = q.free, at = Object.create(null);
    function use(s, sign) { var o = q.jobs[s.job].choices[s.choice]; Object.keys(o.uses).forEach(function (k) { for (var i = s.start; i < s.start + o.length; i++) free[k][i] -= sign * o.uses[k]; }); }
    a.forEach(function (s) { use(s, 1); at[s.job] = s; });
    a.slice().sort(function (p, r) { return p.start - r.start; }).forEach(function (s) {
      var j = q.jobs[s.job], o = j.choices[s.choice], ks = Object.keys(o.uses); if (j.pin !== undefined || j.was !== undefined && j.was.start === s.start) return;
      var from = j.after.reduce(function (m, k) { return Math.max(m, at[k].start + q.jobs[k].choices[at[k].choice].length); }, 0); use(s, -1);
      for (var t = from; t < s.start; t++) {
        if (!j.windows.some(function (w) { return t >= w.from && t + o.length <= w.to; })) continue;
        var bad = -1; ks.forEach(function (k) { for (var i = t + o.length - 1; i > bad && i >= t; i--) if (free[k][i] < o.uses[k]) { bad = i; break; } });
        if (bad < 0) { s.start = t; break; } t = bad;
      }
      use(s, 1);
    });
  }
  function schedule(L, F, x) {
    var q = asked(x); if (typeof q === 'string') return { why: q };
    var c = circuits.get(L); if (!c) { c = L.load('exp7-schedule', SRC, [], [], []); if (c === F.FAIL || c.invalid.length) return { why: 'the planner did not load' }; circuits.set(L, c); }
    var left = null, a = F.context('planner', function () { return L.score(c, 'Go', { Jobs: q.jobs, Free: q.free, Seed: q.seed, Changes: q.changes }, {}); }, function (f) { left = /no place was found for (.*)$/.exec(f.detail || ''); });
    if (a === F.FAIL) return { why: 'no schedule was found that fits all of it' + (left ? ': no place for ' + left[1] : '') };
    if (x.early) sooner(q, a);
    var jobs = Object.create(null), given = 0;
    a.forEach(function (s) { var o = q.jobs[s.job].choices[s.choice], out = x.jobs[s.job].skip !== undefined && s.choice === q.jobs[s.job].choices.length - 1; given += o.rank; jobs[s.job] = out ? { skipped: true } : { start: s.start, end: s.start + o.length, choice: s.choice }; });
    return { jobs: jobs, given: given };
  }
  /* the app's own circuit, loaded once for each text: the last few, as an app may run beside another */
  var MAX_CIRCUIT = 262144, KEPT = 4, own1 = new WeakMap();
  function loaded(L, F, src) {
    if (typeof src !== 'string' || !src.trim()) return { why: 'this app has no circuit' }; if (src.length > MAX_CIRCUIT) return { why: 'a circuit is at most ' + MAX_CIRCUIT + ' characters' };
    var all = own1.get(L); if (!all) own1.set(L, all = []);
    var at = all.filter(function (k) { return k.src === src; })[0]; if (at) return at;
    var why = 'the circuit did not load', c = F.context('app-circuit', function () { return L.load('app', src, [], [], []); }, function (f) { why = f.detail || why; }); if (c === F.FAIL) return { why: why };
    at = { src: src, c: c }; all.unshift(at); all.length = Math.min(all.length, KEPT); return at;
  }
  function callable(d) { return d.kind === 'function' && (d.effects.indexOf('computes') >= 0 || d.effects.indexOf('reads') >= 0) && d.effects.indexOf('suspends') < 0; }
  function read(L, F, src) {
    var k = loaded(L, F, src); if (k.why) return k;
    return { calls: k.c.decls.filter(callable).map(function (d) { var p = {}; d.params.forEach(function (n, i) { p[n] = d.types[i]; }); (d.named || []).forEach(function (n, i) { p[n] = d.named_types[i]; }); return { name: d.name, params: p, result: d.result }; }),
      invalid: k.c.invalid.map(function (b) { return 'line ' + b.line + ', col ' + b.col + (b.name ? ', ' + b.name : '') + ': ' + b.code + ', ' + b.detail; }) };
  }
  function circuit(L, F, x, src) {
    if (!rec(x) || typeof x.call !== 'string') return { why: 'a circuit is asked with { call, with, atlas }' }; var odd = only(x, ['call', 'with', 'atlas']); if (odd) return { why: 'a circuit\'s question has no ' + odd };
    if (x.with !== undefined && !rec(x.with)) return { why: 'with is { parameter: value }' }; if (x.atlas !== undefined && !rec(x.atlas)) return { why: 'atlas is { part: value }' };
    var k = loaded(L, F, src); if (k.why) return { why: k.why };
    var why = 'it could not be worked out', v = F.context('app-circuit:' + x.call.slice(0, 80), function () { return L.score(k.c, x.call, x.with || {}, x.atlas || {}); }, function (f) { why = f.detail || why; });
    return v === F.FAIL ? { why: x.call.slice(0, 80) + ': ' + why.replace('fault at line 0, col 0: UNKNOWN_SCORE, ', '') } : { value: v };
  }
  function ask(L, F, what, x, src) { return what === 'schedule' ? schedule(L, F, x) : what === 'circuit' ? circuit(L, F, x, src) : { why: 'there is no ' + String(what).slice(0, 40) + ' to ask' }; }
  root.Exp7Planner = Object.freeze({ ask: ask, read: read, MOST: MAX_CIRCUIT });
})(globalThis);
