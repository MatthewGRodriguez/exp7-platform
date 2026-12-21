//! JRender runtime v0 (Milestone 0 spike). Loads a JRB scene, tessellates it into WebGPU-ready vertex
//! buffers, evaluates the button state machine and its timing, and hit-tests pointer input.
//! Host ABI (plain core-wasm exports, no wasm-bindgen): see ../format/JRB.md "Host ABI".
#![allow(static_mut_refs)]
pub mod jrb;
pub mod geom;
pub mod rig;
pub mod coin;
pub mod fish;
pub mod tess;
#[cfg(feature = "dl")] pub mod paint;
#[cfg(feature = "dl")] pub mod stroke;
#[cfg(feature = "dl")] pub mod dl;
use rig::*;
use geom::*;
use jrb::*;

pub const SHADER: &str = include_str!(concat!(env!("OUT_DIR"), "/shader.min.wgsl"));
pub(crate) const PW: usize = 80; // f32 per paint (20 vec4)

// frame/event return bits
pub const D_STATIC: u32 = 1; pub const D_DYN: u32 = 2; pub const D_PAINT: u32 = 4; pub const D_UNI: u32 = 8;
pub const ANIM: u32 = 16; pub const CURSOR: u32 = 32; pub const CURSOR_PTR: u32 = 64; pub const D_LAYER: u32 = 128; // layer table + draw list

#[derive(Clone, Copy, Default)]
pub struct Pose { lift: f32, tilt: f32, scale: f32, op: f32, ring: f32 }
fn lerp(a: f32, b: f32, t: f32) -> f32 { a + (b - a) * t }
fn mix(a: Pose, b: Pose, t: f32) -> Pose {
    Pose { lift: lerp(a.lift, b.lift, t), tilt: lerp(a.tilt, b.tilt, t), scale: lerp(a.scale, b.scale, t), op: lerp(a.op, b.op, t), ring: lerp(a.ring, b.ring, t) }
}
pub(crate) fn ease(c: [f32; 4], x: f32) -> f32 { // cubic-bezier(x1,y1,x2,y2) like CSS
    if x <= 0.0 { return 0.0 } if x >= 1.0 { return 1.0 }
    let bz = |a: f32, b: f32, t: f32| { let u = 1.0 - t; 3.0 * u * u * t * a + 3.0 * u * t * t * b + t * t * t };
    let (mut lo, mut hi, mut t) = (0.0f32, 1.0f32, x);
    for _ in 0..30 { let v = bz(c[0], c[2], t); if (v - x).abs() < 1e-6 { break } if v < x { lo = t } else { hi = t } t = 0.5 * (lo + hi); }
    bz(c[1], c[3], t)
}

pub struct State {
    pub scene: Scene,
    css_w: f32, css_h: f32, dpr: f32, reduced: bool,
    pub stat: Vec<f32>, pub dynv: Vec<f32>, pub paints: Vec<f32>, uni: [f32; 4],
    base_paints: usize, shadow_paint: u32,
    cur: usize, from: Pose, to: Pose, pose: Pose, t0: f64, dur: f32, ez: [f32; 4], animating: bool, start_pending: bool,
    inside: bool, pub clicks: u32,
    pub coin: Option<coin::Coin>, pub fish: Option<fish::Fish>, pub layers: Vec<f32>, pub cmds: Vec<u32>, pub room_verts: u32,
    pub visible: bool, last_t: Option<f64>, fit: [f32; 3], ls: Vec<LState>, order: Vec<usize>, ptr: Option<[f32; 2]>,
}
/// JRBX bundle: "JRBX" then entries (role u8: 0 room, 1 coin, 2 fish; len u32 LE; JRB bytes). A bare JRB = room only.
fn unbundle(b: &[u8]) -> Result<Vec<(u8, &[u8])>, &'static str> {
    if b.len() < 4 || &b[0..4] != b"JRBX" { return Ok(vec![(0, b)]) }
    let mut i = 4; let mut v = vec![];
    while i + 5 <= b.len() { let role = b[i]; let n = u32::from_le_bytes([b[i + 1], b[i + 2], b[i + 3], b[i + 4]]) as usize; i += 5;
        v.push((role, b.get(i..i + n).ok_or("bundle")?)); i += n }
    Ok(v)
}

