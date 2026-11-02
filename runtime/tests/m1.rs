// M1: bundle (room + coin + fish); fish chases a pointer path, turns, arrives, settles, then sleeps (frame() == 0 in reduced/no coin).
use jrender::*;
#[test]
fn fish_and_coin() {
    let b = std::fs::read("../web/scene.jrbx").unwrap();
    let (w, h) = (1280.0, 713.0);
    let mut s = State::new(&b, w, h, 1.0, false).unwrap();
    println!("static verts {} ({} KB), paints {}, layers {}, cmds {}", s.stat.len() / 8, s.stat.len() * 4 / 1024, s.paints.len() / 80, s.layers.len() / 20, s.cmds.len() / 4);
    let mut t = 0.0; let mut seen = vec![];
    let path: Vec<(f64, f32, f32)> = vec![(0.0, 1100.0, 200.0), (2500.0, 150.0, 500.0), (5000.0, 900.0, 600.0), (7500.0, 640.0, 400.0)];
    for (t1, x, y) in path { s.pointer(0, x, y); while t < t1 + 2500.0 { s.frame(t); t += 16.7;
        let st = format!("{:?}", s.fish.as_ref().unwrap().state); if seen.last() != Some(&st) { seen.push(st) } } }
    println!("tshadow {:?}", s.fish.as_ref().unwrap().dbg_shadow());
    println!("states {:?} turns {}", seen, s.fish.as_ref().unwrap().turns);
    assert!(s.fish.as_ref().unwrap().turns >= 2);
    // sleep: reduced motion -> coin rests; fish settles and stops
    s.pointer(0, 640.0, 400.0); let mut n = 0; while n < 2000 { t += 16.7; n += 1; if s.frame(t) & ANIM == 0 { break } }
    println!("with coin running frame stays animating: {}", n == 2000);
    let mut s2 = State::new(&b, w, h, 1.0, true).unwrap(); s2.pointer(0, 700.0, 300.0);
    let mut t = 0.0; let mut n = 0; while s2.frame(t) & ANIM != 0 { t += 16.7; n += 1; assert!(n < 5000) }
    println!("reduced: idle after {n} frames, next frame bits {}", s2.frame(t + 16.7));
}
