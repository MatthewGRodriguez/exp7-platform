//! JRender runtime v0 (Milestone 0 spike). Loads a JRB scene, tessellates it into WebGPU-ready vertex
//! buffers, evaluates the button state machine and its timing, and hit-tests pointer input.
//! Host ABI (plain core-wasm exports, no wasm-bindgen): see ../format/JRB.md "Host ABI".
#![allow(static_mut_refs)]
pub mod jrb;
pub mod geom;
use geom::*;
use jrb::*;

pub const SHADER: &str = include_str!("shader.wgsl");
const PW: usize = 80; // f32 per paint (20 vec4)

// frame/event return bits
pub const D_STATIC: u32 = 1; pub const D_DYN: u32 = 2; pub const D_PAINT: u32 = 4; pub const D_UNI: u32 = 8;
pub const ANIM: u32 = 16; pub const CURSOR: u32 = 32; pub const CURSOR_PTR: u32 = 64;

#[derive(Clone, Copy, Default)]
pub struct Pose { lift: f32, tilt: f32, scale: f32, op: f32, ring: f32 }
fn lerp(a: f32, b: f32, t: f32) -> f32 { a + (b - a) * t }
fn mix(a: Pose, b: Pose, t: f32) -> Pose {
    Pose { lift: lerp(a.lift, b.lift, t), tilt: lerp(a.tilt, b.tilt, t), scale: lerp(a.scale, b.scale, t), op: lerp(a.op, b.op, t), ring: lerp(a.ring, b.ring, t) }
}
fn ease(c: [f32; 4], x: f32) -> f32 { // cubic-bezier(x1,y1,x2,y2) like CSS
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
}

impl State {
    pub fn new(bytes: &[u8], w: f32, h: f32, dpr: f32, reduced: bool) -> Result<State, &'static str> {
        let scene = parse(bytes)?;
        let mut s = State { scene, css_w: w, css_h: h, dpr, reduced, stat: vec![], dynv: vec![], paints: vec![], uni: [0.0; 4], base_paints: 0, shadow_paint: 0,
            cur: 0, from: Pose::default(), to: Pose::default(), pose: Pose::default(), t0: 0.0, dur: 0.0, ez: [0.0, 0.0, 1.0, 1.0], animating: false, start_pending: false, inside: false, clicks: 0 };
        if let Some(sm) = &s.scene.sm { s.cur = sm.initial; s.pose = s.target(s.cur); }
        s.rebuild_static();
        Ok(s)
    }
    fn target(&self, st: usize) -> Pose {
        let e = &self.scene.sm.as_ref().unwrap().states[st];
        if self.reduced { Pose { lift: e.lift, tilt: 0.0, scale: 1.0, op: e.op, ring: e.ring as f32 } } // RM: no transforms, shadow+ring carry state
        else { Pose { lift: e.lift, tilt: e.tilt, scale: e.scale, op: e.op, ring: e.ring as f32 } }
    }
    fn k(&self) -> f32 { self.scene.vbw / self.css_w } // user units per CSS px
    pub fn resize(&mut self, w: f32, h: f32, dpr: f32) -> u32 { self.css_w = w; self.css_h = h; self.dpr = dpr; self.rebuild_static(); D_STATIC | D_DYN | D_PAINT | D_UNI }

    fn rebuild_static(&mut self) {
        let sc = &self.scene;
        let s = (self.css_w / sc.vbw).min(self.css_h / sc.vbh); // CSS px per unit
        let tol = 0.2 / (s * self.dpr); // 0.2 device px flattening tolerance
        let (ox, oy) = ((self.css_w - sc.vbw * s) * 0.5, (self.css_h - sc.vbh * s) * 0.5);
        self.uni = [2.0 * s / self.css_w, -2.0 * s / self.css_h, 2.0 * ox / self.css_w - 1.0, 1.0 - 2.0 * oy / self.css_h];
        self.paints.clear();
        for p in &sc.paints { push_paint(&mut self.paints, p, &IDM); }
        self.stat.clear();
        let mut cache: Vec<([f32; 6], u32, u32)> = vec![];
        let mut ctx = Tess { out: &mut self.stat, paints: &mut self.paints, cache: &mut cache, tol, base: sc.paints.len() as u32 };
        ctx.node(sc, 0, IDM);
        self.base_paints = self.paints.len() / PW;
        self.shadow_paint = self.base_paints as u32;
        self.paints.extend(std::iter::repeat(0.0).take(PW * 4)); // shadow, body, highlight, ring
        self.build_dyn();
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
        r
    }
    fn press_state(&self) -> usize { self.scene.sm.as_ref().map(|s| s.pressed).unwrap_or(usize::MAX) }
    pub fn frame(&mut self, t: f64) -> u32 {
        if !self.animating { return 0 }
        if self.start_pending { self.t0 = t; self.start_pending = false; }
        let x = if self.dur <= 0.0 { 1.0 } else { ((t - self.t0) as f32 / self.dur).min(1.0) };
        self.pose = mix(self.from, self.to, ease(self.ez, x));
        if x >= 1.0 { self.pose = self.to; self.animating = false; }
        self.build_dyn();
        D_DYN | D_PAINT | if self.animating { ANIM } else { 0 }
    }
    pub fn uni(&self) -> &[f32; 4] { &self.uni }
}

