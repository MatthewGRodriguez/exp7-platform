use jrender::*;
#[test]
fn count() {
    let b = std::fs::read("../web/scene.jrbx").unwrap();
    for (w, h, d) in [(1280.0, 713.0, 1.0), (1280.0, 713.0, 2.0)] {
        let s = State::new(&b, w, h, d, false).unwrap();
        let mut f = 0u32; let mut st = 0u32;
        let mut add = |ls: &Vec<jrender::rig::RLayer>| for l in ls { for it in &l.items { if it.kind == 3 { st += it.count } else { f += it.count } } };
        add(&s.coin.as_ref().unwrap().rig.layers); add(&s.fish.as_ref().unwrap().rig.layers);
        println!("dpr {d}: static {} B (room {} verts = {} B), fill verts {} stroke verts {}", s.stat.len() * 4, s.room_verts, s.room_verts * 16, f, st);
    }
}
