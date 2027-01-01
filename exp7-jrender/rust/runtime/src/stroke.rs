//! Stroked paths for draw-list items (DL op STROKE, 10), with canvas semantics: line width, joins (miter with a miter limit,
//! round, bevel), caps (butt, round, square), dashes with an offset. The outline is built as pieces (one quad per segment,
//! one piece per join and cap), all wound the same way, and filled with the nonzero rule, so the pieces are unioned:
//! overlaps at joins and self-crossings cover once and translucent strokes never darken where pieces meet.

pub const JOIN_MITER: u32 = 0; pub const JOIN_ROUND: u32 = 1; pub const JOIN_BEVEL: u32 = 2;
pub const CAP_BUTT: u32 = 0; pub const CAP_ROUND: u32 = 1; pub const CAP_SQUARE: u32 = 2;
/// max pieces per item (a pathological dash pattern cannot run away)
const MAX_PIECES: usize = 200_000;

#[derive(Clone, Debug)]
pub struct Style { pub width: f32, pub join: u32, pub cap: u32, pub miter: f32, pub dash: Vec<f32>, pub dash_off: f32 }

type P = [f32; 2];
#[inline] fn sub(a: P, b: P) -> P { [a[0] - b[0], a[1] - b[1]] }
#[inline] fn add(a: P, b: P) -> P { [a[0] + b[0], a[1] + b[1]] }
#[inline] fn mul(a: P, k: f32) -> P { [a[0] * k, a[1] * k] }
#[inline] fn len(a: P) -> f32 { a[0].hypot(a[1]) }
#[inline] fn cross(a: P, b: P) -> f32 { a[0] * b[1] - a[1] * b[0] }
#[inline] fn dot(a: P, b: P) -> f32 { a[0] * b[0] + a[1] * b[1] }
#[inline] fn perp(a: P) -> P { [-a[1], a[0]] }
fn area2(p: &[P]) -> f32 { let n = p.len(); (0..n).map(|i| cross(p[i], p[(i + 1) % n])).sum() }
/// every piece positive (same winding), so nonzero = union
fn push(out: &mut Vec<Vec<P>>, mut p: Vec<P>) { if out.len() >= MAX_PIECES || p.len() < 3 || p.iter().any(|q| !(q[0].is_finite() && q[1].is_finite())) { return } if area2(&p) < 0.0 { p.reverse() } out.push(p) }
fn disc(out: &mut Vec<Vec<P>>, c: P, r: f32, tol: f32) {
    let n = if r > tol { (std::f32::consts::PI / (1.0 - tol / r).clamp(-1.0, 1.0).acos()).ceil() as usize } else { 8 }.clamp(8, 256);
    push(out, (0..n).map(|i| { let a = i as f32 / n as f32 * std::f32::consts::TAU; [c[0] + r * a.cos(), c[1] + r * a.sin()] }).collect()) }

/// outline pieces for polylines (points already flattened; closed = joined back to the start)
pub fn outline(lines: &[(Vec<P>, bool)], st: &Style, tol: f32) -> Vec<Vec<P>> {
    let hw = st.width * 0.5; let mut out = vec![]; if !(hw > 0.0) || !hw.is_finite() { return out }
    let tol = if tol > 0.0 && tol.is_finite() { tol } else { 0.1 };
    let dash = dash_pattern(&st.dash);
    for (pts, closed) in lines {
        let mut p: Vec<P> = Vec::with_capacity(pts.len()); for &q in pts { if q[0].is_finite() && q[1].is_finite() && p.last().map_or(true, |&l| len(sub(q, l)) > 1e-6) { p.push(q) } }
        let closed = *closed && p.len() > 2; if closed && len(sub(p[0], *p.last().unwrap())) <= 1e-6 { p.pop(); }
        match &dash { Some(d) => for (piece, cl) in dashes(&p, closed, d, st.dash_off) { line(&piece, cl, st, hw, tol, &mut out) },
            None => line(&p, closed, st, hw, tol, &mut out) }
        if out.len() >= MAX_PIECES { break }
    }
    out
}
/// canvas setLineDash: all finite and >= 0 with a positive sum, odd lengths repeat twice; anything else = solid
fn dash_pattern(d: &[f32]) -> Option<Vec<f32>> { if d.is_empty() || d.iter().any(|v| !v.is_finite() || *v < 0.0) { return None }
    let mut v = d.to_vec(); if v.len() % 2 == 1 { v.extend_from_slice(d) } if !(v.iter().sum::<f32>() > 0.0) { return None } Some(v) }
