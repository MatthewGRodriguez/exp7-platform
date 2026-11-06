//! Minify shader.wgsl (and dl.wgsl) into OUT_DIR (comments and spacing only; tokens unchanged).
fn min(src: &str) -> String {
    let mut code = String::new();
    for l in src.lines() { let l = match l.find("//") { Some(i) => &l[..i], None => l }; code.push_str(l); code.push(' ') }
    let w = |c: char| c.is_ascii_alphanumeric() || c == '_' || c == '.';
    let mut out = String::new(); let mut pend = false;
    for c in code.chars() {
        if c.is_whitespace() { pend = true; continue }
        if pend { if let Some(p) = out.chars().last() { if (w(p) && w(c)) || (!w(p) && !w(c)) { out.push(' ') } } pend = false }
        out.push(c);
    }
    out
}
fn main() {
    println!("cargo:rerun-if-changed=src/shader.wgsl"); println!("cargo:rerun-if-changed=src/dl.wgsl");
    let od = std::env::var("OUT_DIR").unwrap(); let od = std::path::Path::new(&od);
    std::fs::write(od.join("shader.min.wgsl"), min(&std::fs::read_to_string("src/shader.wgsl").unwrap())).unwrap();
    std::fs::write(od.join("dl.min.wgsl"), min(&std::fs::read_to_string("src/dl.wgsl").unwrap())).unwrap();
}
