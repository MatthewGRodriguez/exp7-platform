//! Coin: the finished 8 s loop clip (CSS keyframes from parts_loop.json, carried in the JRB TIMELINE) evaluated in Wasm.
//! Whole coin: rotateY with perspective (exact projective 3x3, not an approximation) + scale; overlays: opacity / rotate /
//! scale about their CSS transform-origins. Hover tilt = the shipped ±8° .5 s transition. Reduced motion = rest pose.
use crate::rig::*;
use crate::ease;
pub struct Coin {
    pub rig: Rig, pub at: [f32; 3], // x, y, size (scene units)
    t: f64, last: Option<f64>, tilt: [f32; 2], tfrom: [f32; 2], tto: [f32; 2], tt0: Option<f64>, tstart: bool,
    pub hover: bool,
}
fn track(tl: &crate::jrb::Timeline, keys: &[(f32, f32, u8)], x: f32) -> f32 {
    let mut i = 0; while i + 2 < keys.len() && x >= keys[i + 1].0 { i += 1 }
    let (a, b) = (keys[i], keys[i + 1]); let f = if b.0 > a.0 { ((x - a.0) / (b.0 - a.0)).clamp(0.0, 1.0) } else { 1.0 };
    a.1 + (b.1 - a.1) * ease(tl.eases[a.2 as usize], f)
}
impl Coin {
    pub fn new(rig: Rig, at: [f32; 3]) -> Coin { Coin { rig, at, t: 0.0, last: None, tilt: [0.0; 2], tfrom: [0.0; 2], tto: [0.0; 2], tt0: None, tstart: false, hover: false } }
    pub fn set_time(&mut self, ms: f64) { self.t = ms; }
    pub fn pause(&mut self) { self.last = None }
    fn val(&self, layer: &str, prop: u8, x: f32, dflt: f32, reduced: bool) -> f32 {
        if reduced { return dflt }
        let tl = self.rig.sc.tl.as_ref().unwrap();
        tl.tracks.iter().find(|t| t.layer == layer && t.prop == prop).map(|t| track(tl, &t.keys, x)).unwrap_or(dflt)
    }
    pub fn hit(&self, ux: f32, uy: f32) -> bool { let r = self.at[2] * 0.5; (ux - self.at[0] - r).hypot(uy - self.at[1] - r) <= r }
    /// pointer in scene units; returns true if tilt target changed
    pub fn pointer(&mut self, ux: f32, uy: f32, inside: bool, reduced: bool) -> bool {
        self.hover = inside; if reduced { return false }
        let to = if inside { let s = self.rig.sc.f("tilt"); let span = 2.0 * s.first().copied().unwrap_or(8.0);
            [(0.5 - (uy - self.at[1]) / self.at[2]) * span, ((ux - self.at[0]) / self.at[2] - 0.5) * span] } else { [0.0, 0.0] };
        if to == self.tto { return false }
        self.tfrom = self.tilt; self.tto = to; self.tstart = true; true
    }
    /// advance; returns true while something moves
    pub fn step(&mut self, now: f64, reduced: bool, run: bool) -> bool {
        if run && !reduced { if let Some(l) = self.last { self.t += (now - l).clamp(0.0, 100.0) } self.last = Some(now) } else { self.last = None }
        let mut moving = run && !reduced;
        if reduced { self.tilt = [0.0; 2]; self.tto = [0.0; 2]; self.tt0 = None }
        if self.tstart { self.tt0 = Some(now); self.tstart = false }
        if let Some(t0) = self.tt0 {
            let s = self.rig.sc.f("tilt"); let (dur, ez) = (s.get(1).copied().unwrap_or(500.0), [s[2], s[3], s[4], s[5]]);
            let f = ((now - t0) as f32 / dur).min(1.0); let e = ease(ez, f);
            for k in 0..2 { self.tilt[k] = self.tfrom[k] + (self.tto[k] - self.tfrom[k]) * e }
            if f >= 1.0 { self.tt0 = None } else { moving = true }
        }
        moving
    }
    pub fn pose(&self, reduced: bool, out: &mut Vec<LState>) {
        let sc = &self.rig.sc; let dur = sc.tl.as_ref().map(|t| t.dur).unwrap_or(8000.0) as f64;
        let x = ((self.t % dur) / dur) as f32;
        let (a, s) = (self.val("*", 0, x, 0.0, reduced).to_radians(), self.val("*", 1, x, 1.0, reduced));
        let p = sc.f("persp")[0];
        let persp = about([a.cos(), 0.0, 0.0, 0.0, 1.0, 0.0, a.sin() / p, 0.0, 1.0], 128.0, 128.0);
        let (ta, tb) = (self.tilt[0].to_radians(), self.tilt[1].to_radians());
        let tilt = about([tb.cos(), 0.0, 0.0, ta.sin() * tb.sin(), ta.cos(), 0.0, 0.0, 0.0, 1.0], 128.0, 128.0);
        let place = m3(&m3(&tr(self.at[0], self.at[1]), &crate::rig::sc(self.at[2] / 256.0, self.at[2] / 256.0)), &m3(&tilt, &m3(&persp, &about(crate::rig::sc(s, s), 128.0, 128.0))));
        for l in &sc.layers {
            let n = l.name.as_str();
            let base = if matches!(n, "sa" | "sb" | "sc" | "g" | "ra" | "rb" | "y0" | "y1") { 0.0 } else { 1.0 };
            let alpha = self.val(n, 2, x, base, reduced);
            let local = match n {
                "t" => { let v = self.val(n, 1, x, 1.0, reduced); let c = sc.f("pivot.t"); about(crate::rig::sc(v, v), c[0], c[1]) }
                "g" => { let v = self.val(n, 3, x, 0.0, reduced); let c = sc.f("pivot.g"); about(rot(v), c[0], c[1]) }
                "y0" | "y1" => { let v = self.val(n, 1, x, 1.0, reduced); let c = sc.f(if n == "y0" { "pivot.y0" } else { "pivot.y1" }); about(crate::rig::sc(v, v), c[0], c[1]) }
                _ => I3,
            };
            out.push(LState { m: m3(&place, &local), alpha, ss: self.at[2] / 256.0, bend: [0.0; 4] });
        }
    }
}