/// split a polyline into its "on" dashes; a closed path whose first and last dashes meet at the start joins them
fn dashes(p: &[P], closed: bool, d: &[f32], off: f32) -> Vec<(Vec<P>, bool)> {
    let mut out: Vec<(Vec<P>, bool)> = vec![]; if p.is_empty() { return out }
    let total: f32 = d.iter().sum(); let mut o = if off.is_finite() { off.rem_euclid(total) } else { 0.0 };
    let mut k = 0usize; while o >= d[k] { o -= d[k]; k = (k + 1) % d.len() } let mut left = d[k] - o; let mut on = k % 2 == 0;
    let start_on = on; let n = p.len(); let segs = if closed { n } else { n - 1 };
    if segs == 0 { if on { out.push((vec![p[0]], false)) } return out }
    let mut cur: Vec<P> = if on { vec![p[0]] } else { vec![] };
    for i in 0..segs { let (a, b) = (p[i], p[(i + 1) % n]); let l = len(sub(b, a)); let mut s = 0f32;
        while l - s > left { s += left; let q = add(a, mul(sub(b, a), s / l));
            if on { cur.push(q); out.push((core::mem::take(&mut cur), false)) } else { cur = vec![q] }
            on = !on; k = (k + 1) % d.len(); left = d[k]; if out.len() >= MAX_PIECES { return out } }
        left -= l - s; if on { cur.push(b) } }
    if on && !cur.is_empty() { if closed && start_on && !out.is_empty() { let mut first = out.remove(0).0; cur.pop(); cur.append(&mut first); out.push((cur, false)) } else if closed && start_on && out.is_empty() { cur.pop(); out.push((cur, true)) } else { out.push((cur, false)) } }
    out
}
fn line(p: &[P], closed: bool, st: &Style, hw: f32, tol: f32, out: &mut Vec<Vec<P>>) {
    let n = p.len(); if n == 0 { return }
    if n == 1 { // zero-length subpath: a dot for round and square caps (as SVG draws it)
        match st.cap { CAP_ROUND => disc(out, p[0], hw, tol), CAP_SQUARE => { let c = p[0]; push(out, vec![[c[0] - hw, c[1] - hw], [c[0] + hw, c[1] - hw], [c[0] + hw, c[1] + hw], [c[0] - hw, c[1] + hw]]) } _ => {} } return }
    let segs = if closed { n } else { n - 1 };
    let dir = |i: usize| { let (a, b) = (p[i % n], p[(i + 1) % n]); let d = sub(b, a); mul(d, 1.0 / len(d)) };
    for i in 0..segs { let (a, b) = (p[i], p[(i + 1) % n]); let nm = mul(perp(dir(i)), hw); push(out, vec![add(a, nm), add(b, nm), sub(b, nm), sub(a, nm)]) }
    let joins: Vec<usize> = if closed { (0..n).collect() } else { (1..n - 1).collect() };
    for j in joins { let (d0, d1) = (dir((j + n - 1) % n), dir(j)); join(p[j], d0, d1, st, hw, tol, out) }
    if !closed { for (c, d, sgn) in [(p[0], dir(0), -1.0f32), (p[n - 1], dir(n - 2), 1.0)] { match st.cap {
        CAP_ROUND => disc(out, c, hw, tol),
        CAP_SQUARE => { let nm = mul(perp(d), hw); let e = mul(d, hw * sgn); push(out, vec![add(c, nm), add(add(c, nm), e), add(sub(c, nm), e), sub(c, nm)]) }
        _ => {} } } }
}
fn join(c: P, d0: P, d1: P, st: &Style, hw: f32, tol: f32, out: &mut Vec<Vec<P>>) {
    let cr = cross(d0, d1); let dt = dot(d0, d1); if cr.abs() < 1e-6 && dt > 0.0 { return } // straight on
    if st.join == JOIN_ROUND { disc(out, c, hw, tol); return }
    let s = if cr > 0.0 { -1.0 } else { 1.0 }; let (o0, o1) = (mul(perp(d0), hw * s), mul(perp(d1), hw * s)); // outer side of the turn
    if st.join == JOIN_MITER { let b = add(o0, o1); let bl = len(b);
        if bl > 1e-6 { let m = mul(b, 1.0 / bl); let cos_h = dot(m, mul(o0, 1.0 / hw)); // miter length / line width = 1 / cos(half the turn)
            if cos_h > 1e-6 && 1.0 / cos_h <= st.miter.max(1.0) { push(out, vec![c, add(c, o0), add(c, mul(m, hw / cos_h)), add(c, o1)]); return } } }
    push(out, vec![c, add(c, o0), add(c, o1)]) // bevel (and miters over the limit)
}

