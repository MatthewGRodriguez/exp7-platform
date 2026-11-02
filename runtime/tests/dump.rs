//! Writes stat/paints/dyn/layers/cmds for a few sizes so two builds can be compared byte for byte (JR_DUMP=path).
#[test] fn dump() {
    let Ok(out) = std::env::var("JR_DUMP") else { return };
    let b = std::fs::read("../web/scene.jrbx").unwrap(); let mut o: Vec<u8> = vec![];
    for (w, h, d) in [(1280.0, 713.0, 1.0), (900.0, 500.0, 2.0), (390.0, 844.0, 3.0), (2560.0, 1400.0, 1.5)] {
        let mut s = jrender::State::new(&b, 1.0, 1.0, d, false).unwrap(); s.resize(w, h, d);
        let mut t = 0.0; for i in 0..240 { t += 16.6667; if i % 60 == 0 { s.pointer(0, w * 0.3 + i as f32, h * 0.6); } s.frame(t); }
        for k in [0u32, 1, 2, 3, 5, 6] { o.extend_from_slice(s.buf_bytes(k)) }
    }
    std::fs::write(out, o).unwrap();
}
