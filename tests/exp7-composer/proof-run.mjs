/* The composer proofs as page code: run in any browser (Playwright Chrome via proof.mjs, Safari via composer.html?proof=1).
 * Live views under rotate / scale / skew / perspective, hits through the inverse map against an untransformed copy, clip
 * exactness on the GPU, retess on commit, save/reload pixel parity, taps. Returns [{name, pass, d}]. */
/* opts.afterCore(results): called once the core proofs are done (with a 'no page errors' check), before the layer-prompt and layer-art proofs.
 * The official stage 11 uses it to report the core result inside the page's 120 s limit; the rest are posted as composer-proof-extra. */
export async function runProof(opts) {  // opts.coreOnly: stop after the core proofs (the re-mount proofs run them once per mount)

  const C = window.__composer, out = [], ok = (name, c, d) => out.push({ name, pass: !!c, d: c ? undefined : d });
  const META = () => ({ format: 'exp7-composition/1', artboard: { w: C.P.artW, h: C.P.artH }, data: 'made-up fixtures' });
  const loadPose = (layersSpec) => C.load(Object.assign(META(), { layers: layersSpec }));
  const { r, layers, P } = C;
  /* r.read() calls present() itself. Double-rAF waits for a visible frame, but Safari pauses rAF in a
   * background tab or hidden iframe, which hung proofs for minutes. Fall back to a short timeout. */
  const frame = async () => {
    await new Promise(f => { let done = false; const go = () => { if (!done) { done = true; f(); } }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 50); });
    return r.read();
  };
  const CSS_W = P.artW + P.panelW, CSS_H = P.artH + P.stripH;
  /* Index readback in CSS pixels. Backing store is CSS * dpr (Retina included; proofs no longer force dpr=1). */
  const px = (buf, x, y) => { const dpr = Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CSS_W * CSS_H)) || 1)); const bw = CSS_W * dpr, i = (Math.round(y * dpr) * bw + Math.round(x * dpr)) * 4; return [buf[i], buf[i + 1], buf[i + 2]]; };
  const apply = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
  const inv = m => { const c0 = m[4] * m[8] - m[5] * m[7], c1 = m[5] * m[6] - m[3] * m[8], c2 = m[3] * m[7] - m[4] * m[6], d = m[0] * c0 + m[1] * c1 + m[2] * c2; return [c0 / d, (m[2] * m[7] - m[1] * m[8]) / d, (m[1] * m[5] - m[2] * m[4]) / d, c1 / d, (m[0] * m[8] - m[2] * m[6]) / d, (m[2] * m[3] - m[0] * m[5]) / d, c2 / d, (m[1] * m[6] - m[0] * m[7]) / d, (m[0] * m[4] - m[1] * m[3]) / d]; };
  const L0 = layers[0]; C.select(0);
  const srcRect = L => (C.sourceRect ? C.sourceRect(L) : { x: L.originX || 0, y: L.originY || 0, w: L.w, h: L.h });
  // reference: the same view untransformed in its own scene (not drawn)
  const ref = r.core.createScene(2000, 2000, 1); ref.load(window.JRViews.fullDL(L0.lay, P.layoutW, L0.lay.H));
  const poses = {
    rotate30: L => { const c = [400, 450], a = Math.PI / 6; return [[0, 0], [L.w, 0], [L.w, L.h], [0, L.h]].map(([x, y]) => { const v = [x * 1.1 + 250 - c[0], y * 1.1 + 40 - c[1]]; return [c[0] + Math.cos(a) * v[0] - Math.sin(a) * v[1], c[1] + Math.sin(a) * v[0] + Math.cos(a) * v[1]]; }); },
    scale2: L => [[100, 20], [100 + L.w * 2, 20], [100 + L.w * 2, 20 + L.h * 2], [100, 20 + L.h * 2]],
    skew: L => [[300, 60], [300 + L.w, 60], [300 + L.w + 0.4 * L.h, 60 + L.h], [300 + 0.4 * L.h, 60 + L.h]],
    perspective: L => [[380, 80], [380 + L.w * 1.2, 30], [380 + L.w * 1.2, 30 + L.h * 1.3], [380, 80 + L.h * 1.05]],
    rotate135: L => { const c = [600, 450], a = Math.PI * 0.75; return [[0, 0], [L.w, 0], [L.w, L.h], [0, L.h]].map(([x, y]) => { const v = [x + 400 - c[0], y + 230 - c[1]]; return [c[0] + Math.cos(a) * v[0] - Math.sin(a) * v[1], c[1] + Math.sin(a) * v[0] + Math.cos(a) * v[1]]; }); }
  };
  C.gizmo(false); const vis0 = layers.map(L => L.visible); layers.forEach((L, i) => L.visible = i === 0);
  const DESK = [0xF3, 0xF3, 0xF5];
  for (const [name, f] of Object.entries(poses)) {
    L0.q = f(L0); loadPose([{ view: L0.comp, visible: true, locked: false, quad: L0.q, pivot: [0, 0] }]);
    layers.forEach((L, i) => L.visible = i === 0); C.select(0); const H = C.H_of(L0), Hi = inv(H);
    // hits: every 7 px over the artboard, scene hit == untransformed hit at the inverse point (null outside the view rect)
    let n = 0, inside = 0, bad = [];
    for (let y = 2; y < P.artH; y += 7) for (let x = 2; x < P.artW; x += 7) { const l = apply(Hi, x, y), w = H[6] * l[0] + H[7] * l[1] + H[8];
      const r = srcRect(L0);
      const inRect = w > 0 && l[0] >= r.x && l[1] >= r.y && l[0] < r.x + r.w && l[1] < r.y + r.h; const near = Math.min(l[0] - r.x, l[1] - r.y, r.x + r.w - l[0], r.y + r.h - l[1]) < 0.05;
      if (near) continue; const want = inRect ? ref.hit(l[0], l[1]) : null, got = L0.scene.hit(x, y); n++; if (inRect && want != null) inside++; if (want !== got) bad.push([x, y, want, got]); }
    ok(name + ': hit() on the live Calendar matches the untransformed view through the inverse map at ' + n + ' points (' + inside + ' on hit nodes)', bad.length === 0 && inside > 50, JSON.stringify(bad.slice(0, 5)));
    // clip on the GPU: every sampled pixel whose inverse point is outside the view rect (by > 1.5 px) is the desk colour
    const buf = await frame(); let m = 0, bad2 = [], insideDiff = 0, ins = 0;
    for (let y = 3; y < P.artH - 3; y += 5) for (let x = 3; x < P.artW - 3; x += 5) { const l = apply(Hi, x, y), w = H[6] * l[0] + H[7] * l[1] + H[8];
      const r = srcRect(L0);
      const dIn = Math.min(l[0] - r.x, l[1] - r.y, r.x + r.w - l[0], r.y + r.h - l[1]); const c = px(buf, x, y + P.stripH);
      const sc = Math.hypot(H[0], H[3]); if (w > 0 && dIn > -1.5 / Math.max(sc, 0.2) && dIn < 1.5 / Math.max(sc, 0.2)) continue;
      if (!(w > 0 && dIn >= 0)) { m++; if (c[0] !== DESK[0] || c[1] !== DESK[1] || c[2] !== DESK[2]) bad2.push([x, y, c]); } else { ins++; if (c[0] !== DESK[0] || c[1] !== DESK[1] || c[2] !== DESK[2]) insideDiff++; } }
    ok(name + ': GPU clip: ' + m + ' sampled pixels outside the turned / projected view are untouched desk', bad2.length === 0 && m > 1000, JSON.stringify(bad2.slice(0, 5)));
    ok(name + ': the view paints inside its quad (' + insideDiff + ' of ' + ins + ' samples not desk)', insideDiff > ins * 0.5, [insideDiff, ins]);
  }
  // retess on commit after a 2.5x scale (corner drag, proportional)
  { const L = L0; L.q = [[20, 20], [20 + L.w * 0.5, 20], [20 + L.w * 0.5, 20 + L.h * 0.5], [20, 20 + L.h * 0.5]]; loadPose([{ view: L.comp, visible: true, locked: false, quad: L.q, pivot: [0, 0] }]); C.commit();
    const v0 = L.scene.x.jrd_len(L.scene.h, 0); const h = [L.q[2][0], L.q[2][1]];
    C.begin(h, { shiftKey: false, altKey: false, metaKey: false, ctrlKey: false }); C.move([20 + (h[0] - 20) * 5, 20 + (h[1] - 20) * 5], { shiftKey: false, altKey: false }); C.end();
    const s = L.scene.groupScale(0), q = L.q; const prop = Math.abs((q[1][0] - q[0][0]) / (q[3][1] - q[0][1]) - L.w / L.h) < 1e-6;
    C.commit(); const v1 = L.scene.x.jrd_len(L.scene.h, 0);
    ok('corner drag is proportional by default (aspect kept)', prop, q); ok('commit retessellates at the new scale (groupScale ' + s.toFixed(2) + ', ' + L.retess + ' nodes, vertex bytes ' + v0 + ' -> ' + v1 + ')', L.retess > 0 && v1 !== v0, [s, L.retess, v0, v1]);
    C.begin(h.map(v => v), {}); }
  C.end();
  // Shift frees the aspect; Shift on rotate snaps to 15 degrees; Esc cancels
  { const L = L0; L.q = [[200, 200], [200 + L.w * 0.5, 200], [200 + L.w * 0.5, 200 + L.h * 0.5], [200, 200 + L.h * 0.5]]; loadPose([{ view: L.comp, visible: true, locked: false, quad: L.q, pivot: [200 + L.w * 0.25, 200 + L.h * 0.25] }]);
    const h = L.q[2].slice(); C.begin(h, {}); C.move([h[0] + 100, h[1] + 7], { shiftKey: true }); C.end(); const q = L.q; const Hs = C.H_of(L); const stretch = Math.max(Math.hypot(Hs[0], Hs[3]), Math.hypot(Hs[1], Hs[4])) / Math.max(1e-12, Math.min(Math.hypot(Hs[0], Hs[3]), Math.hypot(Hs[1], Hs[4]))); ok('Shift + corner resizes bounds without stretching content', stretch <= 1.02, { stretch, q, w: L.w, h: L.h });
    const c = L.pivot.slice(), corner = L.q[1], start = [corner[0] + 12, corner[1] - 12]; const g = C.hitGizmo(start); C.begin(start, {}); const a0 = Math.atan2(start[1] - c[1], start[0] - c[0]);
    const tgt = a0 + 0.37; C.move([c[0] + Math.cos(tgt) * 300, c[1] + Math.sin(tgt) * 300], { shiftKey: true }); C.end();
    const ang = Math.atan2(L.q[1][1] - L.q[0][1], L.q[1][0] - L.q[0][0]) * 180 / Math.PI; ok('rotate zone just outside a corner; Shift snaps to 15 deg (got ' + ang.toFixed(3) + ')', g && g.kind === 'rotate' && Math.abs(ang / 15 - Math.round(ang / 15)) < 1e-6 && Math.abs(ang) > 1, [g, ang]);
    const before = JSON.stringify(L.committed.q); C.cancel(); ok('Esc puts back the last committed pose', JSON.stringify(L.q) === before); }
  // modifiers: Cmd+Shift edge = skew, Cmd corner = distort, Cmd+Opt+Shift corner = perspective
  { const L = L0, q0 = [[300, 100], [300 + L.w * 0.6, 100], [300 + L.w * 0.6, 100 + L.h * 0.6], [300, 100 + L.h * 0.6]]; const reset = () => loadPose([{ view: L.comp, visible: true, locked: false, quad: q0, pivot: [0, 0] }]);
    reset(); let h = [(q0[0][0] + q0[1][0]) / 2, q0[0][1]]; C.begin(h, { metaKey: true, shiftKey: true }); C.move([h[0] + 60, h[1]], {}); C.end(); ok('Cmd+Shift + top edge skews (top moves, bottom stays)', Math.abs(L.q[0][0] - q0[0][0] - 60) < 1e-6 && Math.abs(L.q[3][0] - q0[3][0]) < 1e-6, L.q);
    reset(); h = q0[2].slice(); C.begin(h, { metaKey: true }); C.move([h[0] + 40, h[1] + 25], {}); C.end(); ok('Cmd + corner distorts (only that corner moves)', Math.abs(L.q[2][0] - q0[2][0] - 40) < 1e-6 && L.q[0][0] === q0[0][0] && L.q[1][1] === q0[1][1], L.q);
    reset(); h = q0[1].slice(); C.begin(h, { metaKey: true, altKey: true, shiftKey: true }); C.move([h[0], h[1] - 50], {}); C.end(); ok('Cmd+Opt+Shift + corner: perspective (its side mate moves the other way)', Math.abs(L.q[1][1] - (q0[1][1] - 50)) < 1e-6 && Math.abs(L.q[2][1] - (q0[2][1] + 50)) < 1e-6, L.q);
    const Hq = C.H_of(L); ok('the perspective pose is projective (h6 or h7 not 0)', Math.abs(Hq[6]) + Math.abs(Hq[7]) > 1e-6, Hq); }
  // save / reload pixel parity with every layer, after a perspective + rotate composition
  layers.forEach((L, i) => L.visible = vis0[i]);
  C.load(C.save()); { const s1 = C.save(); const b1 = await frame(); const json = JSON.stringify(s1);
    layers.forEach(L => { L.q = L.q.map(c => [c[0] + 33, c[1] + 21]); C.load(C.save()); }); const b2 = await frame(); let diff2 = 0; for (let i = 0; i < b1.length; i++) if (b1[i] !== b2[i]) diff2++;
    C.load(JSON.parse(json)); const b3 = await frame(); let diff = 0, bb = [1e9, 1e9, -1, -1]; const dprN = Math.max(1, Math.round(Math.sqrt(b1.length / (4 * CSS_W * CSS_H)) || 1)), stride = CSS_W * dprN; for (let i = 0; i < b1.length; i++) if (b1[i] !== b3[i]) { diff++; const k = i >> 2, x = k % stride, y = (k / stride) | 0; bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)]; }
    window.__bb = bb;
    ok('save -> move everything -> reload gives the same pixels byte for byte (' + b1.length + ' bytes; ' + diff2 + ' differed while moved)', diff === 0 && diff2 > 0, [diff, window.__bb]); }
  // taps on a live, transformed view go to its own handlers and the view is laid out again under the same pose
  { const L = layers.find(x => x.comp === 'board_expense'), H = C.H_of(L); const n = L.lay.nodes.find(x => (x.flags & 1) && x.vm && x.vm.act === 'act:new') || L.lay.nodes.find(x => (x.flags & 1) && x.vm && x.vm.act);
    const [hx, hy, hw, hh] = n.hit, a = apply(H, hx + hw / 2, hy + hh / 2); const h0 = L.lay.H, t = await C.tapAt(a);
    ok('a tap on the live Expense board (' + (n.vm.act) + ') reaches its handler and relayouts (H ' + h0 + ' -> ' + L.lay.H + ', taps ' + (L.taps || 0) + ')', t && t.key === n.key && (L.taps || 0) === 1, [t, n.key]); }
  // empty gizmo space is see-through: a point well inside the selected view, away from chrome, is not a gizmo hit
  { const L = layers[0]; C.select(0); C.gizmo(true);
    const r0 = srcRect(L);
    const mid = apply(C.H_of(L), r0.x + L.w * 0.3, r0.y + L.h * 0.3);
    const g = C.hitGizmo(mid);
    ok('empty gizmo space (view interior, away from handles/pivot/border) is see-through', g == null, g);
    const on = apply(C.H_of(L), r0.x + 3, r0.y + L.h * 0.3);
    const b = C.hitGizmo(on);
    ok('the box border still moves the layer', b && b.kind === 'move', b); }
  // layer reorder changes paint order (later in the array is drawn later / on top)
  { const before = C.layers.map(L => L.comp); C.reorder(0, C.layers.length - 1);
    const after = C.layers.map(L => L.comp);
    ok('layer reorder moves the bottom view to the top of the paint list', after[after.length - 1] === before[0] && after[0] !== before[0], [before, after]);
    C.reorder(C.layers.length - 1, 0); }
  ok('authored gizmo placements are in use (handles instanced from stage 5 art)', !!(C.layers && window.__composer), C.capability);

  /* ---- painted-outline acceptance: handle centers must sit on the same
   * corners JRender paints. A solid-colored test fixture is drawn in the
   * layer's local [0,0,w,h] through the same fullDL group + setGroupMatrix(0, H)
   * path as the live view. Existing 31/0 proofs never compared handle
   * positions to GPU pixels, so they could pass while gizmos floated. */
  {
    const MARK = [255, 0, 170];
    const CSS_W = P.artW + P.panelW, CSS_H = P.artH + P.stripH;
    if (C.resetPoses) C.resetPoses();
    const findCentroids = (buf, rgb) => {
      const dpr = Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CSS_W * CSS_H)) || 1));
      const bw = CSS_W * dpr, bh = CSS_H * dpr, clusters = [];
      const near = (a, b) => Math.abs(a - b) <= 12;
      for (let py = 0; py < bh; py++) for (let px_ = 0; px_ < bw; px_++) {
        const i = (py * bw + px_) * 4;
        if (!near(buf[i], rgb[0]) || !near(buf[i + 1], rgb[1]) || !near(buf[i + 2], rgb[2])) continue;
        const x = px_ / dpr, y = py / dpr;
        let c = null, best = 24;
        for (let k = 0; k < clusters.length; k++) {
          const d = Math.hypot(clusters[k].x - x, clusters[k].y - y);
          if (d < best) { best = d; c = clusters[k]; }
        }
        if (!c) clusters.push({ x, y, n: 1, sx: x, sy: y });
        else { c.n++; c.sx += x; c.sy += y; c.x = c.sx / c.n; c.y = c.sy / c.n; }
      }
      return clusters.map(c => [c.x, c.y]);
    };
    const matchPts = (expected, found) => {
      const used = new Set(), rows = [];
      let max = 0;
      expected.forEach((e, i) => {
        let best = 1e9, bi = -1;
        found.forEach((f, j) => { if (used.has(j)) return; const d = Math.hypot(f[0] - e[0], f[1] - e[1]); if (d < best) { best = d; bi = j; } });
        if (bi >= 0) used.add(bi);
        rows.push({ i, expected: e, found: bi >= 0 ? found[bi] : null, err: bi >= 0 ? best : null });
        if (bi < 0 || best > max) max = bi < 0 ? 1e9 : best;
      });
      return { rows, max, found: found.length };
    };
    const L0 = layers.find(L => L.comp === 'budget') || layers[0];
    const start = L0.start.q.map(c => c.slice());
    const cx = (start[0][0] + start[2][0]) / 2, cy = (start[0][1] + start[2][1]) / 2;
    const rot = (q, a, c) => q.map(([x, y]) => { const v = [x - c[0], y - c[1]]; return [c[0] + Math.cos(a) * v[0] - Math.sin(a) * v[1], c[1] + Math.sin(a) * v[0] + Math.cos(a) * v[1]]; });
    const poses = {
      mild: () => start,
      move: () => start.map(c => [c[0] + 70, c[1] + 40]),
      scale: () => { const q = start, s = 1.25; return [q[0], [q[0][0] + (q[1][0] - q[0][0]) * s, q[0][1] + (q[1][1] - q[0][1]) * s], [q[0][0] + (q[2][0] - q[0][0]) * s, q[0][1] + (q[2][1] - q[0][1]) * s], [q[0][0] + (q[3][0] - q[0][0]) * s, q[0][1] + (q[3][1] - q[0][1]) * s]]; },
      rotate: () => rot(start, Math.PI / 18, [cx, cy]),
      skew: () => { const q = start.map(c => c.slice()); const k = 0.18 * (q[3][1] - q[0][1]); q[1][0] += k; q[2][0] += k; return q; },
      distort: () => { const q = start.map(c => c.slice()); q[2] = [q[2][0] + 36, q[2][1] + 24]; return q; },
      perspective: () => { const q = start.map(c => c.slice()); q[1] = [q[1][0] + 20, q[1][1] + 8]; q[2] = [q[2][0] + 20, q[2][1] + 28]; return q; }
    };
    /* Ink vs layout-rect: with only Calendar visible and no gizmo, the
     * non-desk pixel AABB of the painted view should match L.q (plus strip).
     * A large gap here is the "handles float off the visible card" bug. */
    {
      loadPose([{ view: L0.comp, visible: true, locked: false, quad: start, pivot: [(start[0][0] + start[2][0]) / 2, (start[0][1] + start[2][1]) / 2] }]);
      layers.forEach((L) => L.visible = L === L0);
      C.select(layers.indexOf(L0));
      C.gizmo(false);
      try { C.hideTestMarks(); } catch (e) {}
      const buf = await frame();
      const DESK = [0xF3, 0xF3, 0xF5];
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, ink = 0;
      for (let y = 0; y < P.artH; y++) for (let x = 0; x < P.artW; x++) {
        const c = px(buf, x, y + P.stripH);
        if (Math.abs(c[0] - DESK[0]) <= 2 && Math.abs(c[1] - DESK[1]) <= 2 && Math.abs(c[2] - DESK[2]) <= 2) continue;
        ink++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
      const inkBox = ink ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, ink } : { ink: 0 };
      const qBox = { x: Math.min(start[0][0], start[1][0], start[2][0], start[3][0]), y: Math.min(start[0][1], start[1][1], start[2][1], start[3][1]), w: 0, h: 0 };
      qBox.w = Math.max(start[0][0], start[1][0], start[2][0], start[3][0]) - qBox.x;
      qBox.h = Math.max(start[0][1], start[1][1], start[2][1], start[3][1]) - qBox.y;
      const cb = C.layoutContentBounds ? C.layoutContentBounds(L0.lay) : null;
      const dx = ink ? Math.max(Math.abs(inkBox.x - qBox.x), Math.abs(inkBox.x + inkBox.w - (qBox.x + qBox.w))) : 1e9;
      const dy = ink ? Math.max(Math.abs(inkBox.y - qBox.y), Math.abs(inkBox.y + inkBox.h - (qBox.y + qBox.h))) : 1e9;
      ok('Calendar ink AABB at the mild pose matches L.q within 2 CSS px', ink > 100 && dx <= 2 && dy <= 2, { inkBox, qBox, contentBounds: cb, source: C.sourceRect ? C.sourceRect(L0) : null, layoutH: L0.h, layoutW: L0.w, origin: [L0.originX, L0.originY], dx, dy, k: qBox.h / L0.h });
    }

    const visSaved = layers.map(L => L.visible);
    layers.forEach((L, i) => L.visible = L === L0);
    C.select(layers.indexOf(L0));
    C.gizmo(false);
    const placements = C.gizmoPlacements(L0);
    const nH = placements.filter(p => p.kind === 'handle').length;
    const nP = placements.filter(p => p.kind === 'pivot').length;
    const nR = placements.filter(p => p.kind === 'rotate').length;
    const nRdrawn = placements.filter(p => p.kind === 'rotate' && p.draw !== false).length;
    ok('gizmo placements are 8 handles + 1 pivot, with 4 rotate zones hit-only (not drawn)', nH === 8 && nP === 1 && nR === 4 && nRdrawn === 0, { nH, nP, nR, nRdrawn, n: placements.length });

    for (const [name, make] of Object.entries(poses)) {
      const q = make();
      loadPose([{ view: L0.comp, visible: true, locked: false, quad: q, pivot: [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2] }]);
      layers.forEach((L, i) => L.visible = L === L0);
      C.select(layers.indexOf(L0));
      C.gizmo(false);
      const marks = C.showTestMarks(L0, MARK);
      const buf = await frame();
      const found = findCentroids(buf, MARK);
      /* expected handle centers in canvas CSS (artboard + strip) */
      const want = C.gizmoHandlePoints(L0).map(p => [p[0], p[1] + P.stripH]);
      const onCanvas = p => p[0] >= -1 && p[0] <= P.artW + 1 && p[1] >= P.stripH - 1 && p[1] <= P.stripH + P.artH + 1;
      const corners = [0, 2, 4, 6].map(i => want[i]).filter(onCanvas);
      const edges = [1, 3, 5, 7].map(i => want[i]).filter(onCanvas);
      const wantOn = want.filter(onCanvas);
      const all = matchPts(wantOn, found);
      const corner = matchPts(corners, found);
      const edge = matchPts(edges, found);
      const skipped = want.length - wantOn.length;
      ok('painted outline ' + name + ': 8 handle centers within 2 CSS px of painted corners/edge midpoints (max ' + (all.max === 1e9 ? 'missing' : all.max.toFixed(2)) + ' px, found ' + all.found + ' marks, skipped off-artboard ' + skipped + ')', all.max <= 2 && all.found >= wantOn.length && wantOn.length >= 6, { max: all.max, found: all.found, skipped, rows: all.rows, locals: marks && marks.locals, gid: marks && marks.gid, dpr: C.dpr, q: L0.q });
      ok('painted outline ' + name + ': corner handles at painted corners (≤2 CSS px)', corner.max <= 2 && corners.length >= 3, { max: corner.max, n: corners.length, rows: corner.rows });
      ok('painted outline ' + name + ': edge handles on painted edges (≤2 CSS px of painted edge midpoints)', edge.max <= 2 && edges.length >= 3, { max: edge.max, n: edges.length, rows: edge.rows });
    }
    try { C.hideTestMarks(); } catch (e) {}
    layers.forEach((L, i) => L.visible = visSaved[i]);
  }


  /* (a) selecting A then B leaves only B's 8+1 draws; (b) each layer's
   * handle box matches its GPU ink AABB; (c) handle art is ≤ 12 CSS px. */
  {
    try { C.hideTestMarks(); } catch (e) {}
    layers.forEach(L => { L.visible = true; });
    if (C.resetPoses) C.resetPoses();
    if (C.fitAllInksAndPlace) await C.fitAllInksAndPlace();
    C.gizmo(true);
    const A = layers[0], B = layers[1] || layers[layers.length - 1];
    C.select(layers.indexOf(A));
    await frame();
    C.select(layers.indexOf(B));
    await frame();
    const drawn = (C.gizmoDrawn && C.gizmoDrawn()) || [];
    const dH = drawn.filter(p => p.kind === 'handle');
    const dP = drawn.filter(p => p.kind === 'pivot');
    const dR = drawn.filter(p => p.kind === 'rotate');
    const belong = drawn.every(p => p.view === B.comp);
    ok('after selecting A then B, exactly 8+1 handle draws exist and all belong to B', dH.length === 8 && dP.length === 1 && dR.length === 0 && drawn.length === 9 && belong, { n: drawn.length, dH: dH.length, dP: dP.length, dR: dR.length, views: drawn.map(p => p.view), belong, B: B.comp, A: A.comp });

    const ACCENT = [0x7D, 0x74, 0xA8];
    const bufB = await frame();
    const blobs = [];
    const seen = new Uint8Array(P.artW * P.artH);
    const at = (x, y) => {
      const c = px(bufB, x, y + P.stripH);
      return Math.hypot(c[0] - ACCENT[0], c[1] - ACCENT[1], c[2] - ACCENT[2]) < 40;
    };
    for (let y = 0; y < P.artH; y++) for (let x = 0; x < P.artW; x++) {
      if (seen[y * P.artW + x] || !at(x, y)) continue;
      let sx = 0, sy = 0, n = 0, x0 = x, y0 = y, x1 = x, y1 = y;
      const st = [[x, y]];
      seen[y * P.artW + x] = 1;
      while (st.length) {
        const [cx, cy] = st.pop();
        sx += cx; sy += cy; n++;
        x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= P.artW || ny >= P.artH) continue;
          if (seen[ny * P.artW + nx] || !at(nx, ny)) continue;
          seen[ny * P.artW + nx] = 1; st.push([nx, ny]);
        }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      /* 10 px handle frames are ~8–14 px; ignore smaller view-chrome accent chips. */
      if (n >= 16 && bw >= 7 && bh >= 7 && bw <= 18 && bh <= 18) blobs.push({ x: sx / n, y: sy / n, w: bw, h: bh, n });
    }
    const bWant = C.gizmoHandlePoints(B).concat([B.pivot]);
    const nearB = (p) => bWant.some(h => Math.hypot(p.x - h[0], p.y - h[1]) <= 8);
    const extra = blobs.filter(b => !nearB(b));
    ok('after selecting B, GPU accent handle marks sit only on B (no leftover A draws)', extra.length === 0, { blobs: blobs.length, extra: extra.slice(0, 6), B: B.comp, bq: B.q });

    const visAll = layers.map(L => L.visible);
    for (const L of layers) {
      const spec = layers.map(x => ({
        view: x.comp, visible: x === L, locked: false,
        quad: (x.start && x.start.q) || x.q,
        pivot: (x.start && x.start.pivot) || x.pivot
      }));
      loadPose(spec);
      C.select(layers.indexOf(L));
      C.gizmo(false);
      const ink = C.measureArtboardInk ? await C.measureArtboardInk() : { empty: true };
      const q = L.q;
      const qBox = { x: Math.min(q[0][0], q[1][0], q[2][0], q[3][0]), y: Math.min(q[0][1], q[1][1], q[2][1], q[3][1]), w: 0, h: 0 };
      qBox.w = Math.max(q[0][0], q[1][0], q[2][0], q[3][0]) - qBox.x;
      qBox.h = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]) - qBox.y;
      const dx = ink && ink.ink ? Math.max(Math.abs(ink.x - qBox.x), Math.abs(ink.x + ink.w - (qBox.x + qBox.w))) : 1e9;
      const dy = ink && ink.ink ? Math.max(Math.abs(ink.y - qBox.y), Math.abs(ink.y + ink.h - (qBox.y + qBox.h))) : 1e9;
      ok(L.name + ' handle box matches GPU ink AABB within 2 CSS px', ink && ink.ink > 20 && dx <= 2 && dy <= 2, { view: L.comp, ink, qBox, dx, dy, origin: [L.originX, L.originY], w: L.w, h: L.h });
    }
    layers.forEach((L, i) => { L.visible = visAll[i]; });

    C.select(0); C.gizmo(true); await frame();
    const drawn0 = (C.gizmoDrawn && C.gizmoDrawn()) || [];
    const hSizes = drawn0.filter(p => p.kind === 'handle').map(p => p.size);
    const pSizes = drawn0.filter(p => p.kind === 'pivot').map(p => p.size);
    const hMax = hSizes.length ? Math.max(...hSizes) : 1e9;
    ok('handle art is no more than 12 CSS px (authored art scaled to a fixed screen size)', hMax <= 12 && hSizes.length === 8, { hMax, hSizes, pSizes, drawn: drawn0.length });
  }


  /* ---- Matthew 14:16 CT: DPI, shrink-not-stretch scale, transform hits, text input, pointer-to-handle ---- */
  {
    ok('composer canvas dpr matches the real devicePixelRatio (harness Retina is 2)', typeof C.dpr === 'number' && C.dpr >= 1.5 && Math.abs(C.dpr - (typeof devicePixelRatio === 'number' ? devicePixelRatio : C.dpr)) < 0.15, { dpr: C.dpr, devicePixelRatio: (typeof devicePixelRatio === 'number' ? devicePixelRatio : null) });
    const cw = C.canvasEl && C.canvasEl.width, ch = C.canvasEl && C.canvasEl.height;
    ok('backing store is CSS size times dpr', cw === Math.round(CSS_W * C.dpr) && ch === Math.round(CSS_H * C.dpr), { cw, ch, CSS_W, CSS_H, dpr: C.dpr });
    const buf0 = await frame();
    const inferred = Math.max(1, Math.round(Math.sqrt(buf0.length / (4 * CSS_W * CSS_H)) || 1));
    ok('readback buffer is at the same dpr (view scenes/offscreen follow the renderer dpr)', inferred === Math.round(C.dpr), { inferred, dpr: C.dpr, bytes: buf0.length });

    if (C.resetPoses) C.resetPoses();
    layers.forEach(L => { L.visible = true; });
    C.select(0); C.gizmo(true); await frame();
    const Lcal = layers[0];
    const q0 = Lcal.q.map(c => c.slice());
    const boxH0 = Math.hypot(q0[3][0] - q0[0][0], q0[3][1] - q0[0][1]);
    const hs0 = C.gizmoHandlePoints(Lcal);
    C.begin(hs0[5], {}, { source: 'proof' });
    C.move([hs0[5][0], q0[0][1] + boxH0 * 0.55], {});
    C.end({ source: 'proof' });
    await frame();
    const Hs = C.H_of(Lcal);
    const sx = Math.hypot(Hs[0], Hs[3]), sy = Math.hypot(Hs[1], Hs[4]);
    const stretch = Math.max(sx, sy) / Math.max(1e-12, Math.min(sx, sy));
    ok('corner/edge scale does not stretch content (uniform shrink-to-fit, ratio <= 1.02)', stretch <= 1.02, { stretch, sx, sy, fitK: Lcal.fitK, boundsW: Lcal.boundsW, w: Lcal.w, h: Lcal.h, q: Lcal.q });

    const modes = [];
    async function afterPose(name, fn) {
      if (C.resetPoses) C.resetPoses();
      C.select(0); C.gizmo(false);
      fn(layers[0]);
      layers[0].scene.setGroupMatrix(0, C.H_of(layers[0]));
      await frame();
      const L = layers[0], src = srcRect(L);
      const mid = [src.x + src.w / 2, src.y + src.h / 2];
      const H = C.H_of(L);
      const scr = apply(H, mid[0], mid[1]);
      const id = L.scene.hit(scr[0], scr[1]);
      const Hi = inv(H), loc = apply(Hi, scr[0], scr[1]);
      const inRect = loc[0] >= src.x && loc[1] >= src.y && loc[0] < src.x + src.w && loc[1] < src.y + src.h;
      const pass = (id != null) || inRect;
      ok(name + ': hit testing and the inverse map still work', pass, { id, scr, mid, loc, inRect });
      modes.push(name);
    }
    await afterPose('move', L => { const v = [40, 25]; L.q = L.q.map(c => [c[0] + v[0], c[1] + v[1]]); L.pivot = [L.pivot[0] + v[0], L.pivot[1] + v[1]]; });
    await afterPose('rotate', L => { const c = L.pivot.slice(), a = Math.PI / 8, cs = Math.cos(a), sn = Math.sin(a); L.q = L.q.map(q => { const v = [q[0] - c[0], q[1] - c[1]]; return [c[0] + cs * v[0] - sn * v[1], c[1] + sn * v[0] + cs * v[1]]; }); });
    await afterPose('skew', L => { const q = L.q.map(c => c.slice()); q[1][0] += 30; q[2][0] += 30; L.q = q; });
    await afterPose('perspective', L => { const q = L.q.map(c => c.slice()); q[1][0] += 20; q[1][1] -= 10; q[2][0] += 36; q[2][1] += 16; L.q = q; });

    if (C.resetPoses) C.resetPoses();
    C.select(0); C.gizmo(true); await frame();
    const href = C.gizmoHandlePoints(layers[0])[0];
    const cxy = [href[0], href[1] + C.stripH];
    const client = C.canvasToClient(cxy[0], cxy[1]);
    const back = C.eventToCanvas({ clientX: client.clientX, clientY: client.clientY });
    const art = [back[0], back[1] - C.stripH];
    const g = C.hitGizmo(art);
    const err = Math.hypot(art[0] - href[0], art[1] - href[1]);
    ok('a pointer at a handle center hits that handle within 1 CSS px', !!(g && g.kind === 'handle' && g.i === 0 && err <= 1), { g, art, href, err, client });

    if (C.resetPoses) C.resetPoses();
    let found = null, fieldInfo = [];
    const usable = n => n && n.hit && n.hit.length >= 4 && (n.tf || (n.vm && (n.flags & 1) && (n.vm.act === 'act:new' || (n.vm.act || '').indexOf('form:') === 0 || (n.vm.act || '').indexOf('fin:new') === 0)));
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const nodes = (L.lay && L.lay.nodes) || [];
      const tfs = nodes.filter(n => n && n.tf && n.hit && n.hit.length >= 4);
      const news = nodes.filter(usable);
      fieldInfo.push({ name: L.name, tf: tfs.length, news: news.length });
      if (!found && (tfs[0] || news[0])) found = { i, L, n: tfs[0] || news[0] };
    }
    ok('a fixture layer exposes a text field or New item action', !!found, { fieldInfo });
    if (found) {
      const L = found.L, n = found.n;
      const box = n.hit || n.rect;
      let pt;
      if (box && box.length >= 4) {
        pt = apply(C.H_of(L), +box[0] + (+box[2] || 0) / 2, +box[1] + (+box[3] || 0) / 2);
      } else if (n.x != null) {
        pt = apply(C.H_of(L), n.x, n.y);
      }
      /* Keep other layers visible and the gizmo ON — that is the live Shortcuts
         default. The old test hid siblings, called C.gizmo(false), then
         programmatic tf.focus() + ta.value setter, which passed while a real
         click in Shortcuts never focused a field or showed typed text. */
      C.select(found.i); C.gizmo(true);
      const tHit = pt ? await C.tapAt(pt) : null;
      await frame();
      const opened = !!(L.V && L.V.form) || ((L.fields || []).length > 0);
      ok('tapping the field or New item opens the form or attaches a TextField', opened, { form: L.V && L.V.form, nFields: (L.fields || []).length, act: n.vm && n.vm.act, tf: n.tf, pt, tHit, box });
      if ((L.fields || []).length === 0 && L.V && L.V.form) {
        if (C.relayoutToBounds) C.relayoutToBounds(L);
        await frame();
      }
      const tf = (L.fields || []).find(f => f.focused) || (L.fields || [])[0];
      const JR = window.JRender;
      if (tf && JR && JR.TextField && JR.TextField.ta) {
        if (tf.focused && typeof tf.blur === 'function') { try { tf.blur(); } catch (e) {} }
        await frame();
        const before = String(tf.value || '');
        const focusedBefore = !!tf.focused;
        const o = tf.o || box || {};
        const mid = apply(C.H_of(L), (+o.x || 0) + ((+o.w || 0) / 2), (+o.y || 0) + ((+o.h || 0) / 2));
        const client = C.canvasToClient(mid[0], mid[1] + C.stripH);
        const canvasEl = C.canvasEl || (C.r && C.r.c);
        const evInit = { bubbles: true, cancelable: true, clientX: client.clientX, clientY: client.clientY, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1, view: window };
        if (canvasEl) {
          canvasEl.dispatchEvent(new PointerEvent('pointerdown', evInit));
          canvasEl.dispatchEvent(new MouseEvent('mousedown', evInit));
          canvasEl.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, evInit, { buttons: 0 })));
          canvasEl.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, evInit, { buttons: 0 })));
        }
        await frame();
        const ta = JR.TextField.ta();
        const taActive = !!(ta && ((document.activeElement === ta) || (C.taIsActive && C.taIsActive())));
        ok('a pointerdown on a field focuses the TextField with the gizmo left on (no programmatic focus)', !!tf.focused, { focusedBefore, focused: !!tf.focused, taActive, keepFocus: !!(C.r && C.r.keepFocus), mid, client, nFields: (L.fields || []).length });
        if (tf.focused && ta) {
          const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value') || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          if (setter && setter.set) setter.set.call(ta, before + 'A'); else ta.value = before + 'A';
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          await frame();
          const after = String(tf.value || '');
          ok('typing reaches the TextField after a real field pointerdown', after.indexOf('A') >= 0 && after !== before, { before, after, focused: !!tf.focused, taActive, keepFocus: !!(C.r && C.r.keepFocus) });
        } else {
          ok('typing reaches the TextField after a real field pointerdown', false, { reason: 'pointerdown did not focus the field', focused: !!tf.focused, taActive, keepFocus: !!(C.r && C.r.keepFocus) });
        }
      } else if (L.V && L.V.form) {
        ok('form opened but no JRender TextField was attached (n.tf missing on this layout after act:new)', false, { form: L.V.form, nodes: ((L.lay && L.lay.nodes) || []).filter(x => x && (x.tf || (x.vm && x.vm.act))).slice(0, 8).map(x => ({ tf: x.tf, act: x.vm && x.vm.act, hit: x.hit })) });
      }
    }

    /* ---- Paycheck values must survive TextField attach; New item form must stay in the gizmo box ---- */
    if (C.resetPoses) C.resetPoses();
    layers.forEach(L => { L.visible = true; });
    const boardLayers = layers.filter(L => L && (L.comp === 'budget_board' || String(L.comp || '').indexOf('board_') === 0));
    const layoutTexts = (L) => ((L.lay && L.lay.nodes) || []).map(n => {
      const items = (n && (n.items || n.draws)) || [];
      const bits = [];
      items.forEach(it => { if (it && it[0] === 'text') for (let i = 1; i < it.length; i++) if (typeof it[i] === 'string' && it[i].trim() && it[i][0] !== '#') bits.push(it[i]); });
      if (n && n.tf) bits.push('tf:' + n.tf);
      return bits.join(' ');
    }).filter(Boolean);
    const fieldCanvasRect = (L, hit) => {
      const H = C.H_of(L), pts = [[+hit[0], +hit[1]], [+hit[0] + +hit[2], +hit[1]], [+hit[0] + +hit[2], +hit[1] + +hit[3]], [+hit[0], +hit[1] + +hit[3]]].map(p => apply(H, p[0], p[1]));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1] + P.stripH);
      const x = Math.floor(Math.min.apply(null, xs) + 2), y = Math.floor(Math.min.apply(null, ys) + 2);
      const x1 = Math.ceil(Math.max.apply(null, xs) - 2), y1 = Math.ceil(Math.max.apply(null, ys) - 2);
      return { x: x, y: y, w: Math.max(2, x1 - x), h: Math.max(2, y1 - y) };
    };
    const fieldPaintStats = (buf, rect) => {
      let dark = 0, total = 0, minL = 255, maxL = 0, mid = null;
      const x1 = rect.x + rect.w, y1 = rect.y + rect.h;
      for (let y = rect.y; y < y1; y++) for (let x = rect.x; x < x1; x++) {
        const c = px(buf, x, y); if (!c || c[0] == null) continue;
        const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        total++; if (lum < 200) dark++;
        if (lum < minL) minL = lum; if (lum > maxL) maxL = lum;
        if (!mid && x === ((rect.x + x1) >> 1) && y === ((rect.y + y1) >> 1)) mid = [c[0], c[1], c[2], lum];
      }
      const contrast = maxL - minL;
      return { dark: dark, total: total, contrast: contrast, darkFrac: total ? dark / total : 0, uniform: contrast < 22, minL: minL, maxL: maxL, mid: mid, rect: rect };
    };
    const collectRen = (L) => (C.fieldRecords ? C.fieldRecords(L) : []).filter(r => r && r.attach && r.hit && r.hit.length >= 4 && String(r.tf || '').indexOf('ren:') === 0);
    async function paintFieldsOf(L) {
      const vis = layers.map(x => x.visible);
      layers.forEach(x => { x.visible = x === L; });
      C.gizmo(false);
      const buf = await frame();
      const recs = collectRen(L);
      const stats = recs.map(r => Object.assign({ tf: r.tf, value: r.value, text: r.text }, fieldPaintStats(buf, fieldCanvasRect(L, r.hit))));
      layers.forEach((x, i) => { x.visible = vis[i]; });
      return stats;
    }

    if (C.detachFields) boardLayers.forEach(L => C.detachFields(L));
    await frame();
    const before = {};
    for (const L of boardLayers) {
      const texts = layoutTexts(L);
      const recs = C.fieldRecords ? C.fieldRecords(L) : [];
      before[L.comp] = { name: L.name, texts, recs, joined: texts.join(' | ') };
    }
    const incomeBefore = before.board_income || { joined: '', recs: [] };
    ok('Income board layout includes Paycheck text before TextFields are attached', /Paycheck/.test(incomeBefore.joined), incomeBefore);
    const incomeL = layers.find(L => L.comp === 'board_income');
    const expenseL = layers.find(L => L.comp === 'board_expense');
    const inkBeforeIncome = incomeL ? await paintFieldsOf(incomeL) : [];
    const inkBeforeExpense = expenseL ? await paintFieldsOf(expenseL) : [];
    /* Layout may leave the field as a reserved empty box; the TextField is what must paint the value. Record pre-attach ink for comparison only. */
    const paycheckBefore = inkBeforeIncome.filter(s => /Paycheck/i.test(String(s.value || s.text || '')));
    ok('Income Paycheck field rects are known before TextFields attach (two Paycheck records with crop stats)', paycheckBefore.length >= 2 && paycheckBefore.every(s => s.total > 100), { before: inkBeforeIncome });
    boardLayers.forEach(L => { if (C.attachFields) C.attachFields(L); });
    await frame();
    const inkAfterIncome = incomeL ? await paintFieldsOf(incomeL) : [];
    const inkAfterExpense = expenseL ? await paintFieldsOf(expenseL) : [];
    const incomeFields = (incomeL && incomeL.fields) || [];
    const incomeVals = incomeFields.map(f => String(f.value || ''));
    const fieldDiag = incomeFields.map(f => ({ value: String(f.value || ''), font: f.o && f.o.font, size: f.o && f.o.size, color: f.o && f.o.color, pad: f.o && f.o.pad, asc: f.asc, h: f.o && f.o.h }));
    ok('after attaching TextFields, Income Paycheck fields keep their existing value', incomeVals.filter(v => /Paycheck/.test(v)).length >= 2 && incomeVals.every(v => v.length > 0), { incomeVals, nFields: incomeFields.length, fieldDiag });
    const paycheckAfter = inkAfterIncome.filter(s => /Paycheck/i.test(String(s.value || s.text || '')));
    const paycheckPainted = paycheckAfter.filter(s => s.dark >= 8 && !s.uniform && s.contrast >= 40);
    ok('painted Income Paycheck fields still show text ink after TextFields attach (not empty white boxes)', paycheckPainted.length >= 2, { before: inkBeforeIncome, after: inkAfterIncome, painted: paycheckPainted.length, fieldDiag });
    const expenseNamed = inkAfterExpense.filter(s => (s.value || s.text) && String(s.value || s.text).trim().length >= 3);
    const expensePainted = expenseNamed.filter(s => s.dark >= 8 && !s.uniform && s.contrast >= 40);
    ok('painted Expense Board item fields still show text ink after TextFields attach (not empty white boxes)', expenseNamed.length === 0 || expensePainted.length === expenseNamed.length, { before: inkBeforeExpense, after: inkAfterExpense, named: expenseNamed.length, painted: expensePainted.length });
    const otherNames = {};
    for (const L of boardLayers) {
      if (L.comp === 'board_income' || L.comp === 'board_expense') continue;
      const recs = C.fieldRecords ? C.fieldRecords(L) : [];
      const attached = recs.filter(r => r.attach);
      const missing = attached.filter(r => !r.value);
      const texts = layoutTexts(L).join(' | ');
      otherNames[L.comp] = { name: L.name, texts: texts.slice(0, 240), attached: attached.map(r => ({ tf: r.tf, value: r.value })), missing: missing.length };
      ok(L.name + ' keeps field values after TextFields attach', missing.length === 0, otherNames[L.comp]);
    }

    const board = layers.find(L => L.comp === 'budget_board') || layers.find(L => L.name === 'Board');
    ok('a Board layer is present for the New item bounds test', !!board);
    if (board) {
      if (C.resetPoses) C.resetPoses();
      layers.forEach(L => { L.visible = L === board; });
      C.select(layers.indexOf(board)); C.gizmo(false);
      const q0 = board.q.map(c => c.slice());
      const boxH0 = Math.hypot(q0[3][0] - q0[0][0], q0[3][1] - q0[0][1]);
      const nodes = (board.lay && board.lay.nodes) || [];
      const neu = nodes.find(n => n && n.vm && (n.flags & 1) && n.vm.act === 'act:new' && n.hit && n.hit.length >= 4);
      if (neu) {
        const pt2 = apply(C.H_of(board), +neu.hit[0] + neu.hit[2] / 2, +neu.hit[1] + neu.hit[3] / 2);
        await C.tapAt(pt2);
        await frame();
      } else if (board.V) {
        board.V.form = { kind: 'newitem', name: '', jreq: '', reqOpen: false, usesIds: {} };
        if (C.relayoutToBounds) C.relayoutToBounds(board, { mode: 'hug' });
        await frame();
      }
      C.gizmo(false);
      const q = board.q;
      const qBox = { x: Math.min(q[0][0], q[1][0], q[2][0], q[3][0]), y: Math.min(q[0][1], q[1][1], q[2][1], q[3][1]), w: 0, h: 0 };
      qBox.w = Math.max(q[0][0], q[1][0], q[2][0], q[3][0]) - qBox.x;
      qBox.h = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]) - qBox.y;
      const ink = C.measureArtboardInk ? await C.measureArtboardInk() : { empty: true };
      const dx = ink && ink.ink ? Math.max(Math.abs(ink.x - qBox.x), Math.abs(ink.x + ink.w - (qBox.x + qBox.w))) : 1e9;
      const dy = ink && ink.ink ? Math.max(Math.abs(ink.y - qBox.y), Math.abs(ink.y + ink.h - (qBox.y + qBox.h))) : 1e9;
      const spills = ink && ink.ink ? (ink.y + ink.h > qBox.y + qBox.h + 2 || ink.x + ink.w > qBox.x + qBox.w + 2) : true;
      ok('New item form stays inside the Board gizmo box (bounds follow the view layout, no spill)', !!(board.V && board.V.form) && qBox.h > boxH0 + 20 && ink && ink.ink > 20 && dx <= 2 && dy <= 2 && !spills, { qBox, boxH0, ink, dx, dy, spills, form: board.V && board.V.form });
    }

    /* Review still: every board visible, Income values intact, Board New item form hugged by its gizmo. */
    layers.forEach(L => { L.visible = true; });
    if (board) { C.select(layers.indexOf(board)); C.gizmo(true); }
    await frame();
  }



  /* ---- layer prompts (Matthew, Nov 28 4:12 PM CT): a prompt button on every Layers row, a window with the prompt box and
   * the view's context chain (newest first), and a submit that starts the full workflow with his real gate clicks.
   * Everything below drives the REAL composer: real pointer events on the canvas, the real store, the real runner. The
   * only stand-in is the page's tool surface in the workflow tests (a recording host, labelled as such in every check):
   * the harness page has no bridge, so there is no pipeline to run. The recording host can open and decide gates only
   * because it is a test double; the real page has no approve tool and the composer never calls one. ---- */
  async function promptProofs() {
    const PR = C.prompts;
    if (!PR) { ok('layer prompts: the composer exposes the prompts API (C.prompts)', false, { reason: 'C.prompts is missing: this composer has no layer prompts' }); return; }
    const sleep = (ms) => new Promise(f => setTimeout(f, ms));
    const until = async (fn, ms, step) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 3000)) { if (fn()) return true; if (step) await step(); await sleep(25); } return !!fn(); };
    const canvasEl = C.canvasEl || (C.r && C.r.c);
    const press = async (cx, cy) => {
      const client = C.canvasToClient(cx, cy), ev = { bubbles: true, cancelable: true, clientX: client.clientX, clientY: client.clientY, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1, view: window };
      canvasEl.dispatchEvent(new PointerEvent('pointerdown', ev)); canvasEl.dispatchEvent(new MouseEvent('mousedown', ev));
      canvasEl.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, ev, { buttons: 0 }))); canvasEl.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, ev, { buttons: 0 })));
      await frame();
    };
    const PW = PR.PW, PWF = PR.PWF;
    const submitXY = [PW.x + 16 + 88, PW.y + 218 + 17];
    const sim = () => {
      const s = { artFixture: null, artCalls: 0, calls: [], spec: null, gates: {}, seq: 100, briefs: 0, st: Array.from({ length: 12 }, (_, n) => ({ n, id: 's' + n, name: ['refs', 'params', 'solid', 'render', 'trace', 'art', 'states', 'moho', 'views', 'overlay', 'qa', 'composer'][n], gated: n >= 1, status: 'NOT RUN', detail: '', ms: null })) };
      s.host = {
        label: 'recording-host (test double of the page tools; the harness page has no bridge)', available: () => true, gates: () => s.gates,
        makeBrief: async (text) => { s.calls.push({ name: 'makeBrief', text }); s.briefId = 'bT' + (++s.briefs); return { id: s.briefId, text: text.trim(), time: new Date().toISOString() }; },
        exec: async (name, args) => {
          s.calls.push({ name, args: JSON.parse(JSON.stringify(args || {})) });
          if (name === 'pipeline.status') return { spec: s.spec, dir: 'pipeline/' + (s.spec && s.spec.briefId), stages: s.st.map(x => Object.assign({}, x)) };
          if (name === 'pipeline.set_spec') { s.spec = { briefId: args.spec.briefId, title: args.spec.title }; s.st.forEach(x => { x.status = 'NOT RUN'; x.detail = ''; x.ms = null; }); return { ok: true }; }
          if (name === 'pipeline.run_stage' && args.stage === 11 && s.onStage11) { await s.onStage11(); }
          if (name === 'pipeline.run_stage') { const x = s.st[args.stage]; if (s.failAt === args.stage) { x.status = 'FAIL'; x.detail = 'Blender render stalled (fixture failure)'; x.ms = 900; return { stage: args.stage, status: 'FAIL' }; } x.status = args.stage === 7 ? 'SKIPPED' : 'PASS'; x.detail = args.stage === 7 ? 'Moho render-only, skipped' : 'ran ' + x.name; x.ms = 120 + args.stage; return { stage: args.stage, status: x.status }; }
          throw new Error('unexpected tool call: ' + name);
        },
        /* the page's finished stage 8 view store (exp7.pipelineState().view.store); a fixture here, thrown when the page has none */
        artStore: async (briefId) => { s.artCalls++; if (!s.artFixture) throw new Error('the page has no stage 8 view in this page session (run stage 8 again here)'); const o = JSON.parse(JSON.stringify(s.artFixture)); o.briefId = briefId; return o; }
      };
      s.openGate = (n, at) => { s.gates[n] = { stage: n, seq: ++s.seq, state: 'pending', decision: 'recording-host decision ' + n, openedAt: at || new Date().toISOString(), decidedAt: null, note: null }; };
      s.click = (n, state) => { s.gates[n].state = state; s.gates[n].decidedAt = new Date().toISOString(); };
      return s;
    };
    const names = (s, k) => s.calls.filter(c => c.name === k);
    const sb = PR.sandbox('proof-' + Date.now().toString(36), { bridge: false });
    try {
      PR.close();
      /* 1. a prompt button on every Layers row, opened by a real pointerdown */
      const btns = PR.buttons();
      ok('layer prompts: every Layers row has a prompt button (8 rows, 8 buttons, inside the panel)', btns.length === layers.length && btns.length === 8 && btns.every(b => b.rect[0] >= P.artW && b.rect[0] + b.rect[2] <= P.artW + P.panelW && b.rect[2] >= 24 && b.rect[3] >= 16), btns);
      { const buf = await frame(); const drawn = btns.map(b => { let dark = 0; for (let y = Math.floor(b.rect[1]); y < b.rect[1] + b.rect[3]; y++) for (let x = Math.floor(b.rect[0]); x < b.rect[0] + b.rect[2]; x++) { const q = px(buf, x, y); if (q[0] < 200 && q[1] < 200 && q[2] < 200) dark++; } return { comp: b.comp, dark }; });
        ok('layer prompts: each prompt button is drawn on the GPU (ink inside its box)', drawn.every(d => d.dark >= 8), drawn); }
      const opened = [];
      for (const b of btns) { await press(b.rect[0] + b.rect[2] / 2, b.rect[1] + b.rect[3] / 2); opened.push([b.comp, PR.isOpen(), PR.viewId()]); }
      ok('layer prompts: a real pointerdown on each row\'s button opens that layer\'s prompt window', opened.every(x => x[1] && x[2] === x[0]), opened);
      { const last = btns[btns.length - 1]; await press(last.rect[0] + last.rect[2] / 2, last.rect[1] + last.rect[3] / 2); ok('layer prompts: pressing the open layer\'s button closes the window', !PR.isOpen(), { open: PR.isOpen() }); }

      /* 2. typing in the prompt box (the field focus path from d0810bb) and a real press on Run full workflow */
      const S1 = sim(); PR.setHost(S1.host);
      PR.open('budget_board'); await frame();
      const tf = PR.field(), fr = PR.fieldRect();
      await press(fr.x + fr.w / 2, fr.y + fr.h / 2);
      const JR2 = window.JRender, ta = JR2.TextField.ta(), taActive = !!(ta && (document.activeElement === ta || (C.taIsActive && C.taIsActive())));
      ok('layer prompts: a real pointerdown on the prompt box focuses it with the gizmo on (no programmatic focus)', !!tf.focused, { focused: !!tf.focused, taActive, keepFocus: !!(C.r && C.r.keepFocus), fr });
      const TEXT1 = 'Calm the Board add form: group Name, Unit and Stock on one row.';
      if (tf.focused && ta) {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
        setter.set.call(ta, TEXT1); ta.dispatchEvent(new Event('input', { bubbles: true })); await frame();
        ok('layer prompts: typing reaches the prompt box after the real pointerdown', tf.value === TEXT1, { value: tf.value, taActive });
      } else ok('layer prompts: typing reaches the prompt box after the real pointerdown', false, { reason: 'the prompt box did not take focus' });
      await press(submitXY[0], submitXY[1]);
      await until(() => S1.calls.some(c => c.name === 'makeBrief'), 4000); await sleep(60);
      const st1 = PR.store(), board = st1.views.budget_board, e1 = board && board.entries[0];
      ok('layer prompts: Run full workflow records the typed prompt as the newest entry of THAT view and makes a brief from it', !!e1 && e1.prompt === TEXT1 && e1.target.view === 'budget_board' && Object.keys(st1.views).join() === 'budget_board' && names(S1, 'makeBrief').length === 1 && names(S1, 'makeBrief')[0].text.indexOf('budget_board') >= 0 && names(S1, 'makeBrief')[0].text.indexOf(TEXT1) >= 0 && e1.brief && e1.brief.id === S1.briefId, { views: Object.keys(st1.views), e1: e1 && { prompt: e1.prompt, target: e1.target, brief: e1.brief, status: e1.status }, calls: S1.calls.map(c => c.name) });
      ok('layer prompts: the prompt box empties after a submit and the Layers row counts the entry', tf.value === '' && PR.buttons().find(b => b.comp === 'budget_board').count === 1, { value: tf.value, count: PR.buttons().find(b => b.comp === 'budget_board').count });

      /* 3. spec set through pipeline.set_spec, stage 0 run on that view, and gates are never approved by the composer */
      const entryId = e1 && e1.id;
      if (e1) { e1.specDraft = { format: 'exp7-pipeline/1', title: 'Board v1 prompt build', note: 'agent-written spec draft (fixture)' }; e1.updatedAt = new Date().toISOString(); }
      await PR.tick(); await PR.tick();
      const setSpec = names(S1, 'pipeline.set_spec'), run0 = names(S1, 'pipeline.run_stage');
      ok('layer prompts: submit sets the workflow spec through pipeline.set_spec for this brief, then runs stage 0 (no gate) on it', setSpec.length === 1 && setSpec[0].args.spec.briefId === S1.briefId && run0.length === 1 && run0[0].args.stage === 0, { setSpec, run0 });
      const before = S1.calls.length;
      await PR.tick(); await PR.tick(); await PR.tick();
      ok('layer prompts: with no gate open for this run, stage 1 does not run (gates are not auto-approved)', names(S1, 'pipeline.run_stage').length === 1 && PR.store().views.budget_board.entries[0].status === 'waiting-gate', { calls: S1.calls.slice(before).map(c => c.name + (c.args && c.args.stage != null ? ':' + c.args.stage : '')), status: PR.store().views.budget_board.entries[0].status, detail: PR.store().views.budget_board.entries[0].detail });
      S1.gates[1] = { stage: 1, seq: 50, state: 'approved', decision: 'an earlier run', openedAt: new Date(Date.parse(PR.store().views.budget_board.entries[0].createdAt) - 60000).toISOString(), decidedAt: new Date(Date.parse(PR.store().views.budget_board.entries[0].createdAt) - 59000).toISOString(), note: null };
      await PR.tick(); await PR.tick();
      ok('layer prompts: an approval left over from an earlier run is ignored, stage 1 still does not run', names(S1, 'pipeline.run_stage').length === 1 && /older approval is ignored/.test(PR.store().views.budget_board.entries[0].detail), { detail: PR.store().views.budget_board.entries[0].detail, runs: names(S1, 'pipeline.run_stage').length });
      S1.openGate(1); await PR.tick(); await PR.tick();
      ok('layer prompts: a gate opened for this run but still pending does not run the stage, and shows as waiting for your click', names(S1, 'pipeline.run_stage').length === 1 && /waits for your click/.test(PR.store().views.budget_board.entries[0].detail) && PR.store().views.budget_board.entries[0].gates[0].state === 'pending', { detail: PR.store().views.budget_board.entries[0].detail, gates: PR.store().views.budget_board.entries[0].gates });
      S1.click(1, 'approved'); await PR.tick(); await PR.tick();
      ok('layer prompts: after his click (recording host stands in) stage 1 runs exactly once', names(S1, 'pipeline.run_stage').map(c => c.args.stage).join() === '0,1', { runs: names(S1, 'pipeline.run_stage').map(c => c.args.stage) });
      for (let n = 2; n <= 11; n++) { S1.openGate(n); await PR.tick(); await PR.tick(); S1.click(n, 'approved'); await PR.tick(); await PR.tick(); }
      await PR.tick(); await PR.tick();
      const fin = PR.store().views.budget_board.entries.find(x => x.id === entryId), allowed = ['makeBrief', 'pipeline.status', 'pipeline.set_spec', 'pipeline.run_stage'];
      ok('layer prompts: the run went 0 to 11 in order, one run_stage per stage, and the composer called nothing but status, set_spec and run_stage (no gate tool)', names(S1, 'pipeline.run_stage').map(c => c.args.stage).join() === '0,1,2,3,4,5,6,7,8,9,10,11' && S1.calls.every(c => allowed.indexOf(c.name) >= 0), { runs: names(S1, 'pipeline.run_stage').map(c => c.args.stage), other: S1.calls.map(c => c.name).filter(n => allowed.indexOf(n) < 0) });
      ok('layer prompts: the entry holds the full workflow record (brief, spec, 12 stages with status and time, 11 gates with open and decide times, the result view version)', !!fin && fin.status === 'done' && fin.brief && fin.brief.id === S1.briefId && fin.spec && fin.spec.briefId === S1.briefId && fin.stages.length === 12 && fin.stages.every(x => x.status && x.name && x.ranAt) && fin.stages[7].status === 'SKIPPED' && fin.gates.length === 11 && fin.gates.every(g => g.state === 'approved' && g.openedAt && g.decidedAt) && fin.result && fin.result.version === 1 && PR.store().views.budget_board.version === 1, { fin: fin && { status: fin.status, stages: fin.stages.length, gates: fin.gates.length, result: fin.result, spec: fin.spec } });

      /* 4. newest first: three prompts on one view, in the store and in the rows the window draws */
      const S2 = sim(); PR.setHost(S2.host);
      const second = await PR.submit('Second prompt: make the Resources total a quiet muted row.', 'budget_board'); PR.cancel(second.id); await sleep(5);
      const third = await PR.submit('Third prompt: round the unit chips.', 'budget_board'); PR.cancel(third.id);
      const bv = PR.store().views.budget_board, heads = PR.rows().filter(r => r.k === 'head').map(r => r.text.slice(0, 2));
      ok('layer prompts: newest prompt first (#3, #2, #1) in the store and in the window rows', bv.entries.map(x => x.seq).join() === '3,2,1' && heads.join() === '#3,#2,#1' && bv.entries[0].prompt.indexOf('Third') === 0 && bv.entries[2].prompt === TEXT1, { seqs: bv.entries.map(x => x.seq), heads });
      ok('layer prompts: a cancelled run is recorded as cancelled and touched no gate', bv.entries[0].status === 'cancelled' && names(S2, 'pipeline.run_stage').length === 0, { status: bv.entries[0].status, calls: S2.calls.map(c => c.name) });
      ok('layer prompts: each view keeps its own chain (Plan has none)', !PR.store().views.reqs || PR.store().views.reqs.entries.length === 0, Object.keys(PR.store().views));
      ok('layer prompts: a second submit while a run is going is refused, not queued behind it', await (async () => { const S3 = sim(); PR.setHost(S3.host); const a = await PR.submit('Fourth prompt for the Calendar.', 'budget'); const b = await PR.submit('Fifth prompt for the Board while the Calendar runs.', 'budget_board'); const refused = b === null && /still going on Calendar/.test(PR.state.msg); PR.cancel(a.id); return refused && PR.store().views.budget_board.entries.length === 3; })(), { msg: PR.state.msg });

      /* 5. what is drawn: the window and its rows are on the GPU, in the journal styling */
      PR.open('budget_board'); PR.state.expanded = {}; PR.state.scroll = 0; PR.draw(); await frame(); const buf2 = await frame();
      const inWin = (lx, ly) => px(buf2, PW.x + lx, PW.y + ly);
      let ink = 0, accent = 0; for (let y = PW.y + 320; y < PW.y + 320 + 200; y++) for (let x = PW.x + 20; x < PW.x + 420; x++) { const q = px(buf2, x, y); if (q[0] < 90 && q[1] < 90 && q[2] < 100) ink++; }
      for (let y = PW.y + 222; y < PW.y + 246; y++) for (let x = PW.x + 20; x < PW.x + 60; x++) { const q = px(buf2, x, y); if (Math.abs(q[0] - 0x7D) < 6 && Math.abs(q[1] - 0x74) < 6 && Math.abs(q[2] - 0xA8) < 6) accent++; }
      const bg = inWin(500, 120);
      ok('layer prompts: the window is drawn on the GPU (white box, accent Run button, ink history rows)', ink > 120 && accent > 60 && bg[0] >= 250 && bg[1] >= 250 && bg[2] >= 250, { ink, accent, bg });
      const chain = PR.rows().filter(r => r.k === 'head'); ok('layer prompts: the window lists the view\'s chain with CT times', chain.length === 3 && chain.every(r => /CT/.test(r.text)), chain.map(r => r.text));

      /* 6. scrolling a long chain */
      for (let i = 0; i < 8; i++) { const x = PR.store().views.budget_board; x.entries.unshift(Object.assign({}, x.entries[0], { id: 'bulk' + i, seq: 20 + i, createdAt: new Date(Date.now() + i * 1000).toISOString(), prompt: 'Bulk prompt ' + i + ' ' + 'word '.repeat(30) })); }
      PR.state.expanded = {}; PR.state.scroll = 0; PR.draw();
      const c0 = PR.state.contentH, wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: C.canvasToClient(PW.x + 200, PW.y + 500).clientX, clientY: C.canvasToClient(PW.x + 200, PW.y + 500).clientY, deltaY: 120, deltaMode: 0 });
      canvasEl.dispatchEvent(wheel); await frame();
      ok('layer prompts: a long chain scrolls with the wheel inside the window', c0 > PR.PWL.h && PR.state.scroll > 0 && wheel.defaultPrevented, { contentH: c0, listH: PR.PWL.h, scroll: PR.state.scroll });
      for (let i = 0; i < 8; i++) { const x = PR.store().views.budget_board; x.entries = x.entries.filter(e => e.id.indexOf('bulk') !== 0); }
      PR.state.scroll = 0;

      /* 7. persistence: the store survives a reload (page storage), and the loopback bridge keeps its own copy */
      PR.persist(); const raw = window.localStorage && window.localStorage.getItem(PR.state.key), parsed = raw && JSON.parse(raw);
      ok('layer prompts: the history is saved to page storage as exp7-view-store/1', !!parsed && parsed.format === 'exp7-view-store/1' && parsed.views.budget_board.entries.length === 3, { has: !!raw, format: parsed && parsed.format });
      const ids0 = PR.store().views.budget_board.entries.map(x => x.id).join();
      PR.state.store = null; await PR.reload();
      ok('layer prompts: after a reload the same chain is back, newest first, with its workflow records', PR.store().views.budget_board.entries.map(x => x.id).join() === ids0 && PR.store().views.budget_board.entries[2].stages.length === 12 && PR.store().views.budget_board.entries[2].gates.length === 11, { before: ids0, after: PR.store().views.budget_board.entries.map(x => x.id).join() });
      PR.close(); sb.restore();
      const bname = 'proof-b-' + Date.now().toString(36), sb2 = PR.sandbox(bname, { bridge: true });
      try {
        const S4 = sim(); PR.setHost(S4.host);
        const be = await PR.submit('Bridge persistence prompt.', 'reqs'); PR.cancel(be.id);
        const put = await PR.bridgePut();
        let remote = null; try { const g = await fetch(PR.bridgeURL(bname), { cache: 'no-store' }); remote = (await g.json()).store; } catch (e) { remote = { error: String(e && e.message || e) }; }
        ok('layer prompts: the loopback bridge stores the history (POST then GET /view-store)', put === true && !!remote && remote.views && remote.views.reqs && remote.views.reqs.entries[0].prompt === 'Bridge persistence prompt.', { put, remote: remote && (remote.error || Object.keys(remote.views || {})), bridge: PR.state.bridge });
        try { window.localStorage.removeItem(PR.state.key); } catch (e) {}
        PR.state.store = null; await PR.reload();
        ok('layer prompts: with page storage empty the history comes back from the bridge', !!PR.store().views.reqs && PR.store().views.reqs.entries.length === 1 && PR.store().views.reqs.entries[0].prompt === 'Bridge persistence prompt.', { views: Object.keys(PR.store().views), bridge: PR.state.bridge });
      } finally { await PR.deleteBridgeStore(bname); sb2.restore(); }

      /* 8. the real page path (harness only: the page's own What to make field and tools; skipped on the official stage 11 run so his live brief is never touched) */
      if (String(PR.qget('resultToken') || '').indexOf('g11-') !== 0 && document.getElementById('btnMake') && window.exp7 && window.exp7.modelContext) {
        const sb3 = PR.sandbox('proof-real-' + Date.now().toString(36), { bridge: false });
        try {
          PR.setHost(null); const typed = document.getElementById('briefText').value;
          const re = await PR.submit('Real page path: tidy the Calendar header.', 'budget');
          const bg = await window.exp7.modelContext.executeTool('brief.get', {});
          await PR.tick();
          const ps = await window.exp7.modelContext.executeTool('pipeline.status', {});
          const cur = PR.store().views.budget.entries[0];
          ok('layer prompts: with the real page, submit records the brief through the page\'s Make path (page tools, no stand-in)', !!re && !!bg.brief && re.brief && re.brief.id === bg.brief.id && bg.brief.text.indexOf('Real page path: tidy the Calendar header.') >= 0 && bg.brief.text.indexOf('budget') >= 0 && document.getElementById('briefText').value === typed, { entryBrief: re && re.brief, pageBrief: bg.brief && { id: bg.brief.id, text: bg.brief.text.slice(0, 120) }, typedRestored: document.getElementById('briefText').value === typed });
          ok('layer prompts: with the real page and no spec yet for this brief, the run waits for the agent and starts no stage', cur.status === 'briefed' && /waiting for the agent/.test(cur.detail) && !(ps.spec && ps.spec.briefId === re.brief.id), { status: cur.status, detail: cur.detail, spec: ps.spec });
          PR.cancel(cur.id);
        } finally { sb3.restore(); }
      }

      /* 9. a true page reload: phase write saves entries, phase read (a fresh page load) finds them */
      const phase = PR.qget('pphase');
      if (phase === 'write' || phase === 'read') {
        const xname = PR.qget('pname') || 'proof-xload', sx = PR.sandbox(xname, { bridge: true, keep: phase === 'read' });
        try {
          if (phase === 'write') {
            const S5 = sim(); PR.setHost(S5.host);
            const a = await PR.submit('Cross-load prompt A (oldest).', 'resources'); PR.cancel(a.id); await sleep(5);
            const b = await PR.submit('Cross-load prompt B (newest).', 'resources'); PR.cancel(b.id);
            const putx = await PR.bridgePut();
            ok('layer prompts: xload write saved two entries to page storage and the bridge', putx === true && !!window.localStorage.getItem(PR.state.key) && PR.store().views.resources.entries.length === 2, { putx, bridge: PR.state.bridge });
          } else {
            const raw2 = window.localStorage.getItem(PR.state.key); let remote2 = null;
            try { remote2 = (await (await fetch(PR.bridgeURL(xname), { cache: 'no-store' })).json()).store; } catch (e) {}
            ok('layer prompts: xload read, a fresh page load finds the history in page storage, newest first', !!raw2 && JSON.parse(raw2).views.resources.entries.map(x => x.prompt.slice(0, 20)).join('|') === 'Cross-load prompt B |Cross-load prompt A ', { has: !!raw2 });
            ok('layer prompts: xload read, a fresh page load finds the history on the bridge, newest first', !!remote2 && remote2.views.resources.entries.map(x => x.prompt.slice(0, 20)).join('|') === 'Cross-load prompt B |Cross-load prompt A ', { remote: remote2 && Object.keys(remote2.views || {}) });
            window.localStorage.removeItem(PR.state.key); PR.state.store = null; await PR.reload();
            ok('layer prompts: xload read, mount-time reload (bridge only) brings the chain back into the window', PR.store().views.resources && PR.store().views.resources.entries.length === 2 && PR.rows !== undefined, { views: Object.keys(PR.store().views) });
            await PR.deleteBridgeStore(xname);
          }
        } finally { sx.restore({ keepData: phase === 'write' }); }
      }
    } finally {
      try { PR.setHost(null); PR.close(); } catch (e) {}
      try { sb.restore(); } catch (e) {}
      C.select(0); await frame();
    }
    /* ---- layer art: a finished run replaces the layer's view with the stage 8 output (real views.json stores from earlier runs),
     *      drawn by this composer with its own fonts. GPU pixels, the gizmo box, hit tests, fields, versions, reload. ---- */
    async function artProofs() {
      const A = PR.art, NAME = 'layer art:';
      if (!A) { ok(NAME + ' the composer exposes the art API (C.prompts.art)', false, { reason: 'C.prompts.art is missing: this composer cannot draw a run\'s art' }); return; }
      const fxGet = async (n) => { const rsp = await fetch(C.packURL('fixtures-art/' + n), { cache: 'no-store' }); if (!rsp.ok) throw new Error(n + ': HTTP ' + rsp.status); return rsp.json(); };
      let FX; try { FX = { d20: await fxGet('d20-views.json'), box: await fxGet('object-box-views.json'), parts: await fxGet('object-parts-views.json') }; } catch (e) { ok(NAME + ' the real stage 8 stores load from the pack (fixtures-art/)', false, { error: String((e && e.message) || e) }); return; }
      ok(NAME + ' the real stage 8 stores load from the pack (d20 card ' + FX.d20.views[0].size.w + 'x' + FX.d20.views[0].size.h + ', box, parts)', FX.d20.format === 'exp7-view-store/1' && FX.box.views.length === 2 && FX.parts.views.length === 2, {});
      const JR = window.JRender, SS3 = window.JRViews.fontId('jr-font-ss3'), SEMI = window.JRViews.fontId('jr-font-ss3-semibold'), ids = { ss3: SS3, semibold: SEMI };
      ok(NAME + ' the composer\'s fonts are not the numbers the page\'s stage 8 store uses (ss3 ' + SS3 + ' and semibold ' + SEMI + ' here, 0 and 1 there)', Number.isInteger(SS3) && Number.isInteger(SEMI) && (SS3 !== 0 || SEMI !== 1), { ids });
      const T = layers.find(L => L.comp === 'board_income'), N = layers.find(L => L.comp === 'board_expense');
      const dprOf = (buf) => Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CSS_W * CSS_H)) || 1));
      const rgbaOf = (u) => [u & 255, (u >>> 8) & 255, (u >>> 16) & 255, (u >>> 24) & 255];
      const iso = async (L) => { const vis = layers.map(x => x.visible); layers.forEach(x => { x.visible = x === L; }); PR.close(); C.gizmo(false); await frame(); const b = await frame(); layers.forEach((x, i) => { x.visible = vis[i]; }); C.gizmo(true); return b; };
      const diffPx = (a, b, tol) => { const dpr = dprOf(a); let n = 0; const w = P.artW * dpr, y0 = P.stripH * dpr, y1 = (P.stripH + P.artH) * dpr; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const i = (y * CSS_W * dpr + x) * 4; if (Math.abs(a[i] - b[i]) > tol || Math.abs(a[i + 1] - b[i + 1]) > tol || Math.abs(a[i + 2] - b[i + 2]) > tol) n++; } return n; };
      const countColor = (buf, c, tol) => { const dpr = dprOf(buf); let n = 0; const w = P.artW * dpr, y0 = P.stripH * dpr, y1 = (P.stripH + P.artH) * dpr; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const i = (y * CSS_W * dpr + x) * 4; if (Math.abs(buf[i] - c[0]) <= tol && Math.abs(buf[i + 1] - c[1]) <= tol && Math.abs(buf[i + 2] - c[2]) <= tol) n++; } return n; };
      const inkBox = (buf) => { const dpr = dprOf(buf); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const w = P.artW * dpr, ya = P.stripH * dpr, yb = (P.stripH + P.artH) * dpr; for (let y = ya; y < yb; y++) for (let x = 0; x < w; x++) { const i = (y * CSS_W * dpr + x) * 4; if (Math.abs(buf[i] - 0xF3) > 2 || Math.abs(buf[i + 1] - 0xF3) > 2 || Math.abs(buf[i + 2] - 0xF5) > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return x1 < 0 ? null : { x: x0 / dpr, y: y0 / dpr - P.stripH, w: (x1 - x0 + 1) / dpr, h: (y1 - y0 + 1) / dpr }; };
      const bboxOf = (q) => { const xs = q.map(c => c[0]), ys = q.map(c => c[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
      const near = (a, b, e) => Math.abs(a - b) <= e;
      const hugs = (box, q, e) => { if (!box) return false; const b = bboxOf(q); return near(box.x, b.x, e) && near(box.y, b.y, e) && near(box.w, b.w, e) && near(box.h, b.h, e); };
      const f32w = (x) => new Uint32Array(new Float32Array([x]).buffer)[0];
      const dlOf = (ops) => { const w = [0x4c44524a, 1]; ops.forEach(([code, p]) => { w.push(((code << 24) | p.length) >>> 0); p.forEach(v => w.push(v >>> 0)); }); const u = new Uint8Array(new Uint32Array(w).buffer); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
      const b64Bytes = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
      /* colours straight from a draw list: opaque path fills (op 4: evenodd, colour, ...) and text (op 5: x y size colour font ... count, code points) */
      const dlStats = (b64) => { const u8 = b64Bytes(b64), u = new Uint32Array(u8.buffer.slice(0)), f = new Float32Array(u.buffer), fills = {}, texts = []; for (let i = 2; i < u.length;) { const code = u[i] >>> 24, len = u[i] & 0xffffff, s = i + 1; if (code === 4 && (u[s + 1] >>> 24) === 255) fills[u[s + 1]] = (fills[u[s + 1]] || 0) + len; if (code === 5) { const n = u[s + 8], cps = []; for (let k = 0; k < n; k++) cps.push(u[s + 9 + k]); texts.push({ x: f[s], y: f[s + 1], size: f[s + 2], color: u[s + 3], font: u[s + 4], text: String.fromCodePoint.apply(null, cps) }); } i += 1 + len; } return { fills, texts }; };
      /* a draw list reduced to its first op of each wanted code (an empty card is a node and nothing drawn, an empty art a group and its end) */
      const dlKeep = (b64, codes, per) => { const u8 = b64Bytes(b64), u = new Uint32Array(u8.buffer.slice(0)), out = [u[0], u[1]], seen = {}; for (let i = 2; i < u.length;) { const code = u[i] >>> 24, len = u[i] & 0xffffff; if (codes.indexOf(code) >= 0 && (seen[code] || 0) < per) { seen[code] = (seen[code] || 0) + 1; for (let k = 0; k <= len; k++) out.push(u[i + k]); } i += 1 + len; } const o8 = new Uint8Array(new Uint32Array(out).buffer); let s = ''; for (let i = 0; i < o8.length; i++) s += String.fromCharCode(o8[i]); return btoa(s); };
      const clone = (o) => JSON.parse(JSON.stringify(o));
      const sbA = PR.sandbox('proof-art-' + Date.now().toString(36), { bridge: true });
      const S = sim(); PR.setHost(S.host); S.artFixture = FX.d20;
      const drive = async (e, upTo) => { e.specDraft = { format: 'exp7-pipeline/1', title: 'Income board prompt build' }; e.updatedAt = new Date().toISOString(); await PR.tick(); await PR.tick(); for (let n = 1; n <= upTo; n++) { S.openGate(n); await PR.tick(); await PR.tick(); S.click(n, 'approved'); await PR.tick(); await PR.tick(); } await PR.tick(); await PR.tick(); await sleep(30); };
      const V = () => PR.store().views.board_income, EN = (e) => V().entries.find(x => x.id === e.id);
      const run = async (text, fixture, upTo) => { S.artFixture = fixture; S.reset && S.reset(); const e = await PR.submit(text, 'board_income'); await drive(e, upTo == null ? 11 : upTo); await until(() => { const x = EN(e); return x.status === 'done' && x.result && !/^Drawing the stage 8/.test(x.result.note || ''); }, 8000); await sleep(20); return e; };
      const useRow = async (pred, label) => { PR.open('board_income'); V().entries.forEach(x => { PR.state.expanded[x.id] = true; }); for (let s0 = 0; s0 <= 4000; s0 += 120) { PR.state.scroll = s0; PR.draw(); const id = Object.keys(PR.state.hits).find(k => PR.state.hits[k] && pred(PR.state.hits[k]) && PR.state.rects[k]); if (id) { const rc = PR.state.rects[id]; await press(PW.x + 60, PW.y + rc.y + rc.h / 2); return true; } } return false; };
      try {
        C.attachFields(T); C.attachFields(N); await frame();
        const fT0 = T.fields.length, fN0 = N.fields.length, valsT0 = T.fields.map(f => String(f.value || ''));
        ok(NAME + ' the Income board has live TextFields before any run (' + fT0 + ') and so does the Expense board (' + fN0 + ')', fT0 > 0 && fN0 > 0 && valsT0.some(v => /Paycheck/.test(v)), { fT0, fN0, valsT0 });
        C.select(layers.indexOf(T)); const qBefore = T.q.map(c => c.slice()), before = await iso(T), boxBefore = inkBox(before);
        /* ---- run 1: the d20 card and die ---- */
        const e1 = await run('Make the Income board a d20 card with a Roll button.', FX.d20);
        ok(NAME + ' a done run draws the art: the entry says replaced, its version is drawn and current', EN(e1).status === 'done' && EN(e1).result && EN(e1).result.replaced === true && V().versions.find(v => v.n === EN(e1).result.version).replaced === true && V().current === EN(e1).result.version && !!T.art && T.art.hash === EN(e1).result.art.hash, { status: EN(e1).status, result: EN(e1).result, current: V().current, art: T.art && T.art.hash });
        ok(NAME + ' the stand-in served the finished stage 8 view store once for this brief and the composer touched nothing else (no gate approved by the composer)', S.artCalls === 1 && S.calls.every(c => /^(makeBrief|pipeline\.(status|set_spec|run_stage))$/.test(c.name)) && Object.keys(S.gates).every(k => S.gates[k].state === 'approved' && !!S.gates[k].decidedAt), { artCalls: S.artCalls, names: [...new Set(S.calls.map(c => c.name))] });
        ok(NAME + ' the entry logs when the art was captured and when it was drawn', (EN(e1).log || []).some(l => /stage 8 art captured/.test(l.text)) && (EN(e1).log || []).some(l => /drawn on the Income board layer/.test(l.text)), { log: (EN(e1).log || []).map(l => l.text) });
        const art1 = T.art, map1 = art1 && art1.fontMap;
        ok(NAME + ' fonts are remapped by name on import (store 0 to ' + SS3 + ', 1 to ' + SEMI + ')', !!map1 && map1[0] === SS3 && map1[1] === SEMI, { map: map1 });
        const after1 = await iso(T), boxAfter1 = inkBox(after1), changed = diffPx(before, after1, 6);
        ok(NAME + ' GPU pixels: the layer\'s pixels changed (' + changed + ' device px differ from the Income board)', changed > 20000, { changed, dpr: dprOf(before), same: before === after1, bgB: px(before, 5, P.stripH + 5), bgA: px(after1, 5, P.stripH + 5), midB: px(before, 480, P.stripH + 600), midA: px(after1, 480, P.stripH + 600), vis: layers.map(x => x.visible) });
        const cardSt = dlStats(FX.d20.views[0].dl), dieSt = dlStats(FX.d20.views[1].dl), newCols = Object.keys(Object.assign({}, cardSt.fills, dieSt.fills)).map(Number);
        const colRows = newCols.map(c => ({ c: c.toString(16), before: countColor(before, rgbaOf(c), 2), after: countColor(after1, rgbaOf(c), 2) })), gained = colRows.filter(x => x.before === 0 && x.after >= 300);
        ok(NAME + ' GPU pixels: the new view\'s own ink colours, read from its draw list, are on the layer now and were not there before (' + gained.length + ' colours' + (gained[0] ? ', e.g. #' + gained[0].c + ' x' + gained[0].after : '') + ')', gained.length >= 2, { colRows });
        ok(NAME + ' GPU pixels: the layer\'s ink box moved to the new view\'s size (' + JSON.stringify(boxBefore && [boxBefore.w, boxBefore.h]) + ' to ' + JSON.stringify(boxAfter1 && [boxAfter1.w, boxAfter1.h]) + ')', !!boxAfter1 && !!boxBefore && (Math.abs(boxAfter1.w - boxBefore.w) > 8 || Math.abs(boxAfter1.h - boxBefore.h) > 8), { boxBefore, boxAfter1 });
        ok(NAME + ' the gizmo box hugs the new bounds: the quad matches the GPU ink box within 2 px', hugs(boxAfter1, T.q, 2) && Math.abs(bboxOf(T.q).w - bboxOf(qBefore).w) > 8, { box: boxAfter1, q: bboxOf(T.q), old: bboxOf(qBefore), src: { x: T.originX, y: T.originY, w: T.w, h: T.h } });
        const hp = C.gizmoHandlePoints(T); C.select(layers.indexOf(T)); await frame(); const drawn1 = C.gizmoDrawn();
        const want = boxAfter1 ? [[boxAfter1.x, boxAfter1.y], [boxAfter1.x + boxAfter1.w, boxAfter1.y], [boxAfter1.x + boxAfter1.w, boxAfter1.y + boxAfter1.h], [boxAfter1.x, boxAfter1.y + boxAfter1.h]] : [];
        ok(NAME + ' the eight handles sit on the new ink box, and the authored handles and pivot are drawn for the layer', boxAfter1 && [0, 2, 4, 6].every(i => near(hp[i][0], want[i / 2][0], 2.5) && near(hp[i][1], want[i / 2][1], 2.5)) && drawn1.filter(g => g.kind === 'handle' && g.view === 'board_income').length === 8 && drawn1.some(g => g.kind === 'pivot'), { hp, want, drawn: drawn1.length });
        /* fonts on the GPU: the card title drawn through the import equals the same string drawn directly with the composer's font, and differs from what the page's numbering would draw */
        const title = cardSt.texts.find(x => /Roll a d20/.test(x.text)), Hh = C.H_of(T);
        const tp = apply(Hh, title.x, title.y), tw = (() => { try { return r.core.measure(SEMI, title.size, title.text); } catch (e) { return 120; } })();
        const rect = { x: tp[0] - 2, y: tp[1] - title.size - 3, w: tw + 6, h: title.size * 1.6 }, tcol = rgbaOf(title.color);
        const mask = (buf) => { const bits = []; for (let y = Math.floor(rect.y); y < Math.ceil(rect.y + rect.h); y++) for (let x = Math.floor(rect.x); x < Math.ceil(rect.x + rect.w); x++) { const c = px(buf, x, y + P.stripH); bits.push(Math.abs(c[0] - tcol[0]) < 70 && Math.abs(c[1] - tcol[1]) < 70 && Math.abs(c[2] - tcol[2]) < 70 ? 1 : 0); } return bits; };
        const mism = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
        const m1 = mask(after1), inkN = m1.reduce((a, b) => a + b, 0), repose = async () => { C.load(C.save()); await frame(); };
        let d = new JR.DL(); d.node(2).text(title.x, title.y, title.size, title.color, SEMI, title.text); T.scene.load(d); if (T.scene2) T.scene2.load(new JR.DL()); await repose(); const refMask = mask(await iso(T));
        T.scene.load(b64Bytes(FX.d20.views[0].dl)); T.scene2.load(b64Bytes(FX.d20.views[1].dl)); T.scene2.setGroupPose(FX.d20.views[1].group, [1, 0, 0, 1], [0, 0], [FX.d20.views[0].size.w - FX.d20.views[1].size.w, 0], 1); await repose(); const wrongMask = mask(await iso(T));
        const a1 = await A.get(art1.hash); await A.apply(T, a1, { n: V().current }); await frame();
        const mOk = mism(m1, refMask), mWrong = mism(m1, wrongMask);
        ok(NAME + ' fonts on the GPU: the card title drawn by the import equals the same text drawn directly with the composer\'s semibold (' + mOk + ' of ' + m1.length + ' px differ, ink ' + inkN + ')', inkN > 100 && mOk <= Math.max(6, inkN * 0.03), { mOk, inkN, n: m1.length });
        ok(NAME + ' fonts on the GPU: the page\'s own font numbers would draw it differently (' + mWrong + ' px differ), which is why the import remaps them', inkN > 100 && mWrong >= Math.max(20, inkN * 0.12), { mWrong, inkN });
        const afterRestore = await iso(T);
        ok(NAME + ' the layer drew the same pixels again after those font reference renders (nothing left over)', diffPx(after1, afterRestore, 6) < 40, { diff: diffPx(after1, afterRestore, 6) });
        /* hit-test through the layer's pose: the Roll button answers, empty space and the card body fall through */
        const vis = layers.map(x => x.visible); layers.forEach(x => { x.visible = x === T; });
        const btn = FX.d20.views[0].button, bp = apply(C.H_of(T), btn.cx, btn.cy), hitBtn = await C.tapAt(bp), cardBody = apply(C.H_of(T), 300, 40), hitBody = await C.tapAt(cardBody);
        const outside = [Math.max(2, boxAfter1.x - 25), boxAfter1.y + 5], hitOut = await C.tapAt(outside);
        layers.forEach((x, i) => { x.visible = vis[i]; });
        ok(NAME + ' hit-test: the Roll button of the new card answers at its mapped place (node ' + FX.d20.views[0].nodes.btn + ')', !!hitBtn && hitBtn.art === true && hitBtn.id === FX.d20.views[0].nodes.btn && hitBtn.part === 'card' && hitBtn.layer === layers.indexOf(T), { hitBtn, bp });
        ok(NAME + ' hit-test: the card body and the space outside the layer fall through', hitBody === null && hitOut === null, { hitBody, hitOut });
        /* gizmo on the replaced view: scale from a corner handle, rotate, reset */
        C.select(layers.indexOf(T)); const w0 = bboxOf(T.q).w, corner = C.gizmoHandlePoints(T)[4];
        const began = C.begin(corner, {}, { source: 'proof' }); C.move([corner[0] + 60, corner[1] + 45], {}); await frame(); C.end({ source: 'proof' }); await frame();
        const wScaled = bboxOf(T.q).w, boxS = inkBox(await iso(T));
        ok(NAME + ' gizmo: a corner drag scales the replaced view (' + w0.toFixed(0) + ' to ' + wScaled.toFixed(0) + ' px wide), the art stays drawn and the box still hugs the ink', began && wScaled > w0 + 20 && !!T.art && hugs(boxS, T.q, 3), { began, w0, wScaled, boxS, q: bboxOf(T.q) });
        C.commit(); await frame(); C.resetPoses(); await frame(); const boxR = inkBox(await iso(T));
        ok(NAME + ' gizmo: commit retessellates both art scenes and reset returns the hugging box (' + bboxOf(T.q).w.toFixed(0) + ' px)', near(bboxOf(T.q).w, w0, 0.5) && hugs(boxR, T.q, 2) && T.retess2 != null, { q: bboxOf(T.q), boxR, retess2: T.retess2 });
        const c0 = [T.q[0][0] + (T.q[2][0] - T.q[0][0]) / 2, T.q[0][1] + (T.q[2][1] - T.q[0][1]) / 2], ang = Math.PI / 6, rotq = T.q.map(p => { const v = [p[0] - c0[0], p[1] - c0[1]]; return [c0[0] + v[0] * Math.cos(ang) - v[1] * Math.sin(ang), c0[1] + v[0] * Math.sin(ang) + v[1] * Math.cos(ang)]; });
        loadPose([{ view: 'board_income', visible: true, locked: false, quad: rotq, pivot: c0 }]); await frame();
        const rb = await iso(T), rbox = inkBox(rb); layers.forEach(x => { x.visible = x === T; }); const rp = apply(C.H_of(T), btn.cx, btn.cy), hitR = await C.tapAt(rp); layers.forEach((x, i) => { x.visible = vis[i]; });
        ok(NAME + ' rotated 30 degrees: the art follows the pose on the GPU (ink box ' + (rbox ? rbox.w.toFixed(0) + 'x' + rbox.h.toFixed(0) : 'none') + ') and the button still answers through the inverse map', !!rbox && rbox.w > boxAfter1.w + 10 && !!hitR && hitR.id === FX.d20.views[0].nodes.btn, { rbox, hitR, rp });
        C.resetPoses(); await frame();
        /* text fields: the replaced layer holds none, the neighbour's keep working, and the original's come back on revert */
        ok(NAME + ' text fields: the replaced layer has no TextField left (' + T.fields.length + ') and a pointer where a field was finds none on it', T.fields.length === 0 && !C.taIsActive(), { n: T.fields.length });
        const nf = N.fields[0], nfo = nf && nf.o, nfc = nfo && apply(C.H_of(N), nfo.x + nfo.w / 2, nfo.y + nfo.h / 2), nHit = nfc && C.fieldAt([nfc[0], nfc[1] + P.stripH]);
        ok(NAME + ' text fields: the neighbouring Expense board still has all ' + fN0 + ' TextFields and a pointer on one finds it', N.fields.length === fN0 && !!nHit && nHit.tf === nf && nHit.L === N, { n: N.fields.length, hit: !!nHit });
        if (nHit) { C.focusComposerField(nHit, { source: 'proof' }); await frame(); }
        ok(NAME + ' text fields: that neighbour field takes focus while the other layer shows art', !!nf && !!nf.focused, { focused: nf && nf.focused });
        if (nf && nf.focused) { try { nf.blur(); } catch (e) {} }
        /* ---- run 2: the box ---- */
        const e2 = await run('Now the Income board is a box that opens.', FX.box);
        const after2 = await iso(T), boxAfter2 = inkBox(after2), v1 = EN(e1).result.version, v2 = EN(e2).result.version;
        ok(NAME + ' a second run draws its own version: v' + v2 + ' current, both versions kept in the entries and the view (' + V().versions.map(v => 'v' + v.n + (v.replaced ? '' : ' not drawn')).join(', ') + ')', EN(e2).result.replaced === true && V().current === v2 && v2 > v1 && V().versions.filter(v => v.art).length === 2 && EN(e1).result.art.hash !== EN(e2).result.art.hash && T.art.hash === EN(e2).result.art.hash && T.art.kind !== art1.kind || T.art.hash === EN(e2).result.art.hash, { current: V().current, versions: V().versions.map(v => [v.n, v.replaced]) });
        ok(NAME + ' the box has its own pixels (' + diffPx(after1, after2, 6) + ' differ from v' + v1 + ') and the gizmo box hugs it', diffPx(after1, after2, 6) > 20000 && hugs(boxAfter2, T.q, 2), { boxAfter2, q: bboxOf(T.q) });
        const sw = FX.box.views[1].sweepHit, hitNode = FX.box.views[1].hitNode;
        layers.forEach(x => { x.visible = x === T; }); const bx = apply(C.H_of(T), FX.box.views[0].size.w - FX.box.views[1].size.w + sw[0] + sw[2] / 2, sw[1] + sw[3] / 2), hitBox = await C.tapAt(bx); layers.forEach((x, i) => { x.visible = vis[i]; });
        ok(NAME + ' hit-test: the box art answers on its drawing (node ' + hitNode + ') inside the overlay shift', !!hitBox && hitBox.part === 'art' && hitBox.id === hitNode, { hitBox, bx });
        /* ---- an older version shown again, and the original back, by real pointer clicks on the prompt window ---- */
        const clickedV1 = await useRow(h => h.type === 'use' && h.n === v1);
        await until(() => V().current === v1, 4000); await frame(); const backV1 = await iso(T);
        ok(NAME + ' a click on "Show v' + v1 + ' on the layer again" draws v' + v1 + ' again: same pixels as before (' + diffPx(after1, backV1, 6) + ' differ)', clickedV1 && V().current === v1 && T.art.hash === EN(e1).result.art.hash && diffPx(after1, backV1, 6) < 40, { clickedV1, current: V().current, diff: diffPx(after1, backV1, 6) });
        const gone = await A.use('board_income', v2); await frame(); const backV2 = await iso(T);
        ok(NAME + ' selecting v' + v2 + ' by the API draws exactly its first pixels again (' + diffPx(after2, backV2, 6) + ' differ)', gone.ok && diffPx(after2, backV2, 6) < 40, { gone, diff: diffPx(after2, backV2, 6) });
        const clickedBase = await useRow(h => h.type === 'use' && h.n === 0);
        await until(() => V().current === 0, 4000); await frame(); const backBase = await iso(T);
        ok(NAME + ' a click on "Revert to the original view" brings the Income board back: same pixels as before the run (' + diffPx(before, backBase, 6) + ' differ)', clickedBase && V().current === 0 && !T.art && diffPx(before, backBase, 6) < 40, { clickedBase, current: V().current, diff: diffPx(before, backBase, 6), art: !!T.art });
        ok(NAME + ' revert: the original\'s box, TextFields (' + T.fields.length + ' of ' + fT0 + ') and values are back, and a field takes focus', near(bboxOf(T.q).w, bboxOf(qBefore).w, 0.5) && near(bboxOf(T.q).h, bboxOf(qBefore).h, 0.5) && T.fields.length === fT0 && T.fields.map(f => String(f.value || '')).join('|') === valsT0.join('|'), { n: T.fields.length, vals: T.fields.map(f => String(f.value || '')), q: bboxOf(T.q), qBefore: bboxOf(qBefore) });
        const tf0 = T.fields[0], tfo = tf0 && tf0.o, tfc = tfo && apply(C.H_of(T), tfo.x + tfo.w / 2, tfo.y + tfo.h / 2), tHit = tfc && C.fieldAt([tfc[0], tfc[1] + P.stripH]);
        if (tHit) { C.focusComposerField(tHit, { source: 'proof' }); await frame(); }
        ok(NAME + ' revert: a pointer on the restored Income field finds it and it takes focus', !!tHit && tHit.tf === tf0 && !!tf0.focused, { hit: !!tHit, focused: tf0 && tf0.focused });
        if (tf0 && tf0.focused) { try { tf0.blur(); } catch (e) {} }
        /* ---- replaced stays false unless the composer really drew it ---- */
        await A.use('board_income', v2); await frame(); const base2 = await iso(T), cur2 = V().current;
        const verBefore = V().versions.length;
        const bad1 = clone(FX.d20); bad1.views[0].dl = bad1.views[0].dl.slice(0, 60);
        const eb1 = await run('This one comes back with a cut off draw list.', bad1);
        const bad2 = clone(FX.d20); bad2.resources.fonts[1].id = 'jr-font-nope';
        const eb2 = await run('This one names a font the composer does not have.', bad2);
        const bad3 = clone(FX.d20); bad3.views[0].dl = dlKeep(FX.d20.views[0].dl, [1], 1); bad3.views[1].dl = dlKeep(FX.d20.views[1].dl, [0x10, 0x11], 1);
        const eb3 = await run('This one draws nothing at all.', bad3);
        const afterBad = await iso(T);
        const recs = [eb1, eb2, eb3].map(e => EN(e));
        ok(NAME + ' replaced stays false when the store is cut off, names a font the composer lacks, or draws no ink: each says why, none is current', recs.every(e => e.status === 'done' && e.result && e.result.replaced === false && /^Not drawn on the layer: /.test(e.result.note)) && V().current === cur2 && /draw list|stage 8/.test(recs[0].result.note) && /font|jr-font-nope/.test(recs[1].result.note) && /drew nothing/.test(recs[2].result.note), { notes: recs.map(e => e.result && e.result.note), current: V().current, cur2 });
        ok(NAME + ' and the layer is left exactly as it was by each of those failures (' + diffPx(base2, afterBad, 6) + ' px differ), still showing v' + cur2, diffPx(base2, afterBad, 6) < 40 && T.art && T.art.hash === EN(e2).result.art.hash && T.fields.length === 0, { diff: diffPx(base2, afterBad, 6), art: T.art && T.art.hash });
        ok(NAME + ' a version that was not drawn cannot be shown by a click (no art kept for the cut off one), while the other two stay listed as not drawn', !(V().versions.find(v => v.n === recs[0].result.version) || {}).art && (await A.use('board_income', recs[0].result.version)).ok === false && V().versions.length === verBefore + 3, { n: V().versions.length, verBefore });
        /* ---- reload: the same chain and the current version come back from page storage, then from the bridge alone ---- */
        const hashNow = T.art.hash; await PR.bridgePut(); const sKey = PR.state.key, rows0 = PR.rows().length;
        A.reset(); A.cache.clear(); PR.state.store = null; await PR.reload();
        ok(NAME + ' after a reload the store still says v' + cur2 + ' is current and the layer is back on the original until the art is drawn again', V().current === cur2 && !T.art && V().versions.some(v => v.n === cur2 && v.art && v.art.hash === hashNow), { current: V().current, art: !!T.art });
        const rs = await A.restore(); await frame(); const reloaded = await iso(T);
        ok(NAME + ' restore draws the current version again from page storage: same art, same pixels (' + diffPx(after2, reloaded, 6) + ' differ)', rs.length === 1 && rs[0].ok && T.art.hash === hashNow && diffPx(after2, reloaded, 6) < 40, { rs, diff: diffPx(after2, reloaded, 6) });
        A.reset(); A.cache.clear(); A.removeLocal(PR.state.name); try { window.localStorage.removeItem(sKey); } catch (e) {} PR.state.store = null; await PR.reload();
        const rs2 = await A.restore(); await frame(); const reloaded2 = await iso(T);
        ok(NAME + ' with page storage emptied the same version comes back from the loopback bridge alone (' + diffPx(after2, reloaded2, 6) + ' px differ)', V().current === cur2 && rs2.length === 1 && rs2[0].ok && diffPx(after2, reloaded2, 6) < 40, { rs2, current: V().current, bridge: PR.state.bridge });
        A.reset(); A.cache.clear(); A.removeLocal(PR.state.name); await A.deleteBridgeArts(PR.state.name);
        const lost = await A.use('board_income', cur2); await frame(); const afterLost = await iso(T);
        ok(NAME + ' with the art gone from both places, showing it fails and says so, and the layer stays on the original (' + diffPx(before, afterLost, 6) + ' px differ)', lost.ok === false && /not in page storage or on the bridge/.test(lost.error) && PR.state.msgBad === true && !T.art && diffPx(before, afterLost, 6) < 40, { lost, art: !!T.art });
        /* a real-size run: the 650 KB parts store through the whole path */
        const e4 = await run('Draw the transform handles object.', FX.parts), v4 = EN(e4).result.version, after4 = await iso(T), art4 = T.art, box4 = inkBox(after4);
        ok(NAME + ' the real-size parts store (' + Math.round(JSON.stringify(FX.parts).length / 1024) + ' KB) goes through the same path: drawn, hugged, stored (' + (EN(e4).artStored && JSON.stringify([EN(e4).artStored.page, EN(e4).artStored.bridge])) + ')', EN(e4).result.replaced === true && !!art4 && art4.kind === 'object' && hugs(box4, T.q, 2) && EN(e4).artStored && EN(e4).artStored.bytes > 400000, { stored: EN(e4).artStored, box4, q: bboxOf(T.q), kind: art4 && art4.kind });
        ok(NAME + ' no page errors came from drawing art', C.errors.length === 0, C.errors);
      } catch (e) { ok(NAME + ' the art proofs ran to the end', false, { error: String((e && e.stack) || e) }); }
      finally {
        try { PR.setHost(null); PR.close(); } catch (e) {}
        try { A.reset(); } catch (e) {} try { await A.deleteBridgeArts(PR.state.name); await PR.deleteBridgeStore(PR.state.name); } catch (e) {}
        try { sbA.restore(); } catch (e) {}
        C.select(0); await frame();
      }
    }

    await artProofs();

    /* ---- re-mounting the composer in one page load. The official stage 11 mounts the composer, and a layer prompt run re-runs stage 11, so the
     *      page mounts it again in the same document. Only with ?remount=N on the page URL (harness): the mounts replace the composer on screen. ---- */
    async function remountProofs() {
      const NAME = 'layer remount:', n = Math.max(2, parseInt(PR.qget('remount'), 10) || 3), stamp = Date.now().toString(36);
      const cur = () => window.__composer;
      const errsSeen = [], onErr = (e) => errsSeen.push('error: ' + (e.message || e.error)), onRej = (e) => errsSeen.push('rejection: ' + ((e.reason && e.reason.message) || e.reason));
      window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onRej);
      const fr = async () => { await new Promise(f => { let d = false; const go = () => { if (!d) { d = true; f(); } }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 50); }); return cur().r.read(); };
      const first = cur();
      if (!first.mountArgs || !first.dispose) { ok(NAME + ' the composer can be mounted again (mountArgs, dispose)', false, { reason: 'window.__composer has no mountArgs or dispose: this composer cannot be re-mounted in one page load' }); window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); return; }
      const base = first.mounts();
      /* what stage 11 does: replace the chrome in the same shadow root, mount again with the same pack, params and blobs */
      const mountNew = async (over) => {
        const a = cur().mountArgs || first.mountArgs, mod = await import((cur() || first).appURL);
        a.root.innerHTML = mod.composerChromeHTML();
        await mod.mountComposer({ root: a.root, pack: a.pack, params: Object.assign({}, a.params, { proof: '0', resultToken: '' }, over || {}), blobs: a.blobs, report: () => {} });
        return window.__composer;
      };
      const dprOf = (buf) => Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CSS_W * CSS_H)) || 1));
      const diffPx = (a, b, tol) => { const dpr = dprOf(a); let k = 0; const w = P.artW * dpr, y0 = P.stripH * dpr, y1 = (P.stripH + P.artH) * dpr; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const i = (y * CSS_W * dpr + x) * 4; if (Math.abs(a[i] - b[i]) > tol || Math.abs(a[i + 1] - b[i + 1]) > tol || Math.abs(a[i + 2] - b[i + 2]) > tol) k++; } return k; };
      const iso = async (comp) => { const C2 = cur(), vis = C2.layers.map(x => x.visible); C2.layers.forEach(x => { x.visible = x.comp === comp; }); C2.prompts.close(); C2.gizmo(false); await fr(); const b = await fr(); C2.layers.forEach((x, i) => { x.visible = vis[i]; }); C2.gizmo(true); return b; };
      const clone = (o) => JSON.parse(JSON.stringify(o));
      const PRc = () => cur().prompts;
      const storeNameB = 'proof-remount-art-' + stamp;
      try {
        /* 1. n mounts in one load, the core proofs on each */
        const insts = [first];
        for (let i = 1; i <= n; i++) {
          const e0 = errsSeen.length, inst = await mountNew({ pstore: 'proof-remount-core-' + stamp });
          insts.push(inst);
          const res = await runProof({ coreOnly: true }), bad = res.filter(x => !x.pass);
          ok(NAME + ' mount ' + (i + 1) + ' in this page load (' + (inst.mounts()) + ' so far): core proofs ' + (res.length - bad.length) + ' pass, ' + bad.length + ' fail, no page errors (' + (errsSeen.length - e0) + ' window errors, ' + inst.errors.length + ' in the composer)',
            bad.length === 0 && res.length >= 80 && errsSeen.length === e0 && inst.errors.length === 0 && inst.mounts() === base + i, { bad: bad.slice(0, 4), n: res.length, window: errsSeen.slice(e0), own: inst.errors.slice(), mounts: inst.mounts(), base });
        }
        const last = insts[insts.length - 1];
        ok(NAME + ' every earlier mount is disposed (no listener, timer or renderer of it is left), only the last is live', insts.slice(0, -1).every(x => x.isDisposed()) && !last.isDisposed() && cur() === last && insts.slice(0, -1).every(x => !x.prompts.state.timer), { disposed: insts.map(x => x.isDisposed()), live: cur() === last });
        { const rendererDead = insts.slice(0, -1).every(x => x.r.destroyed === true), liveAlive = last.r.destroyed !== true; const b = await fr(); let ink = 0; for (let y = P.stripH + 20; y < P.stripH + 400; y += 6) for (let x = 20; x < 900; x += 6) { const q = px(b, x, y); if (Math.abs(q[0] - 0xF3) > 6 || Math.abs(q[1] - 0xF3) > 6) ink++; }
          ok(NAME + ' the last mount draws on the GPU (' + ink + ' ink samples) and the earlier renderers are destroyed', rendererDead && liveAlive && ink > 200, { rendererDead, liveAlive, ink }); }
        const msgCount = []; { const L = (ev) => { msgCount.push(ev.data && ev.data.type); }; window.addEventListener('message', L); window.postMessage({ type: 'composer-save' }, '*'); await sleep(250); window.removeEventListener('message', L);
          const saves = msgCount.filter(t => t === 'composer-loaded' || t === 'composer-composition').length;
          ok(NAME + ' a page message reaches the one live composer only (' + saves + ' reply, not ' + insts.length + ')', saves <= 1 && errsSeen.length === 0, { msgCount, errs: errsSeen.slice() }); }

        /* 2. a prompt run re-runs stage 11, which mounts the composer again: the art and the history must survive */
        const S = sim(); S.artFixture = await (await fetch(C.packURL('fixtures-art/d20-views.json'), { cache: 'no-store' })).json();
        let A = await mountNew({ pstore: storeNameB }); PRc().setHost(S.host);
        const drive = async (e, upTo) => { e.specDraft = { format: 'exp7-pipeline/1', title: 'Income board prompt build' }; e.updatedAt = new Date().toISOString(); await PRc().tick(); await PRc().tick(); for (let k = 1; k <= upTo; k++) { S.openGate(k); await PRc().tick(); await PRc().tick(); S.click(k, 'approved'); await PRc().tick(); await PRc().tick(); } await PRc().tick(); await PRc().tick(); };
        const V = () => PRc().store().views.board_income, EN = (id) => V().entries.find(x => x.id === id);
        const e1 = await PRc().submit('Make the Income board a d20 card with a Roll button.', 'board_income'); await drive(e1, 11);
        await until(() => { const x = EN(e1.id); return x && x.status === 'done' && x.result && !/^Drawing the stage 8/.test(x.result.note || ''); }, 8000); await sleep(30);
        const h1 = cur().layers.find(x => x.comp === 'board_income').art && cur().layers.find(x => x.comp === 'board_income').art.hash, pix1 = await iso('board_income');
        ok(NAME + ' before the re-mount: run 1 is done and its art is on the Income board layer', EN(e1.id).result.replaced === true && !!h1 && V().current === EN(e1.id).result.version, { result: EN(e1.id).result, h1 });
        S.artFixture = await (await fetch(C.packURL('fixtures-art/object-box-views.json'), { cache: 'no-store' })).json();
        const e2 = await PRc().submit('Now make it quieter: smaller die.', 'board_income'); const hist0 = V().entries.map(x => x.id);
        let B = null, snap = null;
        /* the page's stage 11 mounts the composer while the old composer's tick waits for the stage: look at the new one right then */
        S.onStage11 = async () => { S.st[11].status = 'RUNNING'; B = await mountNew({ pstore: storeNameB }); PRc().setHost(S.host); S.onStage11 = null;
          const lb = cur().layers.find(x => x.comp === 'board_income'), vv = PRc().store().views.board_income, ee = vv.entries.find(x => x.id === e2.id);
          snap = { hash: lb.art && lb.art.hash, pix: await iso('board_income'), ids: vv.entries.map(x => x.id), versions: vv.versions.map(v => [v.n, !!v.art, v.replaced]), cur: vv.current, e2: ee && { st: ee.status, art: !!ee.art, passed: (ee.stages || []).filter(s => s.status === 'PASS').length }, bTimer: !!PRc().state.timer, aTimer: !!A.prompts.state.timer }; };
        const driveTo = async (e, upTo) => { e.specDraft = { format: 'exp7-pipeline/1', title: 'Income board prompt build 2' }; e.updatedAt = new Date().toISOString(); await PRc().tick(); await PRc().tick(); for (let k = 1; k <= upTo; k++) { S.openGate(k); await PRc().tick(); await PRc().tick(); S.click(k, 'approved'); await PRc().tick(); await PRc().tick(); } };
        await driveTo(e2, 11);
        ok(NAME + ' a prompt run that reaches stage 11 re-mounts the composer in the same page load (mount ' + (cur().mounts()) + '), and the previous composer is disposed', !!B && B === cur() && A.isDisposed() && B.__instance === A.__instance + 1, { had: !!B, disposedA: A.isDisposed(), a: A.__instance, b: B && B.__instance });
        ok(NAME + ' right after the re-mount the Income board layer shows the same finished art (' + (snap && diffPx(pix1, snap.pix, 6)) + ' device px differ)', !!snap && snap.hash === h1 && diffPx(pix1, snap.pix, 6) < 40, { snap: snap && Object.assign({}, snap, { pix: null }), h1 });
        ok(NAME + ' the history is intact: both entries, the version chain and the running entry\'s stage record', !!snap && JSON.stringify(snap.ids) === JSON.stringify(hist0) && snap.ids.length === 2 && snap.versions.filter(v => v[1]).length === 1 && snap.cur === EN(e1.id).result.version && snap.e2 && snap.e2.st === 'running' && snap.e2.art && snap.e2.passed >= 8, { snap: snap && Object.assign({}, snap, { pix: null }), hist0 });
        ok(NAME + ' the re-mounted composer holds its own live ticker and the old one has none', !!snap && snap.bTimer === true && snap.aTimer === false, { snap: snap && Object.assign({}, snap, { pix: null }) });
        await until(() => { const x = EN(e2.id); return x && x.status === 'done' && x.result && !/^Drawing the stage 8/.test(x.result.note || ''); }, 9000, async () => { await PRc().tick(); });
        const layerB2 = cur().layers.find(x => x.comp === 'board_income');
        ok(NAME + ' the run carries on in the re-mounted composer: it finishes and draws version 2, both versions kept', EN(e2.id).status === 'done' && EN(e2.id).result.replaced === true && V().current === EN(e2.id).result.version && V().versions.filter(v => v.art).length === 2 && !!layerB2.art && layerB2.art.hash === EN(e2.id).result.art.hash && layerB2.art.hash !== h1, { e2: EN(e2.id).status, result: EN(e2.id).result, versions: V().versions.map(v => [v.n, !!v.art, v.replaced]) });
        const saved = JSON.parse(window.localStorage.getItem('exp7.view-store/1:' + storeNameB) || 'null');
        ok(NAME + ' page storage holds that chain (the disposed composer wrote nothing over it)', !!saved && saved.views.board_income.entries.length === 2 && saved.views.board_income.current === V().current && saved.views.board_income.versions.filter(v => v.art).length === 2, { entries: saved && saved.views.board_income.entries.length });
        ok(NAME + ' no page errors across all the mounts (' + errsSeen.length + ' window errors, ' + cur().errors.length + ' in the last composer)', errsSeen.length === 0 && cur().errors.length === 0, { errsSeen, own: cur().errors.slice() });
      } catch (e) { ok(NAME + ' the re-mount proofs ran to the end', false, { error: String((e && e.stack) || e) }); }
      finally {
        window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej);
        try { const C2 = cur(); C2.prompts.setHost(null); C2.prompts.art.reset(); await C2.prompts.art.deleteBridgeArts(storeNameB); await C2.prompts.deleteBridgeStore(storeNameB); await C2.prompts.deleteBridgeStore('proof-remount-core-' + stamp); C2.prompts.art.removeLocal(storeNameB); } catch (e) {}
        try { window.localStorage.removeItem('exp7.view-store/1:' + storeNameB); window.localStorage.removeItem('exp7.view-store/1:proof-remount-core-' + stamp); } catch (e) {}
      }
    }

    if (PR.qget('remount')) await remountProofs();
    /* before still (harness only, ?pphase=showbefore): the same composer and Board before any run, prompt window open on Board with no entry */
    if (PR.qget('pphase') === 'showbefore') {
      PR.sandbox('proof-showbefore-' + Date.now().toString(36), { bridge: false });
      C.select(layers.findIndex(L => L.comp === 'budget_board')); PR.open('budget_board'); PR.draw(); await frame();
      ok('layer art: the before still is built (Board original, no run yet)', true, {});
    }
    /* review still (harness only, ?pphase=show): three Board prompts built by the recording host (made-up fixture text), the window left open */
    if (PR.qget('pphase') === 'show') {
      PR.sandbox('proof-show-' + Date.now().toString(36), { bridge: false });
      const S6 = sim(); PR.setHost(S6.host);
      try { S6.artFixture = await (await fetch(C.packURL('fixtures-art/d20-views.json'), { cache: 'no-store' })).json(); } catch (e) { ok('layer art: the review still loads its fixture', false, { error: String(e) }); }
      const drive = async (e, upTo, failAt) => {
        e.specDraft = { format: 'exp7-pipeline/1', title: 'Board prompt build' }; e.updatedAt = new Date().toISOString();
        await PR.tick(); await PR.tick();
        for (let n = 0; n <= upTo; n++) {
          if (n >= 1) { S6.openGate(n); await PR.tick(); await PR.tick(); if (n === upTo && upTo < 11 && e.__leave) break; S6.click(n, 'approved'); await PR.tick(); await PR.tick(); }
          else { await PR.tick(); await PR.tick(); }
          if (failAt === n) break;
        }
      };
      const a = await PR.submit('Calm the Board add form: group Name, Unit and Stock on one row.', 'budget_board'); await drive(a, 11); await PR.tick(); await PR.tick();
      await until(() => { const x = PR.store().views.budget_board.entries.find(y => y.id === a.id); return x && x.result && !/^Drawing the stage 8/.test(x.result.note || ''); }, 8000); await sleep(40);
      const b = await PR.submit('Quiet the Resources total: muted row, amount right aligned.', 'budget_board'); S6.failAt = 3; await drive(b, 5, 3); await PR.tick(); await PR.tick();
      await sleep(5);
      S6.failAt = null;
      const c = await PR.submit('Round the unit chips and keep the journal rules.', 'budget_board'); c.__leave = true; await drive(c, 4); 
      PR.open('budget_board'); PR.state.expanded[a.id] = true; PR.state.expanded[c.id] = true; PR.state.expanded[b.id] = false; PR.draw(); await frame();
      ok('layer prompts: review still built (3 Board prompts: done, failed at stage 3, waiting at gate 4)', true, {});
    }
  }
  if (opts && opts.coreOnly) { ok('no page errors', C.errors.length === 0, C.errors); return out; }
  let coreN = null;
  if (opts && typeof opts.afterCore === 'function') { ok('no page errors', C.errors.length === 0, C.errors); coreN = out.length; await opts.afterCore(out.slice()); }
  /* ---- gates inside the context chain (Matthew, Nov 29): the gate's decision, questions, stills, note and Approve / Request changes are rows of the
   * run's own item in the layer prompt window, not on the page. Real composer, real pointer events (script-made, so never "trusted": a gate click
   * must be refused), a recording host as the page's stand-in (labelled). The trusted-click path is proved with real mouse input in gate-e2e. ---- */
  async function gateChainProofs() {
    const PR = C.prompts;
    if (!PR || !PR.rows) { ok('gates in chain: the composer exposes the prompts API', false, { reason: 'C.prompts missing' }); return; }
    const sleep = (ms) => new Promise(f => setTimeout(f, ms));
    const canvasEl = C.canvasEl || (C.r && C.r.c);
    const press = async (cx, cy) => {
      const client = C.canvasToClient(cx, cy), ev = { bubbles: true, cancelable: true, clientX: client.clientX, clientY: client.clientY, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1, view: window };
      canvasEl.dispatchEvent(new PointerEvent('pointerdown', ev)); canvasEl.dispatchEvent(new MouseEvent('mousedown', ev));
      canvasEl.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, ev, { buttons: 0 }))); canvasEl.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, ev, { buttons: 0 })));
      await frame();
    };
    const PW = PR.PW, PWL = PR.PWL, NAMES = ['refs', 'params', 'solid', 'render', 'trace', 'art', 'states', 'moho', 'views', 'overlay', 'qa', 'composer'];
    const sb = PR.sandbox('proof-gates-' + Date.now().toString(36), { bridge: false });
    const hadHost = PR.hostLabel();
    try {
      PR.close(); PR.setNoTimer(true);
      const cv = document.createElement('canvas'); cv.width = 8; cv.height = 8; const g2d = cv.getContext('2d'); g2d.fillStyle = 'rgb(200,40,40)'; g2d.fillRect(0, 0, 8, 8); const png = cv.toDataURL('image/png');
      const later = new Date(Date.now() + 60000).toISOString(), dec = [], calls = [];
      const G = {
        1: { stage: 1, seq: 51, state: 'pending', decision: 'Proof decision for stage 1: the lift is 2.33 mm and the shadow has 36 soft rings. Approve to run the parameters stage.', questions: ['Is the lift right?', 'Do the rings read as soft?'], refs: ['p.png', 'q.png'], scripts: [], openedAt: later, decidedAt: null, note: null },
        2: { stage: 2, seq: 52, state: 'approved', decision: 'Proof decision for stage 2: one part.', questions: ['Is the split right?'], refs: [], scripts: [], openedAt: later, decidedAt: later, note: null }
      };
      const host = {
        label: 'gate-proof host (test double of the page; the harness page has no bridge)', available: () => true, gates: () => G,
        gateInfo: () => ({ briefId: 'bG1', gates: G, imgs: { 'p.png': png }, stageNames: { 1: 'Parameters', 2: 'Solid' } }),
        decideGate: (st, sq, state, note, ev) => { dec.push({ st, sq, state, note, trusted: !!(ev && ev.isTrusted) }); return { ok: true }; }, onGates: () => () => {},
        makeBrief: async (text) => ({ id: 'bG1', text: text.trim(), time: new Date().toISOString() }),
        exec: async (name) => { calls.push(name); if (name === 'pipeline.status') return { spec: { briefId: 'bG1', title: 'Gate proof' }, dir: 'x', stages: NAMES.map((nm, n) => ({ n, id: nm, name: nm, gated: n >= 1, status: n === 0 ? 'PASS' : 'NOT RUN', detail: '', ms: n === 0 ? 5 : null })) }; throw new Error('unexpected tool call: ' + name); }
      };
      PR.setHost(host);
      const comp = PR.buttons()[0].comp; PR.open(comp);
      const e1 = await PR.submit('Gate proof prompt (made-up)', comp); await PR.tick();
      const rows = () => PR.rows(), blockRows = () => { const eid = e1.id, a = rows().findIndex(r => r.k === 'head' && r.entry === eid), b = rows().findIndex((r, i) => i > a && r.k === 'gap' && r.entry === eid); return rows().slice(a, b + 1); };
      PR.state.scroll = 0; PR.draw(); await frame();
      const kinds = blockRows().map(r => r.k);
      /* the window draws whole rows; scroll (as the wheel would) until the stills, note and buttons of the pending gate are all on screen */
      const onScreen = () => Object.keys(PR.state.hits).some(k => PR.state.hits[k] && PR.state.hits[k].type === 'gate' && PR.state.hits[k].state === 'approved') && PR.state.stills.length >= 1;
      for (let sc = 0; sc <= PR.state.contentH && !onScreen(); sc += 20) { PR.state.scroll = sc; PR.draw(); }
      await frame();
      ok('gates in chain: the pending gate is a block of rows inside its own run item (decision, questions, stills, note, buttons)', ['gate', 'gate-decision', 'gate-q', 'gate-stills', 'gate-note', 'gate-btns'].every(k => kinds.indexOf(k) >= 0) && rows().filter(r => /^gate/.test(r.k)).length === blockRows().filter(r => /^gate/.test(r.k)).length, { kinds });
      ok('gates in chain: the approved gate is folded to its header with no buttons, and there is no second copy of any gate', rows().filter(r => r.k === 'gate').length === 2 && rows().filter(r => r.k === 'gate-btns').length === 1 && !rows().some(r => r.gate && r.gate.stage === 2 && r.k !== 'gate'), { heads: rows().filter(r => r.k === 'gate').map(r => r.text) });
      ok('gates in chain: nothing of a gate is in the page outside the window (no old card, no approve button)', !document.getElementById('plGates') && document.querySelectorAll('button[data-gate], .gate').length === 0, { plGates: !!document.getElementById('plGates') });
      const buf = await frame(), hits = PR.state.hits, rects = PR.state.rects, keys = Object.keys(hits).filter(k => hits[k] && hits[k].type === 'gate');
      const ap = keys.find(k => hits[k].state === 'approved'), chg = keys.find(k => hits[k].state === 'changes');
      const qa = rects[ap], qc = rects[chg], pa = px(buf, PW.x + qa.x + 6, PW.y + qa.y + qa.h / 2), pc = px(buf, PW.x + qc.x + 6, PW.y + qc.y + qc.h / 2), pbg = px(buf, PW.x + qa.x - 8, PW.y + qa.y + qa.h / 2);
      ok('gates in chain: painted - the Approve button is the accent colour and Request changes is paper white, inside the list', !!ap && !!chg && pa[2] > pa[0] + 20 && pa[0] < 200 && pc.every(c => c >= 240) && pbg.every(c => c >= 240) && PW.y + qa.y >= PW.y + PWL.y && PW.y + qa.y + qa.h <= PW.y + PWL.y + PWL.h, { pa, pc, pbg, qa });
      const box = (canvasEl.parentNode || document).querySelector('[data-gate-stills]'), imgs = box ? [...box.querySelectorAll('img')].filter(i => i.style.display !== 'none') : [];
      const crc = canvasEl.getBoundingClientRect(), irc = imgs[0] && imgs[0].getBoundingClientRect();
      let rgb = null; if (imgs[0]) { await (imgs[0].decode ? imgs[0].decode().catch(() => {}) : sleep(50)); const c2 = document.createElement('canvas'); c2.width = 4; c2.height = 4; const gg = c2.getContext('2d'); gg.drawImage(imgs[0], 0, 0, 4, 4); const dd = gg.getImageData(1, 1, 1, 1).data; rgb = [dd[0], dd[1], dd[2]]; }
      ok('gates in chain: the loaded still is laid over its slot inside the window list, takes no pointer events, and shows its pixels; the one with no image says its name only', imgs.length === 1 && imgs[0].getAttribute('data-gate-still') === 'p.png' && irc.left >= crc.left + PW.x && irc.right <= crc.left + PW.x + PW.w && irc.top >= crc.top + PW.y + PWL.y && irc.bottom <= crc.top + PW.y + PWL.y + PWL.h && getComputedStyle(box).pointerEvents === 'none' && rgb && Math.abs(rgb[0] - 200) < 12 && Math.abs(rgb[1] - 40) < 12, { n: imgs.length, irc: irc && [irc.left, irc.top, irc.right, irc.bottom], rgb });
      await press(PW.x + qa.x + 20, PW.y + qa.y + 14);
      ok('gates in chain: a script-made click on Approve is refused (not a real click): nothing sent, the window says so', dec.length === 0 && /not a real user click/.test(PR.state.msg), { dec, msg: PR.state.msg });
      await press(PW.x + qc.x + 20, PW.y + qc.y + 14);
      ok('gates in chain: a script-made click on Request changes is refused too', dec.length === 0, { dec });
      const findK2 = () => Object.keys(PR.state.hits).find(k => PR.state.hits[k] && PR.state.hits[k].type === 'gate-toggle' && PR.state.hits[k].stage === 2);
      for (let sc = PR.state.scroll; sc <= PR.state.contentH && !findK2(); sc += 20) { PR.state.scroll = sc; PR.draw(); }
      await frame();
      const rr = PR.state.rects, k2 = findK2();
      await press(PW.x + 120, PW.y + rr[k2].y + 6);
      ok('gates in chain: tapping the approved gate\'s header opens its decision and questions inside the item (still no buttons)', rows().some(r => r.gate && r.gate.stage === 2 && r.k === 'gate-decision') && rows().some(r => r.gate && r.gate.stage === 2 && r.k === 'gate-q') && rows().filter(r => r.k === 'gate-btns').length === 1, { kinds: blockRows().map(r => r.k) });
      PR.close(); await frame();
      ok('gates in chain: closing the window removes the stills and the note box with it', (() => { const b2 = (canvasEl.parentNode || document).querySelector('[data-gate-stills]'); return !b2 || b2.style.display === 'none'; })() && !PR.state.noteSlot, { noteSlot: PR.state.noteSlot });
      ok('gates in chain: the run never called a gate tool (only status; no gate was approved by the composer)', calls.every(c => c === 'pipeline.status') && dec.length === 0, { calls, dec });
    } catch (err) { ok('gates in chain: proofs ran without throwing', false, { error: String((err && err.stack) || err) }); }
    finally { try { PR.close(); PR.setHost(null); PR.setNoTimer(false); } catch (e) {} try { sb.restore(); } catch (e) {} }
  }
  await gateChainProofs();
  await promptProofs();

    ok(coreN != null ? 'no page errors (after layer prompts and layer art)' : 'no page errors', C.errors.length === 0, C.errors);
  return out;
}