impl State {
    pub fn new(bytes: &[u8], w: f32, h: f32, dpr: f32, reduced: bool) -> Result<State, &'static str> {
        let parts = unbundle(bytes)?; let mut scene = None; let mut coin = None; let mut fish = None;
        for (role, b) in parts { let sc = parse(b)?; match role {
            0 => scene = Some(sc),
            1 => coin = Some(coin::Coin::new(Rig::new(sc), [307.0, 9.0, 34.0])),
            _ => fish = Some(fish::Fish::new(Rig::new(sc), 0x5eed)) } }
        let scene = scene.ok_or("no room")?;
        let mut s = State { scene, css_w: w, css_h: h, dpr, reduced, stat: vec![], dynv: vec![], paints: vec![], uni: [0.0; 4], base_paints: 0, shadow_paint: 0,
            cur: 0, from: Pose::default(), to: Pose::default(), pose: Pose::default(), t0: 0.0, dur: 0.0, ez: [0.0, 0.0, 1.0, 1.0], animating: false, start_pending: false, inside: false, clicks: 0,
            coin, fish, layers: vec![], cmds: vec![], room_verts: 0, visible: true, last_t: None, fit: [1.0, 0.0, 0.0], ls: vec![], order: vec![], ptr: None };
        if let Some(f) = &mut s.fish { f.reduced = reduced }
        if let Some(sm) = &s.scene.sm { s.cur = sm.initial; s.pose = s.target(s.cur); }
        s.rebuild_static(false); // the host sizes before its first draw: skip the room until resize (rigs still build: the fish measures its turn shadow once, here)
        Ok(s)
    }
    fn target(&self, st: usize) -> Pose {
        let e = &self.scene.sm.as_ref().unwrap().states[st];
        if self.reduced { Pose { lift: e.lift, tilt: 0.0, scale: 1.0, op: e.op, ring: e.ring as f32 } } // RM: no transforms, shadow+ring carry state
        else { Pose { lift: e.lift, tilt: e.tilt, scale: e.scale, op: e.op, ring: e.ring as f32 } }
    }
    fn k(&self) -> f32 { self.scene.vbw / self.css_w } // user units per CSS px
    pub fn resize(&mut self, w: f32, h: f32, dpr: f32) -> u32 { self.css_w = w; self.css_h = h; self.dpr = dpr; self.rebuild_static(true); D_STATIC | D_DYN | D_PAINT | D_UNI | D_LAYER | ANIM }

    fn rebuild_static(&mut self, room: bool) {
        let sc = &self.scene;
        let s = (self.css_w / sc.vbw).min(self.css_h / sc.vbh); // CSS px per unit
        let tol = 0.2 / (s * self.dpr); // 0.2 device px flattening tolerance
        let (ox, oy) = ((self.css_w - sc.vbw * s) * 0.5, (self.css_h - sc.vbh * s) * 0.5);
        self.uni = [2.0 * s / self.css_w, -2.0 * s / self.css_h, 2.0 * ox / self.css_w - 1.0, 1.0 - 2.0 * oy / self.css_h];
        self.paints.clear();
        for p in &sc.paints { push_paint(&mut self.paints, p, &IDM); }
        self.stat.clear(); disc_dirs(&mut self.stat);
        let mut cache: Vec<([f32; 6], u32, u32)> = vec![];
        let mut chipc = vec![]; let mut ctx = Tess { out: &mut self.stat, paints: &mut self.paints, cache: &mut cache, chipc: &mut chipc, tol, base: sc.paints.len() as u32 };
        if room && !sc.nodes.is_empty() { unsafe { geom::ROBUST = sc.ver >= 2 }; ctx.node(sc, 0, IDM); unsafe { geom::ROBUST = false } }
        self.base_paints = self.paints.len() / PW;
        self.shadow_paint = self.base_paints as u32;
        self.paints.extend(std::iter::repeat(0.0).take(PW * 4)); // shadow, body, highlight, ring
        self.room_verts = ((self.stat.len() - DISC_WORDS as usize) / 4 * 3) as u32; self.stat.extend_from_slice(&[0.0, 0.0, f32::from_bits(u32::MAX), 0.0]); // sentinel
        self.fit = [s, ox, oy];
        let mut lb = 1u32;
        if let Some(c) = &mut self.coin { let k = s * self.dpr * c.at[2] / 256.0 * 1.2; c.rig.tess(&mut self.stat, &mut self.paints, lb, 0.2 / k); lb += c.rig.layers.len() as u32 }
        if let Some(f) = &mut self.fish {
            let fl = (0.3 * self.css_w.min(1.6 * self.css_h)).clamp(60.0, 320.0); f.layout(self.css_w, self.css_h, fl);
            let k = fl / 676.0 * self.dpr * 1.1; f.rig.tess(&mut self.stat, &mut self.paints, lb, 0.2 / k); if f.dbg_shadow().is_empty() { f.measure_turn_shadow() } }
        self.build_dyn();
        self.build_layers(0.0);
    }

    // Button: single top light. Layers: soft shadow (analytic), body gradient, top bevel highlight, bottom shade, state ring.
    fn build_dyn(&mut self) {
        self.dynv.clear();
        let Some(sm) = &self.scene.sm else { return };
        let b = sm.button; let k = self.k(); let p = self.pose;
        let (cx, cy) = (b[0] + b[2] * 0.5, b[1] + b[3] * 0.5);
        let (hw, hh, r) = (b[2] * 0.5 * p.scale, b[3] * 0.5 * p.scale, b[4] * p.scale);
        let vis_lift = if self.reduced { 0.0 } else { p.lift };
        let by = cy - vis_lift * k;
        let tol = 0.2 * k / self.dpr;
        let sp = self.shadow_paint as usize;
        // paints
        let lf = p.lift.max(-1.0);
        let sigma = (1.1 + 0.55 * lf.max(0.0) + 0.35 * lf.min(0.0)) * k;
        let soff = (1.0 + 0.6 * lf) * k;
        let sh_a = (0.55 - 0.06 * lf.max(0.0)).clamp(0.3, 0.6);
        let w = &mut self.paints[sp * PW..(sp + 4) * PW]; w.fill(0.0);
        w[0] = 3.0; w[12] = cx; w[13] = cy + soff; w[14] = hw; w[15] = hh; w[16..20].copy_from_slice(&[0.0, 0.0, 0.0, sh_a]); w[64] = r; w[65] = sigma;
        let g = &mut w[PW..2 * PW]; // body: vertical gradient top->bottom
        g[0] = 1.0; g[1] = 2.0; g[4] = 1.0; g[9] = 1.0; g[12..16].copy_from_slice(&[0.0, by - hh, 0.0, by + hh]);
        let lit = 0.012 * p.tilt; // tilting toward the top light brightens slightly
        g[16..20].copy_from_slice(&[0.300 + lit, 0.325 + lit, 0.352 + lit, 1.0]); g[20..24].copy_from_slice(&[0.207, 0.226, 0.250, 1.0]); g[64] = 0.0; g[65] = 1.0;
        let hl = &mut w[2 * PW..3 * PW]; hl[16..20].copy_from_slice(&[1.0, 1.0, 1.0, 1.0]);
        let rg = &mut w[3 * PW..4 * PW];
        let rc: [f32; 4] = match p.ring.round() as i32 { 1 => [0.54, 0.71, 1.0, 1.0], 2 => [0.85, 0.77, 0.55, 1.0], 3 => [0.88, 0.63, 0.25, 1.0], _ => [0.0; 4] };
        rg[16..20].copy_from_slice(&rc);
        let op = p.op;
        // geometry
        let ex = 3.2 * sigma;
        quad(&mut self.dynv, cx - hw - ex, cy + soff - hh - ex, cx + hw + ex, cy + soff + hh + ex, sp as u32, op);
        let body = rrect(cx, by, hw, hh, r, tol);
        fill_poly(&mut self.dynv, &body, sp as u32 + 1, op);
        let e = 0.6 * k; // 0.6 CSS px bevel line
        let inner = rrect(cx, by + e * 0.5, hw - e * 0.4, hh - e * 0.5, (r - e * 0.5).max(0.0), tol);
        band_top(&mut self.dynv, &body, &inner, by, sp as u32 + 2, op * (0.16 + 0.03 * p.tilt).clamp(0.0, 0.3), true);
        let ra = (p.ring - p.ring.floor()).max(if p.ring >= 1.0 { 1.0 } else { 0.0 });
        if p.ring > 0.01 {
            let g2 = 1.6 * k;
            let outer = rrect(cx, by, hw + g2 + 1.5 * k, hh + g2 + 1.5 * k, r + g2 + 1.5 * k, tol);
            let inn = rrect(cx, by, hw + g2, hh + g2, r + g2, tol);
            ring(&mut self.dynv, &outer, &inn, sp as u32 + 3, op * ra.min(1.0));
        }
    }

    pub fn hit(&self, x: f32, y: f32) -> bool {
        let Some(sm) = &self.scene.sm else { return false };
        let sc = &self.scene; let s = (self.css_w / sc.vbw).min(self.css_h / sc.vbh);
        let (ux, uy) = ((x - (self.css_w - sc.vbw * s) * 0.5) / s, (y - (self.css_h - sc.vbh * s) * 0.5) / s);
        let b = sm.button; let (cx, cy, hw, hh, r) = (b[0] + b[2] * 0.5, b[1] + b[3] * 0.5, b[2] * 0.5, b[3] * 0.5, b[4]);
        let (dx, dy) = ((ux - cx).abs() - hw + r, (uy - cy).abs() - hh + r);
        (dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - r) <= 0.0
    }
    pub fn fire(&mut self, ev: u8) -> u32 {
        let Some(sm) = &self.scene.sm else { return 0 };
        let t = sm.trans.iter().find(|t| t.from as usize == self.cur && t.ev == ev).or_else(|| sm.trans.iter().find(|t| t.from == 255 && t.ev == ev));
        let Some(t) = t else { return 0 };
        let (to, ms, ez) = (t.to as usize, t.ms as f32, sm.eases[t.ease as usize]);
        self.cur = to; self.from = self.pose; self.to = self.target(to);
        self.dur = if self.reduced { 0.0 } else { ms }; self.ez = ez; self.animating = true; self.start_pending = true;
        ANIM
    }
    /// kind: 0 move, 1 down, 2 up, 3 leave
    pub fn pointer(&mut self, kind: u32, x: f32, y: f32) -> u32 {
        let h = kind != 3 && self.hit(x, y); let mut r = 0;
        if h != self.inside {
            self.inside = h; r |= CURSOR | if h { CURSOR_PTR } else { 0 };
            r |= self.fire(if h { 0 } else { 1 });
        }
        if kind == 1 && h { r |= self.fire(2) }
        if kind == 2 && h && self.cur == self.press_state() { self.clicks += 1; r |= self.fire(3) }
        let [k, ox, oy] = self.fit; let (ux, uy) = ((x - ox) / k, (y - oy) / k);
        if let Some(c) = &mut self.coin { let inside = kind != 3 && c.hit(ux, uy); if c.pointer(ux, uy, inside, self.reduced) { r |= ANIM } }
        if kind != 3 { self.ptr = Some([x, y]) }
        r | self.aim_fish()
    }
    /// fish target: the pointer, or (hovering the button) just above the button, looking at its centre (swim-fish _resolve)
    fn aim_fish(&mut self) -> u32 {
        let Some(f) = &mut self.fish else { return 0 };
        let [k, ox, oy] = self.fit;
        let (t, l) = match (self.inside, &self.scene.sm, self.ptr) {
            (true, Some(sm), _) => { let b = sm.button; let (cx, top, cy) = (ox + (b[0] + b[2] * 0.5) * k, oy + b[1] * k, oy + (b[1] + b[3] * 0.5) * k);
                (Some([cx, top - 0.3 * f.fl]), Some([cx, cy])) }
            (_, _, p) => (p, None) };
        let was = f.asleep; f.set_target(t, l); if was && !f.asleep { ANIM } else if !f.asleep { ANIM } else { 0 }
    }
    /// per-frame: layer table (one 20-f32 record per layer) + draw list [kind, first, count, id, hw, split, df, 0]; kinds 0 static direct, 1 fill
    /// nonzero, 2 fill evenodd, 3 stroke (1-3: stencil then cover), 4 dynamic direct
    fn build_layers(&mut self, dt: f32) {
        self.layers.clear(); self.cmds.clear();
        put_layer(&mut self.layers, 0, &LState::default(), [0.0; 4]);
        self.cmds.extend_from_slice(&[0, DISC_WORDS, self.room_verts, 0, 0, 0, 0, 0]);
        let red = self.reduced;
        if let Some(c) = &self.coin { self.ls.clear(); c.pose(red, &mut self.ls);
            for (i, l) in self.ls.iter().enumerate() { put_layer(&mut self.layers, c.rig.lbase as usize + i, l, [0.0; 4]);
                if l.alpha > 0.002 { for it in &c.rig.layers[i].items { it.cmd(&mut self.cmds) } } } }
        let nd = (self.dynv.len() / VW) as u32; if nd > 0 { self.cmds.extend_from_slice(&[4, 0, nd, 0, 0, 0, 0, 0]) }
        if let Some(f) = &mut self.fish {
            let [k, ox, oy] = self.fit; let room = [1.0 / k, 0.0, -ox / k, 0.0, 1.0 / k, -oy / k, 0.0, 0.0, 1.0];
            f.render(dt, &room, 1.0 / k, &mut self.ls, &mut self.order);
            let (lb, sh) = (f.rig.lbase as usize, f.shape());
            for (i, l) in self.ls.iter().enumerate() { put_layer(&mut self.layers, lb + i, l, sh) }
            for &i in &self.order { for it in &f.rig.layers[i].items { it.cmd(&mut self.cmds) } }
            f.settle(&self.layers[lb * 20..]);
        }
    }
    fn press_state(&self) -> usize { self.scene.sm.as_ref().map(|s| s.pressed).unwrap_or(usize::MAX) }
    pub fn frame(&mut self, t: f64) -> u32 {
        let mut r = 0;
        if self.animating {
            if self.start_pending { self.t0 = t; self.start_pending = false; }
            let x = if self.dur <= 0.0 { 1.0 } else { ((t - self.t0) as f32 / self.dur).min(1.0) };
            self.pose = mix(self.from, self.to, ease(self.ez, x));
            if x >= 1.0 { self.pose = self.to; self.animating = false; }
            self.build_dyn();
            r |= D_DYN | D_PAINT | if self.animating { ANIM } else { 0 };
        }
        let dt = match self.last_t { Some(l) => ((t - l) / 1000.0).clamp(0.0, 0.05) as f32, None => 0.0 };
        self.last_t = Some(t);
        let vis = self.visible;
        let mut moving = false;
        if let Some(c) = &mut self.coin { moving |= c.step(t, self.reduced, vis) }
        if let Some(f) = &mut self.fish { f.reduced = self.reduced; if vis && f.step(dt) { moving = true } }
        if moving || r != 0 || self.fish.as_ref().map(|f| !f.asleep).unwrap_or(false) { self.build_layers(dt); r |= D_LAYER }
        let fish_on = self.fish.as_ref().map(|f| !f.asleep).unwrap_or(false);
        if (moving || fish_on) && vis { r |= ANIM } else { self.last_t = None; if let Some(c) = &mut self.coin { c.pause() } }
        r
    }
    /// page visibility: hidden = stop advancing (the host also stops calling jr_frame)
    pub fn set_visible(&mut self, v: bool) -> u32 { self.visible = v; self.last_t = None; if let Some(c) = &mut self.coin { c.pause() }
        if v { if let Some(f) = &mut self.fish { f.wake() } ANIM } else { 0 } }
    pub fn uni(&self) -> &[f32; 4] { &self.uni }
    /// raw bytes of host buffer k (same numbering as jr_ptr), for byte-for-byte build comparisons
    pub fn buf_bytes(&self, k: u32) -> &[u8] { fn by<T>(v: &[T]) -> &[u8] { unsafe { std::slice::from_raw_parts(v.as_ptr() as *const u8, std::mem::size_of_val(v)) } }
        match k { 0 => by(&self.stat), 1 => by(&self.dynv), 2 => by(&self.paints), 3 => by(&self.uni), 5 => by(&self.layers), _ => by(&self.cmds) } }
}

