import fs from 'node:fs';import{createHash}from'node:crypto';await import('./cpu_app_preflight.mjs');const{Core,DL,Patch,EV,NF,GF,rgba,ViewStates,ANIM,POSES}=globalThis.JRender;const R='./original-assets-not-shipped/';const results=[];let fails=0;const ok=(name,pass,info={})=>{results.push({name,pass,...info});if(!pass)fails++;console.log(JSON.stringify({name,pass,...info}));};const fr=Math.fround;
const triA = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
// ---------- 4. hit order with overlapping nodes, hover enter/leave, click ----------
const core=await JRViews.core(),font=JRViews.font();
{ const s = core.createScene(300, 200, 1); const C = rgba(200, 0, 0);
  s.load(new DL().node(1, NF.HIT).rect(0, 0, 100, 100, C).node(2, NF.HIT).rect(50, 50, 100, 100, C).node(3, 0).rect(60, 60, 20, 20, C)
    .node(4, NF.HIT | NF.HIDDEN).rect(0, 0, 300, 200, C).node(5).rect(200, 0, 50, 50, C).hit(200, 0, 100, 100).node(6, NF.HIT, [1, 0, 0, 1, 0, 150]).rect(0, 0, 40, 40, C));
  const h = (x, y) => s.hit(x, y); const exp = [[10, 10, 1], [70, 70, 2], [120, 120, 2], [160, 160, null], [270, 80, 5], [20, 170, 6], [20, 140, null]];
  const got = exp.map(([x, y]) => h(x, y)); const pass1 = exp.every((e, i) => got[i] === e[2]);
  s.events(); const seq = []; const mv = (k, x, y, b = 0) => { for (const e of s.pointer(k, x, y, b)) seq.push(e.type + ':' + e.id); };
  mv(0, 10, 10); mv(0, 20, 20); mv(0, 70, 70); mv(0, 120, 120); mv(0, 160, 160); mv(0, 70, 70); mv(1, 70, 70, 1); mv(2, 72, 71); mv(1, 70, 70, 1); mv(0, 10, 10, 1); mv(2, 10, 10); mv(3, 0, 0);
  const want = 'enter:1,leave:1,enter:2,leave:2,enter:2,down:2,up:2,click:2,down:2,leave:2,enter:1,up:2,leave:1'; // v3: UP goes to the pressed node (capture)
  s.patch(new Patch().flags(2, NF.HIT | NF.HIDDEN)); const hid = h(70, 70); s.patch(new Patch().flags(2, NF.HIT));
  ok('hit_order_hover', pass1 && seq.join(',') === want && hid === 1, { got, seq: seq.join(','), want, afterHide: hid }); s.free(); }

// ---------- 5. scroll + clip: wheel, drag, touch-style drag, offsets readable, clipping of hits ----------
{ const s = core.createScene(300, 300, 2); const d = new DL().node(1, NF.HIT).rect(0, 0, 300, 40, rgba(0, 0, 255)).group(10, GF.SCROLL_Y, 20, 50, 200, 200, 200, 1000);
  for (let i = 0; i < 50; i++) d.node(100 + i, NF.HIT).rect(0, i * 20, 200, 19, rgba(i * 5, 100, 0)); d.end(); s.load(d);
  const r = {}; r.top = s.hit(30, 60); s.wheel(50, 100, 0, 130); r.after = s.scrollPos(10); r.hit = s.hit(30, 60); r.outside = s.hit(30, 260);
  s.wheel(50, 100, 0, 99999); r.max = s.scrollPos(10)[1]; s.wheel(50, 100, 0, -99999); r.min = s.scrollPos(10)[1]; s.events();
  r.unconsumed = s.wheel(5, 10, 0, 50).map(e => e.type + ':' + e.id).join(','); const de = [];
  for (const [k, y, b] of [[1, 200, 1], [0, 198, 1], [0, 150, 1], [0, 100, 1], [2, 100, 0]]) de.push(...s.pointer(k, 50, y, b)); r.drag = s.scrollPos(10)[1];
  r.dragEv = de.filter(e => e.kind !== EV.ENTER && e.kind !== EV.LEAVE).map(e => e.type).join(',');
  s.scroll(10, 0, 400); r.prog = s.scrollPos(10); s.patch(new Patch().scroll(10, 0, 20)); r.patch = s.scrollPos(10)[1];
  // clip in the group table is snapped to device px (dpr 2)
  const g = new Float32Array(s.buf(1).slice().buffer); r.clip = Array.from(g.slice(8 + 4, 8 + 8));
  const pass = r.top === 100 && r.after[1] === 130 && r.hit === 107 && r.outside === null && r.max === 800 && r.min === 0 && r.unconsumed === 'wheel:1' && r.drag === 98 && r.dragEv === 'down,cancel,scroll,scroll,up' && r.prog[1] === 400 && r.patch === 20 && r.clip.join() === '20,50,220,250';
  r.hitIn = s.hit(30, 60); ok('scroll_clip_logic', pass && r.hitIn === 101, r); s.free(); }

