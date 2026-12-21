//! Native check for the UE6 Slate test: the same jrd_* calls the plugin makes, on this machine's own target.
//! Usage: exp7_ue_native_check <view.dl> <font0.jrf> <font1.jrf> <font2.jrf> <font3.jrf> <w> <h> <dpr>
//! Fonts go in JRViews' order (jr-font, jr-font-bold, jr-font-ss3, jr-font-ss3-semibold). A step that fails exits 1 and says which.
use jrender::dl::*;
fn put(b: &[u8]) { let p = jrd_alloc(b.len() as u32); unsafe { core::ptr::copy_nonoverlapping(b.as_ptr(), p, b.len()) } }
fn main() {
    let a: Vec<String> = std::env::args().collect();
    if a.len() != 9 { eprintln!("usage: <view.dl> <font0..3.jrf> <w> <h> <dpr>"); std::process::exit(2) }
    let rd = |p: &str| std::fs::read(p).unwrap_or_else(|e| { eprintln!("read {p}: {e}"); std::process::exit(1) });
    for (i, f) in a[2..6].iter().enumerate() { put(&rd(f)); let id = jrd_font(); if id != i as i32 { eprintln!("font {f}: id {id}, wanted {i}"); std::process::exit(1) } }
    let (w, h, dpr): (f32, f32, f32) = (a[6].parse().unwrap(), a[7].parse().unwrap(), a[8].parse().unwrap());
    let sc = jrd_create(w, h, dpr); if sc == 0 { eprintln!("jrd_create failed"); std::process::exit(1) }
    put(&rd(&a[1])); let r = jrd_load(sc); if r < 0 { eprintln!("jrd_load: {r}"); std::process::exit(1) }
    let flags = jrd_compact(sc);
    let n = |k| jrd_len(sc, k);
    let ranges = unsafe { core::slice::from_raw_parts(jrd_ptr(sc, 3) as *const u32, n(3) as usize / 4) };
    let drawn: u32 = ranges.chunks(2).map(|c| c[1]).sum();
    println!("{{\"load\":{r},\"flags\":{flags},\"vertex_bytes\":{},\"group_bytes\":{},\"ranges\":{},\"drawn_vertices\":{drawn},\"uniform\":{:?}}}",
        n(0), n(1), ranges.len() / 2, unsafe { core::slice::from_raw_parts(jrd_ptr(sc, 2) as *const f32, 8) });
    if let Ok(d) = std::env::var("EXP7_DUMP") { for k in 0..4 { std::fs::write(format!("{d}/buf{k}.bin"), unsafe { core::slice::from_raw_parts(jrd_ptr(sc, k), n(k) as usize) }).unwrap() } }
}