type Chips = Vec<(Vec<[f32; 2]>, u32, [f32; 4])>;
struct Tess<'a> { out: &'a mut Vec<f32>, paints: &'a mut Vec<f32>, cache: &'a mut Vec<([f32; 6], u32, u32)>, chipc: &'a mut Vec<(usize, Chips)>, tol: f32, base: u32 }
impl<'a> Tess<'a> {
    fn paint_for(&mut self, sc: &Scene, pid: u32, m: &[f32; 6]) -> u32 {
        if matches!(sc.paints[pid as usize], Paint::Solid(_)) || *m == IDM { return pid }
        if let Some(c) = self.cache.iter().find(|c| c.1 == pid && c.0 == *m) { return c.2 }
        let id = (self.paints.len() / PW) as u32; push_paint(self.paints, &sc.paints[pid as usize], m); self.cache.push((*m, pid, id)); let _ = self.base; id
    }
    fn node(&mut self, sc: &Scene, i: usize, parent: [f32; 6]) {
        let n = &sc.nodes[i]; let m = mul(&parent, &n.tf);
        match n.kind {
            NodeKind::Group => for &c in &n.children { self.node(sc, c, m) },
            NodeKind::Use(r) => self.node(sc, r, m),
            NodeKind::Fill(path, paint) => {
                let pid = self.paint_for(sc, paint, &m);
                for sub in &sc.paths[path as usize] { let poly = flatten(sub, &m, self.tol); fill_recs(self.out, &poly, pid); }
            }
            NodeKind::Pattern(path, tile, ptf, tw, th) => self.pattern(sc, path, tile, mul(&m, &ptf), tw, th, &m),
            NodeKind::FillRule(path, paint, eo) => {
                let pid = self.paint_for(sc, paint, &m);
                let subs: Vec<Vec<[f32; 2]>> = sc.paths[path as usize].iter().map(|sub| flatten(sub, &m, self.tol)).collect(); fill_rule_recs(self.out, &subs, eo, pid);
            }
        }
    }
    fn pattern(&mut self, sc: &Scene, clip_path: u32, tile: usize, pm: [f32; 6], tw: f32, th: f32, m: &[f32; 6]) {
        // clip region (user space) -> must be convex for v0 (rects in our art); tile chips gathered in tile space once per tile
        // (same tol within one rebuild) and reused by every pattern that shares the tile
        let mut cc = std::mem::take(self.chipc);
        let ci = match cc.iter().position(|c| c.0 == tile) { Some(k) => k, None => { let mut v = vec![]; collect(sc, tile, IDM, self.tol, &mut v); cc.push((tile, v)); cc.len() - 1 } };
        self.pattern_with(sc, clip_path, &cc[ci].1, pm, tw, th, m);
        *self.chipc = cc;
    }
    fn pattern_with(&mut self, sc: &Scene, clip_path: u32, all: &[(Vec<[f32; 2]>, u32, [f32; 4])], pm: [f32; 6], tw: f32, th: f32, m: &[f32; 6]) {
        let chips: Vec<&(Vec<[f32; 2]>, u32, [f32; 4])> = all.iter().filter(|(_, _, bb)| !(bb[2] <= 0.0 || bb[0] >= tw || bb[3] <= 0.0 || bb[1] >= th)).collect(); // never inside a tile cell
        if chips.is_empty() { return }
        let mut ub = [f32::MAX, f32::MAX, f32::MIN, f32::MIN]; // union of chip bboxes (tile space)
        for c in &chips { let b = c.2; ub = [ub[0].min(b[0]), ub[1].min(b[1]), ub[2].max(b[2]), ub[3].max(b[3])] }
        let Some(inv) = invert(&pm) else { return };
        let (mut w, mut c1b, mut c2b, mut tmp): (Vec<[f32; 2]>, Vec<[f32; 2]>, Vec<[f32; 2]>, Vec<[f32; 2]>) = (vec![], vec![], vec![], vec![]);
        let mut clip = vec![];
        for sub in &sc.paths[clip_path as usize] {
            flatten_into(sub, m, self.tol, &mut clip);
            if clip.len() < 3 { continue }
            let csg = wsign(&clip);
            let ct: Vec<[f32; 2]> = clip.iter().map(|p| xf(&inv, *p)).collect(); let tb = bounds(&ct);
            // clip edges in tile space with a 0.05-unit margin: a chip whose bbox lies wholly past one is culled before any transform
            let sg = if area(&ct) >= 0.0 { 1.0 } else { -1.0 };
            let ce: Vec<([f32; 2], [f32; 2], f32)> = (0..ct.len()).map(|i| { let (a, b) = (ct[i], ct[(i + 1) % ct.len()]); (a, b, -0.05 * (b[0] - a[0]).hypot(b[1] - a[1])) }).collect();
            let mut live: Vec<([f32; 2], [f32; 2], f32)> = Vec::with_capacity(ce.len());
            let (i0, i1) = ((tb[0] / tw).floor() as i32, (tb[2] / tw).floor() as i32);
            let (j0, j1) = ((tb[1] / th).floor() as i32, (tb[3] / th).floor() as i32);
            for j in j0..=j1 { for i in i0..=i1 {
                let (ox, oy) = (i as f32 * tw, j as f32 * th);
                let cell_ = [[ox, oy], [ox + tw, oy], [ox + tw, oy + th], [ox, oy + th]];
                let cell: Vec<[f32; 2]> = cell_.iter().map(|p| xf(&pm, *p)).collect(); let cs = wsign(&cell);
                // an edge can cull a chip of this cell only if some corner of the cell's chip-union box is not clearly inside it
                // (cross is affine in the point; the 0.05-unit margin dwarfs f32 rounding), so the per-chip test below makes
                // exactly the same decisions with the other edges skipped
                let r = [[ub[0] + ox, ub[1] + oy], [ub[2] + ox, ub[1] + oy], [ub[2] + ox, ub[3] + oy], [ub[0] + ox, ub[3] + oy]];
                live.clear(); for &e in &ce { if !r.iter().all(|&p| cross(e.0, e.1, p) * sg >= 0.0) { live.push(e) } }
                for &&(ref poly, pid, bb) in &chips {
                    if bb[2] + ox < tb[0] || bb[0] + ox > tb[2] || bb[3] + oy < tb[1] || bb[1] + oy > tb[3] { continue }
                    if !live.is_empty() { let q = [[bb[0] + ox, bb[1] + oy], [bb[2] + ox, bb[1] + oy], [bb[2] + ox, bb[3] + oy], [bb[0] + ox, bb[3] + oy]];
                        if live.iter().any(|&(a, b, m)| q.iter().all(|&p| cross(a, b, p) * sg < m)) { continue } }
                    w.clear(); w.extend(poly.iter().map(|p| xf(&pm, [p[0] + ox, p[1] + oy])));
                    // fast path: skip a clip pass whose output would be its input (same predicate, so bit-identical)
                    let c1: &Vec<[f32; 2]> = if inside_all_s(&w, &cell, cs) { &w } else { clip_convex_into(&w, &cell, cs, &mut c1b, &mut tmp); &c1b };
                    if c1.len() < 3 { continue }
                    if outside_any_s(c1, &clip, csg) { continue }
                    let c2: &Vec<[f32; 2]> = if inside_all_s(c1, &clip, csg) { c1 } else { clip_convex_into(c1, &clip, csg, &mut c2b, &mut tmp); &c2b };
                    if c2.len() < 3 { continue }
                    fill_recs(self.out, c2, pid);
                }
            }}
        }
    }
}
fn collect(sc: &Scene, i: usize, parent: [f32; 6], tol: f32, out: &mut Vec<(Vec<[f32; 2]>, u32, [f32; 4])>) {
    let n = &sc.nodes[i]; let m = mul(&parent, &n.tf);
    match n.kind {
        NodeKind::Group => for &c in &n.children { collect(sc, c, m, tol, out) },
        NodeKind::Use(r) => collect(sc, r, m, tol, out),
        NodeKind::Fill(path, paint) => for sub in &sc.paths[path as usize] { let p = flatten(sub, &m, tol); let b = bounds(&p); out.push((p, paint, b)); },
        NodeKind::Pattern(..) => {}
        NodeKind::FillRule(path, paint, eo) => { let subs: Vec<Vec<[f32; 2]>> = sc.paths[path as usize].iter().map(|sub| flatten(sub, &m, tol)).collect();
            let c: Vec<&[[f32; 2]]> = subs.iter().map(|s| &s[..]).collect(); let mut t = vec![]; crate::tess::tess(&c, eo, &mut t);
            for q in t.chunks_exact(3) { let p = q.to_vec(); let b = bounds(&p); out.push((p, paint, b)) } }
    }
}
pub(crate) fn push_paint(v: &mut Vec<f32>, p: &Paint, ctm: &[f32; 6]) {
    let mut w = [0f32; PW];
    match p {
        Paint::Solid(c) => { w[0] = 0.0; w[16..20].copy_from_slice(c); }
        Paint::Grad { lin, prm, m, stops } => {
            w[0] = if *lin { 1.0 } else { 2.0 }; w[1] = stops.len().min(12) as f32;
            let inv = invert(&mul(ctm, m)).unwrap_or(IDM); // world -> gradient space
            w[4] = inv[0]; w[5] = inv[2]; w[6] = inv[4]; w[8] = inv[1]; w[9] = inv[3]; w[10] = inv[5];
            w[12..16].copy_from_slice(prm);
            for (k, (o, c)) in stops.iter().take(12).enumerate() { w[16 + 4 * k..20 + 4 * k].copy_from_slice(c); w[64 + k] = *o; }
        }
    }
    v.extend_from_slice(&w);
}

