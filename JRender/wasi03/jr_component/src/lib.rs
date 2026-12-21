#[allow(warnings)]
mod bindings;
mod layout;

use bindings::exports::jrender::runtime::drawlist;
use bindings::exports::jrender::runtime::runtime;
use jrender::host;

struct Component;

impl runtime::Guest for Component {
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

impl drawlist::Guest for Component {
    fn layout(request: String) -> Result<String,String> { layout::layout(&request) }
    fn layout_patch(before: String, after: String) -> Result<String,String> { layout::diff(&before,&after) }
    fn create(w: f32, h: f32, dpr: f32) -> u32 { jrender::dl_host::create(w, h, dpr) }
    fn free(h: u32) { jrender::dl_host::free(h) }
    fn load(h: u32, bytes: Vec<u8>) -> i32 { jrender::dl_host::load(h, &bytes) }
    fn patch(h: u32, bytes: Vec<u8>) -> i32 { jrender::dl_host::patch(h, &bytes) }
    fn resize(h: u32, w: f32, hh: f32, dpr: f32) -> u32 { jrender::dl_host::resize(h, w, hh, dpr) }
    fn compact(h: u32) -> u32 { jrender::dl_host::compact(h) }
    fn pointer(h: u32, kind: u32, x: f32, y: f32, buttons: u32) -> u32 {
        jrender::dl_host::pointer(h, kind, x, y, buttons)
    }
    fn pointer2(h: u32, kind: u32, x: f32, y: f32, buttons: u32, pid: u32, mods: u32) -> u32 {
        jrender::dl_host::pointer2(h, kind, x, y, buttons, pid, mods)
    }
    fn drag_threshold(h: u32, px: f32) { jrender::dl_host::drag_threshold(h, px) }
    fn wheel(h: u32, x: f32, y: f32, dx: f32, dy: f32) -> u32 { jrender::dl_host::wheel(h, x, y, dx, dy) }
    fn key(h: u32, down: bool, code: u32) -> u32 { jrender::dl_host::key(h, down, code) }
    fn scroll(h: u32, gid: u32, x: f32, y: f32) -> u32 { jrender::dl_host::scroll(h, gid, x, y) }
    fn scroll_x(h: u32, gid: u32) -> f32 { jrender::dl_host::scroll_x(h, gid) }
    fn scroll_y(h: u32, gid: u32) -> f32 { jrender::dl_host::scroll_y(h, gid) }
    fn scroll_at(h: u32, x: f32, y: f32) -> u32 { jrender::dl_host::scroll_at(h, x, y) }
    fn node_flags(h: u32, id: u32) -> u32 { jrender::dl_host::node_flags(h, id) }
    fn hit(h: u32, x: f32, y: f32) -> u32 { jrender::dl_host::hit(h, x, y) }
    fn scene_flags(h: u32) -> u32 { jrender::dl_host::flags(h) }
    fn clean(h: u32) { jrender::dl_host::clean(h) }
    fn events_clear(h: u32) { jrender::dl_host::events_clear(h) }
    fn buf_len(h: u32, k: u32) -> u32 { jrender::dl_host::buf_len(h, k) }
    fn buf(h: u32, k: u32) -> Vec<u8> { jrender::dl_host::buf(h, k) }
    fn font(bytes: Vec<u8>) -> i32 { jrender::dl_host::font(&bytes) }
    fn measure(font: u32, size: f32, cps: Vec<u8>) -> f32 { jrender::dl_host::measure(font, size, &cps) }
    fn fit(font: u32, size: f32, maxw: f32, ell: bool, cps: Vec<u8>) -> u32 {
        jrender::dl_host::fit(font, size, maxw, ell, &cps)
    }
    fn font_metrics(font: u32, k: u32) -> f32 { jrender::dl_host::font_metrics(font, k) }
    fn has_glyph(font: u32, cp: u32) -> bool { jrender::dl_host::has_glyph(font, cp) }
    fn glyph_cp(font: u32, i: u32) -> u32 { jrender::dl_host::glyph_cp(font, i) }
    fn wrap(font: u32, size: f32, maxw: f32, maxl: u32, ell: bool, cps: Vec<u8>) -> Vec<u8> {
        jrender::dl_host::wrap(font, size, maxw, maxl, ell, &cps)
    }
    fn advances(font: u32, size: f32, cps: Vec<u8>) -> Vec<u8> {
        jrender::dl_host::advances(font, size, &cps)
    }
    fn rich(cps: Vec<u8>) -> (u32, u32, Vec<u8>) { jrender::dl_host::rich(&cps) }
    fn mem_pages() -> u32 { jrender::dl_host::mem_pages() }
}

bindings::export!(Component with_types_in bindings);
