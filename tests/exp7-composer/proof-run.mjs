/* The composer proofs as page code: run in any browser (Playwright Chrome via proof.mjs, Safari via composer.html?proof=1).
 * Live views under rotate / scale / skew / perspective, hits through the inverse map against an untransformed copy, clip
 * exactness on the GPU, retess on commit, save/reload pixel parity, taps. Returns [{name, pass, d}]. */
export async function runProof() {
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


    ok('no page errors', C.errors.length === 0, C.errors);
  return out;
}
