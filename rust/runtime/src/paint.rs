//! Gradient paints for draw-list items (DL op PAINT, 12). A paint wraps the item after it: the item is tessellated as usual,
//! then its triangles are refined and every vertex gets the paint's colour at that point. The GPU interpolates vertex colours
//! linearly, so:
//! - linear gradients are exact: triangles are cut along every line where the colour ramp has a kink (each stop offset, each
//!   repeat / reflect period), and between two cuts the colour is an affine function of position;
//! - radial (two-circle, canvas semantics) and conic gradients are refined until the interpolated colour is within
//!   `ERR` (in 0..255 channel units) of the true colour at edge midpoints and centroids, down to `MIN_EDGE` device px.
//! Colours are interpolated per channel on the packed bytes (unpremultiplied), like CanvasRenderingContext2D gradients.
//! Points where a radial gradient is undefined paint transparent, as in canvas.
//! A paint may carry a gradient transform (kind word bit 8, then 6 floats a b c d e f after the params): the gradient is defined
//! in its own space and placed in item space by x' = a x + c y + e, y' = b x + d y + f (SVG gradientTransform). A circular radial
//! under [rx, 0, 0, ry, cx, cy] is an ellipse. Without the bit the payload and the result are exactly as before.

/// kinds and spread modes (wire values)
pub const LINEAR: u32 = 1; pub const RADIAL: u32 = 2; pub const CONIC: u32 = 3;
pub const PAD: u32 = 0; pub const REPEAT: u32 = 1; pub const REFLECT: u32 = 2;
/// kind word flag: a gradient transform (6 floats) follows the 6 params
pub const HAS_XFORM: u32 = 0x100;
/// refinement error per channel (0..255) and smallest edge, in device px
const ERR: f32 = 1.5; const MIN_EDGE: f32 = 0.75;
/// safety limits per item: cuts per triangle (linear) and output triangles (all kinds)
const MAX_CUTS: usize = 4096; const MAX_TRIS: usize = 400_000;

#[derive(Clone, Debug)]
pub struct Paint { pub kind: u32, pub spread: u32, pub p: [f32; 6], pub stops: Vec<(f32, u32)>,
    /// gradient transform (gradient space -> item space) and its inverse; None: identity (the gradient is in item space)
    pub m: Option<[f32; 6]>, pub mi: [f64; 6] }
/// inverse of an affine [a b c d e f] in f64, None when singular or not finite
pub fn inv6(m: &[f32; 6]) -> Option<[f64; 6]> { let [a, b, c, d, e, f] = m.map(|v| v as f64); let det = a * d - b * c; if !(det != 0.0 && det.is_finite()) { return None }
    let r = [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]; if r.iter().all(|v| v.is_finite()) { Some(r) } else { None } }

/// PAINT payload: kind, spread, 6 floats (linear x0 y0 x1 y1 _ _; radial x0 y0 r0 x1 y1 r1; conic angle cx cy _ _ _), n, n x (offset f32, rgba u32).
/// kind | HAS_XFORM: 6 more floats (gradient transform a b c d e f) between the params and n; a transform that is not finite or
/// not invertible, or any other kind bit, rejects the paint.
pub fn parse(p: &[u32]) -> Option<Paint> {
    if p.len() < 9 { return None }
    let has_m = p[0] & HAS_XFORM != 0; let kind = p[0] & !HAS_XFORM; let spread = p[1]; if !(LINEAR..=CONIC).contains(&kind) || spread > REFLECT { return None }
    let f = |i: usize| f32::from_bits(p[i]);
    let pp = [f(2), f(3), f(4), f(5), f(6), f(7)]; if pp.iter().any(|v| !v.is_finite()) { return None }
    let (m, mi, k) = if has_m { if p.len() < 15 { return None } let m = [f(8), f(9), f(10), f(11), f(12), f(13)]; if m.iter().any(|v| !v.is_finite()) { return None }
        let mi = inv6(&m)?; (Some(m), mi, 14) } else { (None, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], 8) };
    let n = p[k] as usize; if n == 0 || n > 4096 || p.len() < k + 1 + 2 * n { return None }
    let mut stops = Vec::with_capacity(n); let mut last = 0f32;
    for j in 0..n { let o = f(k + 1 + 2 * j); if !o.is_finite() { return None } let o = o.clamp(0.0, 1.0).max(last); last = o; stops.push((o, p[k + 2 + 2 * j])) }
    Some(Paint { kind, spread, p: pp, stops, m, mi })
}

