/* Exp7 1.8.186 [USER-HW] acceptance script (runtime upgrade follow-up). Copy-paste into the console of a page that has the
 * 1.8.186 lean loaded (Safari: Develop > Show JavaScript Console; Chrome: View > Developer > JavaScript Console), or let
 * docs/tools/user-hw-1.8.186.html run it for you (the only way in the Siri Shortcuts WKWebView data: viewer).
 * It reads and times only. It saves nothing to Budget: every save is a made-up atlas in memory, the IndexedDB check uses a
 * scratch database (exp7-userhw-check) that it deletes, and it changes nothing that Budget stored (E7C2 is the only stored form written since 1.8.186; there is no flag). The answer is one JSON
 * object (also copied to window.__exp7UserHw): paste it back to Grok Bot as [USER-HW] for this device and browser.
 * Covers: the NewCost 2,000-item save (sent whole and kept), a tap to present, the 1,000 and 10,000-item tier 1 / tier 2
 * score benches, a Metal timing sweep of bits (xor, popcount) from 2^12 to 2^20 words and a Life run (to set GPU_MIN),
 * JFEngine's WebGPU route, a host job, E7C2 through IndexedDB (against the structured clone, and sealed against JSON), and what this origin refuses (Worker, WebGPU, IndexedDB,
 * localStorage). */
