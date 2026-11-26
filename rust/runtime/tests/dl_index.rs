//! Indexed DL core: a budgeted scene draws the same visible triangles as an unbudgeted one at every step, and after
//! jrd_work drains the margin it draws the same triangles wherever the core keeps nodes tessellated (the visible clip plus
//! half a screen); hit tests agree. One test fn: the ABI uses globals.
use jrender::dl::*;

fn put(b: &[u8]) { let p = jrd_alloc(b.len() as u32); unsafe { std::ptr::copy_nonoverlapping(b.as_ptr(), p, b.len()) } }
fn words(h: u32, k: u32) -> Vec<u32> { let n = jrd_len(h, k) as usize; if n == 0 { return vec![] } unsafe { std::slice::from_raw_parts(jrd_ptr(h, k) as *const u32, n / 4).to_vec() } }
fn f(v: f32) -> u32 { v.to_bits() }
fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
const GID: u32 = 7; const ROW: f32 = 66.0;
fn board(n: u32) -> Vec<u8> {
    let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[10, 0])); w.extend(op(2, &[f(0.0), f(0.0), f(900.0), f(620.0), 0xFFFFFFFF]));
    w.extend(op(0x10, &[GID, 2, f(0.0), f(0.0), f(900.0), f(620.0), f(900.0), f(24.0 + n as f32 * ROW)]));
    for i in 0..n { let y = 12.0 + i as f32 * ROW; w.extend(op(1, &[1000 + i, 1])); w.extend(op(3, &[f(16.0), f(y), f(860.0), f(56.0), f(10.0), 0xF8F6F2FF]));
        w.extend(op(6, &[f(16.0), f(y), f(860.0), f(56.0), f(10.0), f(1.0), 0xD9D4CCFF])); w.extend(op(2, &[f(470.0), f(y + 26.0), f(8.0 + (i * 13 % 200) as f32), f(6.0), 0x5B8DEFFF]));
        w.extend(op(7, &[f(16.0), f(y), f(860.0), f(56.0)])) }
    w.extend(op(0x11, &[])); bytes(&w)
}
/// triangles in draw order whose box meets their group's clip (within the scene) widened by `m` px
fn drawn(h: u32, m: f32) -> Vec<u32> {
    let v = words(h, 0); let r = words(h, 3); let g: Vec<f32> = words(h, 1).iter().map(|&x| f32::from_bits(x)).collect(); let (sw, sh) = (900.0f32, 620.0f32); let mut out = vec![];
    for p in r.chunks_exact(2) { for t in (p[0] as usize..(p[0] + p[1]) as usize).step_by(3) { let s = &v[t * 4..(t + 3) * 4]; if s.iter().all(|&x| x == 0) { continue }
        { let gi = s[3] as usize; let (ox, oy) = (g[gi * GW], g[gi * GW + 1]); let c = [g[gi * GW + 4].max(0.0) - m, g[gi * GW + 5].max(0.0) - m, g[gi * GW + 6].min(sw) + m, g[gi * GW + 7].min(sh) + m];
            let ys = [f32::from_bits(s[1]) + oy, f32::from_bits(s[5]) + oy, f32::from_bits(s[9]) + oy]; let xs = [f32::from_bits(s[0]) + ox, f32::from_bits(s[4]) + ox, f32::from_bits(s[8]) + ox];
            if xs.iter().cloned().fold(f32::MIN, f32::max) < c[0] || xs.iter().cloned().fold(f32::MAX, f32::min) > c[2] || ys.iter().cloned().fold(f32::MIN, f32::max) < c[1] || ys.iter().cloned().fold(f32::MAX, f32::min) > c[3] { continue } }
        out.extend_from_slice(s) } }
    out
}
#[test] fn budget_keeps_visible_output_and_drains_to_the_same_scene() {
    let a = jrd_create(900.0, 620.0, 2.0); let b = jrd_create(900.0, 620.0, 2.0); jrd_budget(b, 64);
    let dl = board(20_000); put(&dl); assert_eq!(jrd_load(a), 0); put(&dl); assert_eq!(jrd_load(b), 0);
    let mut pending_seen = false;
    for step in 0..120 { let dy = if step % 40 < 25 { 180.0 } else { -260.0 };
        jrd_wheel(a, 450.0, 300.0, 0.0, dy); jrd_wheel(b, 450.0, 300.0, 0.0, dy);
        pending_seen |= jrd_flags(b) & F_PENDING != 0;
        assert_eq!(drawn(a, 0.0), drawn(b, 0.0), "visible output differs at step {}", step);
        for (x, y) in [(40.0, 30.0), (450.0, 300.0), (880.0, 610.0), (500.0, 77.0)] { assert_eq!(jrd_hit(a, x, y), jrd_hit(b, x, y)) }
        if step % 7 == 0 { jrd_work(b, 0); assert_eq!(jrd_flags(b) & F_PENDING, 0); assert_eq!(drawn(a, 450.0), drawn(b, 450.0), "drained output differs at step {}", step) }
        jrd_clean(a); jrd_clean(b); jrd_events_clear(a); jrd_events_clear(b) }
    assert!(pending_seen, "a 64-vertex budget should leave margin work pending");
    // structure changes: append and remove rows near the viewport; ranks and the index keep paint order and hits
    for k in 0..30u32 { let y = jrd_scroll_y(a, GID) + 100.0 + k as f32 * 3.0; let id = 900_000 + k;
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[GID])); w.extend(op(1, &[id, 1])); w.extend(op(2, &[f(20.0), f(y), f(400.0), f(30.0), 0x112233FF])); w.extend(op(7, &[f(20.0), f(y), f(400.0), f(30.0)])); w.extend(op(0x2F, &[]));
        if k >= 5 { w.extend(op(0x20, &[id - 5])) } let p = bytes(&w); put(&p); assert_eq!(jrd_patch(a), 0); put(&p); assert_eq!(jrd_patch(b), 0);
        assert_eq!(drawn(a, 0.0), drawn(b, 0.0)); assert_eq!(jrd_hit(a, 200.0, 120.0), jrd_hit(b, 200.0, 120.0)); assert_eq!(jrd_hit(a, 200.0, y - jrd_scroll_y(a, GID) + 15.0), id) }
    jrd_work(b, 0); assert_eq!(drawn(a, 450.0), drawn(b, 450.0));
}