#[inline] fn ch(c: u32, i: u32) -> f32 { ((c >> (8 * i)) & 255) as f32 }
#[inline] fn lerp_c(a: u32, b: u32, t: f32) -> u32 {
    let mut o = 0u32; for i in 0..4 { let v = ch(a, i) + (ch(b, i) - ch(a, i)) * t; o |= ((v.round().clamp(0.0, 255.0)) as u32) << (8 * i) } o }
/// float channels, for error tests (no rounding)
#[inline] fn lerp_f(a: u32, b: u32, t: f32) -> [f32; 4] { let mut o = [0f32; 4]; for i in 0..4 { o[i as usize] = ch(a, i) + (ch(b, i) - ch(a, i)) * t } o }

impl Paint {
    /// gradient parameter at a point (None: undefined, paints transparent)
    pub fn t(&self, q: [f32; 2]) -> Option<f32> {
        let p = &self.p; let (x, y) = (q[0] as f64, q[1] as f64);
        // item space -> gradient space (identity without a transform: x, y exactly as before)
        let (x, y) = if self.m.is_some() { let i = &self.mi; (i[0] * x + i[2] * y + i[4], i[1] * x + i[3] * y + i[5]) } else { (x, y) };
        match self.kind {
            LINEAR => { let (dx, dy) = ((p[2] - p[0]) as f64, (p[3] - p[1]) as f64); let l2 = dx * dx + dy * dy; if l2 == 0.0 { return None }
                Some((((x - p[0] as f64) * dx + (y - p[1] as f64) * dy) / l2) as f32) }
            RADIAL => { // largest w with r(w) >= 0 and the point on circle(w): |q - c(w)| = r(w)
                let (cx, cy, r0) = (p[0] as f64, p[1] as f64, p[2] as f64); let (cdx, cdy, dr) = (p[3] as f64 - cx, p[4] as f64 - cy, p[5] as f64 - r0);
                if r0 < 0.0 || (p[5] as f64) < 0.0 || (cdx == 0.0 && cdy == 0.0 && dr == 0.0) { return None }
                let (px, py) = (x - cx, y - cy);
                let a = cdx * cdx + cdy * cdy - dr * dr; let b = px * cdx + py * cdy + r0 * dr; let c = px * px + py * py - r0 * r0;
                let ok = |w: f64| r0 + w * dr >= 0.0;
                if a.abs() < 1e-12 { if b == 0.0 { return None } let w = c / (2.0 * b); return if ok(w) { Some(w as f32) } else { None } }
                let disc = b * b - a * c; if disc < 0.0 { return None } let s = disc.sqrt();
                let (w1, w2) = ((b + s) / a, (b - s) / a); let (hi, lo) = if w1 > w2 { (w1, w2) } else { (w2, w1) };
                if ok(hi) { Some(hi as f32) } else if ok(lo) { Some(lo as f32) } else { None } }
            _ => { // conic: angle from the start angle, clockwise in y-down space, one turn = 1
                let a = (y - p[2] as f64).atan2(x - p[1] as f64) - p[0] as f64; let tau = std::f64::consts::TAU;
                Some((a.rem_euclid(tau) / tau) as f32) }
        }
    }
    /// ramp position after the spread mode, in [0, 1]
    fn spread(&self, t: f32) -> f32 { match self.spread { REPEAT => t - t.floor(), REFLECT => { let u = t.rem_euclid(2.0); if u > 1.0 { 2.0 - u } else { u } } _ => t.clamp(0.0, 1.0) } }
    fn ramp(&self, u: f32) -> (u32, u32, f32) {
        let s = &self.stops; if u <= s[0].0 { return (s[0].1, s[0].1, 0.0) } let l = s[s.len() - 1]; if u >= l.0 { return (l.1, l.1, 0.0) }
        for k in 1..s.len() { if u < s[k].0 || (u == s[k].0 && k + 1 == s.len()) { let (a, b) = (s[k - 1], s[k]); let d = b.0 - a.0; return (a.1, b.1, if d > 0.0 { (u - a.0) / d } else { 1.0 }) } }
        (l.1, l.1, 0.0) }
    pub fn color(&self, q: [f32; 2]) -> u32 { match self.t(q) { Some(t) => { let (a, b, k) = self.ramp(self.spread(t)); lerp_c(a, b, k) } None => 0 } }
    fn colorf(&self, q: [f32; 2]) -> [f32; 4] { match self.t(q) { Some(t) => { let (a, b, k) = self.ramp(self.spread(t)); lerp_f(a, b, k) } None => [0.0; 4] } }
    /// t values in (lo, hi) where the colour ramp has a kink (linear gradients are cut there)
    fn cuts(&self, lo: f32, hi: f32, out: &mut Vec<f32>) {
        out.clear(); if !(hi > lo) { return }
        let offs: Vec<f32> = self.stops.iter().map(|s| s.0).collect();
        match self.spread {
            PAD => { for &o in &offs { if o > lo && o < hi { out.push(o) } } }
            _ => { let k0 = lo.floor() as i64; let k1 = hi.ceil() as i64; if (k1 - k0) as usize * (offs.len() + 1) > MAX_CUTS { return }
                for k in k0..=k1 { let flip = self.spread == REFLECT && k.rem_euclid(2) == 1;
                    let mut push = |v: f32| { if v > lo && v < hi { out.push(v) } };
                    push(k as f32); for &o in &offs { push(k as f32 + if flip { 1.0 - o } else { o }) } } }
        }
        out.sort_by(|a, b| a.total_cmp(b)); out.dedup(); if out.len() > MAX_CUTS { out.truncate(MAX_CUTS) }
    }
    /// refine triangles (local coords) and colour their vertices; `px` = device px per local unit; output triples
    pub fn shade(&self, tris: &[[f32; 2]], px: f32, out: &mut Vec<([f32; 2], u32)>) {
        let px = if px.is_finite() && px > 0.0 { px } else { 1.0 };
        if self.kind == LINEAR { self.shade_linear(tris, out) } else { let min = MIN_EDGE / px; for t in tris.chunks_exact(3) { if out.len() / 3 >= MAX_TRIS { break } self.refine([t[0], t[1], t[2]], min, 0, out) } }
    }
    fn shade_linear(&self, tris: &[[f32; 2]], out: &mut Vec<([f32; 2], u32)>) {
        let mut cuts = vec![]; let mut a: Vec<[f32; 2]> = vec![]; let mut b: Vec<[f32; 2]> = vec![]; let mut rest: Vec<[f32; 2]> = vec![];
        for t in tris.chunks_exact(3) { if out.len() / 3 >= MAX_TRIS { break }
            let ts: Vec<f32> = t.iter().map(|&q| self.t(q).unwrap_or(0.0)).collect();
            if self.t(t[0]).is_none() { for &q in t { out.push((q, 0)) } continue } // degenerate gradient: transparent
            let (lo, hi) = (ts.iter().cloned().fold(f32::MAX, f32::min), ts.iter().cloned().fold(f32::MIN, f32::max));
            self.cuts(lo, hi, &mut cuts); rest.clear(); rest.extend_from_slice(t);
            for &c in &cuts { split(&rest, |q| self.t(q).unwrap_or(0.0) - c, &mut a, &mut b); self.fan(&a, out); core::mem::swap(&mut rest, &mut b) }
            self.fan(&rest, out) }
    }
    /// colour of a vertex of a band between two consecutive cuts: the band lies in one period and one stop interval, found
    /// from its middle, so vertices on a cut take the colour from this band's side (repeat seams and hard stops stay sharp)
    fn band_color(&self, t: f32, tmid: f32) -> u32 {
        let k = tmid.floor(); let (u, um) = match self.spread { PAD => (t.clamp(0.0, 1.0), tmid.clamp(0.0, 1.0)),
            REFLECT if (k as i64).rem_euclid(2) == 1 => (1.0 - (t - k), 1.0 - (tmid - k)), _ => (t - k, tmid - k) };
        let st = &self.stops; let l = st.len() - 1;
        if um <= st[0].0 { return st[0].1 } if um >= st[l].0 { return st[l].1 }
        for i in 0..l { let (a, b) = (st[i], st[i + 1]); if um >= a.0 && um < b.0 { return lerp_c(a.1, b.1, ((u - a.0) / (b.0 - a.0)).clamp(0.0, 1.0)) } }
        st[l].1 }
    fn fan(&self, poly: &[[f32; 2]], out: &mut Vec<([f32; 2], u32)>) { if poly.len() < 3 { return }
        let n = poly.len() as f32; let cen = [poly.iter().map(|q| q[0]).sum::<f32>() / n, poly.iter().map(|q| q[1]).sum::<f32>() / n]; let tm = self.t(cen).unwrap_or(0.0);
        let c: Vec<u32> = poly.iter().map(|&q| self.band_color(self.t(q).unwrap_or(0.0), tm)).collect();
        for i in 1..poly.len() - 1 { out.push((poly[0], c[0])); out.push((poly[i], c[i])); out.push((poly[i + 1], c[i + 1])) } }
    fn refine(&self, t: [[f32; 2]; 3], min: f32, depth: u32, out: &mut Vec<([f32; 2], u32)>) {
        let e = |a: [f32; 2], b: [f32; 2]| (a[0] - b[0]).hypot(a[1] - b[1]);
        let l = [e(t[1], t[2]), e(t[2], t[0]), e(t[0], t[1])]; let k = if l[0] >= l[1] && l[0] >= l[2] { 0 } else if l[1] >= l[2] { 1 } else { 2 };
        if depth < 24 && l[k] > min && out.len() / 3 < MAX_TRIS {
            let c = [self.colorf(t[0]), self.colorf(t[1]), self.colorf(t[2])];
            let mid = |a: [f32; 2], b: [f32; 2]| [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
            let off = |q: [f32; 2], w: [f32; 3]| { let r = self.colorf(q); let mut m = 0f32; for i in 0..4 { m = m.max((r[i] - (c[0][i] * w[0] + c[1][i] * w[1] + c[2][i] * w[2])).abs()) } m };
            let err = off(mid(t[1], t[2]), [0.0, 0.5, 0.5]).max(off(mid(t[2], t[0]), [0.5, 0.0, 0.5])).max(off(mid(t[0], t[1]), [0.5, 0.5, 0.0]))
                .max(off([(t[0][0] + t[1][0] + t[2][0]) / 3.0, (t[0][1] + t[1][1] + t[2][1]) / 3.0], [1.0 / 3.0; 3]));
            if err > ERR { let (a, b, o) = (t[(k + 1) % 3], t[(k + 2) % 3], t[k]); let m = mid(a, b);
                self.refine([o, a, m], min, depth + 1, out); self.refine([o, m, b], min, depth + 1, out); return } }
        for q in t { out.push((q, self.color(q))) }
    }
}

/// split a convex polygon by f(q) = 0 into f < 0 (a) and f >= 0 (b)
fn split(poly: &[[f32; 2]], f: impl Fn([f32; 2]) -> f32, a: &mut Vec<[f32; 2]>, b: &mut Vec<[f32; 2]>) {
    a.clear(); b.clear(); let n = poly.len();
    for i in 0..n { let (p, q) = (poly[i], poly[(i + 1) % n]); let (fp, fq) = (f(p), f(q));
        if fp < 0.0 { a.push(p) } else { b.push(p) }
        if (fp < 0.0) != (fq < 0.0) { let s = fp / (fp - fq); let x = [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]; a.push(x); b.push(x) } }
}

#[cfg(test)]
mod t {
    use super::*;
    const ID6: [f64; 6] = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];
    fn rgba(r: u32, g: u32, b: u32, a: u32) -> u32 { r | g << 8 | b << 16 | a << 24 }
    fn area(t: &[([f32; 2], u32)]) -> f64 { t.chunks_exact(3).map(|c| { let (p, q, r) = (c[0].0, c[1].0, c[2].0); (((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) as f64 * 0.5).abs() }).sum() }
    fn sq() -> Vec<[f32; 2]> { vec![[0.0, 0.0], [100.0, 0.0], [100.0, 50.0], [0.0, 0.0], [100.0, 50.0], [0.0, 50.0]] }
    fn lin(stops: Vec<(f32, u32)>, spread: u32) -> Paint { Paint { kind: LINEAR, spread, p: [0.0, 0.0, 100.0, 0.0, 0.0, 0.0], stops, m: None, mi: ID6 } }
    /// interpolate the shaded mesh at a point (barycentric in the containing triangle)
    fn sample(m: &[([f32; 2], u32)], q: [f32; 2]) -> Option<[f32; 4]> { for c in m.chunks_exact(3) { let (a, b, d) = (c[0].0, c[1].0, c[2].0);
        let den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if den.abs() < 1e-9 { continue }
        let w0 = ((b[1] - d[1]) * (q[0] - d[0]) + (d[0] - b[0]) * (q[1] - d[1])) / den; let w1 = ((d[1] - a[1]) * (q[0] - d[0]) + (a[0] - d[0]) * (q[1] - d[1])) / den; let w2 = 1.0 - w0 - w1;
        if w0 >= -1e-4 && w1 >= -1e-4 && w2 >= -1e-4 { let mut o = [0f32; 4]; for i in 0..4 { o[i as usize] = ch(c[0].1, i) * w0 + ch(c[1].1, i) * w1 + ch(c[2].1, i) * w2 } return Some(o) } } None }
    fn close(m: &[([f32; 2], u32)], p: &Paint, tol: f32) -> f32 { let mut worst = 0f32;
        for i in 0..=40 { for j in 0..=20 { let q = [i as f32 * 2.47 + 0.31, j as f32 * 2.43 + 0.17]; let Some(s) = sample(m, q) else { continue }; let r = p.colorf(q); for k in 0..4 { worst = worst.max((s[k] - r[k]).abs()) } } }
        assert!(worst <= tol, "worst {worst}"); worst }
    #[test] fn linear_two_stops_needs_no_cuts() { let p = lin(vec![(0.0, rgba(255, 0, 0, 255)), (1.0, rgba(0, 0, 255, 255))], PAD); let mut o = vec![]; p.shade(&sq(), 1.0, &mut o);
        assert_eq!(o.len(), 6); assert!((area(&o) - 5000.0).abs() < 1e-3); close(&o, &p, 1.0); }
    #[test] fn linear_multi_stop_and_pad_is_exact() { let p = Paint { kind: LINEAR, spread: PAD, p: [20.0, 0.0, 80.0, 0.0, 0.0, 0.0], stops: vec![(0.0, rgba(255, 0, 0, 255)), (0.3, rgba(0, 255, 0, 128)), (1.0, rgba(0, 0, 255, 0))], m: None, mi: ID6 };
        let mut o = vec![]; p.shade(&sq(), 1.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); close(&o, &p, 1.0); }
    #[test] fn repeat_and_reflect_are_exact() { for sp in [REPEAT, REFLECT] { let p = Paint { kind: LINEAR, spread: sp, p: [0.0, 0.0, 30.0, 10.0, 0.0, 0.0], stops: vec![(0.0, rgba(0, 0, 0, 255)), (0.5, rgba(255, 128, 0, 255)), (1.0, rgba(255, 255, 255, 255))], m: None, mi: ID6 };
        let mut o = vec![]; p.shade(&sq(), 1.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); close(&o, &p, 1.0); } }
    #[test] fn hard_stop_is_sharp() { let p = Paint { kind: LINEAR, spread: PAD, p: [0.0, 0.0, 100.0, 0.0, 0.0, 0.0], stops: vec![(0.0, rgba(255, 0, 0, 255)), (0.5, rgba(255, 0, 0, 255)), (0.5, rgba(0, 0, 255, 255)), (1.0, rgba(0, 0, 255, 255))], m: None, mi: ID6 };
        let mut o = vec![]; p.shade(&sq(), 1.0, &mut o); assert_eq!(sample(&o, [49.9, 10.0]).unwrap()[0].round(), 255.0); assert_eq!(sample(&o, [50.1, 10.0]).unwrap()[2].round(), 255.0); close(&o, &p, 1.0); }
    #[test] fn radial_and_conic_within_error() {
        let r = Paint { kind: RADIAL, spread: PAD, p: [50.0, 25.0, 0.0, 50.0, 25.0, 40.0], stops: vec![(0.0, rgba(255, 255, 255, 255)), (1.0, rgba(0, 0, 80, 255))], m: None, mi: ID6 };
        let mut o = vec![]; r.shade(&sq(), 2.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); close(&o, &r, 3.0);
        let f = Paint { kind: RADIAL, spread: REFLECT, p: [30.0, 20.0, 5.0, 60.0, 25.0, 30.0], stops: vec![(0.0, rgba(255, 0, 0, 255)), (1.0, rgba(0, 255, 0, 255))], m: None, mi: ID6 };
        let mut o = vec![]; f.shade(&sq(), 2.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2);
        let c = Paint { kind: CONIC, spread: PAD, p: [0.0, 50.0, 25.0, 0.0, 0.0, 0.0], stops: vec![(0.0, rgba(255, 0, 0, 255)), (0.5, rgba(0, 255, 0, 255)), (1.0, rgba(255, 0, 0, 255))], m: None, mi: ID6 };
        let mut o = vec![]; c.shade(&sq(), 2.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); assert!(o.len() / 3 < 20000, "{}", o.len() / 3); }
    #[test] fn radial_canvas_semantics() { // concentric: t = d / r; focal outside the end circle leaves a cone undefined (transparent)
        let r = Paint { kind: RADIAL, spread: PAD, p: [0.0, 0.0, 0.0, 0.0, 0.0, 10.0], stops: vec![(0.0, 0), (1.0, 0)], m: None, mi: ID6 };
        assert!((r.t([5.0, 0.0]).unwrap() - 0.5).abs() < 1e-6); assert!((r.t([0.0, 20.0]).unwrap() - 2.0).abs() < 1e-6);
        let f = Paint { kind: RADIAL, spread: PAD, p: [0.0, 0.0, 1.0, 10.0, 0.0, 2.0], stops: vec![(0.0, 0), (1.0, 0)], m: None, mi: ID6 };
        assert!(f.t([-50.0, 0.0]).is_none()); assert!(f.t([10.0, 0.0]).is_some()); }
    #[test] fn elliptical_radial_is_a_transformed_circle() {
        // the unit circle about (0, 0) placed by [40, 0, 0, 20, 50, 25]: an ellipse with radii 40 x 20 about (50, 25)
        let e = Paint { kind: RADIAL, spread: PAD, p: [0.0, 0.0, 0.0, 0.0, 0.0, 1.0], stops: vec![(0.0, rgba(255, 255, 255, 255)), (1.0, rgba(0, 0, 80, 255))], m: Some([40.0, 0.0, 0.0, 20.0, 50.0, 25.0]), mi: inv6(&[40.0, 0.0, 0.0, 20.0, 50.0, 25.0]).unwrap() };
        for (q, t) in [([90.0, 25.0], 1.0), ([50.0, 45.0], 1.0), ([10.0, 25.0], 1.0), ([70.0, 25.0], 0.5), ([50.0, 35.0], 0.5), ([50.0, 25.0], 0.0)] { assert!((e.t(q).unwrap() - t).abs() < 1e-6, "{q:?}") }
        let mut o = vec![]; e.shade(&sq(), 2.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); close(&o, &e, 3.0);
        // the same paint written as kind | HAS_XFORM parses to the same thing; the plain encoding keeps m None
        let w: Vec<u32> = [RADIAL | HAS_XFORM, PAD].into_iter().chain([0.0f32, 0.0, 0.0, 0.0, 0.0, 1.0, 40.0, 0.0, 0.0, 20.0, 50.0, 25.0].map(f32::to_bits)).chain([2, 0f32.to_bits(), rgba(255, 255, 255, 255), 1f32.to_bits(), rgba(0, 0, 80, 255)]).collect();
        let p = parse(&w).unwrap(); assert_eq!(p.m, e.m); assert_eq!(p.kind, RADIAL); for q in [[70.0, 25.0], [33.0, 12.0]] { assert_eq!(p.color(q), e.color(q)) }
        let plain = parse(&[RADIAL, PAD, 0, 0, 0, 0, 0, 1f32.to_bits(), 1, 0, 0xFF]).unwrap(); assert!(plain.m.is_none());
    }
    #[test] fn transform_keeps_linear_exact_and_identity_changes_nothing() {
        let st = vec![(0.0, rgba(255, 0, 0, 255)), (0.5, rgba(0, 255, 0, 255)), (1.0, rgba(0, 0, 255, 255))];
        let m = [0.5, 0.3, -0.2, 1.5, 10.0, 5.0]; let l = Paint { kind: LINEAR, spread: REFLECT, p: [0.0, 0.0, 30.0, 0.0, 0.0, 0.0], stops: st.clone(), m: Some(m), mi: inv6(&m).unwrap() };
        let mut o = vec![]; l.shade(&sq(), 1.0, &mut o); assert!((area(&o) - 5000.0).abs() < 1e-2); close(&o, &l, 1.0);
        let a = Paint { kind: RADIAL, spread: PAD, p: [50.0, 25.0, 0.0, 50.0, 25.0, 40.0], stops: st.clone(), m: None, mi: ID6 };
        let b = Paint { m: Some([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]), ..a.clone() }; let (mut oa, mut ob) = (vec![], vec![]); a.shade(&sq(), 2.0, &mut oa); b.shade(&sq(), 2.0, &mut ob);
        assert_eq!(oa.len(), ob.len()); for (x, y) in oa.iter().zip(ob.iter()) { assert_eq!(x, y) }
    }
    #[test] fn parse_rejects_bad_transforms() {
        let base = |k: u32, m: [f32; 6]| -> Vec<u32> { [k, PAD].into_iter().chain([0.0f32, 0.0, 0.0, 0.0, 0.0, 1.0].map(f32::to_bits)).chain(m.map(f32::to_bits)).chain([1, 0, 0xFF]).collect() };
        assert!(parse(&base(RADIAL | HAS_XFORM, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])).is_some());
        assert!(parse(&base(RADIAL | HAS_XFORM, [1.0, 2.0, 0.5, 1.0, 0.0, 0.0])).is_none(), "singular");
        assert!(parse(&base(RADIAL | HAS_XFORM, [f32::NAN, 0.0, 0.0, 1.0, 0.0, 0.0])).is_none());
        assert!(parse(&base(RADIAL | 0x200, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])).is_none(), "unknown kind bit");
        assert!(parse(&base(RADIAL | HAS_XFORM, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])[..14]).is_none(), "short");
    }
    #[test] fn parse_rejects_bad() { assert!(parse(&[1, 0, 0, 0, 0, 0, 0, 0, 0]).is_none()); assert!(parse(&[9, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]).is_none());
        let p = parse(&[1, 2, 0, 0, 1f32.to_bits(), 0, 0, 0, 2, 0.7f32.to_bits(), 1, 0.2f32.to_bits(), 2]).unwrap(); assert_eq!(p.stops[1].0, 0.7); /* monotonic */ }
}