async function exp7UserHw(W) {
  W = W || window;
  var D = W.document, X = W.Exp7Exec, L = W.Exp7Lang, F = W.Exp7Fail, J = W.Exp7Journal, BF = W.BudgetFlows, JF = W.JFEngine, JV = W.JRViews;
  var now = function () { return W.performance.now(); };
  var med = function (a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return +s[Math.floor(s.length / 2)].toFixed(3); };
  var html = D.documentElement ? D.documentElement.innerHTML : '';
  var R = { what: 'exp7 1.8.186 user-hw', when: new Date().toISOString(), ua: W.navigator.userAgent, origin: String(W.origin), href: String(W.location.href).slice(0, 40),
    version: (html.match(/SHELL_VERSION="([^"]+)"/) || [])[1] || null, cores: W.navigator.hardwareConcurrency || null };
  var step = function (name, fn) { return Promise.resolve().then(fn).then(function (v) { R[name] = v; }, function (e) { R[name] = { error: String(e && e.message || e) }; }); };
  if (!X || !L || !J) { R.error = 'this page has no Exp7 lean (Exp7Exec, Exp7Lang, Exp7Journal)'; W.__exp7UserHw = R; return R; }
  await L.ready;
  /* 0. what this origin refuses */
  await step('origin', async function () {
    var o = { worker: null, webgpu: !!W.navigator.gpu, adapter: null, indexedDB: null, localStorage: null };
    try { var u = W.URL.createObjectURL(new W.Blob(['postMessage(1)'], { type: 'text/javascript' })), w = new W.Worker(u);
      o.worker = await new Promise(function (ok) { var t = setTimeout(function () { ok('no answer in 3 s'); }, 3000); w.onmessage = function () { clearTimeout(t); ok('ok'); }; w.onerror = function (e) { clearTimeout(t); ok('error: ' + (e.message || 'refused')); }; });
      w.terminate(); } catch (e) { o.worker = 'throws: ' + e.name + ' ' + e.message; }
    try { var a = W.navigator.gpu ? await W.navigator.gpu.requestAdapter() : null; o.adapter = a ? (a.info ? [a.info.vendor, a.info.architecture, a.info.description].join(' ') : 'adapter') : 'none'; } catch (e) { o.adapter = 'throws: ' + e.message; }
    try { var q = W.indexedDB.open('exp7-userhw-probe'); o.indexedDB = await new Promise(function (ok) { q.onsuccess = function () { q.result.close(); W.indexedDB.deleteDatabase('exp7-userhw-probe'); ok('ok'); }; q.onerror = function () { ok('error: ' + (q.error && q.error.name)); }; }); } catch (e) { o.indexedDB = 'throws: ' + e.name; }
    try { o.localStorage = W.localStorage ? 'ok' : 'none'; W.localStorage.getItem('x'); } catch (e) { o.localStorage = 'throws: ' + e.name; }
    return o;
  });
  /* 1. JRender's GPU (boot if not yet) and Exp7Exec's tiers */
  await step('tiers', async function () {
    if (JV && typeof JV.gc === 'function' && !JV.gc() && typeof JV.boot === 'function') { try { await JV.boot(); } catch (e) { /* the reason is in tiers() */ } }
    await X.workers(); return { tiers: X.tiers(), SMALL: X.SMALL, GPU_MIN: X.GPU_MIN, jrender_gpu: !!(JV && JV.gc && JV.gc() && JV.gc().dev) };
  });
  /* 2. the NewCost save through Budget's circuit: small, 2,000 items sent whole, 2,000 items kept (1.8.185+) */
  await step('saves', function () {
    var cost = function () { return { items: { rent: { name: 'Rent', values: { amount: -900 } } }, joys: {}, components: { costs: { items: [] }, cal: { items: ['item:rent'] } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } }; };
    var args = function (i) { return { Item: 'k' + i, Name: 'Bus pass ' + i, Amount: 3.5, When: '2026-11-14', Repeat: '', Every: 0, Days: [], Time: '' }; };
    var big = function () { var a = cost(); for (var i = 0; i < 2000; i++) { a.items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14' } }; if (i < 900) a.components.cal.items.push('item:i' + i); } return a; };
    var small = [], whole = [], kept = [], sync = [], bad = 0, r, t;
    for (r = 0; r < 25; r++) { t = now(); if (J.budgetChange(cost(), 'NewCost', args(r)) === F.FAIL) bad++; small.push(now() - t); }
    for (r = 0; r < 25; r++) { var a0 = big(); t = now(); if (J.budgetChange(a0, 'NewCost', args(r)) === F.FAIL) bad++; whole.push(now() - t); }
    if (typeof J.budgetSynced === 'function') {
      var a = big(); a.rev = 1; var paths = function (ops) { var s = {}; ops.forEach(function (o) { s[o.path.split('/').slice(0, 2).join('/')] = 1; }); return Object.keys(s); };
      var first = J.budgetChange(a, 'NewCost', args(1000)); BF.applyOpsTo(a, first); J.budgetSynced(a, paths(first));
      for (r = 0; r < 25; r++) { t = now(); var m = J.budgetChange(a, 'NewCost', args(1001 + r)); kept.push(now() - t); if (m === F.FAIL) { bad++; continue; } BF.applyOpsTo(a, m); t = now(); J.budgetSynced(a, paths(m)); sync.push(now() - t); }
    }
    return { small_ms: med(small), save2000_whole_ms: med(whole), save2000_kept_ms: med(kept), synced_ms: med(sync), failed: bad, kept: J.budgetKeptStats ? J.budgetKeptStats() : null };
  });
  /* 3. a tap: a click on the page's largest canvas, timed to the second animation frame after it (whatever is on screen) */
  await step('tap', async function () {
    var cs = Array.prototype.slice.call(D.querySelectorAll('canvas')).sort(function (p, q) { return q.width * q.height - p.width * p.height; }), c = cs[0];
    if (!c) return { skipped: 'no canvas on this page' };
    var b = c.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + Math.min(b.height / 2, 200), ms = [];
    var raf = function () { return new Promise(function (ok) { W.requestAnimationFrame(function () { ok(); }); }); };
    for (var i = 0; i < 15; i++) {
      var t = now();
      ['pointerdown', 'pointerup'].forEach(function (k) { c.dispatchEvent(new W.PointerEvent(k, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true })); });
      c.dispatchEvent(new W.MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
      await raf(); await raf(); ms.push(now() - t);
    }
    return { at: [Math.round(x), Math.round(y)], tap_to_second_frame_ms: med(ms), note: 'includes up to two frame waits (about 16.7 ms each at 60 Hz)' };
  });
  /* 4. score benches: 1,000 and 10,000 items, tier 1 against the routed tier (2 from SMALL where Workers are allowed) */
  var SRC = 'Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\nSum1(K:string)<computes><suspends>:float =\n  V := HostFloats(K)\n  Sum(V)\n';
  var c = F.context('userhw', function () { return L.load('userhw', SRC, [], [], []); }, function () {});
  await step('scores', async function () {
    if (c === F.FAIL) return { error: 'the bench circuit did not load: ' + JSON.stringify(F.records().slice(-2)) };
    var out = [];
    for (var k = 0; k < 2; k++) {
      var n = [1000, 10000][k], mk = function () { return [new Float64Array(n).map(function (_, i) { return (i % 7) - 1.5; }), new Float64Array(n).map(function (_, i) { return i % 9; })]; };
      var t1 = [], tr = [], same = true;
      for (var r = 0; r < 5; r++) {
        var t = now(), a = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], mk(), {}, { tier: 1 }); t1.push(now() - t);
        t = now(); var d = await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], mk(), {}); tr.push(now() - t);
        for (var i = 0; i < n; i++) if (!(a[i] === d[i] || (a[i] !== a[i] && d[i] !== d[i]))) { same = false; break; }
      }
      out.push({ n: n, tier1_ms: med(t1), routed_tier: X.route('score', n).tier, routed_ms: med(tr), same: same });
    }
    return out;
  });
  /* 5. the Metal (WebGPU) sweep: bits xor and popcount, 2^12 to 2^20 words, tier 1 against tier 3, 5 runs each */
  await step('gpu_sweep', async function () {
    if (!(X.tiers()[3] && X.tiers()[3].ok)) return { skipped: 'no tier 3 here: ' + (X.tiers()[3] && X.tiers()[3].why) };
    var rows = [], seed = 7, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed; };
    for (var e = 12; e <= 20; e++) {
      var n = 1 << e, A = new Uint32Array(n).map(rnd), B = new Uint32Array(n).map(rnd);
      ['xor', 'popcount'].forEach(function () {});
      for (var oi = 0; oi < 2; oi++) {
        var op = ['xor', 'popcount'][oi], t1 = [], t3 = [], same = true;
        await X.bits(op, A, B, { tier: 3 });
        for (var r = 0; r < 5; r++) {
          var t = now(), a = await X.bits(op, A, B, { tier: 1 }); t1.push(now() - t);
          t = now(); var g = await X.bits(op, A, B, { tier: 3 }); t3.push(now() - t);
          if (r === 0) for (var i = 0; i < n; i += 997) if (a[i] !== g[i]) { same = false; break; }
        }
        rows.push({ words: n, log2: e, op: op, tier1_ms: med(t1), tier3_ms: med(t3), same: same });
      }
    }
    var faster = function (op) { var l = rows.filter(function (x) { return x.op === op; }), at = null; for (var i = l.length - 1; i >= 0; i--) { if (l[i].tier3_ms < l[i].tier1_ms) at = l[i].words; else break; } return at; };
    var fx = faster('xor'), fp = faster('popcount'), both = fx && fp ? Math.max(fx, fp) : null;
    var lifeOut = null;
    try { var W2 = 1024, H2 = 1024, init = new Uint32Array(W2 / 32 * H2).map(rnd), s1 = X.life(W2, H2, init, { tier: 1 }), s3 = X.life(W2, H2, init);
      var t = now(); s1.step(20); var r1 = await s1.read(); var tc = now() - t; t = now(); s3.step(20); var r3 = await s3.read(); var tg = now() - t;
      var ok = r1.length === r3.length; for (var i = 0; ok && i < r1.length; i += 13) if (r1[i] !== r3[i]) ok = false;
      lifeOut = { size: '1024 x 1024', steps: 20, tier: s3.tier, cpu_ms: +tc.toFixed(2), gpu_ms: +tg.toFixed(2), same: ok }; s1.destroy(); s3.destroy(); } catch (e) { lifeOut = { error: e.message }; }
    return { rows: rows, tier3_faster_from: { xor: fx, popcount: fp }, suggested_GPU_MIN: both, current_GPU_MIN: X.GPU_MIN, life: lifeOut,
      note: 'suggested_GPU_MIN: the smallest size from which tier 3 is faster at every larger size, for both ops; null means tier 3 was not faster to the end of the sweep' };
  });
  /* 6. JFEngine's route (WebGPU on JRender's device, or wasm-simd) and a host job (a <suspends> function awaiting tier 2) */
  await step('jfengine', async function () {
    if (!JF || typeof JF.gpuInfo !== 'function') return { skipped: 'this lean is before 1.8.185' };
    JF.init(); var rows = []; for (var i = 0; i < 4096; i++) rows.push({ methodId: i % 3, x: (i % 9) + 1, y: (i % 5) + 1, xMax: 10, yMax: 6, scale: 0, skip: false });
    var t = now(), r = await JF.scoreAsync(rows, { prefer: 'auto', workers: 'off' }), ms = now() - t, cpu = JF.scoreSync(rows).scores, md = 0;
    for (i = 0; i < rows.length; i++) md = Math.max(md, Math.abs(r.scores[i] - cpu[i]));
    return { backend: r.backend, tried: r.tried, gpu: JF.gpuInfo(), ms: +ms.toFixed(2), max_diff_from_cpu: md };
  });
  await step('host_job', async function () {
    if (typeof L.scoreAsync !== 'function' || c === F.FAIL) return { skipped: 'this lean is before 1.8.185' };
    var n = 10000, xs = new Float64Array(n).map(function (_, i) { return (i % 7) + 0.5; }), ns = new Float64Array(n).map(function (_, i) { return i % 9; });
    var want = Array.prototype.reduce.call(await X.scoreColumns(c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {}, { tier: 1 }), function (s, v) { return s + v; }, 0);
    var r2 = X.stats().routes[2], t = now();
    var v = await L.scoreAsync(c, 'Sum1', { K: 'big' }, {}, X.jobs({ big: { scoreColumns: [c, 'Score', ['X', 'N'], ['float', 'int'], [xs, ns], {}] } }));
    return { value_ok: v === want, ms: +(now() - t).toFixed(2), tier2_jobs: X.stats().routes[2] - r2 };
  });
  /* 7. E7C2 through this browser's IndexedDB (a scratch database, deleted after). Since 1.8.186 E7C2 is the only stored form
   * written (no flag); E7C1 (1.8.185's opt-in) and the structured-clone records stored before still read. Medians of 9. */
  await step('codec', async function () {
    var S = W.Exp7Codec && W.Exp7Codec.stored; if (!S) return { skipped: 'this lean is before 1.8.185' };
    var o = { has_opt_in: ('on' in S) || ('optIn' in S) || ('force' in S), writes_e7c2: typeof S.isE7C2 === 'function' }; /* expected false, true */
    var items = { rent: { name: 'Rent', values: { amount: -900 } } }, cal = ['item:rent']; for (var i = 0; i < 2000; i++) { items['i' + i] = { name: 'Item ' + i, values: { amount: -i, date: '2026-11-14', every: i % 30 } }; if (i < 900) cal.push('item:i' + i); }
    var rec = { atlas: { format: 'jeditor-atlas', rev: 1, items: items, joys: {}, components: { costs: { items: [] }, cal: { items: cal } }, meta: { calId: 'cal', boardIds: { expense: 'costs' } } }, at: 1765000000000, viewsModule: 'exp7-views@1', presentation: null, big: [W.BigInt(2) ** W.BigInt(60) + W.BigInt(1)] };
    var db;
    try { db = await new Promise(function (ok, no) { var q = W.indexedDB.open('exp7-userhw-check', 1); q.onupgradeneeded = function () { q.result.createObjectStore('kv'); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); }
    catch (e) { o.indexedDB = 'refused: ' + (e && (e.name || e.message)); return o; }
    var put = function (k, v) { return new Promise(function (ok, no) { var tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = ok; tx.onerror = function () { no(tx.error); }; }); };
    var get = function (k) { return new Promise(function (ok, no) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); };
    var med = function (a) { a.sort(function (x, y) { return x - y; }); return +a[a.length >> 1].toFixed(2); };
    try {
      var ws = [], we = [], rs = [], re = [], t, k, bytes, raw, back, lg;
      for (k = 0; k < 3 + 9; k++) { t = now(); await put('legacy', rec); var a = now() - t; t = now(); lg = await get('legacy'); var b = now() - t; if (k >= 3) { ws.push(a); rs.push(b); } }
      for (k = 0; k < 3 + 9; k++) { t = now(); bytes = S.pack('atlasState', rec); await put('e7c2', bytes); var c = now() - t; t = now(); raw = await get('e7c2'); back = S.unpack('atlasState', raw); var d = now() - t; if (k >= 3) { we.push(c); re.push(d); } }
      o.write_structured_ms = med(ws); o.write_e7c2_ms = med(we); o.load_structured_ms = med(rs); o.load_e7c2_ms = med(re);
      o.e7c2_bytes = bytes.length; o.json_bytes = new TextEncoder().encode(JSON.stringify(rec, function (key, v) { return typeof v === 'bigint' ? String(v) : v; })).length; o.stored_as = Object.prototype.toString.call(raw); o.magic_e7c2 = S.isE7C2(raw);
      /* atlas.sealed restore: AES-GCM over the E7C2 plaintext and over JSON text, opened and read */
      var ck = await W.crypto.subtle.importKey('raw', W.crypto.getRandomValues(new Uint8Array(32)), 'AES-GCM', false, ['encrypt', 'decrypt']), iv = W.crypto.getRandomValues(new Uint8Array(12));
      var body = { format: 'exp7-budget-backup/2', atlas: rec.atlas, proposals: [] };
      var plain = S.body('exp7-budget-backup/2', body), ct = new Uint8Array(await W.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, ck, plain));
      var jplain = new TextEncoder().encode(JSON.stringify(body)), jct = new Uint8Array(await W.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, ck, jplain));
      var se = [], sj = [], sr, jr;
      for (k = 0; k < 9; k++) { t = now(); sr = S.read('exp7-budget-backup/2', new Uint8Array(await W.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, ck, ct))); se.push(now() - t); t = now(); jr = S.read('exp7-budget-backup/2', new Uint8Array(await W.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, ck, jct))); sj.push(now() - t); }
      o.sealed_restore_e7c2_ms = med(se); o.sealed_restore_json_ms = med(sj); o.sealed_plaintext_e7c2_bytes = plain.length; o.sealed_plaintext_json_bytes = jplain.length;
      o.sealed_same = sr !== F.FAIL && jr !== F.FAIL && JSON.stringify(sr.value.atlas) === JSON.stringify(rec.atlas) && JSON.stringify(jr.value.atlas) === JSON.stringify(rec.atlas);
      o.same = back !== F.FAIL && back.skipped.length === 0 && back.value.big[0] === rec.big[0] && JSON.stringify(back.value.atlas) === JSON.stringify(rec.atlas);
      var lb = S.unpack('atlasState', lg); o.legacy_read_as_stored = lb.form === 'legacy' && JSON.stringify(lb.value.atlas) === JSON.stringify(rec.atlas);
      var e1 = W.Exp7Codec.encode('exp7-store/atlasState', Object.keys(rec).map(function (key) { return [key, rec[key]]; })), e1b = S.unpack('atlasState', e1);
      o.e7c1_still_reads = e1b !== F.FAIL && e1b.form === 'E7C1' && JSON.stringify(e1b.value.atlas) === JSON.stringify(rec.atlas);
    } finally { db.close(); W.indexedDB.deleteDatabase('exp7-userhw-check'); }
    return o;
  });
  R.failures = F.records().slice(-12).map(function (r) { return r.code + ' ' + r.context + ' ' + String(r.detail).slice(0, 160); });
  W.__exp7UserHw = R;
  try { console.log(JSON.stringify(R, null, 1)); } catch (e) { /* the result is in window.__exp7UserHw */ }
  return R;
}
if (typeof module === 'undefined' && typeof window !== 'undefined' && !window.__exp7UserHwNoAuto) exp7UserHw(window);
