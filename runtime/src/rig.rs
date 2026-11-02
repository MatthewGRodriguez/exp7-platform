//! Rigs: layered vector art (JRB v1 LAYERS) tessellated once into local-space vertices. Animation never re-tessellates:
//! each frame only rewrites the small per-layer table (3x3 matrix, alpha, bend) and the draw list.
use crate::geom::*;
use crate::jrb::*;
pub type M3 = [f32; 9]; // row-major 3x3
pub const I3: M3 = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
pub fn m3(a: &M3, b: &M3) -> M3 {
    let mut r = [0f32; 9];
    for i in 0..3 { for j in 0..3 { r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] } } r
}
pub fn aff(m: &[f32; 6]) -> M3 { [m[0], m[2], m[4], m[1], m[3], m[5], 0.0, 0.0, 1.0] } // svg (a b c d e f) -> M3
pub fn tr(x: f32, y: f32) -> M3 { [1.0, 0.0, x, 0.0, 1.0, y, 0.0, 0.0, 1.0] }
pub fn sc(x: f32, y: f32) -> M3 { [x, 0.0, 0.0, 0.0, y, 0.0, 0.0, 0.0, 1.0] }
pub fn rot(deg: f32) -> M3 { let (s, c) = deg.to_radians().sin_cos(); [c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0] }
pub fn about(m: M3, x: f32, y: f32) -> M3 { m3(&m3(&tr(x, y), &m), &tr(-x, -y)) }
pub fn apply(m: &M3, p: [f32; 2]) -> [f32; 2] { let z = m[6] * p[0] + m[7] * p[1] + m[8]; [(m[0] * p[0] + m[1] * p[1] + m[2]) / z, (m[3] * p[0] + m[4] * p[1] + m[5]) / z] }

#[derive(Clone, Copy)] pub struct RItem { pub kind: u8, pub first: u32, pub count: u32 } // 1 nonzero, 2 evenodd, 3 stroke
pub struct RLayer { pub items: Vec<RItem>, pub bb: [f32; 4] }
pub struct Rig { pub sc: Scene, pub layers: Vec<RLayer>, pub lbase: u32 }
/// per-layer record written to the GPU layer table (20 f32)
#[derive(Clone, Copy)] pub struct LState { pub m: M3, pub alpha: f32, pub ss: f32, pub bend: [f32; 4] }
impl Default for LState { fn default() -> Self { LState { m: I3, alpha: 1.0, ss: 1.0, bend: [0.0; 4] } } }

impl Rig {
    pub fn new(sc: Scene) -> Rig { let n = sc.layers.len(); Rig { sc, layers: (0..n).map(|_| RLayer { items: vec![], bb: [0.0; 4] }).collect(), lbase: 0 } }
    pub fn idx(&self, name: &str) -> Option<usize> { self.sc.layers.iter().position(|l| l.name == name) }
    /// tessellate every layer; paints are appended to `paints` (local-space gradients); returns nothing, fills `layers`
    pub fn tess(&mut self, out: &mut Vec<f32>, paints: &mut Vec<f32>, lbase: u32, tol: f32) {
        self.lbase = lbase; let pbase = (paints.len() / crate::PW) as u32;
        for p in &self.sc.paints { crate::push_paint(paints, p, &IDM) }
        for (li, l) in self.sc.layers.iter().enumerate() {
            let rl = &mut self.layers[li]; rl.items.clear(); let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
            for it in &l.items {
                let id = (pbase + it.paint) | ((lbase + li as u32) << 20); let first = (out.len() / VW) as u32;
                for sub in &self.sc.paths[it.path as usize] {
                    let p = flatten(sub, &IDM, tol); if p.is_empty() { continue }
                    let b = bounds(&p); let g = if it.kind == 2 { it.w * 0.5 } else { 0.0 };
                    bb = [bb[0].min(b[0] - g), bb[1].min(b[1] - g), bb[2].max(b[2] + g), bb[3].max(b[3] + g)];
                    if it.kind == 2 { stroke(out, &p, sub.closed, it.w * 0.5, it.cap, id) } else { fan(out, &p, id) }
                }
                let count = (out.len() / VW) as u32 - first;
                if count > 0 { rl.items.push(RItem { kind: if it.kind == 2 { 3 } else { it.kind + 1 }, first, count }) }
            }
            rl.bb = bb;
        }
    }
}
pub fn put_layer(t: &mut Vec<f32>, i: usize, s: &LState, shape: [f32; 4]) {
    let o = i * 20; if t.len() < o + 20 { t.resize(o + 20, 0.0) }
    let m = &s.m;
    t[o..o + 20].copy_from_slice(&[m[0], m[1], m[2], s.alpha, m[3], m[4], m[5], s.ss, m[6], m[7], m[8], if s.bend[0] != 0.0 || s.bend[2] != 0.0 { 1.0 } else { 0.0 },
        s.bend[0], s.bend[1], s.bend[2], s.bend[3], shape[0], shape[1], shape[2], shape[3]]);
}
