use std::io::Write;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let src = std::fs::read(&a[2]).unwrap();
    let out = if a[1] == "c" { jrpack::model::encode(&src) } else { jrpack::model::decode(&src).to_vec() };
    if a[1] == "c" { let back = jrpack::model::decode(&out); assert!(back[..] == src[..], "roundtrip"); }
    std::fs::File::create(&a[3]).unwrap().write_all(&out).unwrap();
    let t = std::time::Instant::now(); let n = if a[1] == "c" { jrpack::model::decode(&out).len() } else { 0 };
    eprintln!("{} {} -> {}  (decode {:?}, {})", a[2], src.len(), out.len(), t.elapsed(), n);
}
