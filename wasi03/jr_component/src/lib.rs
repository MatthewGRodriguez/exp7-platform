#[allow(warnings)]
mod bindings;

use bindings::exports::jrender::runtime::runtime::Guest;
use jrender::host;

struct Component;

impl Guest for Component {
    fn load(jrb: Vec<u8>, w: f32, h: f32, dpr: f32, reduced: bool) -> i32 {
        host::load_bytes(&jrb, w, h, dpr, reduced)
    }
    fn resize(w: f32, h: f32, dpr: f32) -> u32 { host::resize(w, h, dpr) }
    fn frame(t_ms: f64) -> u32 { host::frame(t_ms) }
    fn reduced(on: bool) -> u32 { host::reduced(on) }
    fn pointer(kind: u32, x: f32, y: f32) -> u32 { host::pointer(kind, x, y) }
    fn visible(on: bool) -> u32 { host::visible(on) }
    fn seek(ms: f64) -> u32 { host::seek(ms) }
    fn aspect() -> f32 { host::aspect() }
    fn clicks() -> u32 { host::clicks() }
    fn buf_len(k: u32) -> u32 { host::len(k) }
    fn buf(k: u32) -> Vec<u8> { host::buf_copy(k) }
}

bindings::export!(Component with_types_in bindings);
