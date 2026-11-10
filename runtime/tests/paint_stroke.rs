//! PAINT (11) and STROKE (10) through the wire format: load, patch, colour patches, transforms, bounds and hits.
//! One test fn: the ABI uses globals.
use jrender::dl::*;

fn put(b: &[u8]) { let p = jrd_alloc(b.len() as u32); unsafe { std::ptr::copy_nonoverlapping(b.as_ptr(), p, b.len()) } }
fn words(h: u32, k: u32) -> Vec<u32> { let n = jrd_len(h, k) as usize; if n == 0 { return vec![] } unsafe { std::slice::from_raw_parts(jrd_ptr(h, k) as *const u32, n / 4).to_vec() } }
fn f(v: f32) -> u32 { v.to_bits() }
fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
fn rgba(r: u32, g: u32, b: u32, a: u32) -> u32 { r | g << 8 | b << 16 | a << 24 }
fn ch(c: u32, i: u32) -> f32 { ((c >> (8 * i)) & 255) as f32 }
/// non-empty triangles: (3 points, 3 colours)
fn tris(h: u32) -> Vec<([[f32; 2]; 3], [u32; 3])> { let v = words(h, 0); let r = words(h, 3); let mut out = vec![];
    for p in r.chunks_exact(2) { for t in (p[0] as usize..(p[0] + p[1]) as usize).step_by(3) { let s = &v[t * 4..(t + 3) * 4]; if s.iter().all(|&x| x == 0) { continue }
        out.push(([[f32::from_bits(s[0]), f32::from_bits(s[1])], [f32::from_bits(s[4]), f32::from_bits(s[5])], [f32::from_bits(s[8]), f32::from_bits(s[9])]], [s[2], s[6], s[10]])) } }
    out }