// ---------------- host ABI ----------------
static mut ST: Option<State> = None;
static mut INBUF: Vec<u8> = Vec::new();
fn st0() -> Option<&'static mut State> { unsafe { ST.as_mut() } }
#[no_mangle] pub extern "C" fn jr_alloc(n: u32) -> *mut u8 { unsafe { INBUF = vec![0; n as usize]; INBUF.as_mut_ptr() } }
#[no_mangle] pub extern "C" fn jr_init(w: f32, h: f32, dpr: f32, reduced: u32) -> i32 {
    unsafe { match State::new(&INBUF, w, h, dpr, reduced != 0) { Ok(s) => { ST = Some(s); INBUF = Vec::new(); 0 } Err(_) => -1 } }
}
#[no_mangle] pub extern "C" fn jr_aspect() -> f32 { st0().map(|s| s.scene.vbw / s.scene.vbh).unwrap_or(0.0) }
#[no_mangle] pub extern "C" fn jr_resize(w: f32, h: f32, dpr: f32) -> u32 { st0().map(|s| s.resize(w, h, dpr)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jr_reduced(on: u32) -> u32 { let Some(s) = st0() else { return 0 }; s.reduced = on != 0; let to = s.target(s.cur); s.pose = to; s.animating = false; s.build_dyn();
    if let Some(f) = &mut s.fish { f.reduced = s.reduced; f.wake() } s.build_layers(0.0); D_DYN | D_PAINT | D_LAYER | ANIM }