// ---------- 6. incremental patch == full rebuild (randomised, 400 rounds) ----------
function resolved(sc) { const v = sc.buf(0).slice(), f = new Float32Array(v.buffer), u = new Uint32Array(v.buffer), g = new Float32Array(sc.buf(1).slice().buffer), rg = new Uint32Array(sc.buf(3).slice().buffer), out = [];
  for (let i = 0; i < rg.length; i += 2) for (let t = rg[i]; t + 2 < rg[i] + rg[i + 1]; t += 3) { const a = t * 4, b = a + 4, c = a + 8; if (triA([f[a], f[a + 1]], [f[b], f[b + 1]], [f[c], f[c + 1]]) === 0) continue;
    const G = u[a + 3] * 8, W = sc.w || 320, Hh = sc.hh || 320, cx0 = Math.max(g[G + 4], 0), cy0 = Math.max(g[G + 5], 0), cx1 = Math.min(g[G + 6], W), cy1 = Math.min(g[G + 7], Hh);
    const xs = [f[a], f[b], f[c]].map(v => v + g[G]), ys = [f[a + 1], f[b + 1], f[c + 1]].map(v => v + g[G + 1]);
    if (Math.max(...xs) <= cx0 || Math.min(...xs) >= cx1 || Math.max(...ys) <= cy0 || Math.min(...ys) >= cy1) continue; // fully clipped: invisible
    out.push([f[a] + g[G], f[a + 1] + g[G + 1], f[b] + g[G], f[b + 1] + g[G + 1], f[c] + g[G], f[c + 1] + g[G + 1], u[a + 2], u[b + 2], u[c + 2], g[G + 4], g[G + 5], g[G + 6], g[G + 7]].join()); }
  return out; }
{ let seed = 777; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }; const ri = (n) => (rnd() * n) | 0;
  const C = () => rgba(ri(256), ri(256), ri(256), 128 + ri(128)); let nextId = 1;
  const item = () => { const k = ri(5), x = ri(250), y = ri(250); return [['rect', x, y, 5 + ri(60), 5 + ri(40), C()], ['rrect', x, y, 10 + ri(60), 10 + ri(40), ri(12), C()], ['border', x, y, 10 + ri(60), 10 + ri(40), ri(10), 1 + ri(4), C()],
    ['path', [['M', x, y], ['L', x + 40, y + 5], ['Q', x + 60, y + 50, x + 10, y + 40], ['Z'], ['M', x + 10, y + 10], ['L', x + 20, y + 30], ['L', x + 30, y + 12], ['Z']], C(), rnd() < 0.5], ['text', x, y + 20, 8 + ri(20), C(), font, 'Ag8 Q,' + ri(1000), { maxw: rnd() < 0.5 ? 40 + ri(80) : 0, ellipsis: rnd() < 0.5, align: ri(3) }]][k]; };
  const mkNode = () => ({ t: 'n', id: nextId++, flags: rnd() < 0.5 ? NF.HIT : 0, xf: rnd() < 0.3 ? [1, 0, 0, 1, ri(20), ri(20)] : null, items: Array.from({ length: 1 + ri(3) }, item) });
  const mkGroup = () => ({ t: 'g', id: nextId++, flags: ri(4), rect: [ri(100), ri(100), 50 + ri(150), 50 + ri(150)], content: [300, 600], kids: Array.from({ length: ri(4) }, mkNode) });
  const writeItems = (b, its) => { for (const i of its) b[i[0]](...i.slice(1)); };
  const writeNode = (b, n) => { b.node(n.id, n.flags, n.xf); writeItems(b, n.items); };
  const writeE = (b, e) => { if (e.t === 'n') writeNode(b, e); else { b.group(e.id, e.flags, ...e.rect, ...e.content); for (const k of e.kids) writeNode(b, k); b.end(); } };
  const model = Array.from({ length: 12 }, () => rnd() < 0.25 ? mkGroup() : mkNode());
  const full = () => { const d = new DL(); for (const e of model) writeE(d, e); return d; };
  const s = core.createScene(320, 320, 1.5); s.load(full()); let rounds = 0, mism = 0, mismC = 0, skipped = 0, firstBad = null, compactions = 0;
  const all = () => { const L = []; for (const e of model) { L.push([e, model, null]); if (e.t === 'g') for (const k of e.kids) L.push([k, e.kids, e]); } return L; };
  for (let r = 0; r < 400; r++) { const p = new Patch(); const nops = 1 + ri(4);
    for (let o = 0; o < nops; o++) { const L = all(), pick = L.length ? L[ri(L.length)] : null, op = ri(9);
      if (op === 0 && pick) { p.remove(pick[0].id); pick[1].splice(pick[1].indexOf(pick[0]), 1); }
      else if (op === 1) { const e = pick && pick[2] === null && rnd() < 0.3 ? mkGroup() : mkNode(); if (pick && (e.t === 'n' || pick[2] === null)) { p.insert(pick[0].id, b => writeE(b, e)); pick[1].splice(pick[1].indexOf(pick[0]), 0, e); } else { p.insert(0, b => writeE(b, e)); model.push(e); } }
      else if (op === 2) { const gs = model.filter(e => e.t === 'g'); if (gs.length) { const g = gs[ri(gs.length)], n = mkNode(); p.append(g.id, b => writeNode(b, n)); g.kids.push(n); } }
      else if (pick && pick[0].t === 'n') { const n = pick[0];
        if (op === 3) { n.items = Array.from({ length: 1 + ri(3) }, item); p.replace(n.id, b => writeItems(b, n.items)); }
        else if (op === 4) { n.xf = [1 + rnd() * 0.5, 0, 0, 1, ri(30), ri(30)]; p.xform(n.id, n.xf); }
        else if (op === 5) { const c = C(); for (const i of n.items) { const k = i[0] === 'text' ? 4 : i[0] === 'path' ? 2 : i.length - 1; i[k] = c; } p.color(n.id, c); }
        else if (op === 6) { n.flags ^= NF.HIDDEN; p.flags(n.id, n.flags); } }
      else if (pick && pick[0].t === 'g') { const g = pick[0]; if (op === 7) { p.scroll(g.id, ri(200), ri(400)); } else { g.rect = [ri(100), ri(100), 50 + ri(150), 50 + ri(150)]; p.grect(g.id, ...g.rect, ...g.content); } } }
    skipped += s.patch(p); rounds++;
    // fresh rebuild of the model, with the same scroll offsets
    const f = core.createScene(320, 320, 1.5); f.load(full()); const sp = new Patch(); let any = false; for (const e of model) if (e.t === 'g') { const [x, y] = s.scrollPos(e.id); if (x || y) { sp.scroll(e.id, x, y); any = true; } } if (any) f.patch(sp);
    const A = resolved(s), B = resolved(f); if (A.join('|') !== B.join('|')) { mism++; if (!firstBad) firstBad = { round: r, a: A.length, b: B.length, i: A.findIndex((x, i) => x !== B[i]) }; }
    if (r % 50 === 49) { s.compact(); compactions++; if (resolved(s).join('|') !== B.join('|')) mismC++; }
    f.free(); }
  const verts = s.buf(0).length / 16; ok('patch_equals_rebuild', mism === 0 && mismC === 0 && skipped === 0, { rounds, mismatches: mism, afterCompactMismatch: mismC, skipped, firstBad, arenaVerts: verts, ranges: s.buf(3).length / 8 });
  // dirty ranges: a colour patch uploads only its slot
  s.compact(); core.x.jrd_clean(s.h); const L = all().filter(e => e[0].t === 'n' && !(e[0].flags & NF.HIDDEN)); const n = L[0][0]; s.patch(new Patch().color(n.id, rgba(1, 2, 3)));
  const dr = Array.from(new Uint32Array(s.buf(4).slice().buffer)); ok('dirty_range_upload', dr.length === 2 && dr[1] < verts && (s.flags() & 16) === 0, { dirty: dr, totalVerts: verts, flags: s.flags() });
  // malformed patch: rejected, nothing applied; duplicate id: skipped count
  const before = resolved(s).join('|'); const bad = new Patch().color(n.id, rgba(9, 9, 9)).bytes(); const trunc = bad.slice(0, bad.length - 4);
  let threw = false; try { s.patch(trunc); } catch (e) { threw = true; } const dup = s.patch(new Patch().insert(0, b => b.node(n.id).rect(0, 0, 5, 5, 0xff000000)));
  ok('patch_errors', threw && resolved(s).join('|') === before && dup === 1, { malformedRejected: threw, duplicateSkipped: dup });
  s.free(); }

