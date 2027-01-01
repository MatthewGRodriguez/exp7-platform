// Replay a JRender draw-list trace through the jrd_* ABI and write a per-op digest of everything the host can see.
// Built twice (against the baseline runtime and the new one); the two digest files are compared line by line.
// usage: replay <trace.bin> <font0> <font1> <digest-out> [--budget N] [--drain] [--reps R]
use jrender::dl::*;
use std::collections::HashMap;
use std::time::Instant;

fn fnv(b: &[u8]) -> u64 { let mut h: u64 = 0xcbf29ce484222325; for &x in b { h ^= x as u64; h = h.wrapping_mul(0x100000001b3) } h }
fn put(b: &[u8]) { let p = jrd_alloc(b.len() as u32); unsafe { std::ptr::copy_nonoverlapping(b.as_ptr(), p, b.len()) } }
fn buf(h: u32, k: u32) -> Vec<u8> { let n = jrd_len(h, k) as usize; let p = jrd_ptr(h, k); if n == 0 || p.is_null() { return vec![] } unsafe { std::slice::from_raw_parts(p, n).to_vec() } }
fn u32s(b: &[u8]) -> Vec<u32> { b.chunks_exact(4).map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]])).collect() }
/// what is drawn: triangles of the draw ranges in order, all-zero (padding) triangles dropped
fn canon(h: u32) -> (u64, usize) {
    let v = u32s(&buf(h, 0)); let r = u32s(&buf(h, 3)); let mut out: Vec<u8> = vec![]; let mut tris = 0;
    for p in r.chunks_exact(2) { let (a, n) = (p[0] as usize, p[1] as usize);
        for t in (a..a + n).step_by(3) { if t + 3 > a + n { break } let s = &v[t * 4..(t + 3) * 4]; if s.iter().all(|&x| x == 0) { continue } tris += 1; for x in s { out.extend_from_slice(&x.to_le_bytes()) } } }
    (fnv(&out), tris)
}
/// what is on screen: triangles (in draw order) whose box meets their group's clip and the scene rect
fn canon_vis(h: u32) -> (u64, usize) {
    let v = u32s(&buf(h, 0)); let r = u32s(&buf(h, 3)); let g: Vec<f32> = u32s(&buf(h, 1)).iter().map(|&x| f32::from_bits(x)).collect();
    let u: Vec<f32> = u32s(&buf(h, 2)).iter().map(|&x| f32::from_bits(x)).collect(); if u.len() < 8 { return (0, 0) } let (sw, sh) = (u[5], u[6]);
    let mut out: Vec<u8> = vec![]; let mut tris = 0;
    for p in r.chunks_exact(2) { let (a, n) = (p[0] as usize, p[1] as usize);
        for t in (a..a + n).step_by(3) { if t + 3 > a + n { break } let s = &v[t * 4..(t + 3) * 4]; if s.iter().all(|&x| x == 0) { continue }
            let gi = s[3] as usize; if gi * 8 + 8 > g.len() { continue } let (ox, oy, c) = (g[gi * 8], g[gi * 8 + 1], [g[gi * 8 + 4], g[gi * 8 + 5], g[gi * 8 + 6], g[gi * 8 + 7]]);
            let xs = [f32::from_bits(s[0]) + ox, f32::from_bits(s[4]) + ox, f32::from_bits(s[8]) + ox]; let ys = [f32::from_bits(s[1]) + oy, f32::from_bits(s[5]) + oy, f32::from_bits(s[9]) + oy];
            let bx = [xs.iter().cloned().fold(f32::MAX, f32::min), ys.iter().cloned().fold(f32::MAX, f32::min), xs.iter().cloned().fold(f32::MIN, f32::max), ys.iter().cloned().fold(f32::MIN, f32::max)];
            let k = [c[0].max(0.0), c[1].max(0.0), c[2].min(sw), c[3].min(sh)];
            if bx[2] < k[0] || bx[0] > k[2] || bx[3] < k[1] || bx[1] > k[3] || k[2] <= k[0] || k[3] <= k[1] { continue }
            tris += 1; for x in s { out.extend_from_slice(&x.to_le_bytes()) } } }
    (fnv(&out), tris)
}
struct Rec { op: u8, h: u32, nums: Vec<f64>, by: Vec<u8> }
fn read_trace(b: &[u8]) -> Vec<Rec> {
    let mut i = 0; let mut out = vec![]; let u32_ = |b: &[u8], i: usize| u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]);
    while i < b.len() { let op = b[i]; let h = u32_(b, i + 1); let nn = u32_(b, i + 5) as usize; i += 9; let mut nums = vec![];
        for _ in 0..nn { nums.push(f64::from_le_bytes(b[i..i + 8].try_into().unwrap())); i += 8 }
        let nb = u32_(b, i) as usize; i += 4; let by = b[i..i + nb].to_vec(); i += nb; out.push(Rec { op, h, nums, by }) }
    out
}
const NAMES: [&str; 14] = ["?", "create", "load", "patch", "resize", "pointer", "wheel", "scroll", "hit", "compact", "free", "thr", "key", "mark"];

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let tr = read_trace(&std::fs::read(&a[1]).unwrap());
    let budget: Option<u32> = a.iter().position(|x| x == "--budget").map(|i| a[i + 1].parse().unwrap());
    let drain = a.iter().any(|x| x == "--drain"); let _ = drain;
    let reps: usize = a.iter().position(|x| x == "--reps").map(|i| a[i + 1].parse().unwrap()).unwrap_or(1);
    let quiet = a.iter().any(|x| x == "--quiet"); let newhost = a.iter().any(|x| x == "--newhost");
    put(&std::fs::read(&a[2]).unwrap()); assert_eq!(jrd_font(), 0); put(&std::fs::read(&a[3]).unwrap()); assert_eq!(jrd_font(), 1);
    let mut time: HashMap<&str, (f64, usize)> = HashMap::new(); let mut lines: Vec<String> = vec![];
    let mut upload_total: u64 = 0; let mut full_uploads = 0usize;
    for rep in 0..reps {
        let mut map: HashMap<u32, u32> = HashMap::new(); let mut vb: HashMap<u32, usize> = HashMap::new();
        for (k, r) in tr.iter().enumerate() {
            let t0 = Instant::now(); let mut ret: i64 = 0; let h = *map.get(&r.h).unwrap_or(&0);
            match r.op {
                1 => { let nh = jrd_create(r.nums[0] as f32, r.nums[1] as f32, r.nums[2] as f32); map.insert(r.h, nh); vb.remove(&nh); ret = nh as i64; #[cfg(feature = "budget")] if let Some(b) = budget { jrd_budget(nh, b) } let _ = budget; }
                2 => { put(&r.by); ret = jrd_load(h) as i64 }
                3 => { put(&r.by); ret = jrd_patch(h) as i64 }
                4 => { ret = jrd_resize(h, r.nums[0] as f32, r.nums[1] as f32, r.nums[2] as f32) as i64 }
                5 => { ret = jrd_pointer2(h, r.nums[0] as u32, r.nums[1] as f32, r.nums[2] as f32, r.nums[3] as u32, r.nums[4] as u32, r.nums[5] as u32) as i64 }
                6 => { ret = jrd_wheel(h, r.nums[0] as f32, r.nums[1] as f32, r.nums[2] as f32, r.nums[3] as f32) as i64 }
                7 => { ret = jrd_scroll(h, r.nums[0] as u32, r.nums[1] as f32, r.nums[2] as f32) as i64 }
                8 => { ret = jrd_hit(h, r.nums[0] as f32, r.nums[1] as f32) as i64 }
                9 => { ret = jrd_compact(h) as i64 }
                10 => { jrd_free(h); map.remove(&r.h); vb.remove(&h); continue }
                11 => { jrd_drag_threshold(h, r.nums[0] as f32) }
                12 => { ret = jrd_key(h, r.nums[0] as u32, r.nums[1] as u32) as i64 }
                13 => { if rep == 0 { lines.push(format!("mark {}", String::from_utf8_lossy(&r.by))) } continue }
                _ => panic!("op {}", r.op),
            }
            let dt = t0.elapsed().as_secs_f64() * 1e3; let e = time.entry(NAMES[r.op as usize]).or_insert((0.0, 0)); e.0 += dt; e.1 += 1;
            if r.op == 8 && rep == 0 { lines.push(format!("{} hit {}", k, ret)); continue }
            if r.op == 8 { continue }
            // a budgeting host does one budgeted work call per frame while margin work is pending (--drain: all of it, to compare)
            #[cfg(feature = "budget")] { if jrd_flags(h) & 256 != 0 { let t1 = Instant::now(); jrd_work(h, if drain { 0 } else { budget.unwrap_or(0) }); let e = time.entry("work").or_insert((0.0, 0)); e.0 += t1.elapsed().as_secs_f64() * 1e3; e.1 += 1; } }
            // what the host's renderer would read and upload at the next draw, then clean
            let fl = jrd_flags(h); let vlen = jrd_len(h, 0) as usize; let cur = *vb.get(&h).unwrap_or(&0); let mut up = 0usize;
            let grow_copy = newhost && cur > 0 && cur < vlen && fl & F_REALLOC == 0; // new host: GPU copy on growth, then dirty ranges
            if grow_copy { vb.insert(h, ((vlen.max(16) as f64 * 1.25 / 256.0).ceil() as usize * 256).max(256)); let d = u32s(&buf(h, 4)); for p in d.chunks_exact(2) { up += p[1] as usize * 16 } }
            else if cur == 0 || cur < vlen || fl & F_REALLOC != 0 { if cur < vlen || cur == 0 { vb.insert(h, ((vlen.max(16) as f64 * 1.25 / 256.0).ceil() as usize * 256).max(256)); } up += vlen; full_uploads += 1 }
            else if fl & F_VERTS != 0 { let d = u32s(&buf(h, 4)); for p in d.chunks_exact(2) { up += p[1] as usize * 16 } }
            if fl & F_GROUPS != 0 { up += jrd_len(h, 1) as usize }
            upload_total += up as u64;
            if rep == 0 && !quiet {
                let ev = buf(h, 5); let (ch, tris) = canon(h); let (cv, tv) = canon_vis(h);
                lines.push(format!("{} {} ret={} fl={} v={:x} r={:x} d={:x} g={:x} u={:x} ev={:x} canon={:x}/{} vis={:x}/{} up={}", k, NAMES[r.op as usize], ret, fl, fnv(&buf(h, 0)), fnv(&buf(h, 3)), fnv(&buf(h, 4)), fnv(&buf(h, 1)), fnv(&buf(h, 2)), fnv(&ev), ch, tris, cv, tv, up));
            }
            jrd_events_clear(h); jrd_clean(h);
        }
    }
    if !quiet { std::fs::write(&a[4], lines.join("\n") + "\n").unwrap(); }
    let mut ks: Vec<_> = time.into_iter().collect(); ks.sort_by(|x, y| y.1 .0.partial_cmp(&x.1 .0).unwrap());
    let tot: f64 = ks.iter().map(|x| x.1 .0).sum();
    println!("total {:.1} ms over {} reps; upload {:.1} MB, full uploads {}", tot, reps, upload_total as f64 / 1e6, full_uploads);
    for (k, (t, n)) in ks { println!("  {:8} {:9.2} ms  n={:6}  {:8.4} ms/op", k, t, n, t / n as f64) }
}