/// capture/test only: put the coin loop at an exact time (ms) and rebuild the layer table
#[no_mangle] pub extern "C" fn jr_seek(ms: f64) -> u32 { let Some(s) = st0() else { return 0 }; if let Some(c) = &mut s.coin { c.set_time(ms) } s.build_layers(0.0); D_LAYER }
#[no_mangle] pub extern "C" fn jr_visible(on: u32) -> u32 { st0().map(|s| s.set_visible(on != 0)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jr_pointer(kind: u32, x: f32, y: f32) -> u32 { st0().map(|s| s.pointer(kind, x, y)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jr_frame(t: f64) -> u32 { st0().map(|s| s.frame(t)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jr_clicks() -> u32 { st0().map(|s| s.clicks).unwrap_or(0) }
/// buffers: 0 static records (words), 1 dynamic verts (16 B), 2 paints, 3 uniform, 4 WGSL source (bytes), 5 layer table, 6 draw list (u32 x8: kind, first word, vertex count, id, hw bits, split, disc word, 0)
/// Before the first successful jr_init (or after a failed one) jr_ptr returns null and jr_len 0 for every k except 4 (the WGSL
/// source is static and always readable).
#[no_mangle] pub extern "C" fn jr_ptr(k: u32) -> *const u8 { match unsafe { ST.as_ref() } { Some(s) => sptr(s, k), None => if k == 4 { SHADER.as_ptr() } else { core::ptr::null() } } }
#[no_mangle] pub extern "C" fn jr_len(k: u32) -> u32 { match unsafe { ST.as_ref() } { Some(s) => slen(s, k), None => if k == 4 { SHADER.len() as u32 } else { 0 } } }
fn sptr(s: &State, k: u32) -> *const u8 { match k { 0 => s.stat.as_ptr() as _, 1 => s.dynv.as_ptr() as _, 2 => s.paints.as_ptr() as _, 3 => s.uni.as_ptr() as _,
    5 => s.layers.as_ptr() as _, 6 => s.cmds.as_ptr() as _, _ => SHADER.as_ptr() } }
