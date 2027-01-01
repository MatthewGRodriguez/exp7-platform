//! Geometry: flattening, clipping, triangulation, emit. Direct vertex (16 B) = [x, y, id(u32: paint | layer << 20), alpha].
//! Rig fills and strokes are not expanded on the CPU: they are stored as compact point / segment / disc records and the
//! vertex shader generates the exact same triangles from them (see rig.rs and shader.wgsl).
use crate::jrb::Sub;
pub fn mul(a: &[f32; 6], b: &[f32; 6]) -> [f32; 6] {
    [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
}
pub fn invert(m: &[f32; 6]) -> Option<[f32; 6]> {
    let d = m[0] * m[3] - m[1] * m[2]; if d.abs() < 1e-12 { return None }
    let (a, b, c, e) = (m[3] / d, -m[1] / d, -m[2] / d, m[0] / d);
    Some([a, b, c, e, -(a * m[4] + c * m[5]), -(b * m[4] + e * m[5])])
}
pub fn xf(m: &[f32; 6], p: [f32; 2]) -> [f32; 2] { [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]] }
pub fn bounds(p: &[[f32; 2]]) -> [f32; 4] {
    let mut b = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
    for q in p { b[0] = b[0].min(q[0]); b[1] = b[1].min(q[1]); b[2] = b[2].max(q[0]); b[3] = b[3].max(q[1]); } b
}
fn dist(a: [f32; 2], b: [f32; 2]) -> f32 { (a[0] - b[0]).hypot(a[1] - b[1]) }
pub fn flatten(s: &Sub, m: &[f32; 6], tol: f32) -> Vec<[f32; 2]> {
    let mut out = Vec::with_capacity(s.pts.len() + 8); flatten_into(s, m, tol, &mut out); out
}
/// same points as the original allocate-per-sample de Casteljau (identical operations in identical order, so bit-identical),
/// without the per-sample vectors: the control polygon is reduced in place in a fixed buffer
pub fn flatten_into(s: &Sub, m: &[f32; 6], tol: f32, out: &mut Vec<[f32; 2]>) {
    out.clear(); out.push(xf(m, s.start)); let mut i = 0;
    let mut pts = [[0f32; 2]; 8]; let mut q = [[0f32; 2]; 8];
    for &v in &s.verbs {
        let p0 = *out.last().unwrap();
        match v {
            0 => { out.push(xf(m, s.pts[i])); i += 1 }
            _ if (v as usize) + 2 <= 8 => {
                let np = v as usize + 2; pts[0] = p0;
                for k in 0..=v as usize { pts[k + 1] = xf(m, s.pts[i + k]) } i += v as usize + 1;
                let mut l = 0f32; for k in 0..np - 1 { l += dist(pts[k], pts[k + 1]) }
                let n = ((l / tol).sqrt() * 0.5).ceil().clamp(2.0, 128.0) as usize;
                out.reserve(n);
                for k in 1..=n { let t = k as f32 / n as f32; q[..np].copy_from_slice(&pts[..np]);
                    let mut len = np;
                    while len > 1 { for j in 0..len - 1 { q[j] = [q[j][0] + (q[j + 1][0] - q[j][0]) * t, q[j][1] + (q[j + 1][1] - q[j][1]) * t] } len -= 1 }
                    out.push(q[0]); }
            }
            _ => {
                let c: Vec<[f32; 2]> = (0..=v as usize).map(|k| xf(m, s.pts[i + k])).collect(); i += v as usize + 1;
                let mut pts = vec![p0]; pts.extend_from_slice(&c);
                let l: f32 = pts.windows(2).map(|w| dist(w[0], w[1])).sum();
                let n = ((l / tol).sqrt() * 0.5).ceil().clamp(2.0, 128.0) as usize;
                for k in 1..=n { let t = k as f32 / n as f32; let mut q = pts.clone();
                    while q.len() > 1 { q = q.windows(2).map(|w| [w[0][0] + (w[1][0] - w[0][0]) * t, w[0][1] + (w[1][1] - w[0][1]) * t]).collect(); }
                    out.push(q[0]); }
            }
        }
    }
    out.dedup_by(|a, b| dist(*a, *b) < 1e-6);
    if out.len() > 1 && dist(out[0], *out.last().unwrap()) < 1e-6 { out.pop(); }
}
pub fn cross(o: [f32; 2], a: [f32; 2], b: [f32; 2]) -> f32 { (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) }
pub fn area(p: &[[f32; 2]]) -> f32 { let n = p.len(); (0..n).map(|i| { let (a, b) = (p[i], p[(i + 1) % n]); a[0] * b[1] - b[0] * a[1] }).sum::<f32>() * 0.5 }
/// true when every point passes every clip edge with the same predicate clip_convex uses, i.e. clip_convex would return subj unchanged
pub fn inside_all(subj: &[[f32; 2]], clip: &[[f32; 2]]) -> bool {
    let sgn = if area(clip) >= 0.0 { 1.0 } else { -1.0 };
    (0..clip.len()).all(|i| { let (a, b) = (clip[i], clip[(i + 1) % clip.len()]); subj.iter().all(|&p| cross(a, b, p) * sgn >= 0.0) })
}
/// true when every point is outside one clip edge by a margin (0.01 units, far above f32 rounding at these coordinates):
/// Sutherland-Hodgman then returns nothing (points it interpolates on the way stay outside that edge too)
pub fn outside_any(subj: &[[f32; 2]], clip: &[[f32; 2]]) -> bool {
    let sgn = if area(clip) >= 0.0 { 1.0 } else { -1.0 };
    (0..clip.len()).any(|i| { let (a, b) = (clip[i], clip[(i + 1) % clip.len()]); let m = -0.01 * ((b[0] - a[0]).hypot(b[1] - a[1]));
        subj.iter().all(|&p| cross(a, b, p) * sgn < m) })
}
pub fn wsign(clip: &[[f32; 2]]) -> f32 { if area(clip) >= 0.0 { 1.0 } else { -1.0 } }
/// inside_all / outside_any / clip_convex with the winding sign precomputed (same predicates and arithmetic)
pub fn inside_all_s(subj: &[[f32; 2]], clip: &[[f32; 2]], sgn: f32) -> bool {
    let n = clip.len(); for i in 0..n { let (a, b) = (clip[i], clip[if i + 1 == n { 0 } else { i + 1 }]); for &p in subj { if !(cross(a, b, p) * sgn >= 0.0) { return false } } } true
}
pub fn outside_any_s(subj: &[[f32; 2]], clip: &[[f32; 2]], sgn: f32) -> bool {
    let n = clip.len();
    'e: for i in 0..n { let (a, b) = (clip[i], clip[if i + 1 == n { 0 } else { i + 1 }]); let m = -0.01 * ((b[0] - a[0]).hypot(b[1] - a[1]));
        for &p in subj { if !(cross(a, b, p) * sgn < m) { continue 'e } } return true }
    false
}
/// clip_convex into `out` using `tmp` as the ping-pong buffer
pub fn clip_convex_into(subj: &[[f32; 2]], clip: &[[f32; 2]], sgn: f32, out: &mut Vec<[f32; 2]>, tmp: &mut Vec<[f32; 2]>) {
    out.clear(); out.extend_from_slice(subj); let n = clip.len();
    for i in 0..n {
        if out.is_empty() { break }
        let (a, b) = (clip[i], clip[if i + 1 == n { 0 } else { i + 1 }]);
        std::mem::swap(out, tmp); out.clear(); let inp = &*tmp; let k = inp.len();
        for j in 0..k {
            let (p, q) = (inp[j], inp[if j + 1 == k { 0 } else { j + 1 }]);
            let (dp, dq) = (cross(a, b, p), cross(a, b, q)); let (ip, iq) = (dp * sgn >= 0.0, dq * sgn >= 0.0);
            if ip { out.push(p) }
            if ip != iq { let t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) }
        }
    }
}
/// Sutherland-Hodgman against a convex clip polygon (either winding).
pub fn clip_convex(subj: &[[f32; 2]], clip: &[[f32; 2]]) -> Vec<[f32; 2]> {
    let sgn = if area(clip) >= 0.0 { 1.0 } else { -1.0 };
    let mut out = subj.to_vec();
    for i in 0..clip.len() {
        if out.is_empty() { break }
        let (a, b) = (clip[i], clip[(i + 1) % clip.len()]);
        let inp = std::mem::take(&mut out);
        let inside = |p: [f32; 2]| cross(a, b, p) * sgn >= 0.0;
        for j in 0..inp.len() {
            let (p, q) = (inp[j], inp[(j + 1) % inp.len()]);
            let (ip, iq) = (inside(p), inside(q));
            if ip { out.push(p) }
            if ip != iq { let (dp, dq) = (cross(a, b, p), cross(a, b, q)); let t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) }
        }
    }
    out
}
pub const VW: usize = 4; // f32 per direct vertex
pub fn v(out: &mut Vec<f32>, p: [f32; 2], id: u32, a: f32) { out.extend_from_slice(&[p[0], p[1], f32::from_bits(id), a]) }
/// round-join / cap disc rim directions: e = 2 * unit dir (|e| = 2 flags a fixed output-space offset), 16 segments, 17 entries
/// (entry 16 is computed at angle TAU, exactly as the old CPU disc did, so the GPU-generated rims are bit-identical)
pub fn disc_dirs(out: &mut Vec<f32>) {
    const K: usize = 16;
    for k in 0..=K { let a = k as f32 * std::f32::consts::TAU / K as f32; out.extend_from_slice(&[2.0 * a.cos(), 2.0 * a.sin()]) }
}
pub const DISC_WORDS: u32 = 34;
/// fill contour as point records [x, y, anchor]: the shader draws triangle (anchor, i, i+1) per record (degenerate at the
/// contour's first and last record), which is the same triangle fan the CPU used to emit
pub fn fan_pts(out: &mut Vec<f32>, p: &[[f32; 2]]) {
    if p.len() < 3 { return }
    let an = f32::from_bits(out.len() as u32);
    for q in p { out.extend_from_slice(&[q[0], q[1], an]) }
}
/// stroke contour as segment records [ax, ay, tx, ty] (b = next record's point; t = 0 marks "no segment") plus disc centres
pub fn stroke_recs(segs: &mut Vec<f32>, discs: &mut Vec<f32>, p: &[[f32; 2]], closed: bool, cap: u8) {
    let n = p.len(); if n < 2 { if n == 1 && cap == 1 { discs.extend_from_slice(&p[0]) } return }
    let ns = if closed { n } else { n - 1 };
    for i in 0..ns {
        let (a, b) = (p[i], p[(i + 1) % n]); let (dx, dy) = (b[0] - a[0], b[1] - a[1]); let l = dx.hypot(dy);
        let t = if l < 1e-9 { [0.0, 0.0] } else { [dx / l, dy / l] };
        segs.extend_from_slice(&[a[0], a[1], t[0], t[1]]);
    }
    let e = p[ns % n]; segs.extend_from_slice(&[e[0], e[1], 0.0, 0.0]);
    for i in 0..n { let end = !closed && (i == 0 || i == n - 1); if !end || cap == 1 { discs.extend_from_slice(&p[i]) } }
}
/// Ear clipping for simple polygons (fast fan path for convex). Holes / self-intersection: M1 (stencil-then-cover).
/// stalled ear clips seen (count, area of the remainder in user units^2); ROBUST = fill the remainder (off for JRB v0/v1)
pub static mut STALL: (u32, f64) = (0, 0.0);
pub static mut ROBUST: bool = false;
pub fn fill_poly(out: &mut Vec<f32>, p: &[[f32; 2]], id: u32, a: f32) {
    let n = p.len(); if n < 3 { return }
    if unsafe { ROBUST } { for q in ear_robust(p) { v(out, q, id, a) } return }
    let s = if area(p) >= 0.0 { 1.0 } else { -1.0 };
    if (0..n).all(|i| cross(p[i], p[(i + 1) % n], p[(i + 2) % n]) * s >= -1e-9) {
        for i in 1..n - 1 { v(out, p[0], id, a); v(out, p[i], id, a); v(out, p[i + 1], id, a) } return;
    }
    let mut idx: Vec<usize> = (0..n).collect(); let mut guard = 0;
    while idx.len() > 3 && guard < n * n {
        guard += 1; let m = idx.len(); let mut cut = false;
        for k in 0..m {
            let (i0, i1, i2) = (idx[(k + m - 1) % m], idx[k], idx[(k + 1) % m]);
            if cross(p[i0], p[i1], p[i2]) * s <= 0.0 { continue }
            let ear = idx.iter().all(|&j| j == i0 || j == i1 || j == i2 || !(cross(p[i0], p[i1], p[j]) * s > 0.0 && cross(p[i1], p[i2], p[j]) * s > 0.0 && cross(p[i2], p[i0], p[j]) * s > 0.0));
            if ear { v(out, p[i0], id, a); v(out, p[i1], id, a); v(out, p[i2], id, a); idx.remove(k); cut = true; break }
        }
        if !cut { break }
    }
    if idx.len() == 3 { v(out, p[idx[0]], id, a); v(out, p[idx[1]], id, a); v(out, p[idx[2]], id, a) }
    else if idx.len() > 3 { // ear clipping stalled (collinear / duplicate / self-touching input): robust fallback, never drop area
        let rest: Vec<[f32; 2]> = idx.iter().map(|&i| p[i]).collect(); let mut t = vec![]; crate::tess::tess(&[&rest], false, &mut t);
        unsafe { STALL.0 += 1; STALL.1 += crate::tess::tri_area(&t); }
        if unsafe { ROBUST } { for q in t { v(out, q, id, a) } } }
}
/// static (room) fill as 4-word records [x, y, anchor, id]: convex polygons become one fan contour, ear-clipped polygons one
/// 3-record contour per triangle. The shader draws (anchor, i, i+1) per record, so the triangles, their order and their
/// vertex order are exactly what fill_poly emits (plus zero-area ones that rasterize nothing). Alpha is always 1 here.
pub fn fill_recs(out: &mut Vec<f32>, p: &[[f32; 2]], id: u32) {
    let n = p.len(); if n < 3 { return }
    let fid = f32::from_bits(id);
    let tri = |out: &mut Vec<f32>, q: &[[f32; 2]]| { let an = f32::from_bits(out.len() as u32); for v in q { out.extend_from_slice(&[v[0], v[1], an, fid]) } };
    if unsafe { ROBUST } { for q in ear_robust(p).chunks_exact(3) { tri(out, q) } return }
    let s = if area(p) >= 0.0 { 1.0 } else { -1.0 };
    if (0..n).all(|i| cross(p[i], p[(i + 1) % n], p[(i + 2) % n]) * s >= -1e-9) { tri(out, p); return }
    let mut idx: Vec<usize> = (0..n).collect(); let mut guard = 0;
    while idx.len() > 3 && guard < n * n {
        guard += 1; let m = idx.len(); let mut cut = false;
        for k in 0..m {
            let (i0, i1, i2) = (idx[(k + m - 1) % m], idx[k], idx[(k + 1) % m]);
            if cross(p[i0], p[i1], p[i2]) * s <= 0.0 { continue }
            let ear = idx.iter().all(|&j| j == i0 || j == i1 || j == i2 || !(cross(p[i0], p[i1], p[j]) * s > 0.0 && cross(p[i1], p[i2], p[j]) * s > 0.0 && cross(p[i2], p[i0], p[j]) * s > 0.0));
            if ear { tri(out, &[p[i0], p[i1], p[i2]]); idx.remove(k); cut = true; break }
        }
        if !cut { break }
    }
    if idx.len() == 3 { tri(out, &[p[idx[0]], p[idx[1]], p[idx[2]]]) }
    else if idx.len() > 3 { // ear clipping stalled on collinear / duplicate / self-touching input
        let rest: Vec<[f32; 2]> = idx.iter().map(|&i| p[i]).collect(); let mut t = vec![]; crate::tess::tess(&[&rest], false, &mut t);
        let ar = crate::tess::tri_area(&t);
        unsafe { STALL.0 += 1; STALL.1 += ar; }
        // JRB v0/v1 (the shipped room) keeps the old behaviour bit for bit: the rest is dropped there and counted in STALL.
        // JRB v2 scenes and the draw list get the robust fallback.
        if unsafe { ROBUST } { for q in t.chunks_exact(3) { tri(out, q) } } }
}
/// Robust ear clipping (JRB v2 and draw lists): scale-relative convexity test, ear clipping, the stalled rest through the
/// trapezoid tessellator, and a final check that the triangles cover exactly |area(p)|; if not (self-touching or
/// self-intersecting input) the whole polygon goes through the tessellator (nonzero rule). Never panics, never drops area.
pub fn ear_robust(p: &[[f32; 2]]) -> Vec<[f32; 2]> {
    let mut out: Vec<[f32; 2]> = vec![];
    let q: Vec<[f32; 2]> = p.iter().copied().filter(|v| v[0].is_finite() && v[1].is_finite()).collect();
    let n = q.len(); if n < 3 { return out }
    let (mut x0, mut y0, mut x1, mut y1) = (f64::MAX, f64::MAX, f64::MIN, f64::MIN);
    for v in &q { x0 = x0.min(v[0] as f64); y0 = y0.min(v[1] as f64); x1 = x1.max(v[0] as f64); y1 = y1.max(v[1] as f64) }
    let sc = ((x1 - x0) * (y1 - y0)).max(f64::MIN_POSITIVE);
    let cr = |a: [f32; 2], b: [f32; 2], c: [f32; 2]| (b[0] as f64 - a[0] as f64) * (c[1] as f64 - a[1] as f64) - (b[1] as f64 - a[1] as f64) * (c[0] as f64 - a[0] as f64);
    let ar: f64 = (0..n).map(|i| { let (a, b) = (q[i], q[(i + 1) % n]); a[0] as f64 * b[1] as f64 - b[0] as f64 * a[1] as f64 }).sum::<f64>() * 0.5;
    let s = if ar >= 0.0 { 1.0 } else { -1.0 };
    if (0..n).all(|i| cr(q[i], q[(i + 1) % n], q[(i + 2) % n]) * s >= -1e-12 * sc) { for i in 1..n - 1 { out.extend_from_slice(&[q[0], q[i], q[i + 1]]) } }
    else {
        let mut idx: Vec<usize> = (0..n).collect(); let mut guard = 0;
        while idx.len() > 3 && guard < n * n { guard += 1; let m = idx.len(); let mut cut = false;
            for k in 0..m { let (i0, i1, i2) = (idx[(k + m - 1) % m], idx[k], idx[(k + 1) % m]);
                if cr(q[i0], q[i1], q[i2]) * s <= 0.0 { continue }
                let ear = idx.iter().all(|&j| j == i0 || j == i1 || j == i2 || !(cr(q[i0], q[i1], q[j]) * s >= 0.0 && cr(q[i1], q[i2], q[j]) * s >= 0.0 && cr(q[i2], q[i0], q[j]) * s >= 0.0));
                if ear { out.extend_from_slice(&[q[i0], q[i1], q[i2]]); idx.remove(k); cut = true; break } }
            if !cut { break } }
        if idx.len() == 3 { out.extend_from_slice(&[q[idx[0]], q[idx[1]], q[idx[2]]]) }
        else if idx.len() > 3 { let rest: Vec<[f32; 2]> = idx.iter().map(|&i| q[i]).collect(); let mut t = vec![]; crate::tess::tess(&[&rest], false, &mut t); unsafe { STALL.0 += 1 } out.extend(t) }
    }
    let got: f64 = out.chunks_exact(3).map(|t| cr(t[0], t[1], t[2]).abs() * 0.5).sum();
    if (got - ar.abs()).abs() > 1e-6 * sc + 1e-6 * ar.abs() { out.clear(); crate::tess::tess(&[&q], false, &mut out) }
    out
}
/// fill with a rule over all subpaths (JRB v2 node kind 4): robust trapezoid tessellation as 3-record contours
pub fn fill_rule_recs(out: &mut Vec<f32>, subs: &[Vec<[f32; 2]>], evenodd: bool, id: u32) {
    let c: Vec<&[[f32; 2]]> = subs.iter().map(|s| &s[..]).collect(); let mut t = vec![]; crate::tess::tess(&c, evenodd, &mut t);
    let fid = f32::from_bits(id);
    for q in t.chunks_exact(3) { let an = f32::from_bits(out.len() as u32); for v in q { out.extend_from_slice(&[v[0], v[1], an, fid]) } }
}
pub fn quad(out: &mut Vec<f32>, x0: f32, y0: f32, x1: f32, y1: f32, id: u32, a: f32) { fill_poly(out, &[[x0, y0], [x1, y0], [x1, y1], [x0, y1]], id, a) }
pub fn rrect(cx: f32, cy: f32, hw: f32, hh: f32, r: f32, tol: f32) -> Vec<[f32; 2]> {
    let r = r.min(hw).min(hh).max(0.0);
    let n = if r <= 0.0 { 1 } else { ((std::f32::consts::FRAC_PI_2 / (2.0 * (1.0 - tol.min(r) / r).acos().max(1e-3))).ceil() as usize).clamp(2, 32) };
    let mut p = vec![];
    for (k, (sx, sy)) in [(1.0, -1.0), (1.0, 1.0), (-1.0, 1.0), (-1.0, -1.0)].iter().enumerate() {
        let (ccx, ccy) = (cx + sx * (hw - r), cy + sy * (hh - r));
        let a0 = -std::f32::consts::FRAC_PI_2 + k as f32 * std::f32::consts::FRAC_PI_2;
        for i in 0..=n { let t = a0 + std::f32::consts::FRAC_PI_2 * i as f32 / n as f32; p.push([ccx + r * t.cos(), ccy + r * t.sin()]) }
    }
    p
}
/// strip between two rrects with equal vertex counts (stroke / ring)
pub fn ring(out: &mut Vec<f32>, o: &[[f32; 2]], i: &[[f32; 2]], id: u32, a: f32) {
    let n = o.len().min(i.len());
    for k in 0..n { let j = (k + 1) % n; v(out, o[k], id, a); v(out, o[j], id, a); v(out, i[k], id, a); v(out, o[j], id, a); v(out, i[j], id, a); v(out, i[k], id, a) }
}
/// bevel band: only the top (or bottom) half of the ring between body and an offset inner outline
pub fn band_top(out: &mut Vec<f32>, o: &[[f32; 2]], i: &[[f32; 2]], cy: f32, id: u32, a: f32, top: bool) {
    if a <= 0.0 { return }
    let n = o.len().min(i.len());
    for k in 0..n { let j = (k + 1) % n; let up = o[k][1] < cy && o[j][1] < cy;
        if up == top { v(out, o[k], id, a); v(out, o[j], id, a); v(out, i[k], id, a); v(out, o[j], id, a); v(out, i[j], id, a); v(out, i[k], id, a) } }
}
