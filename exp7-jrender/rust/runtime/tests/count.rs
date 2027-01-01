use jrender::*;
#[test]
fn count() {
    let b = std::fs::read("../web/scene.jrbx").unwrap();
    for (w, h, d) in [(1280.0, 713.0, 1.0), (1280.0, 713.0, 2.0)] {
        let mut s = State::new(&b, 1.0, 1.0, d, false).unwrap(); s.resize(w, h, d); // the room is built on the first real resize, as in the page
        let mut f = 0u32; let mut st = 0u32;
        let mut add = |ls: &Vec<jrender::rig::RLayer>| for l in ls { for it in &l.items { if it.kind == 3 { st += it.count } else { f += it.count } } };
        assert!(s.coin.is_none(), "the sample scene has no coin"); add(&s.fish.as_ref().unwrap().rig.layers);
        let room_b = s.room_verts as usize / 3 * 16; // storage-driven: one 16 B static record per room triangle (3 generated verts), not 16 B per vertex
        assert!(s.room_verts > 0 && s.room_verts % 3 == 0 && room_b < s.stat.len() * 4, "room records must fit inside the static buffer");
        println!("dpr {d}: static {} B (room {} verts = {} tris = {} B of records), fill verts {} stroke verts {}", s.stat.len() * 4, s.room_verts, s.room_verts / 3, room_b, f, st);
    }
}