fn slen(s: &State, k: u32) -> u32 { (match k { 0 => s.stat.len() * 4, 1 => s.dynv.len() * 4, 2 => s.paints.len() * 4, 3 => 16,
    5 => s.layers.len() * 4, 6 => s.cmds.len() * 4, _ => SHADER.len() }) as u32 }


/// Safe Rust surface for WASI 0.3 component worlds (jr_* path).
pub mod host {
    use super::*;
    pub fn alloc(n: u32) -> *mut u8 { unsafe { INBUF = vec![0; n as usize]; INBUF.as_mut_ptr() } }
    pub fn load_from_inbuf(w: f32, h: f32, dpr: f32, reduced: bool) -> i32 {
        unsafe { match State::new(&INBUF, w, h, dpr, reduced) { Ok(s) => { ST = Some(s); INBUF = Vec::new(); 0 } Err(_) => -1 } }
    }
    pub fn load_bytes(bytes: &[u8], w: f32, h: f32, dpr: f32, reduced: bool) -> i32 {
        unsafe { INBUF = bytes.to_vec(); load_from_inbuf(w, h, dpr, reduced) }
    }
    pub fn aspect() -> f32 { st0().map(|s| s.scene.vbw / s.scene.vbh).unwrap_or(0.0) }
    pub fn resize(w: f32, h: f32, dpr: f32) -> u32 { st0().map(|s| s.resize(w, h, dpr)).unwrap_or(0) }
    pub fn reduced(on: bool) -> u32 {
        let Some(s) = st0() else { return 0 };
        s.reduced = on; let to = s.target(s.cur); s.pose = to; s.animating = false; s.build_dyn();
        if let Some(f) = &mut s.fish { f.reduced = s.reduced; f.wake() } s.build_layers(0.0); D_DYN | D_PAINT | D_LAYER | ANIM
    }
    pub fn seek(ms: f64) -> u32 { let Some(s) = st0() else { return 0 }; if let Some(c) = &mut s.coin { c.set_time(ms) } s.build_layers(0.0); D_LAYER }
    pub fn visible(on: bool) -> u32 { st0().map(|s| s.set_visible(on)).unwrap_or(0) }
    pub fn pointer(kind: u32, x: f32, y: f32) -> u32 { st0().map(|s| s.pointer(kind, x, y)).unwrap_or(0) }
    pub fn frame(t: f64) -> u32 { st0().map(|s| s.frame(t)).unwrap_or(0) }
    pub fn clicks() -> u32 { st0().map(|s| s.clicks).unwrap_or(0) }
    pub fn ptr(k: u32) -> *const u8 { match unsafe { ST.as_ref() } { Some(s) => sptr(s, k), None => if k == 4 { SHADER.as_ptr() } else { core::ptr::null() } } }
    pub fn len(k: u32) -> u32 { match unsafe { ST.as_ref() } { Some(s) => slen(s, k), None => if k == 4 { SHADER.len() as u32 } else { 0 } } }
    pub fn buf_copy(k: u32) -> Vec<u8> {
        let n = len(k) as usize; let p = ptr(k);
        if p.is_null() || n == 0 { return Vec::new(); }
        unsafe { std::slice::from_raw_parts(p, n).to_vec() }
    }
}