// ---------- text layout: measure / fit / ellipsis ----------
{ const w = core.measure(font, 16, 'Hello'), n = core.fit(font, 16, 'Hello, world of tables', 60, true), m = core.metrics(font);
  const s = core.createScene(200, 50, 1); s.load(new DL().node(1).text(0, 20, 16, 0xff000000, font, 'Hello, world of tables', { maxw: 60, ellipsis: true })); const v1 = s.buf(0).length;
  s.load(new DL().node(1).text(0, 20, 16, 0xff000000, font, 'Hello, world of tables')); const v2 = s.buf(0).length;
  ok('text_measure_fit', w > 30 && w < 50 && n > 2 && n < 8 && m.upm === 2048 && v1 < v2, { width: w, fit: n, metrics: m, vertsEllipsis: v1 / 16, vertsFull: v2 / 16 }); s.free(); }

// ---------- v2: hit state after any patch sequence == fresh load (property test), REPLACE_F, COLOR_ITEM ----------
{ let seed = 4242; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }; const ri = (n) => (rnd() * n) | 0;
  const C = () => rgba(ri(256), ri(256), ri(256), 255); let nextId = 1;
  const item = () => { const k = ri(4), x = ri(200), y = ri(200); return k === 0 ? ['rect', x, y, 5 + ri(60), 5 + ri(40), C()] : k === 1 ? ['rrect', x, y, 10 + ri(60), 10 + ri(40), ri(8), C()] : k === 2 ? ['border', x, y, 10 + ri(60), 10 + ri(40), 3, 2, C()] : ['text', x, y + 16, 12 + ri(8), C(), font, 'Hit ' + ri(99)]; };
  const hitR = () => rnd() < 0.5 ? [ri(200), ri(200), 5 + ri(80), 5 + ri(80)] : null;
  const FL = () => [0, NF.HIT, NF.HIT | NF.MOVE, NF.HIDDEN, NF.HIT | NF.HIDDEN][ri(5)];
  const mk = () => { const n = { id: nextId++, flags: FL(), xf: rnd() < 0.3 ? [1, 0, 0, 1, ri(30), ri(30)] : null, items: Array.from({ length: 1 + ri(3) }, item), hit: hitR() }; if (n.hit) n.flags |= NF.HIT; return n; };
  const wr = (b, n) => { b.node(n.id, n.flags, n.xf); for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); };
  let model = Array.from({ length: 10 }, mk); const fresh = () => { const d = new DL(); for (const n of model) wr(d, n); return d; };
  const s = core.createScene(320, 320, 1); s.load(fresh()); let bad = 0, vbad = 0, firstBad = null, ops = 0;
  const colIdx = (it) => it[0] === 'text' ? 4 : it[0] === 'border' ? 7 : it[0] === 'rrect' ? 6 : 5;
  for (let r = 0; r < 500; r++) { const p = new Patch(); for (let o = 0, no = 1 + ri(4); o < no; o++) { ops++; const n = model[ri(model.length)], op = ri(8);
      if (!n) continue;
      if (op === 0) { const f = FL(); n.flags = f; if (!(f & NF.HIT)) n.hit = null; p.flags(n.id, f); }
      else if (op === 1) { n.items = Array.from({ length: 1 + ri(3) }, item); n.hit = hitR(); if (n.hit) n.flags |= NF.HIT; p.replace(n.id, b => { for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); }); }
      else if (op === 2) { n.flags = FL(); n.items = Array.from({ length: 1 + ri(3) }, item); n.hit = hitR(); if (n.hit) n.flags |= NF.HIT; p.replace(n.id, b => { for (const i of n.items) b[i[0]](...i.slice(1)); if (n.hit) b.hit(...n.hit); }, n.flags & ~NF.HIT | (n.flags & NF.HIT)); }
      else if (op === 3) { n.xf = [1, 0, 0, 1, ri(40), ri(40)]; p.xform(n.id, n.xf); }
      else if (op === 4) { const k = ri(n.items.length + 1), c = C(); if (k < n.items.length) n.items[k][colIdx(n.items[k])] = c; p.colorItem(n.id, k, c); }
      else if (op === 5) { p.remove(n.id); model = model.filter(q => q !== n); }
      else if (op === 6) { const m = mk(); p.insert(n.id, b => wr(b, m)); model.splice(model.indexOf(n), 0, m); }
      else { const c = C(); for (const i of n.items) i[colIdx(i)] = c; p.color(n.id, c); } }
    s.patch(p); const f = core.createScene(320, 320, 1); f.load(fresh());
    for (let y = 0; y < 320; y += 6) for (let x = 0; x < 320; x += 6) if (s.hit(x, y) !== f.hit(x, y)) { bad++; if (!firstBad) firstBad = { r, x, y, a: s.hit(x, y), b: f.hit(x, y) }; }
    if (resolved(s).join('|') !== resolved(f).join('|')) vbad++; f.free(); }
  ok('hit_patch_property', bad === 0 && vbad === 0, { rounds: 500, ops, gridPoints: 54 * 54, hitMismatches: bad, vertexMismatches: vbad, firstBad });
  // REPLACE_F carries flags; old REPLACE + FLAGS still work; dropping HIT clears an explicit hit rect
  const a = core.createScene(100, 100, 1); a.load(new DL().node(5, NF.HIT).rect(10, 10, 50, 20, 0xff0000ff).hit(0, 0, 80, 80));
  const h0 = a.hit(70, 70); a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff), 0)); const h1 = a.hit(20, 15);
  a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff), NF.HIT)); const h2 = a.hit(20, 15), h3 = a.hit(70, 70);
  a.patch(new Patch().replace(5, b => b.rect(10, 10, 50, 20, 0xff0000ff).hit(0, 0, 80, 80)).flags(5, 0)); const h4 = a.hit(70, 70);
  ok('replace_with_flags', h0 === 5 && h1 === null && h2 === 5 && h3 === null && h4 === null, { h: [h0, h1, h2, h3, h4] });
  // COLOR_ITEM: only that item's vertices change and only they are uploaded; equals a fresh load with that colour
  const mkc = (c1) => new DL().node(1, NF.HIT).rrect(0, 0, 100, 30, 6, 0xffeeeeee).text(8, 20, 14, c1, font, 'Hover row').border(0, 0, 100, 30, 6, 1, 0xff888888);
  const b = core.createScene(120, 40, 2); b.load(mkc(0xff000000)); core.x.jrd_clean(b.h); b.patch(new Patch().colorItem(1, 1, 0xff0000ff));
  const dr = Array.from(new Uint32Array(b.buf(4).slice().buffer)); const fb = core.createScene(120, 40, 2); fb.load(mkc(0xff0000ff));
  const same = Buffer.from(b.buf(0)).equals(Buffer.from(fb.buf(0))); const skip = b.patch(new Patch().colorItem(1, 9, 0)); const total = b.buf(0).length / 16;
  ok('color_item', same && dr.length === 2 && dr[1] < total && skip === 1, { equalsFresh: same, dirty: dr, totalVerts: total, badIndexSkipped: skip });
  a.free(); b.free(); fb.free(); s.free(); }

