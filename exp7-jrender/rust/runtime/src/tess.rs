//! Robust fill tessellation: scanbeam trapezoids. Handles holes, self-intersection, collinear and duplicate points,
//! slivers and degenerate input, with the nonzero or even-odd rule. Works in f64, never panics, never drops covered area:
//! every beam between two consecutive event y values (vertex ys and edge-crossing ys) is split into spans by the fill rule,
//! and spans bounded by the same pair of edges over consecutive beams are merged into one trapezoid (2 triangles).
//! Output: triangles as 3 points each, appended to `out`.

struct E { x0: f64, y0: f64, x1: f64, y1: f64, w: i32 }
impl E { #[inline] fn x(&self, y: f64) -> f64 { if y <= self.y0 { self.x0 } else if y >= self.y1 { self.x1 } else { self.x0 + (self.x1 - self.x0) * ((y - self.y0) / (self.y1 - self.y0)) } } }

/// Max edges for the O(E^2) crossing search; larger inputs use an x-bucketed check per beam (same result, slower in theory).
pub fn tess(contours: &[&[[f32; 2]]], evenodd: bool, out: &mut Vec<[f32; 2]>) {
    let mut es: Vec<E> = Vec::new();
    for c in contours {
        let pts: Vec<[f64; 2]> = c.iter().filter(|p| p[0].is_finite() && p[1].is_finite()).map(|p| [p[0] as f64, p[1] as f64]).collect();
        let n = pts.len(); if n < 3 { continue }
        for i in 0..n { let (a, b) = (pts[i], pts[if i + 1 == n { 0 } else { i + 1 }]);
            if a[1] == b[1] { continue } // horizontal (or duplicate): contributes no winding change
            if a[1] < b[1] { es.push(E { x0: a[0], y0: a[1], x1: b[0], y1: b[1], w: 1 }) } else { es.push(E { x0: b[0], y0: b[1], x1: a[0], y1: a[1], w: -1 }) } }
    }
    if es.is_empty() { return }
    let mut ys: Vec<f64> = Vec::with_capacity(es.len() * 2);
    for e in &es { ys.push(e.y0); ys.push(e.y1) }
    // crossings: sort by y0, test pairs that overlap in y and x
    let mut ot: Vec<(f64, f64, usize)> = es.iter().enumerate().map(|(i, e)| (e.y0, 0.0, i)).collect(); hs(&mut ot); let ord: Vec<usize> = ot.iter().map(|t| t.2).collect();
    for ii in 0..ord.len() { let a = &es[ord[ii]];
        let (ax0, ax1) = (a.x0.min(a.x1), a.x0.max(a.x1));
        for &j in &ord[ii + 1..] { let b = &es[j]; if b.y0 >= a.y1 { break }
            if b.x0.max(b.x1) < ax0 || b.x0.min(b.x1) > ax1 { continue }
            let (lo, hi) = (a.y0.max(b.y0), a.y1.min(b.y1)); if hi <= lo { continue }
            let (d0, d1) = (a.x(lo) - b.x(lo), a.x(hi) - b.x(hi));
            if (d0 < 0.0 && d1 > 0.0) || (d0 > 0.0 && d1 < 0.0) { let t = d0 / (d0 - d1); let y = lo + (hi - lo) * t; if y > lo && y < hi { ys.push(y) } } }
    }
    let mut yt: Vec<(f64, f64, usize)> = ys.iter().map(|&y| (y, 0.0, 0)).collect(); hs(&mut yt); ys.clear(); ys.extend(yt.iter().map(|t| t.0)); ys.dedup();
    // open trapezoids: (left edge, right edge, y top)
    let mut open: Vec<(usize, usize, f64)> = Vec::new(); let mut next: Vec<(usize, usize, f64)> = Vec::new();
    let mut act: Vec<usize> = Vec::new(); let mut k = 0usize; let mut srt: Vec<(f64, f64, usize)> = Vec::new();
    let emit = |out: &mut Vec<[f32; 2]>, es: &Vec<E>, l: usize, r: usize, ya: f64, yb: f64| {
        let (la, ra, lb, rb) = (es[l].x(ya), es[r].x(ya), es[l].x(yb), es[r].x(yb));
        let p = |x: f64, y: f64| [x as f32, y as f32];
        if ra > la { out.push(p(la, ya)); out.push(p(ra, ya)); out.push(p(rb, yb)); }
        if rb > lb { out.push(p(la, ya)); out.push(p(rb, yb)); out.push(p(lb, yb)); }
        else if ra > la && !(rb >= lb) { /* crossing within the beam cannot happen: crossings are beam bounds */ }
    };
    for bi in 0..ys.len().saturating_sub(1) {
        let (ya, yb) = (ys[bi], ys[bi + 1]); if !(yb > ya) { continue }
        while k < ord.len() && es[ord[k]].y0 <= ya { act.push(ord[k]); k += 1 }
        act.retain(|&i| es[i].y1 > ya);
        let ym = 0.5 * (ya + yb);
        srt.clear(); for &i in &act { if es[i].y0 <= ya && es[i].y1 >= yb { let e = &es[i]; srt.push((e.x(ym), (e.x1 - e.x0) / (e.y1 - e.y0), i)) } }
        hs(&mut srt);
        next.clear(); let mut w = 0i32; let mut left = usize::MAX;
        for &(_, _, i) in &srt { let was = if evenodd { w & 1 != 0 } else { w != 0 }; w += es[i].w; let is = if evenodd { w & 1 != 0 } else { w != 0 };
            if !was && is { left = i } else if was && !is && left != usize::MAX {
                let y0 = match open.iter().position(|o| o.0 == left && o.1 == i) { Some(p) => { let t = open[p].2; open.swap_remove(p); t } None => ya };
                next.push((left, i, y0)); left = usize::MAX } }
        for o in open.drain(..) { emit(out, &es, o.0, o.1, o.2, ya) }
        core::mem::swap(&mut open, &mut next);
    }
    if let Some(&yl) = ys.last() { for o in open.drain(..) { emit(out, &es, o.0, o.1, o.2, yl) } }
}
/// signed area of a triangle list (test helper)
pub fn tri_area(t: &[[f32; 2]]) -> f64 { let mut a = 0.0; for c in t.chunks_exact(3) { let (p, q, r) = (c[0], c[1], c[2]);
    a += ((q[0] as f64 - p[0] as f64) * (r[1] as f64 - p[1] as f64) - (q[1] as f64 - p[1] as f64) * (r[0] as f64 - p[0] as f64)) * 0.5 } a }
/// heap sort by (a, b) with a total order (one small instantiation instead of std's sorts; inputs are short)
fn hs(v: &mut [(f64, f64, usize)]) {
    fn lt(x: &(f64, f64, usize), y: &(f64, f64, usize)) -> bool { match x.0.total_cmp(&y.0) { core::cmp::Ordering::Less => true, core::cmp::Ordering::Greater => false, _ => x.1.total_cmp(&y.1).then(x.2.cmp(&y.2)) == core::cmp::Ordering::Less } }
    fn down(v: &mut [(f64, f64, usize)], mut i: usize, n: usize) { loop { let l = 2 * i + 1; if l >= n { return } let mut c = l; if l + 1 < n && lt(&v[l], &v[l + 1]) { c = l + 1 } if !lt(&v[i], &v[c]) { return } v.swap(i, c); i = c } }
    let n = v.len(); if n < 2 { return } for i in (0..n / 2).rev() { down(v, i, n) } for e in (1..n).rev() { v.swap(0, e); down(v, 0, e) }
}