struct Tess<'a> { out: &'a mut Vec<f32>, paints: &'a mut Vec<f32>, cache: &'a mut Vec<([f32; 6], u32, u32)>, tol: f32, base: u32 }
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
                for sub in &sc.paths[path as usize] { let poly = flatten(sub, &m, self.tol); fill_poly(self.out, &poly, pid, 1.0); }
            }
            NodeKind::Pattern(path, tile, ptf, tw, th) => self.pattern(sc, path, tile, mul(&m, &ptf), tw, th, &m),
        }
    }
    fn pattern(&mut self, sc: &Scene, clip_path: u32, tile: usize, pm: [f32; 6], tw: f32, th: f32, m: &[f32; 6]) {
        // clip region (user space) -> must be convex for v0 (rects in our art); tile chips gathered in tile space
        let mut chips: Vec<(Vec<[f32; 2]>, u32, [f32; 4])> = vec![];
        collect(sc, tile, IDM, self.tol, &mut chips);
        let Some(inv) = invert(&pm) else { return };
        for sub in &sc.paths[clip_path as usize] {
            let clip = flatten(sub, m, self.tol);
            if clip.len() < 3 { continue }
            let tb = bounds(&clip.iter().map(|p| xf(&inv, *p)).collect::<Vec<_>>());
            let (i0, i1) = ((tb[0] / tw).floor() as i32, (tb[2] / tw).floor() as i32);
            let (j0, j1) = ((tb[1] / th).floor() as i32, (tb[3] / th).floor() as i32);
            for j in j0..=j1 { for i in i0..=i1 {
                let (ox, oy) = (i as f32 * tw, j as f32 * th);
                let cell_ = [[ox, oy], [ox + tw, oy], [ox + tw, oy + th], [ox, oy + th]];
                let cell: Vec<[f32; 2]> = cell_.iter().map(|p| xf(&pm, *p)).collect();
                for (poly, pid, bb) in &chips {
                    if bb[2] + ox < tb[0] || bb[0] + ox > tb[2] || bb[3] + oy < tb[1] || bb[1] + oy > tb[3] { continue }
                    if bb[2] <= 0.0 || bb[0] >= tw || bb[3] <= 0.0 || bb[1] >= th { continue }
                    let w: Vec<[f32; 2]> = poly.iter().map(|p| xf(&pm, [p[0] + ox, p[1] + oy])).collect();
                    let c1 = clip_convex(&w, &cell); if c1.len() < 3 { continue }
                    let c2 = clip_convex(&c1, &clip); if c2.len() < 3 { continue }
                    fill_poly(self.out, &c2, *pid, 1.0);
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
    }
}
fn push_paint(v: &mut Vec<f32>, p: &Paint, ctm: &[f32; 6]) {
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
fn st() -> &'static mut State { unsafe { ST.as_mut().unwrap() } }
#[no_mangle] pub extern "C" fn jr_alloc(n: u32) -> *mut u8 { unsafe { INBUF = vec![0; n as usize]; INBUF.as_mut_ptr() } }
#[no_mangle] pub extern "C" fn jr_init(w: f32, h: f32, dpr: f32, reduced: u32) -> i32 {
    unsafe { match State::new(&INBUF, w, h, dpr, reduced != 0) { Ok(s) => { ST = Some(s); INBUF = Vec::new(); 0 } Err(_) => -1 } }
}
#[no_mangle] pub extern "C" fn jr_aspect() -> f32 { st().scene.vbw / st().scene.vbh }
#[no_mangle] pub extern "C" fn jr_resize(w: f32, h: f32, dpr: f32) -> u32 { st().resize(w, h, dpr) }
#[no_mangle] pub extern "C" fn jr_reduced(on: u32) -> u32 { let s = st(); s.reduced = on != 0; let to = s.target(s.cur); s.pose = to; s.animating = false; s.build_dyn(); D_DYN | D_PAINT }
#[no_mangle] pub extern "C" fn jr_pointer(kind: u32, x: f32, y: f32) -> u32 { st().pointer(kind, x, y) }
#[no_mangle] pub extern "C" fn jr_frame(t: f64) -> u32 { st().frame(t) }
#[no_mangle] pub extern "C" fn jr_clicks() -> u32 { st().clicks }
/// buffers: 0 static verts, 1 dynamic verts, 2 paints, 3 uniform, 4 WGSL source (bytes)
#[no_mangle] pub extern "C" fn jr_ptr(k: u32) -> *const u8 { let s = st(); match k { 0 => s.stat.as_ptr() as _, 1 => s.dynv.as_ptr() as _, 2 => s.paints.as_ptr() as _, 3 => s.uni.as_ptr() as _, _ => SHADER.as_ptr() } }
#[no_mangle] pub extern "C" fn jr_len(k: u32) -> u32 { let s = st(); (match k { 0 => s.stat.len() * 4, 1 => s.dynv.len() * 4, 2 => s.paints.len() * 4, 3 => 16, _ => SHADER.len() }) as u32 }
