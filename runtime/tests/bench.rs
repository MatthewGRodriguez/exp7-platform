use std::time::Instant;
#[test] fn bench() {
    let b = std::fs::read("../web/scene.jrbx").unwrap();
    let t0 = Instant::now(); let mut s = jrender::State::new(&b, 1.0, 1.0, 1.0, false).unwrap(); let a = t0.elapsed(); s.resize(1280.0, 713.0, 1.0); let init = t0.elapsed(); println!("new {:?}", a);
    s.pointer(0, 900.0, 300.0);
    let t1 = Instant::now(); let mut t = 0.0; for i in 0..6000 { t += 16.6667; if i % 300 == 0 { s.pointer(0, 200.0 + (i % 900) as f32, 200.0 + (i % 400) as f32); } s.frame(t); }
    let fr = t1.elapsed();
    println!("init {:?}  frame avg {:?}", init, fr / 6000);
}