// ---------- v2: word wrap in wasm ----------
{ const W = (str, maxw, o) => core.wrap(font, 16, str, maxw, o); const T = (r) => r.lines.map(l => l.text);
  const r1 = W('The quick brown fox jumps over the lazy dog', 120), r2 = W('line one\nline two\n\nafter blank', 1000), r3 = W('Supercalifragilisticexpialidocious', 60);
  const r4 = W('alpha beta gamma delta epsilon zeta eta theta iota kappa', 100, { maxLines: 2, ellipsis: true }), r5 = W('', 100), r6 = W('ends with newline\n', 1000);
  const fits = (r, mw) => r.lines.every(l => l.width <= mw + 1e-3);
  const det = JSON.stringify(W('The quick brown fox jumps over the lazy dog', 120)) === JSON.stringify(r1);
  const c1 = r1.count >= 3 && fits(r1, 120) && T(r1).join(' ') === 'The quick brown fox jumps over the lazy dog';
  const c2 = JSON.stringify(T(r2)) === JSON.stringify(['line one', 'line two', '', 'after blank']);
  const c3 = r3.count > 1 && fits(r3, 60) && T(r3).join('') === 'Supercalifragilisticexpialidocious' && r3.lines.every(l => l.end > l.start);
  const c4 = r4.count === 2 && r4.lines[1].ellipsis && fits(r4, 100) && r4.height === 2 * 20;
  const c5 = r5.count === 1 && r6.count === 2;
  // drawn box: lines within [x, x + maxw], centre alignment symmetric, line count from est bounds
  const s = core.createScene(400, 400, 1); const bbox = () => { const f = new Float32Array(s.buf(0).slice().buffer); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < f.length; i += 4) { if (f[i] === 0 && f[i + 1] === 0) continue; x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]); } return [x0, x1, y0, y1]; };
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120)); const bl = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120, { align: 2 })); const br = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'abc', 120, { align: 1 })); const bc = bbox();
  s.load(new DL().node(1).textBox(10, 30, 16, 0xff000000, font, 'The quick brown fox jumps over the lazy dog', 120, { lineHeight: 22, maxLines: 2, ellipsis: true })); const bm = bbox();
  const c6 = bl[0] >= 9 && bl[1] <= 130 && br[1] <= 130.5 && br[1] > 125 && Math.abs((bc[0] - 10) - (130 - bc[1])) < 2 && bm[3] < 30 + 22 + 6 && bl[3] > 30 + 2 * 20;
  // performance: 1000-line paragraph (~56k chars)
  const para = Array.from({ length: 1000 }, (_, i) => 'Line ' + i + ' of a long paragraph with several words to wrap').join('\n'); const t0 = performance.now(); let n = 0; for (let k = 0; k < 10; k++) n = core.wrap(font, 14, para, 160).count; const ms = (performance.now() - t0) / 10;
  ok('text_wrap', det && c1 && c2 && c3 && c4 && c5 && c6, { det, c1, c2, c3, c4, c5, c6, lines: T(r1), r4: T(r4), wrap1000LinesMs: +ms.toFixed(2), wrappedLines: n, chars: para.length, bl, br, bc, bm }); s.free(); }

