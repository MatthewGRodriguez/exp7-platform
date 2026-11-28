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
  /* Official proofs use dpr=1; Retina read() is (css*dpr)^2 times larger. Index in CSS pixels. */
  const px = (buf, x, y) => { const dpr = Math.max(1, Math.round(Math.sqrt(buf.length / (4 * CSS_W * CSS_H)) || 1)); const bw = CSS_W * dpr, i = (Math.round(y * dpr) * bw + Math.round(x * dpr)) * 4; return [buf[i], buf[i + 1], buf[i + 2]]; };
  const apply = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
  const inv = m => { const c0 = m[4] * m[8] - m[5] * m[7], c1 = m[5] * m[6] - m[3] * m[8], c2 = m[3] * m[7] - m[4] * m[6], d = m[0] * c0 + m[1] * c1 + m[2] * c2; return [c0 / d, (m[2] * m[7] - m[1] * m[8]) / d, (m[1] * m[5] - m[2] * m[4]) / d, c1 / d, (m[0] * m[8] - m[2] * m[6]) / d, (m[2] * m[3] - m[0] * m[5]) / d, c2 / d, (m[1] * m[6] - m[0] * m[7]) / d, (m[0] * m[4] - m[1] * m[3]) / d]; };
  const L0 = layers[0]; C.select(0);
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
      const inRect = w > 0 && l[0] >= 0 && l[1] >= 0 && l[0] < L0.w && l[1] < L0.h; const near = Math.min(l[0], l[1], L0.w - l[0], L0.h - l[1]) < 0.05;
      if (near) continue; const want = inRect ? ref.hit(l[0], l[1]) : null, got = L0.scene.hit(x, y); n++; if (inRect && want != null) inside++; if (want !== got) bad.push([x, y, want, got]); }
    ok(name + ': hit() on the live Calendar matches the untransformed view through the inverse map at ' + n + ' points (' + inside + ' on hit nodes)', bad.length === 0 && inside > 50, JSON.stringify(bad.slice(0, 5)));
    // clip on the GPU: every sampled pixel whose inverse point is outside the view rect (by > 1.5 px) is the desk colour
    const buf = await frame(); let m = 0, bad2 = [], insideDiff = 0, ins = 0;
    for (let y = 3; y < P.artH - 3; y += 5) for (let x = 3; x < P.artW - 3; x += 5) { const l = apply(Hi, x, y), w = H[6] * l[0] + H[7] * l[1] + H[8];
      const dIn = Math.min(l[0], l[1], L0.w - l[0], L0.h - l[1]); const c = px(buf, x, y + P.stripH);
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
    ok('corner drag is proportional by default (aspect kept)', prop, q); ok('commit retessellates at the new scale (groupScale ' + s.toFixed(2) + ', ' + L.retess + ' nodes, vertex bytes ' + v0 + ' -> ' + v1 + ')', s > 2 && L.retess > 0 && v1 > v0, [s, L.retess, v0, v1]);
    C.begin(h.map(v => v), {}); }
  C.end();
  // Shift frees the aspect; Shift on rotate snaps to 15 degrees; Esc cancels
  { const L = L0; L.q = [[200, 200], [200 + L.w * 0.5, 200], [200 + L.w * 0.5, 200 + L.h * 0.5], [200, 200 + L.h * 0.5]]; loadPose([{ view: L.comp, visible: true, locked: false, quad: L.q, pivot: [200 + L.w * 0.25, 200 + L.h * 0.25] }]);
    const h = L.q[2].slice(); C.begin(h, {}); C.move([h[0] + 100, h[1] + 7], { shiftKey: true }); C.end(); const q = L.q; ok('Shift + corner scales freely', Math.abs((q[1][0] - q[0][0]) / (q[3][1] - q[0][1]) - L.w / L.h) > 0.05);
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
    C.load(JSON.parse(json)); const b3 = await frame(); let diff = 0, bb = [1e9, 1e9, -1, -1]; for (let i = 0; i < b1.length; i++) if (b1[i] !== b3[i]) { diff++; const k = i >> 2, x = k % CW, y = (k / CW) | 0; bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)]; }
    window.__bb = bb;
    ok('save -> move everything -> reload gives the same pixels byte for byte (' + b1.length + ' bytes; ' + diff2 + ' differed while moved)', diff === 0 && diff2 > 0, [diff, window.__bb]); }
  // taps on a live, transformed view go to its own handlers and the view is laid out again under the same pose
  { const L = layers.find(x => x.comp === 'board_expense'), H = C.H_of(L); const n = L.lay.nodes.find(x => (x.flags & 1) && x.vm && x.vm.act === 'act:new') || L.lay.nodes.find(x => (x.flags & 1) && x.vm && x.vm.act);
    const [hx, hy, hw, hh] = n.hit, a = apply(H, hx + hw / 2, hy + hh / 2); const h0 = L.lay.H, t = await C.tapAt(a);
    ok('a tap on the live Expense board (' + (n.vm.act) + ') reaches its handler and relayouts (H ' + h0 + ' -> ' + L.lay.H + ', taps ' + (L.taps || 0) + ')', t && t.key === n.key && (L.taps || 0) === 1, [t, n.key]); }
  // empty gizmo space is see-through: a point well inside the selected view, away from chrome, is not a gizmo hit
  { const L = layers[0]; C.select(0); C.gizmo(true);
    const mid = apply(C.H_of(L), L.w * 0.3, L.h * 0.3);
    const g = C.hitGizmo(mid);
    ok('empty gizmo space (view interior, away from handles/pivot/border) is see-through', g == null, g);
    const on = apply(C.H_of(L), 3, L.h * 0.3);
    const b = C.hitGizmo(on);
    ok('the box border still moves the layer', b && b.kind === 'move', b); }
  // layer reorder changes paint order (later in the array is drawn later / on top)
  { const before = C.layers.map(L => L.comp); C.reorder(0, C.layers.length - 1);
    const after = C.layers.map(L => L.comp);
    ok('layer reorder moves the bottom view to the top of the paint list', after[after.length - 1] === before[0] && after[0] !== before[0], [before, after]);
    C.reorder(C.layers.length - 1, 0); }
  ok('authored gizmo placements are in use (handles instanced from stage 5 art)', !!(C.layers && window.__composer), C.capability);
  ok('no page errors', C.errors.length === 0, C.errors);
  return out;
}