#[cfg(test)]
mod t {
    use super::*;
    use crate::tess::{tess, tri_area};
    fn fill(pieces: &[Vec<P>]) -> f64 { let r: Vec<&[P]> = pieces.iter().map(|v| &v[..]).collect(); let mut t = vec![]; tess(&r, false, &mut t); tri_area(&t).abs() }
    fn st(w: f32, join: u32, cap: u32) -> Style { Style { width: w, join, cap, miter: 10.0, dash: vec![], dash_off: 0.0 } }
    #[test] fn straight_line_caps() {
        let l = vec![(vec![[0.0, 0.0], [100.0, 0.0]], false)];
        assert!((fill(&outline(&l, &st(10.0, 0, CAP_BUTT), 0.05)) - 1000.0).abs() < 1e-2);
        assert!((fill(&outline(&l, &st(10.0, 0, CAP_SQUARE), 0.05)) - 1100.0).abs() < 1e-2);
        let r = fill(&outline(&l, &st(10.0, 0, CAP_ROUND), 0.01)); assert!((r - (1000.0 + std::f64::consts::PI * 25.0)).abs() < 0.5, "{r}"); }
    #[test] fn closed_square_miter_is_exact_and_unioned() { // 100x100 square, width 10: outer 110^2 - inner 90^2
        let l = vec![(vec![[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]], true)];
        let a = fill(&outline(&l, &st(10.0, JOIN_MITER, CAP_BUTT), 0.05)); assert!((a - (110.0f64 * 110.0 - 90.0 * 90.0)).abs() < 1e-2, "{a}");
        let b = fill(&outline(&l, &st(10.0, JOIN_BEVEL, CAP_BUTT), 0.05)); assert!((b - (a - 4.0 * 12.5)).abs() < 1e-2, "{b}"); // each corner loses a 5x5/2 triangle
        let r = fill(&outline(&l, &st(10.0, JOIN_ROUND, CAP_BUTT), 0.01)); assert!(r > b && r < a); }
    #[test] fn miter_limit_falls_back_to_bevel() { let l = vec![(vec![[0.0, 0.0], [100.0, 0.0], [0.0, 5.0]], false)];
        let mut s = st(4.0, JOIN_MITER, CAP_BUTT); let long = fill(&outline(&l, &Style { miter: 1000.0, ..s.clone() }, 0.05)); s.miter = 4.0; let short = fill(&outline(&l, &s, 0.05)); assert!(long > short + 10.0); }
    #[test] fn dashes_cover_on_lengths() { let l = vec![(vec![[0.0, 0.0], [100.0, 0.0]], false)];
        let s = Style { dash: vec![10.0, 5.0], dash_off: 0.0, ..st(2.0, 0, CAP_BUTT) }; // on 0-10,15-25,...,90-100: 7 dashes of 10
        assert!((fill(&outline(&l, &s, 0.05)) - 140.0).abs() < 1e-2);
        let s = Style { dash: vec![10.0, 5.0], dash_off: 5.0, ..st(2.0, 0, CAP_BUTT) }; // starts 5 into the first dash
        assert!((fill(&outline(&l, &s, 0.05)) - 2.0 * (5.0 + 6.0 * 10.0)).abs() < 1e-2);
        let odd = Style { dash: vec![10.0], dash_off: 0.0, ..st(2.0, 0, CAP_BUTT) }; assert!((fill(&outline(&l, &odd, 0.05)) - 2.0 * 50.0).abs() < 1e-2);
        let bad = Style { dash: vec![-1.0, 2.0], dash_off: 0.0, ..st(2.0, 0, CAP_BUTT) }; assert!((fill(&outline(&l, &bad, 0.05)) - 200.0).abs() < 1e-2); }
    #[test] fn closed_dash_wraps_through_start() { // perimeter 400, dash 30 on / 10 off: 10 dashes, the last one runs through the start corner
        let l = vec![(vec![[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]], true)];
        let s = Style { dash: vec![30.0, 10.0], dash_off: 15.0, ..st(2.0, JOIN_MITER, CAP_BUTT) }; let p = outline(&l, &s, 0.05); assert!(fill(&p) > 0.0); }
    #[test] fn self_crossing_and_dots() { let x = vec![(vec![[0.0, 0.0], [100.0, 100.0], [100.0, 0.0], [0.0, 100.0]], false)]; assert!(fill(&outline(&x, &st(6.0, JOIN_ROUND, CAP_ROUND), 0.05)) > 0.0);
        let dot = vec![(vec![[5.0, 5.0], [5.0, 5.0]], false)]; assert!((fill(&outline(&dot, &st(4.0, 0, CAP_SQUARE), 0.05)) - 16.0).abs() < 1e-3); assert_eq!(outline(&dot, &st(4.0, 0, CAP_BUTT), 0.05).len(), 0);
        assert!(outline(&x, &st(0.0, 0, 0), 0.05).is_empty()); assert!(outline(&x, &st(f32::NAN, 0, 0), 0.05).is_empty()); }
}