// ---------- v2: missing glyphs, coverage ----------
{ const m = core.metrics(font), cov = core.coverage(font); const s = core.createScene(300, 60, 1);
  const vlen = (str) => { s.load(new DL().node(1).text(0, 30, 20, 0xff000000, font, str)); return s.buf(0).length / 16; };
  const wHan = core.measure(font, 20, '\u6f22'), wNd = m.upm * 0.6 * 20 / m.upm, wA = core.measure(font, 20, 'A');
  const drawn = vlen('\u6f22') > 0 && vlen('\u6f22') === vlen('\u4e00'); // notdef box, same for any missing char
  const ctrl = core.measure(font, 20, 'a\tb') === core.measure(font, 20, 'ab') && vlen('a\tb') === vlen('ab');
  const bboxW = (str) => { s.load(new DL().node(1).text(0, 30, 20, 0xff000000, font, str + 'I')); const f = new Float32Array(s.buf(0).slice().buffer); let x1 = -1e9; for (let i = 0; i < f.length; i += 4) x1 = Math.max(x1, f[i]); return x1; };
  const agree = Math.abs((bboxW('\u6f22\u6f22') - bboxW('')) - 2 * wNd) < 0.01; // drawing advances by exactly the measured notdef width
  const has = core.hasGlyph(font, 'A') && core.hasGlyph(font, '\u00e9') && core.hasGlyph(font, '\u2192') && core.hasGlyph(font, ' ') && !core.hasGlyph(font, '\u6f22') && !core.hasGlyph(font, 10);
  ok('missing_glyphs_coverage', Math.abs(wHan - wNd) < 1e-4 && drawn && ctrl && agree && has && cov.length === m.glyphs && wA > 0, { notdefWidth: wHan, glyphs: m.glyphs, coverageLen: cov.length, drawn, ctrl, agree, has, latin1: cov.filter(c => c >= 0xa0 && c <= 0xff).length }); s.free(); }