fn area(t: &[([[f32; 2]; 3], [u32; 3])]) -> f64 { t.iter().map(|(p, _)| (((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) as f64 * 0.5).abs()).sum() }
/// colour of the mesh at a point (barycentric)
fn at(t: &[([[f32; 2]; 3], [u32; 3])], q: [f32; 2]) -> Option<[f32; 4]> { for (p, c) in t { let (a, b, d) = (p[0], p[1], p[2]);
    let den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if den.abs() < 1e-9 { continue }
    let w0 = ((b[1] - d[1]) * (q[0] - d[0]) + (d[0] - b[0]) * (q[1] - d[1])) / den; let w1 = ((d[1] - a[1]) * (q[0] - d[0]) + (a[0] - d[0]) * (q[1] - d[1])) / den; let w2 = 1.0 - w0 - w1;
    if w0 >= -1e-4 && w1 >= -1e-4 && w2 >= -1e-4 { let mut o = [0f32; 4]; for i in 0..4 { o[i as usize] = ch(c[0], i) * w0 + ch(c[1], i) * w1 + ch(c[2], i) * w2 } return Some(o) } } None }
fn paint(kind: u32, spread: u32, p: [f32; 6], stops: &[(f32, u32)]) -> Vec<u32> { let mut w = vec![kind, spread]; w.extend(p.iter().map(|&v| f(v))); w.push(stops.len() as u32); for &(o, c) in stops { w.push(f(o)); w.push(c) } op(11, &w) }
fn stroke(width: f32, join: u32, cap: u32, miter: f32, col: u32, dash: &[f32], off: f32, verbs: &[u32]) -> Vec<u32> {
    let mut w = vec![f(width), join, cap, f(miter), col, dash.len() as u32, f(off)]; w.extend(dash.iter().map(|&v| f(v))); w.extend_from_slice(verbs); op(10, &w) }
fn m(x: f32, y: f32) -> [u32; 3] { [0, f(x), f(y)] } fn l(x: f32, y: f32) -> [u32; 3] { [1, f(x), f(y)] }

#[test] fn paint_and_stroke_end_to_end() {
    let (red, blue) = (rgba(255, 0, 0, 255), rgba(0, 0, 255, 255));
    // 1 linear gradient rect: left edge red, right edge blue, middle halfway
    let h = jrd_create(400.0, 300.0, 1.0);
    let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[1, 0])); w.extend(paint(1, 0, [0.0, 0.0, 200.0, 0.0, 0.0, 0.0], &[(0.0, red), (1.0, blue)])); w.extend(op(2, &[f(0.0), f(0.0), f(200.0), f(100.0), 0xFF00FF00]));
    // 2 a stroked open polyline, width 10, butt caps, miter: two 100 x 10 quads overlap 5 x 5 at the corner and the miter adds the outer 5 x 5, so 2000
    w.extend(op(1, &[2, NF_HIT])); let mut v = vec![]; v.extend(m(220.0, 20.0)); v.extend(l(320.0, 20.0)); v.extend(l(320.0, 120.0)); w.extend(stroke(10.0, 0, 0, 10.0, red, &[], 0.0, &v)); w.extend(op(7, &[f(215.0), f(15.0), f(110.0), f(110.0)]));
    // 3 a painted stroke (radial) with round joins and caps, dashed
    w.extend(op(1, &[3, 0])); w.extend(paint(2, 0, [100.0, 220.0, 0.0, 100.0, 220.0, 60.0], &[(0.0, red), (1.0, blue)]));
    let mut v = vec![]; v.extend(m(40.0, 220.0)); v.extend(l(160.0, 220.0)); v.extend(l(100.0, 280.0)); v.push(4); w.extend(stroke(6.0, 1, 1, 10.0, 0, &[12.0, 6.0], 3.0, &v));
    put(&bytes(&w)); assert_eq!(jrd_load(h), 0);
    let all = tris(h); assert!(!all.is_empty());
    let rect: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[0] <= 200.0 && q[1] <= 100.0)).cloned().collect();
    assert!((area(&rect) - 20000.0).abs() < 0.1, "rect area {}", area(&rect));
    let c = at(&rect, [0.5, 50.0]).unwrap(); assert!(c[0] > 250.0 && c[2] < 5.0); let c = at(&rect, [100.0, 50.0]).unwrap(); assert!((c[0] - 127.5).abs() < 1.5 && (c[2] - 127.5).abs() < 1.5, "{c:?}");
    let st: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[0] >= 210.0 && q[1] <= 130.0)).cloned().collect();
    assert!((area(&st) - 2000.0).abs() < 0.1, "stroke area {}", area(&st)); assert!(st.iter().all(|(_, c)| c.iter().all(|&k| k == red)));
    let dash: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[1] >= 200.0)).cloned().collect(); assert!(area(&dash) > 100.0);
    assert!(dash.iter().any(|(_, c)| c.iter().any(|&k| k != c[0])), "radial paint varies across the dashed stroke");
    // hits use the HIT rect; bounds include the stroke width (a point on the stroke edge hits)
    assert_eq!(jrd_hit(h, 318.0, 60.0), 2);
    // 2 colour patches: COLOR on node 1 turns the gradient solid; COLORITEM on node 3 likewise
    let mut p = vec![0x5044524A, 1]; p.extend(op(0x27, &[1, blue])); p.extend(op(0x2A, &[3, 0, red])); put(&bytes(&p)); assert_eq!(jrd_patch(h), 0); jrd_clean(h);
    let all = tris(h); let rect: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[0] <= 200.0 && q[1] <= 100.0)).cloned().collect(); assert!(rect.iter().all(|(_, c)| c.iter().all(|&k| k == blue)));
    // replace with a painted rich run of text-free shapes: a REPLACE carries PAINT too; a trailing PAINT with no item is ignored
    let mut p = vec![0x5044524A, 1]; p.extend(op(0x23, &[1])); p.extend(paint(3, 1, [0.0, 100.0, 50.0, 0.0, 0.0, 0.0], &[(0.0, red), (0.5, blue), (1.0, red)])); p.extend(op(3, &[f(50.0), f(0.0), f(100.0), f(100.0), f(20.0), 0])); p.extend(paint(1, 0, [0.0; 6], &[(0.0, red)])); p.extend(op(0x2F, &[]));
    put(&bytes(&p)); assert_eq!(jrd_patch(h), 0); jrd_clean(h);
    let all = tris(h); let rr: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[0] <= 200.0 && q[1] <= 100.0)).cloned().collect();
    let want = 100.0 * 100.0 - (4.0 - std::f64::consts::PI) * 400.0; assert!((area(&rr) - want).abs() < 30.0, "rrect area {} vs {}", area(&rr), want);
    // 3 a transform scales the painted item: the gradient follows the item (it is in item space)
    let mut p = vec![0x5044524A, 1]; p.extend(op(0x24, &[1, f(2.0), 0, 0, f(2.0), f(0.0), f(0.0)])); put(&bytes(&p)); assert_eq!(jrd_patch(h), 0); jrd_clean(h);
    let all = tris(h); let big: Vec<_> = all.iter().filter(|(p, _)| p.iter().all(|q| q[0] >= 99.0 && q[0] <= 301.0 && q[1] <= 201.0)).cloned().collect(); assert!((area(&big) - 4.0 * want).abs() < 120.0, "{}", area(&big));
    // 4 malformed: a bad paint kind or a short stroke rejects the whole list
    let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[9, 0])); w.extend(paint(7, 0, [0.0; 6], &[(0.0, red)])); w.extend(op(2, &[f(0.0), f(0.0), f(1.0), f(1.0), 0])); put(&bytes(&w)); assert!(jrd_load(h) < 0);
    let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[9, 0])); w.extend(op(10, &[f(1.0), 0, 0])); put(&bytes(&w)); assert!(jrd_load(h) < 0);
    jrd_free(h);
}