/// Safe list<u8> surface for jrd_* draw-list ABI (WASI 0.3 component world).
#[cfg(all(feature = "dl", target_arch = "wasm32"))]
pub mod dl_host {
    use super::dl;
    use std::slice;

    fn put_in(bytes: &[u8]) {
        let p = dl::jrd_alloc(bytes.len() as u32);
        if !bytes.is_empty() {
            unsafe { std::ptr::copy_nonoverlapping(bytes.as_ptr(), p, bytes.len()) }
        }
    }
    fn get_buf(h: u32, k: u32) -> Vec<u8> {
        let n = dl::jrd_len(h, k) as usize;
        let p = dl::jrd_ptr(h, k);
        if p.is_null() || n == 0 { return Vec::new(); }
        unsafe { slice::from_raw_parts(p, n).to_vec() }
    }
    fn take_wout(nbytes: usize) -> Vec<u8> {
        let p = dl::jrd_wrap_ptr();
        if p.is_null() || nbytes == 0 { return Vec::new(); }
        unsafe { slice::from_raw_parts(p, nbytes).to_vec() }
    }

    pub fn create(w: f32, h: f32, dpr: f32) -> u32 { dl::jrd_create(w, h, dpr) }
    pub fn free(h: u32) { dl::jrd_free(h) }
    pub fn load(h: u32, bytes: &[u8]) -> i32 { put_in(bytes); dl::jrd_load(h) }
    pub fn patch(h: u32, bytes: &[u8]) -> i32 { put_in(bytes); dl::jrd_patch(h) }
    pub fn resize(h: u32, w: f32, hh: f32, dpr: f32) -> u32 { dl::jrd_resize(h, w, hh, dpr) }
    pub fn compact(h: u32) -> u32 { dl::jrd_compact(h) }
    pub fn pointer(h: u32, kind: u32, x: f32, y: f32, buttons: u32) -> u32 { dl::jrd_pointer(h, kind, x, y, buttons) }
    pub fn pointer2(h: u32, kind: u32, x: f32, y: f32, buttons: u32, pid: u32, mods: u32) -> u32 { dl::jrd_pointer2(h, kind, x, y, buttons, pid, mods) }
    pub fn drag_threshold(h: u32, px: f32) { dl::jrd_drag_threshold(h, px) }
    pub fn wheel(h: u32, x: f32, y: f32, dx: f32, dy: f32) -> u32 { dl::jrd_wheel(h, x, y, dx, dy) }
    pub fn key(h: u32, down: bool, code: u32) -> u32 { dl::jrd_key(h, if down {1} else {0}, code) }
    pub fn scroll(h: u32, gid: u32, x: f32, y: f32) -> u32 { dl::jrd_scroll(h, gid, x, y) }
    pub fn scroll_x(h: u32, gid: u32) -> f32 { dl::jrd_scroll_x(h, gid) }
    pub fn scroll_y(h: u32, gid: u32) -> f32 { dl::jrd_scroll_y(h, gid) }
    pub fn scroll_at(h: u32, x: f32, y: f32) -> u32 { dl::jrd_scroll_at(h, x, y) }
    pub fn node_flags(h: u32, id: u32) -> u32 { dl::jrd_node_flags(h, id) }
    pub fn hit(h: u32, x: f32, y: f32) -> u32 { dl::jrd_hit(h, x, y) }
    pub fn group_xform(h: u32, gid: u32, m: [f32; 4], o: [f32; 2]) -> i32 { dl::jrd_group_xform(h, gid, m[0], m[1], m[2], m[3], o[0], o[1]) }
    pub fn group_retess(h: u32, gid: u32) -> i32 { dl::jrd_group_retess(h, gid) }
    pub fn group_pose(h: u32, gid: u32, m: [f32; 4], o: [f32; 2], t: [f32; 2], a: f32) -> i32 { dl::jrd_group_pose(h, gid, m[0], m[1], m[2], m[3], o[0], o[1], t[0], t[1], a) }
    pub fn group_alpha(h: u32, gid: u32, a: f32) -> i32 { dl::jrd_group_alpha(h, gid, a) }
    pub fn flags(h: u32) -> u32 { dl::jrd_flags(h) }
    pub fn clean(h: u32) { dl::jrd_clean(h) }
    pub fn events_clear(h: u32) { dl::jrd_events_clear(h) }
    pub fn buf_len(h: u32, k: u32) -> u32 { dl::jrd_len(h, k) }
    pub fn buf(h: u32, k: u32) -> Vec<u8> { get_buf(h, k) }
    pub fn font(bytes: &[u8]) -> i32 { put_in(bytes); dl::jrd_font() }
    pub fn measure(font: u32, size: f32, cps: &[u8]) -> f32 { put_in(cps); dl::jrd_measure(font, size) }
    pub fn fit(font: u32, size: f32, maxw: f32, ell: bool, cps: &[u8]) -> u32 { put_in(cps); dl::jrd_fit(font, size, maxw, if ell {1} else {0}) }
    pub fn font_metrics(font: u32, k: u32) -> f32 { dl::jrd_font_metrics(font, k) }
    pub fn has_glyph(font: u32, cp: u32) -> bool { dl::jrd_has_glyph(font, cp) != 0 }
    pub fn glyph_cp(font: u32, i: u32) -> u32 { dl::jrd_glyph_cp(font, i) }
    pub fn wrap(font: u32, size: f32, maxw: f32, maxl: u32, ell: bool, cps: &[u8]) -> Vec<u8> {
        put_in(cps);
        let n = dl::jrd_wrap(font, size, maxw, maxl, if ell {1} else {0}, 0.0);
        take_wout((n as usize) * dl::WRAPW * 4)
    }
    pub fn advances(font: u32, size: f32, cps: &[u8]) -> Vec<u8> {
        put_in(cps);
        let n = dl::jrd_advances(font, size);
        take_wout((n as usize) * 4)
    }
    pub fn rich(cps: &[u8]) -> (u32, u32, Vec<u8>) {
        put_in(cps);
        let n = dl::jrd_rich();
        let fr = dl::jrd_rich_frags();
        (n, fr, take_wout((n as usize) * 16 + (fr as usize) * 40))
    }
    pub fn mem_pages() -> u32 { dl::jrd_mem_pages() }
}