// ---------- v3: drag events, capture, modifiers, threshold ----------
{ const { EV: E, MOD } = globalThis.JRender; const s = core.createScene(300, 200, 1);
  s.load(new DL().node(1, NF.HIT | NF.DRAG).rect(10, 10, 50, 50, 0xff0000ff).node(2, NF.HIT).rect(100, 10, 50, 50, 0xff00ff00)
    .group(9, GF.SCROLL_Y, 0, 80, 300, 100, 300, 400).node(3, NF.HIT | NF.DRAG).rect(10, 10, 40, 40, 0xff0000ff).end());
  const L = []; s.onevent = (e) => L.push(e); const seq = () => L.map(e => e.type + ':' + e.id).join(',');
  s.pointer(1, 20, 20, 1, 7, MOD.SHIFT | MOD.ALT); const down = L.find(e => e.type === 'down'); s.pointer(0, 22, 21, 1, 7, 0); const pre = L.filter(e => e.type === 'drag').length;
  s.pointer(0, 40, 30, 1, 7, MOD.CTRL); s.pointer(0, 400, 300, 1, 7, MOD.META); const drags = L.filter(e => e.type === 'drag'); const ds = L.find(e => e.type === 'dragstart');
  s.pointer(2, 400, 300, 0, 7, 0); const up = L.find(e => e.type === 'up'), de = L.find(e => e.type === 'dragend');
  const c1 = down && down.id === 1 && down.shift && down.alt && !down.ctrl && down.pointerId === 7 && down.x === 20 && down.sx === 20 && pre === 0;
  const c2 = ds && ds.id === 1 && drags.length === 2 && drags[1].id === 1 && drags[1].x === 400 && drags[1].a === 380 && drags[1].b === 280 && drags[1].meta && drags[0].ctrl;
  const c3 = up && up.id === 1 && de && de.code === 0 && !L.some(e => e.type === 'click'); const s1 = seq(); L.length = 0;
  // non-drag node: click still works, no drag events past the threshold; UP outside -> no click
  s.pointer(1, 110, 20, 1); s.pointer(0, 130, 40, 1); s.pointer(2, 130, 40, 0); const c4 = !L.some(e => e.type.startsWith('drag')) && L.some(e => e.type === 'click' && e.id === 2); L.length = 0;
  s.pointer(1, 110, 20, 1); s.pointer(2, 250, 20, 0); const c5 = L.some(e => e.type === 'up' && e.id === 2) && !L.some(e => e.type === 'click'); L.length = 0;
  // drag node inside a scroll group does not scroll the group; x, y in group content space, vx, vy in scene px; cancel -> dragend code 1
  s.pointer(1, 20, 100, 1); s.pointer(0, 20, 60, 1); const sp = s.scrollPos(9); const dg = L.find(e => e.type === 'drag'); s.pointer(4, 0, 0, 0); const ce = L.find(e => e.type === 'dragend');
  const c6 = sp[1] === 0 && dg && dg.id === 3 && dg.y === -20 && dg.sy === 60 && ce && ce.code === 1 && L.some(e => e.type === 'cancel'); L.length = 0;
  // empty area still scroll-drags the group; threshold setting
  s.pointer(1, 200, 150, 1); s.pointer(0, 200, 100, 1); s.pointer(2, 200, 100, 0); const c7 = s.scrollPos(9)[1] > 0;
  s.scroll(9, 0, 0); s.dragThreshold(20); L.length = 0; s.pointer(1, 20, 20, 1); s.pointer(0, 30, 20, 1); const c8a = !L.some(e => e.type === 'dragstart'); s.pointer(0, 45, 20, 1); const c8 = c8a && L.some(e => e.type === 'dragstart'); s.pointer(2, 45, 20, 0);
  const c9 = s.nodeFlags(1) === (NF.HIT | NF.DRAG) && s.nodeFlags(2) === NF.HIT && s.nodeFlags(77) === 0;
  ok('drag_events', c1 && c2 && c3 && c4 && c5 && c6 && c7 && c8 && c9, { c1, c2, c3, c4, c5, c6, c7, c8, c9, seq: s1 }); s.free(); }

