//! Minify shader.wgsl into OUT_DIR (comments and spacing only; tokens unchanged).
fn main() {
    println!("cargo:rerun-if-changed=src/shader.wgsl");
    let src = std::fs::read_to_string("src/shader.wgsl").unwrap();
    let mut code = String::new();
    for l in src.lines() { let l = match l.find("//") { Some(i) => &l[..i], None => l }; code.push_str(l); code.push(' ') }
    let w = |c: char| c.is_ascii_alphanumeric() || c == '_' || c == '.';
    let mut out = String::new(); let mut pend = false;
    for c in code.chars() {
        if c.is_whitespace() { pend = true; continue }
        if pend { if let Some(p) = out.chars().last() { if (w(p) && w(c)) || (!w(p) && !w(c)) { out.push(' ') } } pend = false }
        out.push(c);
    }
    std::fs::write(std::path::Path::new(&std::env::var("OUT_DIR").unwrap()).join("shader.min.wgsl"), out).unwrap();
}
