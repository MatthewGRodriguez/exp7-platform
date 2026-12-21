// Native smoke test: load the sample scenes, tessellate, drive the button through hover/press/release.
use jrender::*;
#[test]
fn room_and_slab() {
    for (f, w, h) in [("../samples/room.jrb", 1440.0, 802.3), ("../samples/ui_slab.jrb", 640.0, 420.0)] {
        let b = std::fs::read(f).unwrap();
        let mut s = State::new(&b, w, h, 2.0, false).unwrap();
        let tris = s.stat.len() / 12;
        let r = s.pointer(0, w * 0.5, h * 0.5) | s.pointer(1, w * 0.5, h * 0.5);
        let mut t = 0.0; let mut frames = 0; while s.frame(t) & ANIM != 0 { t += 16.7; frames += 1; }
        let up = s.pointer(2, w * 0.5, h * 0.5);
        println!("{f}: static tris {tris}, verts {} KB, paints {}, ev bits {r:#x}/{up:#x}, frames {frames}, clicks {}", s.stat.len() * 4 / 1024, s.paints.len() / 80, s.clicks);
        let mut t = 1e6; while s.frame(t) & ANIM != 0 { t += 16.7 } assert_eq!(s.frame(t + 1.0), 0); // settles, then idle = no work // settles, then idle = no work
    }
}