// ---------- v3: rich text runs ----------
{ const runs = [{ text: 'Plain text, ' }, { text: 'bold words', bold: true }, { text: ' and ' }, { text: 'italic', italic: true, color: 0xff2040c0 }, { text: ', a ' },
    { text: 'chip', bg: 0xffe0e8ff, radius: 6, hit: 77 }, { text: ' then ' }, { text: 'BIG', size: 30 }, { text: ' underline', underline: true }, { text: ' strike', strike: true }, { text: '\nhard break line' }];
  const o = { maxWidth: 220, size: 16, lineHeight: 1.25 }; const L = core.richLayout(runs, o, 10, 20), L2 = core.richLayout(runs, o, 10, 20);
  const det = JSON.stringify(L) === JSON.stringify(L2);
  const fit = L.lines.every(l => l.width <= 220 + 0.01) && L.frags.every(f => f.x >= 10 - 4 - 0.01 && f.x + f.w <= 230 + 4.01);
  const all = runs.map((r, i) => L.frags.filter(f => f.run === i).map(f => f.text).join('')).join(''); const joined = runs.map(r => r.text).join('').replace(/\n/g, '');
  const textOk = all.replace(/ /g, '') === joined.replace(/ /g, '');
  // baseline shared by all frags of a line; the BIG run grows its line; hard break makes a new line
  const bigLine = L.frags.find(f => f.run === 7).line, lh = L.lines.map(l => l.height); const bigTaller = lh[bigLine] > Math.min(...lh) + 5;
  const hb = L.frags.find(f => f.run === 10 && f.text.startsWith('hard')); const hardOk = hb && hb.line === L.count - 1 && hb.x === 10;
  const mono = L.lines.every((l, i) => i === 0 || l.top >= L.lines[i - 1].top + L.lines[i - 1].height - 0.01) && Math.abs(L.height - lh.reduce((a, b) => a + b, 0)) < 0.01 && L.lines[0].top === 20;
  // measure == draw: drawn vertex bbox within the measured box; chip hit id at the chip rect, not elsewhere
  const s = core.createScene(400, 400, 1); s.load(new DL().node(1).richText(10, 20, runs, o));
  const f = new Float32Array(s.buf(0).slice().buffer); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < f.length; i += 4) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]); }
  const inBox = x0 >= 10 - 4 && x1 <= 10 + 220 + 4 && y0 >= 20 - 1 && y1 <= 20 + L.height + 1;
  const chip = L.runRects[5][0]; const hitChip = s.hit(chip.x + chip.w / 2, chip.y + chip.h / 2), hitOther = s.hit(12, 25);
  // ellipsis + maxLines; alignment
  const E = core.richLayout(runs, { ...o, maxLines: 2, ellipsis: true }), ell = E.count === 2 && E.frags.some(f => f.ellipsis) && E.lines.every(l => l.width <= 220.01);
  const C = core.richLayout([{ text: 'abc' }], { maxWidth: 200, align: 'center' }), R_ = core.richLayout([{ text: 'abc' }], { maxWidth: 200, align: 'right' });
  const al = Math.abs(C.frags[0].x - (200 - C.lines[0].width) / 2) < 0.01 && Math.abs(R_.frags[0].x + R_.frags[0].w - 200) < 0.6;
  // synthetic bold is wider than regular, italic does not change width
  const wB = core.richLayout([{ text: 'Hello', bold: true }], {}).lines[0].width, wR = core.richLayout([{ text: 'Hello' }], {}).lines[0].width, wI = core.richLayout([{ text: 'Hello', italic: true }], {}).lines[0].width;
  const bold = wB > wR && wI === wR; let boldReal = null;
  if (fs.existsSync(R + 'web/dejavu_bold.jrf')) { const bf = core.font(new Uint8Array(fs.readFileSync(R + 'web/dejavu_bold.jrf'))); const wRB = core.richLayout([{ text: 'Hello', bold: true }], { boldFont: bf }).lines[0].width; boldReal = { realBoldWidth: wRB, syntheticWidth: wB, regularWidth: wR, ok: wRB > wR }; }
  ok('rich_text', det && fit && textOk && bigTaller && hardOk && mono && inBox && hitChip === 77 && hitOther === null && ell && al && bold && (!boldReal || boldReal.ok),
    { det, fit, textOk, bigTaller, hardOk, mono, inBox, hitChip, hitOther, ell, al, bold, boldReal, lines: L.count, height: L.height, verts: f.length / 4 }); s.free(); }