#[cfg(feature = "dl")]
mod handles {
use super::*;
// ---- legacy scenes by handle (several JRB/JRBX scenes per instance). Same State as jr_*; handle = index + 1, 0 = error ----
pub static mut STS: Vec<Option<State>> = Vec::new();
fn sth(h: u32) -> Option<&'static mut State> { unsafe { STS.get_mut((h as usize).wrapping_sub(1)).and_then(|s| s.as_mut()) } }
/// parse the bytes in the jr_alloc buffer into a new scene; returns its handle (>0) or 0 on a bad scene
#[no_mangle] pub extern "C" fn jrs_new(w: f32, h: f32, dpr: f32, reduced: u32) -> u32 {
    unsafe { match State::new(&INBUF, w, h, dpr, reduced != 0) { Ok(s) => { INBUF = Vec::new();
        let i = match STS.iter().position(|x| x.is_none()) { Some(i) => { STS[i] = Some(s); i } None => { STS.push(Some(s)); STS.len() - 1 } }; i as u32 + 1 }
        Err(_) => 0 } }
}
#[no_mangle] pub extern "C" fn jrs_free(h: u32) { unsafe { if let Some(s) = STS.get_mut((h as usize).wrapping_sub(1)) { *s = None } } }
#[no_mangle] pub extern "C" fn jrs_aspect(h: u32) -> f32 { sth(h).map(|s| s.scene.vbw / s.scene.vbh).unwrap_or(0.0) }
#[no_mangle] pub extern "C" fn jrs_resize(h: u32, w: f32, hh: f32, dpr: f32) -> u32 { sth(h).map(|s| s.resize(w, hh, dpr)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrs_pointer(h: u32, kind: u32, x: f32, y: f32) -> u32 { sth(h).map(|s| s.pointer(kind, x, y)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrs_frame(h: u32, t: f64) -> u32 { sth(h).map(|s| s.frame(t)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrs_visible(h: u32, on: u32) -> u32 { sth(h).map(|s| s.set_visible(on != 0)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrs_clicks(h: u32) -> u32 { sth(h).map(|s| s.clicks).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrs_ptr(h: u32, k: u32) -> *const u8 { match sth(h) { Some(s) => sptr(s, k), None => core::ptr::null() } }
#[no_mangle] pub extern "C" fn jrs_len(h: u32, k: u32) -> u32 { match sth(h) { Some(s) => slen(s, k), None => 0 } }

}

/// wasm heap: power-of-two size classes with per-class free lists on a bump arena (frame-to-frame allocations repeat the same
/// sizes, so blocks recycle; replaces std's dlmalloc, ~6 KB less code). Values computed are unaffected by the allocator.
#[cfg(target_arch = "wasm32")]
mod heap {
    use std::alloc::{GlobalAlloc, Layout};
    struct H; static mut FREE: [usize; 40] = [0; 40]; static mut TOP: usize = 0;
    fn class(l: &Layout) -> (usize, usize) { let s = l.size().max(l.align()).max(8).next_power_of_two(); (s.trailing_zeros() as usize, s) }
    unsafe impl GlobalAlloc for H {
        unsafe fn alloc(&self, l: Layout) -> *mut u8 {
            let (c, s) = class(&l); let f = FREE[c];
            if f != 0 { FREE[c] = *(f as *const usize); return f as *mut u8 }
            if TOP == 0 { TOP = core::arch::wasm32::memory_size(0) * 65536 }
            let a = l.align().max(8); let p = (TOP + a - 1) & !(a - 1); let e = p + s; let have = core::arch::wasm32::memory_size(0) * 65536;
            if e > have && core::arch::wasm32::memory_grow(0, (e - have + 65535) / 65536) == usize::MAX { return core::ptr::null_mut() }
            TOP = e; p as *mut u8
        }
        unsafe fn dealloc(&self, p: *mut u8, l: Layout) { let (c, _) = class(&l); *(p as *mut usize) = FREE[c]; FREE[c] = p as usize }
        unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
            let nl = Layout::from_size_align_unchecked(n, l.align()); if class(&nl).0 == class(&l).0 { return p }
            let q = self.alloc(nl); if !q.is_null() { core::ptr::copy_nonoverlapping(p, q, l.size().min(n)); self.dealloc(p, l) } q
        }
    }
    #[global_allocator] static A: H = H;
}