// ---------- v3: TextEdit (grapheme-aware editing model) ----------
{ const { TextEdit, graphemeBounds } = globalThis.JRender;
  const fam = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}', flag = '\u{1f1fa}\u{1f1f8}', thumb = '\u{1f44d}\u{1f3fd}', comb = 'e\u0301', sur = '\u{1d11e}';
  const str = 'a' + fam + flag + thumb + comb + sur + 'z'; const want = [0, 1, 1 + fam.length, 1 + fam.length + 4, 1 + fam.length + 8, 1 + fam.length + 10, 1 + fam.length + 12, str.length];
  const gExp = [0, 1, 1 + fam.length, 1 + fam.length + 4, 1 + fam.length + 8, 1 + fam.length + 10, 1 + fam.length + 12, str.length];
  const gbA = JSON.stringify(graphemeBounds(str)), gbF = JSON.stringify(graphemeBounds(str, true)), gOk = gbA === JSON.stringify(gExp) && gbF === gbA;
  const m = new TextEdit({ value: str }); m.select(str.length); const steps = []; while (m.f > 0) { m.move(m.prev(m.f)); steps.push(m.f); }
  const back = JSON.stringify(steps) === JSON.stringify(gExp.slice(0, -1).reverse());
  m.select(0); m.move(m.next(m.next(0))); m.del(false); const bs = m.value === 'a' + flag + thumb + comb + sur + 'z'; m.del(false); m.del(true); const bs2 = m.value === thumb + comb + sur + 'z' && m.f === 0;
  m.select(3); const sn = m.f === 0; // an index inside a skin-tone emoji snaps down to its start, never splits it
  // no lone surrogates after any sequence of edits
  let lone = 0; const rnd = (() => { let x = 12345; return () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })(); const t = new TextEdit({ value: str + str });
  for (let k = 0; k < 2000; k++) { const r = rnd(); if (r < .2) t.move(Math.floor(rnd() * (t.value.length + 1)), rnd() < .5); else if (r < .4) t.del(rnd() < .5, rnd() < .3); else if (r < .6) t.insert([fam, 'x', comb, flag, 'ab cd'][k % 5]); else if (r < .7) t.undo(); else if (r < .75) t.redo(); else t.move(rnd() < .5 ? t.prev(t.f) : t.next(t.f), rnd() < .5);
    if (/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(t.value) || t.f !== t.snap(t.f) || t.a !== t.snap(t.a)) lone++; }
  // undo coalescing: typing 'hello' is one undo step; paste is its own; redo; maxLength in graphemes; single-line newline
  const u = new TextEdit(); for (const c of 'hello') u.insert(c); u.insert(' world!'); const u1 = u.value; u.undo(); const u2 = u.value; u.undo(); const u3 = u.value; u.redo(); const u4 = u.value;
  const undoOk = u1 === 'hello world!' && u2 === 'hello' && u3 === '' && u4 === 'hello';
  const ml = new TextEdit({ maxLength: 3 }); ml.insert('ab'); ml.insert(fam + 'cd'); const mlOk = ml.value === 'ab' + fam && ml.graphemes() === 3;
  const sl = new TextEdit(); sl.insert('a\nb\r\nc'); const ml2 = new TextEdit({ multiline: true }); ml2.insert('a\r\nb'); const nlOk = sl.value === 'a b c' && ml2.value === 'a\nb';
  // word jumps, double-click word, line start/end
  const w = new TextEdit({ value: 'foo bar_baz, qux' }); const wl = [w.wordRight(0), w.wordRight(3), w.wordLeft(16), w.wordLeft(12)], wa = w.wordAt(6);
  const wordOk = JSON.stringify(wl) === '[3,11,13,4]' && JSON.stringify(wa) === '[4,11]';
  w.select(16); w.del(false, true); const wd = w.value === 'foo bar_baz, ';
  // composition: shown but not committed until end, one undo step, replaces the selection
  const c = new TextEdit({ value: 'ab' }); c.select(1); c.compStart(); c.compUpdate('n'); const v1 = c.view(); c.compUpdate('\u306b'); const mid = c.value; c.compEnd('\u65e5'); const compOk = v1.text === 'anb' && v1.ul[0] === 1 && v1.ul[1] === 2 && mid === 'ab' && c.value === 'a\u65e5b' && c.f === 2 && (c.undo(), c.value === 'ab');
  ok('text_edit', gOk && back && bs && bs2 && sn && lone === 0 && undoOk && mlOk && nlOk && wordOk && wd && compOk, { gOk, gb: gbA, back, bs, bs2, sn, lone, undoOk, mlOk, nlOk, wordOk, wl, wa, wd, compOk, segmenter: typeof Intl.Segmenter }); }


fs.writeFileSync('original_cpu_regression_report.json',JSON.stringify({ok:!fails,tests:results.length,results,candidateSHA256:createHash('sha256').update(fs.readFileSync('exp7-demo-jfactor-calendar-v20-candidate.html')).digest('hex'),originalTestSourceSHA256:createHash('sha256').update(fs.readFileSync('original_artist_node_tests.mjs')).digest('hex'),adaptations:['existing exact embedded core and font','existing embedded TextEdit exports','optional external bold font not shipped'],skipped:['debug-only tessellation 10000 fuzz','external legacy fixtures','separate packer tests','v4 legacy-scene section (motion targeted suite covers ViewStates)'],gpu:'NOT TESTED'},null,2));if(fails)throw Error(fails+' original regressions failed');console.log('ORIGINAL PUBLIC CPU PASS',results.length);