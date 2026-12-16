//! Draw-list scenes (DL v1): UI content as nodes with ids (rects, rounded rects, borders, paths with a fill rule, vector text),
//! clip/scroll groups, hit regions, an event queue, incremental patches and several scenes per instance. Binary formats and
//! the ABI are in ../../format/JRB.md ("DL v1") and API.md. Nothing here panics on bad input: parse errors reject the whole
//! list or patch before anything is applied.
use crate::geom::{flatten_into, rrect};
use crate::jrb::Sub;
use crate::tess::tess;
use crate::paint::Paint;
use crate::stroke::{outline, Style};
use std::collections::{BTreeMap, BTreeSet};

pub const SHADER_DL: &str = include_str!(concat!(env!("OUT_DIR"), "/dl.min.wgsl"));
// dirty / return bits
pub const F_VERTS: u32 = 1; pub const F_GROUPS: u32 = 2; pub const F_UNI: u32 = 4; pub const F_RANGES: u32 = 8; pub const F_REALLOC: u32 = 16;
pub const F_EVENTS: u32 = 32; pub const F_CURSOR: u32 = 64; pub const F_CURSOR_PTR: u32 = 128;
/// jrd_flags only: off-screen-margin nodes still wait for tessellation (budget on); jrd_work continues them
pub const F_PENDING: u32 = 256;
// event kinds
pub const EV_ENTER: u32 = 1; pub const EV_LEAVE: u32 = 2; pub const EV_DOWN: u32 = 3; pub const EV_UP: u32 = 4; pub const EV_CLICK: u32 = 5;
pub const EV_SCROLL: u32 = 6; pub const EV_WHEEL: u32 = 7; pub const EV_KEYDOWN: u32 = 8; pub const EV_KEYUP: u32 = 9; pub const EV_MOVE: u32 = 10; pub const EV_CANCEL: u32 = 11;
pub const EV_DRAGSTART: u32 = 12; pub const EV_DRAG: u32 = 13; pub const EV_DRAGEND: u32 = 14;
/// event record: 12 u32 words (kind, id, x, y, buttons, a, b, code, vx, vy, pointer id, modifiers)
pub const EVW: usize = 12;
const NONE: u32 = u32::MAX;

// ---------------- font (JRF v1) ----------------
pub struct Glyph { pub cp: u32, pub adv: f32, subs: Vec<Sub> }
pub struct Font { pub upm: f32, pub asc: f32, pub desc: f32, pub glyphs: Vec<Glyph>, cache: BTreeMap<(u32, i32), Vec<[f32; 2]>> }
struct Rd<'a> { b: &'a [u8], i: usize }
impl<'a> Rd<'a> {
    fn u8(&mut self) -> Option<u8> { let v = *self.b.get(self.i)?; self.i += 1; Some(v) }
    fn u16(&mut self) -> Option<u16> { Some(self.u8()? as u16 | (self.u8()? as u16) << 8) }
    fn uv(&mut self) -> Option<u64> { let mut v = 0u64; let mut sh = 0; loop { let b = self.u8()?; v |= ((b & 0x7f) as u64) << sh; if b & 0x80 == 0 { return Some(v) } sh += 7; if sh > 63 { return None } } }
    fn sv(&mut self) -> Option<i64> { let u = self.uv()?; Some((u >> 1) as i64 ^ -((u & 1) as i64)) }
}
impl Font {
    /// "JRF\0", u8 version 1, u8 0, u16 upm, i16 ascender, i16 descender, u16 Q, uv n glyphs; glyph: uv codepoint delta, uv advance*Q,
    /// uv nsub, sub: uv nverbs, verbs 2 bits LSB first (0 line, 1 quad, 2 cubic), points sv dx dy (Q units, y up, chain restarts per glyph)
    pub fn parse(b: &[u8]) -> Option<Font> {
        if b.len() < 14 || &b[0..4] != b"JRF\0" || b[4] != 1 { return None }
        let mut r = Rd { b, i: 6 }; let upm = r.u16()? as f32; let asc = r.u16()? as i16 as f32; let desc = r.u16()? as i16 as f32; let q = r.u16()?.max(1) as f32;
        let n = r.uv()? as usize; if n > 200_000 { return None } let mut glyphs = Vec::with_capacity(n); let mut cp = 0u32;
        for _ in 0..n {
            cp = cp.checked_add(r.uv()? as u32)?; let adv = r.uv()? as f32 / q; let ns = r.uv()? as usize; let mut subs = Vec::with_capacity(ns.min(64));
            let (mut px, mut py) = (0i64, 0i64);
            for _ in 0..ns {
                let nv = r.uv()? as usize; if nv > 100_000 { return None } let mut verbs = Vec::with_capacity(nv); let mut pk = 0u8;
                for k in 0..nv { if k % 4 == 0 { pk = r.u8()? } let v = (pk >> (2 * (k % 4))) & 3; if v == 3 { return None } verbs.push(v) }
                let npts = 1 + verbs.iter().map(|v| *v as usize + 1).sum::<usize>(); let mut pts = Vec::with_capacity(npts);
                for _ in 0..npts { px += r.sv()?; py += r.sv()?; pts.push([px as f32 / q, py as f32 / q]) }
                subs.push(Sub { start: pts[0], verbs, pts: pts[1..].to_vec(), closed: true });
            }
            glyphs.push(Glyph { cp, adv, subs });
        }
        // notdef: a hollow box (0.6 em advance), appended with cp u32::MAX so the codepoint order stays sorted
        if glyphs.last().map(|g| g.cp == u32::MAX).unwrap_or(false) { return None }
        let u = upm.max(1.0); let (x0, x1, y0, y1, t) = (0.08 * u, 0.52 * u, 0.0, 0.7 * u, 0.06 * u);
        let bx = |a: [f32; 2], b: [f32; 2], c: [f32; 2], d: [f32; 2]| Sub { start: a, verbs: vec![0, 0, 0], pts: vec![b, c, d], closed: true };
        let nd = vec![bx([x0, y0], [x1, y0], [x1, y1], [x0, y1]), bx([x0 + t, y0 + t], [x0 + t, y1 - t], [x1 - t, y1 - t], [x1 - t, y0 + t])];
        glyphs.push(Glyph { cp: u32::MAX, adv: 0.6 * u, subs: nd });
        Some(Font { upm: u, asc, desc, glyphs, cache: BTreeMap::new() })
    }
    pub fn find(&self, cp: u32) -> Option<usize> { self.glyphs.binary_search_by(|g| g.cp.cmp(&cp)).ok() }
    /// glyph used for cp: control characters (< 32, also DEL) have none (zero advance, no ink); a codepoint the font lacks uses notdef
    fn gi(&self, cp: u32) -> Option<usize> { if cp < 32 || cp == 127 { return None } Some(self.find(cp).unwrap_or(self.glyphs.len() - 1)) }
    /// true if the font has a real glyph for cp (space included, notdef and control characters excluded)
    pub fn has(&self, cp: u32) -> bool { cp >= 32 && cp != 127 && cp != u32::MAX && self.find(cp).is_some() }
    pub fn adv(&self, cp: u32) -> f32 { match self.gi(cp) { Some(i) => self.glyphs[i].adv, None => 0.0 } }
    /// greedy word wrap: lines as (start, end, ellipsis) ranges of cps (end excludes trailing spaces). Newline (10) is a hard
    /// break; lines break after the last space that fits, an overlong word breaks by character (at least one per line).
    /// maxw <= 0: no width limit. maxl > 0 limits the line count; with ell the last line is cut to fit "..." when text remains.
    pub fn wrap(&self, cps: &[u32], size: f32, maxw: f32, maxl: u32, ell: bool) -> Vec<(u32, u32, bool)> {
        let k = size / self.upm; let maxw = if maxw > 0.0 { maxw } else { f32::INFINITY }; let n = cps.len(); let mut out = vec![]; let mut s = 0usize;
        loop {
            let (mut i, mut w, mut brk) = (s, 0.0f32, usize::MAX); let (mut end, mut next, mut hard) = (n, n, false);
            while i < n { let c = cps[i]; if c == 10 { end = i; next = i + 1; hard = true; break }
                let a = self.adv(c) * k; if c == 32 { brk = i }
                if w + a > maxw && c != 32 && i > s { if brk != usize::MAX && brk > s { end = brk; next = brk + 1 } else { end = i; next = i } break }
                w += a; i += 1 }
            if !hard { while next < n && cps[next] == 32 { next += 1 } }
            while end > s && cps[end - 1] == 32 { end -= 1 }
            let more = next < n || (hard && next == n);
            if maxl > 0 && out.len() as u32 + 1 == maxl && more {
                if ell { let e = self.ellipsis(); let ew = self.width(&e, size); let mut stop = s; while stop < n && cps[stop] != 10 { stop += 1 }
                    let mut w = ew; let mut m = s; while m < stop { let a = self.adv(cps[m]) * k; if w + a > maxw { break } w += a; m += 1 }
                    while m > s && cps[m - 1] == 32 { m -= 1 } out.push((s as u32, m as u32, true)) } else { out.push((s as u32, end as u32, false)) }
                return out }
            out.push((s as u32, end as u32, false));
            if next >= n { if hard { out.push((n as u32, n as u32, false)) } return out }
            s = next;
        }
    }
    pub fn width(&self, cps: &[u32], size: f32) -> f32 { let mut w = 0.0; for &c in cps { w += self.adv(c) } w * size / self.upm }
    /// (top, baseline) of n wrapped lines from y = 0, with rich_layout's metrics for one plain run: ascent = max(asc, 0.8 em),
    /// descent = -min(desc, 0), line height h = max(lh, ascent + descent) where lh <= 0 (or not finite) means 1.25 x size,
    /// baseline = top + half the leading + ascent, next top = top + h. Same f32 operations in the same order as rich_layout.
    pub fn wrap_lines(&self, n: usize, size: f32, lh: f32) -> Vec<(f32, f32)> {
        let k = size / self.upm; let lhv = if lh > 0.0 && lh.is_finite() { lh } else { size * 1.25 };
        let asc = 0.0f32.max(self.asc.max(self.upm * 0.8) * k + 0.0); let desc = 0.0f32.max(-self.desc.min(0.0) * k + 0.0);
        let h = 0.0f32.max(lhv).max(asc + desc); let mut top = 0.0f32; let mut out = Vec::with_capacity(n);
        for _ in 0..n { let base = top + (h - asc - desc) * 0.5 + asc; out.push((top, base)); top += h } out
    }
    /// triangles of glyph i in font units (y up), flattened at tolerance 2^bucket font units (nonzero rule, holes included)
    fn tris(&mut self, i: usize, bucket: i32) -> &Vec<[f32; 2]> { self.tris_x(i, bucket, false) }
    /// bold = synthetic embolden: every flattened contour is offset by EMB em along its outward normal (outer contours grow,
    /// holes shrink, mitred corners clamped), then tessellated as usual, so edges stay as sharp as the regular outlines
    fn tris_x(&mut self, i: usize, bucket: i32, bold: bool) -> &Vec<[f32; 2]> {
        let key = (i as u32 | if bold { 1 << 31 } else { 0 }, bucket);
        if !self.cache.contains_key(&key) {
            let tol = (bucket as f32).exp2(); let mut cs: Vec<Vec<[f32; 2]>> = vec![]; let mut buf = vec![];
            for s in &self.glyphs[i].subs { flatten_into(s, &crate::jrb::IDM, tol, &mut buf); cs.push(buf.clone()) }
            if bold { embolden(&mut cs, EMB * self.upm) }
            let c: Vec<&[[f32; 2]]> = cs.iter().map(|v| &v[..]).collect(); let mut t = vec![]; tess(&c, false, &mut t);
            if self.cache.len() > 4096 { self.cache.clear() } // bound memory: glyph sets x zoom buckets
            self.cache.insert(key, t);
        }
        &self.cache[&key]
    }
    /// how many chars of cps fit in maxw (with the ellipsis width reserved when ell > 0)
    pub fn fit(&self, cps: &[u32], size: f32, maxw: f32, ell: f32) -> usize {
        let k = size / self.upm; if self.width(cps, size) <= maxw { return cps.len() }
        let mut w = ell; for (i, &c) in cps.iter().enumerate() { w += self.adv(c) * k; if w > maxw { return i } } cps.len()
    }
    pub fn ellipsis(&self) -> Vec<u32> { if self.find(0x2026).is_some() { vec![0x2026] } else { vec![46, 46, 46] } }
}
pub static mut FONTS: Vec<Option<Font>> = Vec::new();
/// synthetic bold strength per side (em); the advance grows by 2 x EMB em so measure and draw agree
pub const EMB: f32 = 0.022;
fn embolden(cs: &mut Vec<Vec<[f32; 2]>>, d: f32) {
    let area = |c: &Vec<[f32; 2]>| { let mut a = 0.0; for i in 0..c.len() { let p = c[i]; let q = c[(i + 1) % c.len()]; a += p[0] * q[1] - q[0] * p[1] } a * 0.5 };
    let Some(big) = cs.iter().map(|c| area(c)).fold(None, |m: Option<f32>, a| Some(match m { Some(b) if b.abs() >= a.abs() => b, _ => a })) else { return };
    let sg = if big >= 0.0 { 1.0 } else { -1.0 };
    for c in cs.iter_mut() { let n = c.len(); if n < 3 { continue } let src = c.clone();
        let nrm = |a: [f32; 2], b: [f32; 2]| { let (dx, dy) = (b[0] - a[0], b[1] - a[1]); let l = (dx * dx + dy * dy).sqrt(); if l > 0.0 { [sg * dy / l, -sg * dx / l] } else { [0.0, 0.0] } };
        for i in 0..n { let a = src[(i + n - 1) % n]; let p = src[i]; let b = src[(i + 1) % n]; let n1 = nrm(a, p); let n2 = nrm(p, b);
            let dt = (1.0 + n1[0] * n2[0] + n1[1] * n2[1]).max(0.3); c[i] = [p[0] + (n1[0] + n2[0]) * d / dt, p[1] + (n1[1] + n2[1]) * d / dt] } }
}
// ---------------- rich text (mixed-style runs, item op 9) ----------------
pub const RS_BOLD: u32 = 1; pub const RS_ITALIC: u32 = 2; pub const RS_UNDER: u32 = 4; pub const RS_STRIKE: u32 = 8; pub const RS_CHIP: u32 = 16;
#[derive(Clone)] pub struct Run { pub font: u32, pub size: f32, pub col: u32, pub style: u32, pub bg: u32, pub pad: f32, pub rad: f32, pub hit: u32, pub cps: Vec<u32> }
#[derive(Clone)] pub struct Rich { pub x: f32, pub y: f32, pub maxw: f32, pub align: u32, pub flags: u32, pub lh: f32, pub maxl: u32, pub runs: Vec<Run> }
/// one laid-out piece of a run on one line: run index, codepoint range in the run, x of the box start, box width (padding
/// included), text start x, and whether it carries the trailing ellipsis
pub struct Frag { pub run: u32, pub a: u32, pub b: u32, pub line: u32, pub x: f32, pub w: f32, pub tx: f32, pub ell: bool }
pub struct RLine { pub top: f32, pub base: f32, pub h: f32, pub w: f32, pub asc: f32, pub desc: f32 }
fn rfont(r: &Run) -> Option<&'static Font> { unsafe { match FONTS.get(r.font as usize) { Some(Some(f)) => Some(&*(f as *const Font)), _ => None } } }
fn radv(r: &Run, fo: &Font, cp: u32) -> f32 { let k = r.size / fo.upm; let a = fo.adv(cp); if a == 0.0 { 0.0 } else { (a + if r.style & RS_BOLD != 0 { 2.0 * EMB * fo.upm } else { 0.0 }) * k } }
/// greedy wrap across runs (same rules as TEXTBOX: spaces are break points, newline is a hard break, overlong words break
/// by character, trailing spaces trimmed, ellipsis in the style of the last kept character when maxl cuts text), then per
/// line baseline alignment: line height = max over its runs of size x lh (lh 0 = 1.25), at least ascent + descent;
/// the baseline sits at top + half leading + max ascent. Chips add their padding left of a run's first and right of its last char.
pub fn rich_layout(t: &Rich) -> (Vec<RLine>, Vec<Frag>) {
    let mut g: Vec<(u32, u32, u32)> = vec![]; // (run, index in run, cp)
    for (ri, r) in t.runs.iter().enumerate() { if rfont(r).is_none() || !(r.size > 0.0) { continue } for (i, &c) in r.cps.iter().enumerate() { g.push((ri as u32, i as u32, c)) } }
    let n = g.len(); let maxw = if t.maxw > 0.0 { t.maxw } else { f32::INFINITY };
    let pads = |j: usize| -> (f32, f32) { let (ri, i, _) = g[j]; let r = &t.runs[ri as usize]; if r.style & RS_CHIP == 0 { return (0.0, 0.0) } (if i == 0 { r.pad } else { 0.0 }, if i as usize + 1 == r.cps.len() { r.pad } else { 0.0 }) };
    let adv = |j: usize| -> f32 { let (ri, _, c) = g[j]; let r = &t.runs[ri as usize]; let fo = rfont(r).unwrap(); let (l, rr) = pads(j); radv(r, fo, c) + l + rr };
    let mut lines: Vec<(usize, usize, bool)> = vec![]; let mut s = 0usize;
    if n > 0 { loop {
        let (mut i, mut w, mut brk) = (s, 0.0f32, usize::MAX); let (mut end, mut next, mut hard) = (n, n, false);
        while i < n { let c = g[i].2; if c == 10 { end = i; next = i + 1; hard = true; break }
            let a = adv(i); if c == 32 { brk = i }
            if w + a > maxw && c != 32 && i > s { if brk != usize::MAX && brk > s { end = brk; next = brk + 1 } else { end = i; next = i } break }
            w += a; i += 1 }
        if !hard { while next < n && g[next].2 == 32 { next += 1 } }
        while end > s && g[end - 1].2 == 32 { end -= 1 }
        let more = next < n || (hard && next == n);
        if t.maxl > 0 && lines.len() as u32 + 1 == t.maxl && more {
            if t.flags & 1 != 0 { let mut stop = s; while stop < n && g[stop].2 != 10 { stop += 1 }
                let ew = |j: usize| { let r = &t.runs[g[j].0 as usize]; let fo = rfont(r).unwrap(); fo.ellipsis().iter().map(|&c| radv(r, fo, c)).sum::<f32>() };
                let mut w = 0.0; let mut m = s; while m < stop { let a = adv(m); if w + a + ew(m) > maxw { break } w += a; m += 1 }
                while m > s && g[m - 1].2 == 32 { m -= 1 } lines.push((s, m, true)) } else { lines.push((s, end, false)) }
            break }
        lines.push((s, end, false));
        if next >= n { if hard { lines.push((n, n, false)) } break }
        s = next;
    } }
    if lines.is_empty() { lines.push((0, 0, false)) }
    let lhm = if t.lh > 0.0 { t.lh } else { 1.25 }; let mut out_l = vec![]; let mut out_f = vec![]; let mut top = t.y;
    for (li, &(a, b, ell)) in lines.iter().enumerate() {
        // runs present on this line (an empty line uses the run of the next character, else the last run)
        let pick = if a < n { g[a].0 } else if n > 0 { g[n - 1].0 } else { 0 };
        let (mut asc, mut desc, mut h) = (0.0f32, 0.0f32, 0.0f32);
        let mut met = |ri: u32| { if let Some(r) = t.runs.get(ri as usize) { if let Some(fo) = rfont(r) { let k = r.size / fo.upm; let p = if r.style & RS_CHIP != 0 { r.pad } else { 0.0 };
            asc = asc.max(fo.asc.max(fo.upm * 0.8) * k + p); desc = desc.max(-fo.desc.min(0.0) * k + p); h = h.max(r.size * lhm) } } };
        if a == b { met(pick) } else { for j in a..b { met(g[j].0) } }
        h = h.max(asc + desc); let base = top + (h - asc - desc) * 0.5 + asc;
        // frags: contiguous pieces of one run
        let mut x = 0.0; let mut j = a; let f0 = out_f.len();
        while j < b { let ri = g[j].0; let st = j; let mut w = 0.0; while j < b && g[j].0 == ri { w += adv(j); j += 1 }
            let (lp, _) = pads(st); out_f.push(Frag { run: ri, a: g[st].1, b: g[j - 1].1 + 1, line: li as u32, x, w, tx: x + lp, ell: false }); x += w }
        if ell { let ri = if b > a { g[b - 1].0 } else { pick }; if let Some(r) = t.runs.get(ri as usize) { if let Some(fo) = rfont(r) { let ew: f32 = fo.ellipsis().iter().map(|&c| radv(r, fo, c)).sum();
            out_f.push(Frag { run: ri, a: 0, b: 0, line: li as u32, x, w: ew, tx: x, ell: true }); x += ew } } }
        let dx = if t.maxw > 0.0 { match t.align { 1 => (t.maxw - x) * 0.5, 2 => t.maxw - x, _ => 0.0 } } else { 0.0 };
        for fr in &mut out_f[f0..] { fr.x += t.x + dx; fr.tx += t.x + dx }
        out_l.push(RLine { top, base, h, w: x, asc, desc }); top += h;
    }
    (out_l, out_f)
}
/// box of a frag (chip box when the run is a chip): x, y, w, h
fn frag_box(t: &Rich, l: &RLine, fr: &Frag) -> [f32; 4] { let r = &t.runs[fr.run as usize]; let Some(fo) = rfont(r) else { return [0.0; 4] }; let k = r.size / fo.upm;
    let p = if r.style & RS_CHIP != 0 { r.pad } else { 0.0 }; let a = fo.asc.max(fo.upm * 0.8) * k; let d = -fo.desc.min(0.0) * k; [fr.x, l.base - a - p, fr.w, a + d + 2.0 * p] }
/// per-run hit regions: (hit id, rect) for every frag of a run with a hit id
pub fn rich_hits(t: &Rich) -> Vec<(u32, [f32; 4])> { let (ls, fs) = rich_layout(t); fs.iter().filter(|f| t.runs[f.run as usize].hit != NONE && t.runs[f.run as usize].hit != 0).map(|f| (t.runs[f.run as usize].hit, frag_box(t, &ls[f.line as usize], f))).collect() }

// ---------------- scene ----------------
#[derive(Clone)]
pub enum Item {
    Rect([f32; 4], u32), RRect([f32; 5], u32), Border([f32; 6], u32),
    Path { eo: bool, col: u32, subs: Vec<Sub> },
    /// stroked path (subpaths keep `closed` from Z); filled nonzero from its outline pieces
    Stroke { st: Style, col: u32, subs: Vec<Sub> },
    /// a gradient paint over any other item (PAINT op before it)
    Painted(Box<Paint>, Box<Item>),
    Text { x: f32, y: f32, size: f32, col: u32, font: u32, maxw: f32, align: u32, flags: u32, lh: f32, maxl: u32, cps: Vec<u32> },
    Rich(Rich),
    /// a tile paint (TILE op before its items): `items` drawn nx x ny times, copy (i, j) moved by (i dx, j dy), row by row,
    /// each copy's items in order. It counts as one item (COLORITEM index, item vertex ranges).
    Tiled { nx: u32, ny: u32, d: [f32; 2], items: Vec<Item> },
}
#[derive(Clone)]
pub struct Node { pub id: u32, pub group: u32, pub flags: u32, pub xf: [f32; 6], pub items: Vec<Item>, pub hit: Option<[f32; 4]>,
    pub start: u32, pub len: u32, pub cap: u32, pub bb: [f32; 4], pub lazy: bool, pub ix: Vec<u32>, pub sh: Vec<(u32, [f32; 4])>, pub be: u32 }
#[derive(Clone, Copy, PartialEq)] pub enum Ch { N(u32), G(u32) }
#[derive(Clone)]
pub struct Group { pub id: u32, pub parent: u32, pub flags: u32, pub rect: [f32; 4], pub content: [f32; 2], pub scroll: [f32; 2], pub kids: Vec<Ch>,
    off: [f32; 2], clip: [f32; 4],
    /// group transform set by the host (jrd_group_xform): 2x2 linear part [a, b, c, d] (x' = a x + c y, y' = b x + d y) applied
    /// about `lo` (group content px) before the group's offset; identity by default. `m` is the composed linear part (parents
    /// first) that groups_update writes to the group table; `off` is then the full translation.
    pub lm: [f32; 4], pub lo: [f32; 2], m: [f32; 4],
    /// group opacity set by the host (jrd_group_alpha / jrd_group_pose / patch GPOSE), 0..1, 1 by default; `a` is the product
    /// with the parents' opacity that groups_update writes to the group table as 1 - a (word 2), so a default table is unchanged
    pub la: f32, a: f32,
    /// own translation set by jrd_group_pose / patch GPOSE (parent content px, after the matrix about the origin); 0 by default
    pub lt: [f32; 2],
    /// own projective transform set by jrd_group_matrix: a row-major 3x3 H on the group's content px (x' = (h0 x + h1 y + h2) /
    /// (h6 x + h7 y + h8)), used instead of lm / lo / lt while set; None by default (and after any jrd_group_xform / pose / GPOSE)
    pub lp: Option<[f32; 9]>,
    /// composed content px -> scene px map (row-major 3x3, parents first) and whether it is projective (bottom row not 0 0 1)
    w: [f32; 9], pj: bool,
    /// exact clip: set when the parent's map is not axis-preserving (rotation, shear or projective), so the group rect placed in
    /// scene px is not an axis-aligned rect. Then `clip` is only its (outward snapped) bounds, and the exact test maps a scene
    /// point through `ki` (the parent map's inverse) and checks it against `cr` (the rect in parent content px).
    ex: bool, ki: [f32; 9], cr: [f32; 4],
    /// the exact clips this group's pixels must pass: `first` is the nearest group (itself or an ancestor) with an exact clip,
    /// as index + 1 (0: none); `link` is the next one up from its parent
    first: u32, link: u32 }
pub const NF_HIT: u32 = 1; pub const NF_HIDDEN: u32 = 2; pub const NF_MOVE: u32 = 4; pub const NF_XF: u32 = 8; pub const NF_DRAG: u32 = 16;
pub const GF_SX: u32 = 1; pub const GF_SY: u32 = 2;

pub struct DlScene {
    pub nodes: Vec<Option<Node>>, pub groups: Vec<Option<Group>>, nid: BTreeMap<u32, u32>, gid: BTreeMap<u32, u32>,
    pub verts: Vec<[u32; 4]>, free: Vec<(u32, u32)>, pub dirty: Vec<[u32; 2]>, pub gtab: Vec<f32>, pub uni: [f32; 8], pub ranges: Vec<u32>,
    pub events: Vec<u32>, pub flags: u32, pub w: f32, pub h: f32, pub dpr: f32, order: Vec<u32>,
    hover: u32, press: u32, focus: u32, down: Option<[f32; 2]>, last: [f32; 2], drag: u32, dragging: bool, buttons: u32, cursor: bool,
    pdrag: bool, pid: u32, mods: u32, vp: [f32; 2], pub thr: f32,
    // index (none of it is visible to the host): free slots, paint rank, tessellated / empty nodes, y buckets
    nfree: BTreeSet<u32>, gfree: BTreeSet<u32>, rank: Vec<u64>, resident: BTreeSet<u32>, zeros: BTreeSet<u32>,
    idx: BTreeMap<(u32, i32), Vec<u32>>, wide: BTreeMap<u32, Vec<u32>>, always: BTreeSet<u32>, reg: Vec<Reg>, rstale: bool,
    /// vertices a sweep may tessellate for off-screen-margin nodes (0 = no limit); whether some were left for later
    pub budget: u32, pub pending: bool,
    /// 1.8.192 stored levels of detail: a mesh scene (load_mesh) holds vertices made ahead of time and no nodes; this is its
    /// group table as stored (root at identity). groups_update composes the root's transform into it; nothing is tessellated.
    pub mesh: Option<Vec<f32>>,
}
/// where a node sits in the spatial index: y buckets [b0, b1] of its group, the group's wide list, or the always list (hidden)
#[derive(Clone, Copy, PartialEq)] enum Reg { No, B(u32, i32, i32), Wide(u32), Always }
/// bucket height in content px, and the widest span (in buckets) kept in buckets
const BK: f32 = 512.0; const BMAX: i32 = 64;
/// spacing of fresh paint ranks (room for inserts between neighbours)
const RGAP: u32 = 20;
fn bk(v: f32) -> i32 { (v / BK).floor().max(-1e9).min(1e9) as i32 }
/// bumped when a font is added: text bounds measured before then are measured again by compact()
pub static mut FEPOCH: u32 = 1;
fn f(v: f32) -> u32 { v.to_bits() }
fn xf(m: &[f32; 6], p: [f32; 2]) -> [f32; 2] { [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]] }
const IDM: [f32; 6] = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];
/// identity 2x2 (group transforms): [a, b, c, d] with x' = a x + c y, y' = b x + d y
pub const I4: [f32; 4] = [1.0, 0.0, 0.0, 1.0];
/// 2x2 times vector; the identity returns v untouched, so identity groups keep exactly the pre-transform arithmetic
fn mv(m: &[f32; 4], v: [f32; 2]) -> [f32; 2] { if *m == I4 { v } else { [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]] } }
/// a then b applied first: a * b
fn mm(a: &[f32; 4], b: &[f32; 4]) -> [f32; 4] { if *a == I4 { return *b } if *b == I4 { return *a } let c0 = mv(a, [b[0], b[1]]); let c1 = mv(a, [b[2], b[3]]); [c0[0], c0[1], c1[0], c1[1]] }
/// inverse of a 2x2, None when singular or not finite
fn minv(m: &[f32; 4]) -> Option<[f32; 4]> { if *m == I4 { return Some(I4) } let d = m[0] * m[3] - m[1] * m[2]; if !(d != 0.0 && d.is_finite()) { return None }
    let r = [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d]; if r.iter().all(|v| v.is_finite()) { Some(r) } else { None } }
/// largest singular value of a 2x2 (how much it can stretch a length)
pub fn smax(m: &[f32; 4]) -> f32 { if *m == I4 { return 1.0 } let t = m.iter().map(|v| v * v).sum::<f32>(); let d = m[0] * m[3] - m[1] * m[2];
    ((t + (t * t - 4.0 * d * d).max(0.0).sqrt()) * 0.5).sqrt() }
/// rotation or shear: the image of an axis-aligned rect is not an axis-aligned rect
fn skewed(m: &[f32; 4]) -> bool { m[1] != 0.0 || m[2] != 0.0 }
/// identity 3x3 (row-major)
/// words per group record in the group table (128 bytes)
pub const GW: usize = 32;
pub const I9: [f32; 9] = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
/// the affine 3x3 of a 2x2 [a, b, c, d] and a translation
fn aff(m: &[f32; 4], t: [f32; 2]) -> [f32; 9] { [m[0], m[2], t[0], m[1], m[3], t[1], 0.0, 0.0, 1.0] }
/// a * b (3x3, row-major: b applied first)
fn m3(a: &[f32; 9], b: &[f32; 9]) -> [f32; 9] { let mut r = [0.0f32; 9];
    for i in 0..3 { for j in 0..3 { r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] } } r }
/// inverse of a 3x3, None when singular or not finite
pub fn inv3(m: &[f32; 9]) -> Option<[f32; 9]> {
    let c = [m[4] * m[8] - m[5] * m[7], m[5] * m[6] - m[3] * m[8], m[3] * m[7] - m[4] * m[6]];
    let d = m[0] * c[0] + m[1] * c[1] + m[2] * c[2]; if !(d != 0.0 && d.is_finite()) { return None }
    let r = [c[0] / d, (m[2] * m[7] - m[1] * m[8]) / d, (m[1] * m[5] - m[2] * m[4]) / d,
             c[1] / d, (m[0] * m[8] - m[2] * m[6]) / d, (m[2] * m[3] - m[0] * m[5]) / d,
             c[2] / d, (m[1] * m[6] - m[0] * m[7]) / d, (m[0] * m[4] - m[1] * m[3]) / d];
    if r.iter().all(|v| v.is_finite()) { Some(r) } else { None } }
/// a point through a 3x3: None when it lands on or behind the w = 0 plane (not drawn)
fn proj(m: &[f32; 9], p: [f32; 2]) -> Option<[f32; 2]> { let z = m[6] * p[0] + m[7] * p[1] + m[8]; if !(z > 0.0) { return None }
    let q = [(m[0] * p[0] + m[1] * p[1] + m[2]) / z, (m[3] * p[0] + m[4] * p[1] + m[5]) / z]; if q[0].is_finite() && q[1].is_finite() { Some(q) } else { None } }
/// is a 3x3 affine (bottom row exactly 0 0 1)?
fn is_aff(m: &[f32; 9]) -> bool { m[6] == 0.0 && m[7] == 0.0 && m[8] == 1.0 }
/// group content px -> scene px (a projective group: NaN for a point behind the camera plane)
fn g_scene(g: &Group, p: [f32; 2]) -> [f32; 2] { if g.pj { return proj(&g.w, p).unwrap_or([f32::NAN, f32::NAN]) } let q = mv(&g.m, p); [q[0] + g.off[0], q[1] + g.off[1]] }
/// scene px -> group content px (None while the group's matrix is singular, or for a projective group where the point is not
/// drawn: the inverse's w must be positive, which is the forward map's w being positive at the content point)
fn g_content(g: &Group, p: [f32; 2]) -> Option<[f32; 2]> { if g.pj { let i = inv3(&g.w)?; return proj(&i, p) } let i = minv(&g.m)?; Some(mv(&i, [p[0] - g.off[0], p[1] - g.off[1]])) }
/// scene bounds of a content rect [x0, y0, x1, y1] in group g (a projective group with a corner behind the camera: unbounded)
fn g_box(g: &Group, b: [f32; 4]) -> [f32; 4] {
    if g.m == I4 && !g.pj { return [b[0] + g.off[0], b[1] + g.off[1], b[2] + g.off[0], b[3] + g.off[1]] }
    let mut r = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
    for p in [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]] { let q = g_scene(g, p); if !(q[0].is_finite() && q[1].is_finite()) { return [-1e30, -1e30, 1e30, 1e30] } r = [r[0].min(q[0]), r[1].min(q[1]), r[2].max(q[0]), r[3].max(q[1])] } r
}

/// content-space bounds of a node from its items (no tessellation): used for hit testing and for lazy tessellation
fn est(n: &Node) -> [f32; 4] {
    let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
    let mut add = |x0: f32, y0: f32, x1: f32, y1: f32| { for p in [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] { let q = xf(&n.xf, p); if q[0].is_finite() && q[1].is_finite() { bb = [bb[0].min(q[0]), bb[1].min(q[1]), bb[2].max(q[0]), bb[3].max(q[1])] } } };
    for it in &n.items { match it {
        Item::Rect(r, _) => add(r[0], r[1], r[0] + r[2], r[1] + r[3]), Item::RRect(r, _) => add(r[0], r[1], r[0] + r[2], r[1] + r[3]), Item::Border(r, _) => add(r[0], r[1], r[0] + r[2], r[1] + r[3]),
        Item::Path { subs, .. } => for s in subs { let (mut x0, mut y0, mut x1, mut y1) = (s.start[0], s.start[1], s.start[0], s.start[1]); for p in &s.pts { x0 = x0.min(p[0]); y0 = y0.min(p[1]); x1 = x1.max(p[0]); y1 = y1.max(p[1]) } add(x0, y0, x1, y1) },
        Item::Stroke { st, subs, .. } => { let hw = st.width.max(0.0) * 0.5; let k: f32 = if st.join == crate::stroke::JOIN_MITER { st.miter.max(1.0) } else { 1.0 }; let pad = hw * k.max(std::f32::consts::SQRT_2);
            for s in subs { let (mut x0, mut y0, mut x1, mut y1) = (s.start[0], s.start[1], s.start[0], s.start[1]); for p in &s.pts { x0 = x0.min(p[0]); y0 = y0.min(p[1]); x1 = x1.max(p[0]); y1 = y1.max(p[1]) } add(x0 - pad, y0 - pad, x1 + pad, y1 + pad) } }
        Item::Painted(_, inner) => { let b = est(&solo(IDM, n.group, (**inner).clone())); if b[2] > b[0] || b[3] > b[1] { add(b[0], b[1], b[2], b[3]) } }
        Item::Tiled { nx, ny, d, items } => { let mut t = solo(IDM, n.group, Item::Rect([0.0; 4], 0)); t.items = items.clone(); let b = est(&t);
            if b[2] > b[0] || b[3] > b[1] { let (ex, ey) = ((*nx - 1) as f32 * d[0], (*ny - 1) as f32 * d[1]); add(b[0] + ex.min(0.0), b[1] + ey.min(0.0), b[2] + ex.max(0.0), b[3] + ey.max(0.0)) } }
        Item::Text { x, y, size, font, maxw, align, flags, lh, maxl, cps, .. } => unsafe { let Some(Some(fo)) = FONTS.get(*font as usize) else { continue }; let k = size / fo.upm;
            if flags & 2 != 0 { let nl = fo.wrap(cps, *size, *maxw, *maxl, flags & 1 != 0).len() as f32; let lh = line_h(fo, *size, *lh);
                let w = if *maxw > 0.0 { *maxw } else { fo.width(cps, *size) }; add(*x, y - fo.asc.max(fo.upm * 0.8) * k, x + w, y + (nl - 1.0).max(0.0) * lh - fo.desc.min(0.0) * k); continue }
            let mut w = fo.width(cps, *size); if *maxw > 0.0 && flags & 1 != 0 { w = w.min(*maxw) } let x0 = *x + match align { 1 => (maxw - w) * 0.5, 2 => maxw - w, _ => 0.0 };
            add(x0, y - fo.asc.max(fo.upm * 0.8) * k, x0 + w, y - fo.desc.min(0.0) * k) },
        Item::Rich(t) => { let (ls, fs) = rich_layout(t); let hh: f32 = ls.iter().map(|l| l.h).sum(); let w = if t.maxw > 0.0 { t.maxw } else { ls.iter().map(|l| l.w).fold(0.0, f32::max) };
            add(t.x, t.y, t.x + w, t.y + hh); for fr in &fs { let b = frag_box(t, &ls[fr.line as usize], fr); add(b[0], b[1], b[0] + b[2], b[1] + b[3]) } }
    } }
    if let Some(r) = n.hit { add(r[0], r[1], r[0] + r[2], r[1] + r[3]) }
    if bb[0] > bb[2] { [0.0; 4] } else { bb }
}
/// bounds and per-run hit regions of a node (call after items or the transform change)
/// a one-item node (paint and bounds helpers)
fn solo(xf: [f32; 6], group: u32, it: Item) -> Node { Node { id: 0, group, flags: 0, xf, items: vec![it], hit: None, start: 0, len: 0, cap: 0, bb: [0.0; 4], lazy: false, ix: vec![], sh: vec![], be: 0 } }
/// set an item's colour (Color / ColorItem patches); a painted item becomes its solid inner item
fn set_col(it: &mut Item, c: u32) { if let Item::Painted(_, inner) = it { let mut x = core::mem::replace(&mut **inner, Item::Rect([0.0; 4], 0)); set_col(&mut x, c); *it = x; return }
    match it { Item::Rect(_, k) | Item::RRect(_, k) | Item::Border(_, k) => *k = c, Item::Path { col, .. } | Item::Stroke { col, .. } | Item::Text { col, .. } => *col = c, Item::Rich(t) => for r in &mut t.runs { r.col = c }, Item::Tiled { items, .. } => for x in items { set_col(x, c) }, Item::Painted(..) => {} } }
fn bound(n: &mut Node) { n.bb = est(n); n.sh.clear(); for it in &n.items { if let Item::Rich(t) = it { let h = rich_hits(t); n.sh.extend(h) } } }
/// line height: explicit, else 1.25 x size
pub fn line_h(_fo: &Font, size: f32, lh: f32) -> f32 { if lh > 0.0 { lh } else { size * 1.25 } }
/// tessellate one node into `out` (vertex records); returns the end offset (relative to the node start) of each item's vertices
/// gs: stretch of the node's group transform at this time (>= 1, see DlScene::gscale); tolerance shrinks with it
fn emit(n: &Node, dpr: f32, gs: f32, out: &mut Vec<[u32; 4]>) -> Vec<u32> {
    let base = out.len(); let mut ix = Vec::with_capacity(n.items.len());
    let m = &n.xf; let s = (m[0] * m[3] - m[1] * m[2]).abs().sqrt().max(1e-6); let tol = 0.2 / (dpr.max(0.01) * s * gs); let g = n.group;
    let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
    let mut put = |out: &mut Vec<[u32; 4]>, p: [f32; 2], c: u32| { let q = xf(m, p); if !(q[0].is_finite() && q[1].is_finite()) { out.push([0, 0, 0, g]); return }
        bb = [bb[0].min(q[0]), bb[1].min(q[1]), bb[2].max(q[0]), bb[3].max(q[1])]; out.push([f(q[0]), f(q[1]), c, g]) };
    let mut tri = vec![];
    if n.flags & NF_HIDDEN != 0 { return vec![0; n.items.len()] }
    for it in &n.items { match it {
        Item::Rect(r, c) => { let (x0, y0, x1, y1) = (r[0], r[1], r[0] + r[2], r[1] + r[3]); if !(r[2] > 0.0 && r[3] > 0.0) { ix.push((out.len() - base) as u32); continue }
            for p in [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] { put(out, p, *c) } }
        Item::RRect(r, c) => { if !(r[2] > 0.0 && r[3] > 0.0) { ix.push((out.len() - base) as u32); continue } let p = rrect(r[0] + r[2] * 0.5, r[1] + r[3] * 0.5, r[2] * 0.5, r[3] * 0.5, r[4].max(0.0), tol);
            for i in 1..p.len().saturating_sub(1) { put(out, p[0], *c); put(out, p[i], *c); put(out, p[i + 1], *c) } }
        Item::Border(r, c) => { if !(r[2] > 0.0 && r[3] > 0.0 && r[5] > 0.0) { ix.push((out.len() - base) as u32); continue } let (cx, cy, hw, hh, rr, bw) = (r[0] + r[2] * 0.5, r[1] + r[3] * 0.5, r[2] * 0.5, r[3] * 0.5, r[4].max(0.0), r[5]);
            let o = rrect(cx, cy, hw, hh, rr, tol); let mut cs: Vec<&[[f32; 2]]> = vec![&o]; let ii;
            if hw > bw && hh > bw { ii = rrect(cx, cy, hw - bw, hh - bw, (rr - bw).max(0.0), tol); cs.push(&ii) }
            tri.clear(); tess(&cs, true, &mut tri); for &p in &tri { put(out, p, *c) } }
        Item::Path { eo, col, subs } => { let mut cs: Vec<Vec<[f32; 2]>> = vec![]; let mut b = vec![];
            for s in subs { flatten_into(s, &IDM, tol, &mut b); cs.push(b.clone()) }
            let c: Vec<&[[f32; 2]]> = cs.iter().map(|v| &v[..]).collect(); tri.clear(); tess(&c, *eo, &mut tri); for &p in &tri { put(out, p, *col) } }
        Item::Stroke { st, col, subs } => { let mut lines: Vec<(Vec<[f32; 2]>, bool)> = vec![]; let mut b = vec![];
            for s in subs { flatten_into(s, &IDM, tol, &mut b); let end = if s.verbs.is_empty() { s.start } else { *s.pts.last().unwrap_or(&s.start) };
                // flatten drops a last point equal to the first; an open path that returns to its start keeps it (it is not joined)
                if !s.closed && b.len() >= 2 && (end[0] - s.start[0]).hypot(end[1] - s.start[1]) < 1e-6 { let f0 = b[0]; b.push(f0) }
                if s.verbs.is_empty() || b.len() == 1 { b.truncate(1) } lines.push((b.clone(), s.closed)) }
            let pc = outline(&lines, st, tol); let c: Vec<&[[f32; 2]]> = pc.iter().map(|v| &v[..]).collect(); tri.clear(); tess(&c, false, &mut tri); for &p in &tri { put(out, p, *col) } }
        Item::Painted(pt, inner) => { // the inner item in local space, refined and coloured by the paint, then placed like any item
            let mut tmp: Vec<[u32; 4]> = vec![]; emit(&solo(IDM, g, (**inner).clone()), dpr * s, gs, &mut tmp);
            let loc: Vec<[f32; 2]> = tmp.iter().map(|v| [f32::from_bits(v[0]), f32::from_bits(v[1])]).collect();
            let mut sh = vec![]; pt.shade(&loc, dpr.max(0.01) * s * gs, &mut sh); for (p, c) in sh { put(out, p, c) } }
        Item::Tiled { nx, ny, d, items } => { // one copy in local space (each item as its own solo node), then placed nx x ny times
            let mut tmp: Vec<[u32; 4]> = vec![]; for it in items { emit(&solo(IDM, g, it.clone()), dpr * s, gs, &mut tmp); }
            for j in 0..*ny { for i in 0..*nx { let (ox, oy) = (i as f32 * d[0], j as f32 * d[1]);
                for v in &tmp { put(out, [f32::from_bits(v[0]) + ox, f32::from_bits(v[1]) + oy], v[2]) } } } }
        Item::Text { x, y, size, col, font, maxw, align, flags, lh, maxl, cps } => unsafe {
            let Some(Some(fo)) = FONTS.get_mut(*font as usize) else { ix.push((out.len() - base) as u32); continue }; if !(*size > 0.0) { ix.push((out.len() - base) as u32); continue }
            let k = size / fo.upm;
            // tolerance bucket: 2^floor(log2(tol in font units)), so the error stays <= 0.2 device px at this size and zoom
            let bucket = ((tol / k).max(1e-6).log2().floor() as i32).clamp(-12, 12);
            let mut lines: Vec<(Vec<u32>, f32)> = vec![];
            if flags & 2 != 0 { let lhv = line_h(fo, *size, *lh);
                for (li, (a, b, e)) in fo.wrap(cps, *size, *maxw, *maxl, flags & 1 != 0).into_iter().enumerate() { let mut r = cps[a as usize..b as usize].to_vec(); if e { r.extend(fo.ellipsis()) } lines.push((r, *y + li as f32 * lhv)) } }
            else if *maxw > 0.0 && flags & 1 != 0 && fo.width(cps, *size) > *maxw {
                let e = fo.ellipsis(); let ew = fo.width(&e, *size); let nfit = fo.fit(cps, *size, *maxw, ew); let mut r = cps[..nfit].to_vec(); r.extend(e); lines.push((r, *y)) }
            else { lines.push((cps.clone(), *y)) }
            for (run, ly) in &lines { let w = fo.width(run, *size);
                let mut pen = *x + if *maxw > 0.0 { match align { 1 => (maxw - w) * 0.5, 2 => maxw - w, _ => 0.0 } } else { 0.0 };
                for &cp in run { let Some(gi) = fo.gi(cp) else { continue }; let adv = fo.glyphs[gi].adv;
                    if cp != 32 { let t = fo.tris(gi, bucket); for &p in t { put(out, [pen + p[0] * k, *ly - p[1] * k], *col) } }
                    pen += adv * k; } }
        }
        Item::Rich(t) => unsafe { let (ls, fs) = rich_layout(t);
            // 1 chip backgrounds, 2 glyphs (italic = skew 0.2, bold = bold font or synthetic embolden), 3 underline / strike
            for fr in &fs { let r = &t.runs[fr.run as usize]; if r.style & RS_CHIP == 0 || fr.ell { continue } let b = frag_box(t, &ls[fr.line as usize], fr); if !(b[2] > 0.0 && b[3] > 0.0) { continue }
                let p = rrect(b[0] + b[2] * 0.5, b[1] + b[3] * 0.5, b[2] * 0.5, b[3] * 0.5, r.rad.max(0.0).min(b[3] * 0.5), tol); for i in 1..p.len().saturating_sub(1) { put(out, p[0], r.bg); put(out, p[i], r.bg); put(out, p[i + 1], r.bg) } }
            for fr in &fs { let r = &t.runs[fr.run as usize]; let Some(Some(fo)) = FONTS.get_mut(r.font as usize) else { continue }; let k = r.size / fo.upm; let l = &ls[fr.line as usize];
                let bucket = ((tol / k).max(1e-6).log2().floor() as i32).clamp(-12, 12); let bold = r.style & RS_BOLD != 0; let sk = if r.style & RS_ITALIC != 0 { 0.2 } else { 0.0 };
                let cps: Vec<u32> = if fr.ell { fo.ellipsis() } else { r.cps[fr.a as usize..fr.b as usize].to_vec() }; let mut pen = fr.tx;
                for &cp in &cps { let Some(gi) = fo.gi(cp) else { continue }; let ox = if bold { EMB * fo.upm } else { 0.0 };
                    if cp != 32 { let tr = fo.tris_x(gi, bucket, bold); for &p in tr { put(out, [pen + (p[0] + ox + p[1] * sk) * k, l.base - p[1] * k], r.col) } }
                    pen += radv(r, fo, cp) } }
            for fr in &fs { let r = &t.runs[fr.run as usize]; if r.style & (RS_UNDER | RS_STRIKE) == 0 { continue } let l = &ls[fr.line as usize];
                let (lp, rp) = if r.style & RS_CHIP != 0 { (if fr.tx > fr.x { r.pad } else { 0.0 }, if fr.b as usize == r.cps.len() { r.pad } else { 0.0 }) } else { (0.0, 0.0) };
                let x0 = fr.x + lp; let w = fr.w - lp - rp; let th = (r.size * 0.07).max(1.0 / dpr.max(0.01)); if !(w > 0.0) { continue }
                for (on, yy) in [(RS_UNDER, l.base + r.size * 0.12), (RS_STRIKE, l.base - r.size * 0.3)] { if r.style & on == 0 { continue }
                    let (y0, y1) = (yy - th * 0.5, yy + th * 0.5); for p in [[x0, y0], [x0 + w, y0], [x0 + w, y1], [x0, y0], [x0 + w, y1], [x0, y1]] { put(out, p, r.col) } } } }
    } ix.push((out.len() - base) as u32) }
    let _ = bb; ix
}

impl DlScene {
    pub fn new() -> DlScene {
        let root = Group { id: 0, parent: NONE, flags: 0, rect: [-1e9, -1e9, 2e9, 2e9], content: [0.0; 2], scroll: [0.0; 2], kids: vec![], off: [0.0; 2], clip: [-1e9, -1e9, 1e9, 1e9], lm: I4, lo: [0.0; 2], m: I4, la: 1.0, a: 1.0, lt: [0.0; 2], lp: None, w: I9, pj: false, ex: false, ki: I9, cr: [0.0; 4], first: 0, link: 0 };
        DlScene { nodes: vec![], groups: vec![Some(root)], nid: BTreeMap::new(), gid: BTreeMap::new(), verts: vec![], free: vec![], dirty: vec![], gtab: vec![], uni: [0.0; 8],
            ranges: vec![], events: vec![], flags: 0, w: 1.0, h: 1.0, dpr: 1.0, order: vec![], hover: NONE, press: NONE, focus: NONE, down: None, last: [0.0; 2], drag: NONE, dragging: false, buttons: 0, cursor: false, pdrag: false, pid: 0, mods: 0, vp: [0.0; 2], thr: 4.0,
            nfree: BTreeSet::new(), gfree: BTreeSet::new(), rank: vec![], resident: BTreeSet::new(), zeros: BTreeSet::new(),
            idx: BTreeMap::new(), wide: BTreeMap::new(), always: BTreeSet::new(), reg: vec![], rstale: false, budget: 0, pending: false, mesh: None }
    }
    fn uniform(&mut self) { self.uni = [2.0 / self.w, -2.0 / self.h, -1.0, 1.0, self.dpr, self.w, self.h, 0.0]; self.flags |= F_UNI }
    pub fn resize(&mut self, w: f32, h: f32, dpr: f32) -> u32 {
        let (w, h, dpr) = (if w > 0.0 { w } else { 1.0 }, if h > 0.0 { h } else { 1.0 }, if dpr > 0.0 { dpr } else { 1.0 });
        let redo = dpr != self.dpr; self.w = w; self.h = h; self.dpr = dpr; self.uniform(); self.groups_update();
        if self.mesh.is_some() { return self.flags } if redo { self.compact() } else { self.sweep() } self.flags
    }
    /// paint order of nodes (DFS through groups)
    fn reorder(&mut self) {
        self.order.clear(); let mut st: Vec<(u32, usize)> = vec![(0, 0)];
        while let Some((g, i)) = st.pop() { let Some(Some(gr)) = self.groups.get(g as usize) else { continue };
            if i < gr.kids.len() { let k = gr.kids[i]; st.push((g, i + 1)); match k { Ch::N(n) => self.order.push(n), Ch::G(c) => st.push((c, 0)) } } }
        self.rank.clear(); self.rank.resize(self.nodes.len(), u64::MAX); for (k, &n) in self.order.iter().enumerate() { self.rank[n as usize] = (k as u64 + 1) << RGAP }
    }
    fn rk(&self, ni: u32) -> u64 { self.rank.get(ni as usize).copied().unwrap_or(u64::MAX) }
    /// last node in paint order inside group g (None if it has none)
    fn last_node(&self, g: u32) -> Option<u32> { let gr = self.groups.get(g as usize)?.as_ref()?;
        for k in gr.kids.iter().rev() { match *k { Ch::N(n) => return Some(n), Ch::G(c) => if let Some(x) = self.last_node(c) { return Some(x) } } } None }
    fn first_node(&self, g: u32) -> Option<u32> { let gr = self.groups.get(g as usize)?.as_ref()?;
        for k in gr.kids.iter() { match *k { Ch::N(n) => return Some(n), Ch::G(c) => if let Some(x) = self.first_node(c) { return Some(x) } } } None }
    /// where group g sits in its parent: (parent, index)
    fn gpos(&self, g: u32) -> Option<(u32, usize)> { let p = self.groups.get(g as usize)?.as_ref()?.parent; if p == NONE { return None }
        let k = self.groups.get(p as usize)?.as_ref()?.kids.iter().position(|&c| c == Ch::G(g))?; Some((p, k)) }
    /// the paint-order neighbours of child slot k of group p: the last node before it and the first node at or after it
    fn around(&self, p: u32, k: usize) -> (Option<u32>, Option<u32>) {
        let prev = { let (mut g, mut k) = (p, k); loop { let Some(Some(gr)) = self.groups.get(g as usize) else { break None };
            let mut hit = None; for i in (0..k.min(gr.kids.len())).rev() { match gr.kids[i] { Ch::N(n) => { hit = Some(n); break } Ch::G(c) => if let Some(x) = self.last_node(c) { hit = Some(x); break } } }
            if hit.is_some() { break hit } match self.gpos(g) { Some((pp, pk)) => { g = pp; k = pk } None => break None } } };
        let next = { let (mut g, mut k) = (p, k); loop { let Some(Some(gr)) = self.groups.get(g as usize) else { break None };
            let mut hit = None; for i in k..gr.kids.len() { match gr.kids[i] { Ch::N(n) => { hit = Some(n); break } Ch::G(c) => if let Some(x) = self.first_node(c) { hit = Some(x); break } } }
            if hit.is_some() { break hit } match self.gpos(g) { Some((pp, pk)) => { g = pp; k = pk + 1 } None => break None } } };
        (prev, next)
    }
    /// give the nodes just inserted (in paint order) ranks between their neighbours; renumber everything if the gap is too small
    fn rank_new(&mut self, made: &[u32], prev: Option<u32>, next: Option<u32>) {
        if made.is_empty() { return } if self.rank.len() < self.nodes.len() { self.rank.resize(self.nodes.len(), u64::MAX) }
        let a = prev.map(|n| self.rk(n)).unwrap_or(0); let b = next.map(|n| self.rk(n)).unwrap_or(u64::MAX - 1);
        let m = made.len() as u64;
        if a == u64::MAX || b == u64::MAX || b <= a || b - a <= m { self.reorder(); return }
        let step = ((b - a) / (m + 1)).min(1 << RGAP).max(1); for (i, &n) in made.iter().enumerate() { self.rank[n as usize] = a + step * (i as u64 + 1) }
    }
    /// keep the resident (tessellated) and zero (empty, not lazy) sets in step with a node's slot state
    fn track(&mut self, ni: u32) {
        let (res, zero) = match self.nodes.get(ni as usize) { Some(Some(n)) => (n.cap > 0, n.cap == 0 && n.len == 0 && !n.lazy), _ => (false, false) };
        if res { self.resident.insert(ni); } else { self.resident.remove(&ni); }
        if zero { self.zeros.insert(ni); } else { self.zeros.remove(&ni); }
    }
    fn unindex(&mut self, ni: u32) {
        let Some(&r) = self.reg.get(ni as usize) else { return };
        match r { Reg::No => {}, Reg::Always => { self.always.remove(&ni); }
            Reg::Wide(g) => { if let Some(v) = self.wide.get_mut(&g) { if let Some(k) = v.iter().position(|&x| x == ni) { v.swap_remove(k); } } }
            Reg::B(g, a, b) => { for k in a..=b { if let Some(v) = self.idx.get_mut(&(g, k)) { if let Some(j) = v.iter().position(|&x| x == ni) { v.swap_remove(j); } if v.is_empty() { self.idx.remove(&(g, k)); } } } } }
        self.reg[ni as usize] = Reg::No;
    }
    /// file a node under its current bounds (call after bound())
    fn reindex(&mut self, ni: u32) {
        self.unindex(ni); let Some(Some(n)) = self.nodes.get(ni as usize) else { return };
        let r = if n.flags & NF_HIDDEN != 0 { Reg::Always } else { let (a, b) = (bk(n.bb[1]), bk(n.bb[3])); if b - a > BMAX { Reg::Wide(n.group) } else { Reg::B(n.group, a, b) } };
        match r { Reg::Always => { self.always.insert(ni); } Reg::Wide(g) => self.wide.entry(g).or_default().push(ni),
            Reg::B(g, a, b) => for k in a..=b { self.idx.entry((g, k)).or_default().push(ni) }, Reg::No => {} }
        if self.reg.len() <= ni as usize { self.reg.resize(ni as usize + 1, Reg::No) } self.reg[ni as usize] = r;
    }
    /// nodes of group g filed in buckets that overlap content y [y0, y1] (one extra bucket each side), plus g's wide nodes
    fn near_y(&self, g: u32, y0: f32, y1: f32, out: &mut Vec<u32>) {
        let (a, b) = (bk(y0.min(y1)) - 1, bk(y0.max(y1)) + 1);
        for (_, v) in self.idx.range((g, a)..=(g, b)) { out.extend_from_slice(v) }
        if let Some(v) = self.wide.get(&g) { out.extend_from_slice(v) }
    }
    /// group table: per group the translation, the clip (snapped to device px) and the composed 2x2 matrix, parents first.
    /// A group maps its content px to scene px as M p + t, where M = parent M x own matrix and
    /// t = parent M (rect.xy - scroll + own origin - own matrix x own origin) + parent t. With identity matrices this is exactly
    /// the earlier offset arithmetic (parent offset + rect.xy - scroll), so the table's offset and clip words do not change.
    fn groups_update(&mut self) {
        if self.mesh.is_some() { self.mesh_groups(); return }
        let snap = |v: f32, d: f32| (v * d).round() / d; let d = self.dpr;
        let depth = |g: u32| { let mut d = 0u32; let mut q = g; while let Some(Some(gr)) = self.groups.get(q as usize) { if gr.parent == NONE { return Some(d) } q = gr.parent; d += 1; if d > 1 << 20 { return None } } None };
        let mut vis: Vec<(u32, u32)> = (0..self.groups.len() as u32).filter_map(|g| depth(g).map(|d| (d, g))).collect(); vis.sort_unstable();
        let vis: Vec<u32> = vis.into_iter().map(|x| x.1).collect();
        for &g in &vis { let (pm, poff, pclip, pa, pw, ppj, pfirst) = match self.groups[g as usize].as_ref().map(|x| x.parent) { Some(p) if p != NONE => { let pg = self.groups[p as usize].as_ref().unwrap(); (pg.m, pg.off, pg.clip, pg.a, pg.w, pg.pj, pg.first) } _ => (I4, [0.0; 2], [-1e9, -1e9, 1e9, 1e9], 1.0, I9, false, 0) };
            let gr = self.groups[g as usize].as_mut().unwrap();
            // own origin term: o - M o (zero for the identity)
            // plus the own translation (GPOSE); both zero by default, so default tables keep their exact words
            let u = if gr.lm == I4 { [0.0, 0.0] } else { let q = mv(&gr.lm, gr.lo); [gr.lo[0] - q[0], gr.lo[1] - q[1]] };
            let posed = gr.lt != [0.0, 0.0]; let u = if posed { [u[0] + gr.lt[0], u[1] + gr.lt[1]] } else { u };
            // opacity: own times the parents' (1 * 1 stays exactly 1, so default groups write 0 to word 2 as before)
            gr.a = if gr.la == 1.0 { pa } else { pa * gr.la };
            // the general path (3x3 maps) is taken only when a projective matrix is set on the group or a parent is projective;
            // everything else keeps exactly the 2x2 + offset arithmetic below
            let own = match gr.lp { Some(h) => h, None => aff(&gr.lm, u) };
            if g == 0 { gr.clip = [-1e9, -1e9, 1e9, 1e9]; gr.ex = false; gr.first = 0; gr.link = 0;
                if gr.lp.is_none() { gr.m = gr.lm; gr.off = u; gr.w = aff(&gr.m, gr.off); gr.pj = false } else { gr.w = own; gr.pj = !is_aff(&own); gr.m = [own[0], own[3], own[1], own[4]]; gr.off = [own[2], own[5]] }
                continue }
            let r = gr.rect;
            if !ppj && !skewed(&pm) {
                // clip: the group rect in the parent's content space, placed by the parent's transform. A scale / flip parent
                // keeps the placed rect axis-aligned, so the clip stays exact.
                let a = mv(&pm, [r[0], r[1]]); let b = mv(&pm, [r[0] + r[2], r[1] + r[3]]);
                let (a, b) = ([a[0] + poff[0], a[1] + poff[1]], [b[0] + poff[0], b[1] + poff[1]]);
                let (x0, x1) = if a[0] <= b[0] || pm == I4 { (a[0], b[0]) } else { (b[0], a[0]) }; let (y0, y1) = if a[1] <= b[1] || pm == I4 { (a[1], b[1]) } else { (b[1], a[1]) };
                let c = [snap(x0, d), snap(y0, d), snap(x1, d), snap(y1, d)];
                gr.clip = [c[0].max(pclip[0]), c[1].max(pclip[1]), c[2].min(pclip[2]), c[3].min(pclip[3])]; gr.ex = false;
            } else {
                // rotated, sheared or projective parent: the placed rect is a quad. clip = its bounds (snapped outward, so it never
                // cuts a pixel the exact test keeps) within the parent's clip; the exact test is the rect in parent content px.
                let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN]; let mut ok = true;
                for q in [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]]] { match proj(&pw, q) { Some(v) => bb = [bb[0].min(v[0]), bb[1].min(v[1]), bb[2].max(v[0]), bb[3].max(v[1])], None => ok = false } }
                let c = if ok { [(bb[0] * d).floor() / d, (bb[1] * d).floor() / d, (bb[2] * d).ceil() / d, (bb[3] * d).ceil() / d] } else { pclip };
                gr.clip = [c[0].max(pclip[0]), c[1].max(pclip[1]), c[2].min(pclip[2]), c[3].min(pclip[3])];
                // a singular parent draws nothing; an all-zero inverse makes the exact test fail everywhere (w = 0)
                gr.ex = true; gr.ki = inv3(&pw).unwrap_or([0.0; 9]); gr.cr = [r[0], r[1], r[0] + r[2], r[1] + r[3]];
            }
            gr.link = pfirst; gr.first = if gr.ex { g + 1 } else { pfirst };
            if !ppj && gr.lp.is_none() {
                let rr = mv(&pm, [r[0], r[1]]); let sc = mv(&pm, gr.scroll); let uu = mv(&pm, u);
                gr.off = [rr[0] + poff[0] - sc[0], rr[1] + poff[1] - sc[1]];
                if gr.lm != I4 || posed { gr.off = [gr.off[0] + uu[0], gr.off[1] + uu[1]] }
                gr.m = mm(&pm, &gr.lm); gr.w = aff(&gr.m, gr.off); gr.pj = false;
            } else {
                let t = [1.0, 0.0, r[0] - gr.scroll[0], 0.0, 1.0, r[1] - gr.scroll[1], 0.0, 0.0, 1.0];
                let w = m3(&pw, &m3(&t, &own)); gr.w = w; gr.pj = !is_aff(&w); gr.m = [w[0], w[3], w[1], w[4]]; gr.off = [w[2], w[5]];
            } }
        // group record, 32 words (128 bytes): o (x, y, fade, 0), c (clip bounds), m (a, b, c, d), p (projective row g, h, i of the
        // map and the first exact clip as index + 1), k0 k1 k2 (rows of the exact clip's inverse map, with the next exact clip as
        // index + 1 in k0.w), r (exact clip rect in parent content px). Words 0..11 are what they were; a group with no projective
        // map and no exact clip has p = (0, 0, 1, 0) and zeros after.
        self.gtab.clear();
        for g in &self.groups { match g { Some(g) => { let p = if g.pj { [g.w[6], g.w[7], g.w[8]] } else { [0.0, 0.0, 1.0] };
                self.gtab.extend_from_slice(&[g.off[0], g.off[1], if g.a == 1.0 { 0.0 } else { 1.0 - g.a }, 0.0, g.clip[0], g.clip[1], g.clip[2], g.clip[3], g.m[0], g.m[1], g.m[2], g.m[3], p[0], p[1], p[2], g.first as f32]);
                if g.ex { self.gtab.extend_from_slice(&[g.ki[0], g.ki[1], g.ki[2], g.link as f32, g.ki[3], g.ki[4], g.ki[5], 0.0, g.ki[6], g.ki[7], g.ki[8], 0.0, g.cr[0], g.cr[1], g.cr[2], g.cr[3]]) }
                else { self.gtab.extend_from_slice(&[0.0; 16]) } }
            None => self.gtab.extend_from_slice(&[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -1.0, -1.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]) } }
        self.flags |= F_GROUPS;
    }
    /// composed 2x2 of group g from its own matrix and its parents' (walks the tree, so it is current even before groups_update)
    fn glin(&self, g: u32) -> [f32; 4] { let mut m = I4; let mut q = g; let mut k = 0;
        while let Some(Some(gr)) = self.groups.get(q as usize) { m = mm(&gr.lm, &m); if gr.parent == NONE || k > 1 << 20 { break } q = gr.parent; k += 1 } m }
    /// how much group g's transform stretches lengths now, at least 1: tessellation tolerance is divided by it, so a node
    /// tessellated (or retessellated) while its group is scaled up keeps the 0.2 device px error. Identity groups give exactly 1.
    pub fn gscale(&self, g: u32) -> f32 {
        // a projective matrix on the group or a parent: the composed map (current after groups_update); for a projective map the
        // largest stretch of its local linear part at the visible clip's corners (perspective stretches the near side most)
        let mut q = g; let mut k = 0; let mut has = false;
        while let Some(Some(gr)) = self.groups.get(q as usize) { if gr.lp.is_some() { has = true; break } if gr.parent == NONE || k > 1 << 20 { break } q = gr.parent; k += 1 }
        if has { let Some(Some(gr)) = self.groups.get(g as usize) else { return 1.0 };
            let s = if !gr.pj { smax(&gr.m) } else { let w = gr.w; let c = gr.clip; let (x0, y0, x1, y1) = (c[0].max(0.0), c[1].max(0.0), c[2].min(self.w), c[3].min(self.h)); let mut s = 1.0f32;
                for p in [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] { let Some(x) = g_content(gr, p) else { continue }; let z = w[6] * x[0] + w[7] * x[1] + w[8]; if !(z > 0.0) { continue }
                    let fx = (w[0] * x[0] + w[1] * x[1] + w[2]) / z; let fy = (w[3] * x[0] + w[4] * x[1] + w[5]) / z;
                    let j = [(w[0] - fx * w[6]) / z, (w[3] - fy * w[6]) / z, (w[1] - fx * w[7]) / z, (w[4] - fy * w[7]) / z]; let v = smax(&j); if v.is_finite() { s = s.max(v) } } s };
            return if s.is_finite() { s.max(1.0).min(64.0) } else { 1.0 } }
        let m = self.glin(g); if m == I4 { 1.0 } else { let s = smax(&m); if s.is_finite() { s.max(1.0) } else { 1.0 } } }
    /// set group `gidv`'s transform: 2x2 m = [a, b, c, d] about origin o (group content px), applied before the group's offset
    /// (scroll and placement). The GPU applies it; nothing is retessellated (call retess_group after a large scale-up).
    /// Returns 0, -1 unknown group, -2 a value is not finite, -3 rotation or shear (b or c not 0) on a group that has child
    /// groups (their clip rects would no longer be axis-aligned, which the clip test cannot express). The scene is unchanged on error.
    pub fn set_group_xform(&mut self, gidv: u32, m: [f32; 4], o: [f32; 2]) -> i32 {
        let gi = if gidv == 0 { 0 } else { match self.gid.get(&gidv) { Some(&g) => g, None => return -1 } };
        if !m.iter().chain(o.iter()).all(|v| v.is_finite()) { return -2 }
        let Some(Some(gr)) = self.groups.get(gi as usize) else { return -1 };
        let _ = gr; let gr = self.groups[gi as usize].as_mut().unwrap(); if gr.lm == m && gr.lo == o && gr.lp.is_none() { return 0 }
        if self.mesh.is_some() && skewed(&m) { return -3 }
        gr.lm = m; gr.lo = o; gr.lp = None; self.groups_update(); self.sweep(); 0
    }
    /// set group `gidv`'s transform (as set_group_xform) and opacity `a` (0..1) in one step: one group-table update, nothing
    /// retessellated, no sweep when only the opacity changes. Returns set_group_xform's codes, or -6 for an opacity outside 0..1
    /// (-2 when it is not finite). The scene is unchanged on error.
    pub fn set_group_pose(&mut self, gidv: u32, m: [f32; 4], o: [f32; 2], t: [f32; 2], a: f32) -> i32 {
        let gi = if gidv == 0 { 0 } else { match self.gid.get(&gidv) { Some(&g) => g, None => return -1 } };
        if !m.iter().chain(o.iter()).chain(t.iter()).all(|v| v.is_finite()) || !a.is_finite() { return -2 }
        if !(0.0..=1.0).contains(&a) { return -6 }
        let Some(Some(gr)) = self.groups.get(gi as usize) else { return -1 };
        let _ = gr; let gr = self.groups[gi as usize].as_mut().unwrap(); let geo = gr.lm != m || gr.lo != o || gr.lt != t || gr.lp.is_some(); if !geo && gr.la == a { return 0 }
        gr.lm = m; gr.lo = o; gr.lt = t; gr.la = a; gr.lp = None; self.groups_update(); if geo { self.sweep() } 0
    }
    /// set group `gidv`'s own transform to a projective 3x3 `h` (row-major, on the group's content px, before its placement:
    /// x' = (h0 x + h1 y + h2) / (h6 x + h7 y + h8)). It replaces the matrix / origin / translation of set_group_xform and
    /// set_group_pose until one of those is called again; the opacity is kept. Child groups and clips follow it (exact clips).
    /// Parts of the group where the map's w is 0 or negative are not drawn and cannot be hit. Returns 0, -1 unknown group,
    /// -2 a value is not finite. Nothing is retessellated (call retess_group after a large stretch).
    pub fn set_group_matrix(&mut self, gidv: u32, h: [f32; 9]) -> i32 {
        let gi = if gidv == 0 { 0 } else { match self.gid.get(&gidv) { Some(&g) => g, None => return -1 } };
        if !h.iter().all(|v| v.is_finite()) { return -2 }
        let Some(Some(gr)) = self.groups.get_mut(gi as usize) else { return -1 };
        if gr.lp == Some(h) { return 0 } gr.lp = Some(h); self.groups_update(); self.sweep(); 0
    }
    /// group `gidv`'s own projective matrix (row-major 3x3) when one is set, else its affine pose as a 3x3; None for an unknown group
    pub fn group_matrix(&self, gidv: u32) -> Option<[f32; 9]> { let gi = if gidv == 0 { 0 } else { *self.gid.get(&gidv)? }; let g = self.groups.get(gi as usize)?.as_ref()?;
        Some(match g.lp { Some(h) => h, None => { let u = if g.lm == I4 { [0.0, 0.0] } else { let q = mv(&g.lm, g.lo); [g.lo[0] - q[0], g.lo[1] - q[1]] }; aff(&g.lm, [u[0] + g.lt[0], u[1] + g.lt[1]]) } }) }
    /// does scene point p pass group gi's clip: its bounds and every exact clip up its chain (rotated / projective parents)
    fn clip_ok(&self, gi: usize, p: [f32; 2]) -> bool {
        let Some(Some(g)) = self.groups.get(gi) else { return false }; let k = g.clip;
        if !(p[0] >= k[0] && p[1] >= k[1] && p[0] < k[2] && p[1] < k[3]) { return false }
        let mut j = g.first; let mut n = 0;
        while j != 0 && n < 4096 { let Some(Some(e)) = self.groups.get(j as usize - 1) else { return false };
            let Some(x) = proj(&e.ki, p) else { return false }; let r = e.cr;
            if !(x[0] >= r[0] && x[1] >= r[1] && x[0] < r[2] && x[1] < r[3]) { return false } j = e.link; n += 1 }
        true
    }
    /// set only group `gidv`'s opacity (0..1); see set_group_pose
    pub fn set_group_alpha(&mut self, gidv: u32, a: f32) -> i32 { match self.group_pose(gidv) { Some((m, o, t, _)) => self.set_group_pose(gidv, m, o, t, a), None => -1 } }
    /// group `gidv`'s own pose: (matrix, origin, translation, opacity) or None
    pub fn group_pose(&self, gidv: u32) -> Option<([f32; 4], [f32; 2], [f32; 2], f32)> { let gi = if gidv == 0 { 0 } else { *self.gid.get(&gidv)? }; let g = self.groups.get(gi as usize)?.as_ref()?; Some((g.lm, g.lo, g.lt, g.la)) }
    /// group `gidv`'s own opacity, or None
    pub fn group_alpha(&self, gidv: u32) -> Option<f32> { let gi = if gidv == 0 { 0 } else { *self.gid.get(&gidv)? }; Some(self.groups.get(gi as usize)?.as_ref()?.la) }
    /// current transform of group `gidv`: ([a, b, c, d], [ox, oy]) or None
    pub fn group_xform(&self, gidv: u32) -> Option<([f32; 4], [f32; 2])> { let gi = if gidv == 0 { 0 } else { *self.gid.get(&gidv)? }; let g = self.groups.get(gi as usize)?.as_ref()?; Some((g.lm, g.lo)) }
    /// retessellate every node in group `gidv` and its child groups at the current transform's scale (tolerance divided by
    /// gscale). Returns the number of nodes, or -1 for an unknown group.
    pub fn retess_group(&mut self, gidv: u32) -> i32 {
        let gi = if gidv == 0 { 0 } else { match self.gid.get(&gidv) { Some(&g) => g, None => return -1 } };
        let mut nodes = vec![]; let mut st = vec![gi];
        while let Some(g) = st.pop() { if let Some(Some(gr)) = self.groups.get(g as usize) { for k in &gr.kids { match *k { Ch::N(n) => nodes.push(n), Ch::G(c) => st.push(c) } } } }
        nodes.sort_unstable(); for &n in &nodes { self.retess(n) } self.sweep(); nodes.len() as i32
    }
    /// full relayout: every node re-tessellated, packed in paint order with no slack (this is what a fresh load produces)
    pub fn compact(&mut self) {
        if self.mesh.is_some() { self.flags |= F_VERTS | F_RANGES; return }
        self.reorder(); self.verts.clear(); self.free.clear(); self.dirty.clear(); let dpr = self.dpr;
        let fe = unsafe { FEPOCH };
        for k in 0..self.order.len() { let ni = self.order[k]; let Some(Some(n)) = self.nodes.get_mut(ni as usize) else { continue };
            if n.be != fe { bound(n); n.be = fe; self.reindex(ni) }
            let vis = { let n = self.nodes[ni as usize].as_ref().unwrap(); self.near(n, 1.0) }; let s = self.verts.len() as u32; let gs = self.gscale(self.nodes[ni as usize].as_ref().unwrap().group);
            let n = self.nodes[ni as usize].as_mut().unwrap(); n.start = s; n.lazy = !vis; n.ix = if vis { emit(n, dpr, gs, &mut self.verts) } else { vec![] }; n.len = self.verts.len() as u32 - s; n.cap = n.len; self.track(ni) }
        // nodes not reachable (none in practice) keep no slot
        self.flags |= F_REALLOC | F_VERTS | F_RANGES; self.ranges_update();
    }
    /// the draw ranges are stale; they are rebuilt once, when read (ranges()) or checked at the end of a patch
    fn ranges_update(&mut self) { self.rstale = true; self.flags |= F_RANGES; }
    /// draw ranges: tessellated nodes in paint order, contiguous slots merged
    pub fn ranges(&mut self) -> &Vec<u32> { if self.rstale { self.ranges_build() } &self.ranges }
    fn ranges_build(&mut self) {
        self.rstale = false; let mut res: Vec<(u64, u32)> = self.resident.iter().map(|&n| (self.rk(n), n)).collect(); res.sort_unstable();
        self.ranges.clear(); let (mut a, mut e) = (0u32, 0u32); let mut have = false;
        for &(_, ni) in &res { let Some(Some(n)) = self.nodes.get(ni as usize) else { continue }; if n.cap == 0 { continue }
            if have && n.start == e { e = n.start + n.cap } else { if have && e > a { self.ranges.extend_from_slice(&[a, e - a]) } a = n.start; e = n.start + n.cap; have = true } }
        if have && e > a { self.ranges.extend_from_slice(&[a, e - a]) }
    }
    fn mark(&mut self, s: u32, n: u32) { if n == 0 { return } self.flags |= F_VERTS;
        if let Some(l) = self.dirty.last_mut() { if l[0] + l[1] == s { l[1] += n; return } } self.dirty.push([s, n]) }
    /// re-tessellate one node into its slot (in place when it fits, else a new slot); pads the slot with degenerate zero vertices
    fn retess(&mut self, ni: u32) {
        let dpr = self.dpr; let mut tmp = vec![];
        let Some(Some(n)) = self.nodes.get_mut(ni as usize) else { return }; bound(n); n.be = unsafe { FEPOCH }; self.reindex(ni);
        if !self.near(self.nodes[ni as usize].as_ref().unwrap(), 1.0) { self.evict(ni); return }
        let gs = self.gscale(self.nodes[ni as usize].as_ref().unwrap().group); let n = self.nodes[ni as usize].as_mut().unwrap(); n.lazy = false; n.ix = emit(n, dpr, gs, &mut tmp); let len = tmp.len() as u32;
        let (start, cap) = if len <= n.cap && n.cap > 0 { (n.start, n.cap) } else {
            if n.cap > 0 { self.free.push((n.start, n.cap)) }
            let want = if len == 0 { 0 } else { (len + len / 4 + 2) / 3 * 3 };
            match self.free.iter().position(|&(_, c)| c >= len && c <= want.max(len) * 2 && len > 0) { Some(k) => { let (s, c) = self.free.swap_remove(k); (s, c) }
                None => { let s = self.verts.len() as u32; if want > 0 { self.verts.resize(self.verts.len() + want as usize, [0; 4]) } (s, want) } } };
        let n = self.nodes[ni as usize].as_mut().unwrap(); let moved = n.start != start || n.cap != cap; n.start = start; n.cap = cap; n.len = len;
        let sl = &mut self.verts[start as usize..(start + cap) as usize]; sl[..len as usize].copy_from_slice(&tmp); for v in &mut sl[len as usize..] { *v = [0; 4] }
        self.mark(start, cap); self.track(ni); if moved { self.ranges_update() }
    }
    /// is the node within `k` margins of its visible clip (scene rect and group clips)? margin = half the scene's larger side
    fn near(&self, n: &Node, k: f32) -> bool {
        if n.flags & NF_HIDDEN != 0 { return true } let Some(Some(g)) = self.groups.get(n.group as usize) else { return true };
        let m = self.w.max(self.h) * 0.5 * k; let c = [g.clip[0].max(0.0) - m, g.clip[1].max(0.0) - m, g.clip[2].min(self.w) + m, g.clip[3].min(self.h) + m];
        let b = g_box(g, n.bb);
        b[0] <= c[2] && b[2] >= c[0] && b[1] <= c[3] && b[3] >= c[1]
    }
    /// drop a node's vertices (it is far outside its clip); it is tessellated again when it comes near
    fn evict(&mut self, ni: u32) { let Some(Some(n)) = self.nodes.get_mut(ni as usize) else { return }; let had = n.cap > 0; let (s, c) = (n.start, n.cap);
        n.lazy = true; n.start = 0; n.len = 0; n.cap = 0; self.track(ni); if had { for v in &mut self.verts[s as usize..(s + c) as usize] { *v = [0; 4] } self.free.push((s, c)); self.mark(s, c); self.ranges_update() } }
    /// after a scroll / resize / patch: tessellate lazy nodes that came near, evict far ones (bounded memory for long lists)
    fn sweep(&mut self) {
        // candidates: tessellated nodes (may go far) and lazy nodes filed near a group's clip (may come near), in paint order
        let mut c: Vec<u32> = self.resident.iter().copied().collect(); let m = self.w.max(self.h) * 0.5; let mut near = vec![];
        for (gi, g) in self.groups.iter().enumerate() { let Some(g) = g else { continue };
            let (y0, y1) = if g.m == I4 && !g.pj { (g.clip[1].max(0.0) - m - g.off[1], g.clip[3].min(self.h) + m - g.off[1]) } else {
                // content y range of the (margin-widened) visible clip under the group transform; everything while singular
                let (x0, x1, ya, yb) = (g.clip[0].max(0.0) - m, g.clip[2].min(self.w) + m, g.clip[1].max(0.0) - m, g.clip[3].min(self.h) + m);
                let mut r = (f32::MAX, f32::MIN); let mut ok = true;
                for p in [[x0, ya], [x1, ya], [x0, yb], [x1, yb]] { match g_content(g, p) { Some(q) => { r = (r.0.min(q[1]), r.1.max(q[1])) } None => ok = false } }
                if ok { r } else { (-1e30, 1e30) } };
            self.near_y(gi as u32, y0, y1, &mut near) }
        near.extend(self.always.iter().copied());
        for ni in near { if let Some(Some(n)) = self.nodes.get(ni as usize) { if n.lazy { c.push(ni) } } }
        let mut c: Vec<(u64, u32)> = c.into_iter().map(|n| (self.rk(n), n)).collect(); c.sort_unstable(); c.dedup();
        let (lim, mut spent, mut left) = (self.budget, 0u32, false);
        for (_, ni) in c { let Some(Some(n)) = self.nodes.get(ni as usize) else { continue };
            if n.lazy { if self.near(n, 1.0) {
                    // over budget: what touches the visible clip is still done now, the off-screen margin waits
                    if lim > 0 && spent >= lim && !self.near(n, 0.0) { left = true; continue }
                    self.retess(ni); spent = spent.saturating_add(self.nodes[ni as usize].as_ref().map(|n| n.len).unwrap_or(0)) } }
            else if n.cap > 0 && !self.near(n, 3.0) { self.evict(ni) } }
        self.pending = left;
    }
    /// continue margin tessellation left by a budgeted sweep, up to `verts` vertices (0 = all of it); returns jrd_flags
    pub fn work(&mut self, verts: u32) -> u32 { if self.pending { let b = self.budget; self.budget = verts; self.sweep(); self.budget = b } self.flags }
    fn free_node(&mut self, ni: u32) { if let Some(Some(n)) = self.nodes.get(ni as usize) { if n.cap > 0 { self.free.push((n.start, n.cap)) } if n.id != 0 { self.nid.remove(&n.id); } } self.unindex(ni); self.nodes[ni as usize] = None; self.track(ni); self.nfree.insert(ni); }
    fn remove_group(&mut self, g: u32) { let kids = match self.groups.get(g as usize) { Some(Some(gr)) => gr.kids.clone(), _ => return };
        for k in kids { match k { Ch::N(n) => self.free_node(n), Ch::G(c) => self.remove_group(c) } }
        if let Some(gr) = self.groups[g as usize].take() { if gr.id != 0 { self.gid.remove(&gr.id); } self.gfree.insert(g); self.wide.remove(&g); } }
    fn new_node(&mut self, mut n: Node) -> Option<u32> {
        if n.id != 0 && (self.nid.contains_key(&n.id) || self.gid.contains_key(&n.id)) { return None }
        n.start = 0; n.len = 0; n.cap = 0; let i = match self.nfree.pop_first() { Some(i) => i as usize, None => { self.nodes.push(None); self.nodes.len() - 1 } } as u32;
        if n.id != 0 { self.nid.insert(n.id, i); } self.nodes[i as usize] = Some(n); self.track(i); Some(i)
    }
    fn new_group(&mut self, g: Group) -> Option<u32> {
        if g.id != 0 && (self.nid.contains_key(&g.id) || self.gid.contains_key(&g.id)) { return None }
        let i = match self.gfree.pop_first() { Some(i) => i as usize, None => { self.groups.push(None); self.groups.len() - 1 } } as u32;
        if g.id != 0 { self.gid.insert(g.id, i); } self.groups[i as usize] = Some(g); Some(i)
    }
    /// where a child (node or group by id) sits: (parent group, index)
    fn locate(&self, id: u32) -> Option<(u32, usize, Ch)> {
        let ch = if let Some(&n) = self.nid.get(&id) { Ch::N(n) } else if let Some(&g) = self.gid.get(&id) { Ch::G(g) } else { return None };
        let p = match ch { Ch::N(n) => self.nodes[n as usize].as_ref()?.group, Ch::G(g) => self.groups[g as usize].as_ref()?.parent };
        let k = self.groups.get(p as usize)?.as_ref()?.kids.iter().position(|&c| c == ch)?; Some((p, k, ch))
    }
    /// insert parsed content (list of top-level children with nested groups) into group p at index at
    fn insert(&mut self, p: u32, at: usize, content: Vec<Content>, skipped: &mut i32) { let mut made = vec![]; self.insert_r(p, at, content, skipped, &mut made); }
    /// insert into group p at child slot `at` and rank the new nodes between their paint-order neighbours
    fn insert_ranked(&mut self, p: u32, at: usize, content: Vec<Content>, skipped: &mut i32) {
        let (prev, next) = self.around(p, at); let mut made = vec![]; self.insert_r(p, at, content, skipped, &mut made); self.rank_new(&made, prev, next);
    }
    fn insert_r(&mut self, p: u32, mut at: usize, content: Vec<Content>, skipped: &mut i32, made: &mut Vec<u32>) {
        for c in content { match c {
            Content::N(mut n) => { n.group = p; match self.new_node(n) { Some(i) => { made.push(i); if let Some(Some(g)) = self.groups.get_mut(p as usize) { let at2 = at.min(g.kids.len()); g.kids.insert(at2, Ch::N(i)); at = at2 + 1 } } None => *skipped += 1 } }
            Content::G(mut g, kids) => { g.parent = p; g.kids.clear(); match self.new_group(g) { Some(i) => { if let Some(Some(gr)) = self.groups.get_mut(p as usize) { let at2 = at.min(gr.kids.len()); gr.kids.insert(at2, Ch::G(i)); at = at2 + 1 } self.insert_r(i, 0, kids, skipped, made) } None => *skipped += 1 } }
        } }
    }
    /// the stored group table with the root's transform composed in: offsets and clips moved and scaled, matrices multiplied.
    /// The root's matrix is axis-aligned here (set_group_xform refuses rotation and shear on a mesh), so clips stay exact.
    fn mesh_groups(&mut self) {
        let Some(base) = self.mesh.as_ref() else { return }; let Some(Some(r)) = self.groups.get(0) else { return };
        let m = r.lm; let u = { let q = mv(&m, r.lo); [r.lo[0] - q[0] + r.lt[0], r.lo[1] - q[1] + r.lt[1]] };
        let pt = |p: [f32; 2]| { let q = mv(&m, p); [q[0] + u[0], q[1] + u[1]] };
        let mut t = base.clone();
        for rec in t.chunks_exact_mut(GW) { if rec[8..12] == [1.0, 0.0, 0.0, 1.0] && rec[4] == 0.0 && rec[6] == -1.0 && rec[0] == 0.0 && rec[2] == 0.0 && rec[9] == 0.0 && rec[1] == 0.0 && rec[5] == 0.0 && rec[7] == -1.0 { continue } // empty slot
            let o = pt([rec[0], rec[1]]); rec[0] = o[0]; rec[1] = o[1];
            if rec[4] > -1e8 || rec[5] > -1e8 || rec[6] < 1e8 || rec[7] < 1e8 { let a = pt([rec[4], rec[5]]); let b = pt([rec[6], rec[7]]);
                rec[4] = a[0].min(b[0]); rec[5] = a[1].min(b[1]); rec[6] = a[0].max(b[0]); rec[7] = a[1].max(b[1]) }
            let mm2 = mm(&m, &[rec[8], rec[9], rec[10], rec[11]]); rec[8..12].copy_from_slice(&mm2) }
        self.gtab = t; self.flags |= F_GROUPS;
    }
    /// 1.8.192: replace the whole scene with a stored level of detail (JRDM): its group table and its vertices, drawn as they
    /// are; nothing is tessellated, and no node is kept (no hits, no patches). Returns 0, -1 not a JRDM (or another version),
    /// -2 wrong length, -4 a group record or vertex this format does not carry (projective map, exact clip, unknown group,
    /// not finite). The scene is unchanged on error.
    pub fn load_mesh(&mut self, b: &[u8]) -> i32 {
        let Some(w) = words(b, b"JRDM") else { return -1 }; if w.len() < 6 { return -2 }
        let (ng, nv) = (w[4] as usize, w[5] as usize);
        if ng == 0 || w.len() != 6usize.saturating_add(ng.saturating_mul(GW)).saturating_add(nv.saturating_mul(4)) { return -2 }
        let g: Vec<f32> = w[6..6 + ng * GW].iter().map(|&x| f32::from_bits(x)).collect();
        if !g.iter().all(|v| v.is_finite()) { return -4 }
        for rec in g.chunks_exact(GW) { if rec[12..16] != [0.0, 0.0, 1.0, 0.0] { return -4 } if rec[16..].iter().any(|v| *v != 0.0) { return -4 } }
        let vw = &w[6 + ng * GW..]; let mut verts = Vec::with_capacity(nv);
        for c in vw.chunks_exact(4) { let (x, y) = (f32::from_bits(c[0]), f32::from_bits(c[1])); if !(x.is_finite() && y.is_finite()) || c[3] as usize >= ng { return -4 } verts.push([c[0], c[1], c[2], c[3]]) }
        let (wd, hd, dd, th, bu) = (self.w, self.h, self.dpr, self.thr, self.budget); let ev = std::mem::take(&mut self.events);
        *self = DlScene::new(); self.w = wd; self.h = hd; self.dpr = dd; self.events = ev; self.thr = th; self.budget = bu; self.uniform();
        self.mesh = Some(g); self.verts = verts; self.ranges = if nv > 0 { vec![0, nv as u32] } else { vec![] }; self.rstale = false;
        self.flags |= F_REALLOC | F_VERTS | F_RANGES; self.groups_update(); 0
    }
    /// 1.8.192: this scene as a stored level of detail (JRDM, see load_mesh): its vertices in paint order (draw ranges joined,
    /// slack left out) and its group table with the root at identity. Err: -4 a group the format does not carry (projective map
    /// or exact clip), -6 a node not tessellated (outside the scene's reach: make the scene as big as what it draws), -7 the
    /// root group is transformed. A mesh scene exports what it loaded.
    pub fn mesh_export(&mut self) -> Result<Vec<u8>, i32> {
        let r = self.groups.get(0).and_then(|g| g.as_ref()).ok_or(-7)?;
        if self.mesh.is_none() {
            if r.lm != I4 || r.lt != [0.0, 0.0] || r.lp.is_some() { return Err(-7) }
            if self.groups.iter().flatten().any(|g| g.pj || g.ex) { return Err(-4) }
            if self.nodes.iter().flatten().any(|n| n.lazy && n.flags & NF_HIDDEN == 0 && !n.items.is_empty()) { return Err(-6) }
        }
        let gt: Vec<f32> = match &self.mesh { Some(b) => b.clone(), None => self.gtab.clone() };
        let rg = self.ranges().clone(); let mut vs: Vec<[u32; 4]> = vec![];
        for p in rg.chunks_exact(2) { vs.extend_from_slice(&self.verts[p[0] as usize..(p[0] + p[1]) as usize]) }
        let mut o: Vec<u32> = Vec::with_capacity(6 + gt.len() + vs.len() * 4);
        o.extend_from_slice(&[u32::from_le_bytes(*b"JRDM"), 1, self.w.to_bits(), self.h.to_bits(), (gt.len() / GW) as u32, vs.len() as u32]);
        o.extend(gt.iter().map(|v| v.to_bits())); for v in &vs { o.extend_from_slice(v) }
        Ok(o.iter().flat_map(|w| w.to_le_bytes()).collect())
    }
    /// replace the whole scene with a draw list. Returns 0 or a negative error (scene unchanged).
    pub fn load(&mut self, b: &[u8]) -> i32 {
        let Some(w) = words(b, b"JRDL") else { return -1 }; let mut r = Ops { w: &w, i: 2 };
        let Some(content) = parse_content(&mut r, false) else { return -2 };
        let (wd, hd, dd, th, bu) = (self.w, self.h, self.dpr, self.thr, self.budget); let ev = std::mem::take(&mut self.events);
        *self = DlScene::new(); self.w = wd; self.h = hd; self.dpr = dd; self.events = ev; self.thr = th; self.budget = bu; self.uniform();
        let mut sk = 0; self.insert(0, 0, content, &mut sk); self.groups_update(); self.compact(); sk
    }
    /// apply a patch (JRDP). Returns the number of ops skipped (unknown or duplicate ids), or a negative error (nothing applied).
    pub fn patch(&mut self, b: &[u8]) -> i32 {
        if self.mesh.is_some() { return -8 }
        let Some(w) = words(b, b"JRDP") else { return -1 }; let mut r = Ops { w: &w, i: 2 };
        let mut ops = vec![];
        while r.i < w.len() { let Some(op) = parse_patch_op(&mut r) else { return -2 }; ops.push(op) }
        // GPOSE: never with structural ops in the same patch (-7), and rotation or shear only on groups with no child groups (-3);
        // both checked here, before anything is applied
        let pose_only = !ops.is_empty() && ops.iter().all(|o| matches!(o, P::GPose(..)));
        if ops.iter().any(|o| matches!(o, P::GPose(..))) {
            if ops.iter().any(|o| matches!(o, P::Insert(..) | P::Append(..) | P::Remove(..))) { return -7 }
        }
        let mut sk = 0i32; let mut structure = false; let mut gdirty = false; let mut re: Vec<u32> = vec![];
        for op in ops { match op {
            P::Remove(id) => { match self.locate(id) { Some((p, k, ch)) => { if let Some(Some(g)) = self.groups.get_mut(p as usize) { g.kids.remove(k); }
                    match ch { Ch::N(n) => self.free_node(n), Ch::G(g) => { self.remove_group(g); gdirty = true } } structure = true }
                None => sk += 1 } }
            P::Insert(before, c) => { let (p, k) = if before == 0 { (0, usize::MAX) } else { match self.locate(before) { Some((p, k, _)) => (p, k), None => { sk += 1; continue } } };
                let k = if k == usize::MAX { self.groups[0].as_ref().map(|g| g.kids.len()).unwrap_or(0) } else { k };
                self.insert_ranked(p, k, c, &mut sk); structure = true; gdirty = true }
            P::Append(gidv, c) => { let Some(&g) = self.gid.get(&gidv) else { sk += 1; continue }; let k = self.groups[g as usize].as_ref().map(|x| x.kids.len()).unwrap_or(0); self.insert_ranked(g, k, c, &mut sk); structure = true; gdirty = true }
            // REPLACE: the node's items and hit rect become exactly the new ones (as after a fresh load); REPLACE_F also sets flags
            P::Replace(id, items, hit, nf) => { let Some(&n) = self.nid.get(&id) else { sk += 1; continue }; let nd = self.nodes[n as usize].as_mut().unwrap();
                if let Some(fl) = nf { nd.flags = fl & !NF_XF } nd.items = items; nd.hit = hit; if nd.hit.is_some() { nd.flags |= NF_HIT } re.push(n) }
            P::Xform(id, m) => { let Some(&n) = self.nid.get(&id) else { sk += 1; continue }; self.nodes[n as usize].as_mut().unwrap().xf = m; re.push(n) }
            P::Flags(id, fl) => { let Some(&n) = self.nid.get(&id) else { sk += 1; continue }; let nd = self.nodes[n as usize].as_mut().unwrap(); let geo = (nd.flags ^ fl) & NF_HIDDEN != 0; nd.flags = fl & !NF_XF;
                // dropping HIT also drops an explicit hit rect, so the node answers hit() exactly like a freshly loaded one
                if fl & NF_HIT == 0 && nd.hit.is_some() { nd.hit = None; bound(nd); nd.be = unsafe { FEPOCH }; self.reindex(n) } if geo { re.push(n) } }
            P::Color(id, c) => { let Some(&n) = self.nid.get(&id) else { sk += 1; continue }; let nd = self.nodes[n as usize].as_mut().unwrap();
                for it in &mut nd.items { set_col(it, c) }
                // colour only: rewrite the colour word of the slot in place (no re-tessellation)
                let (s, l) = (nd.start, nd.len); for v in &mut self.verts[s as usize..(s + l) as usize] { v[2] = c } self.mark(s, l) }
            P::ColorItem(id, i, c) => { let Some(&n) = self.nid.get(&id) else { sk += 1; continue }; let nd = self.nodes[n as usize].as_mut().unwrap();
                let Some(it) = nd.items.get_mut(i as usize) else { sk += 1; continue };
                set_col(it, c);
                // recolour only this item's vertices in place (its range inside the node slot)
                if nd.ix.len() == nd.items.len() { let a = if i == 0 { 0 } else { nd.ix[i as usize - 1] }; let b = nd.ix[i as usize]; let s = nd.start + a; let l = b - a;
                    for v in &mut self.verts[s as usize..(s + l) as usize] { v[2] = c } self.mark(s, l) } }
            P::Scroll(g, x, y) => { if !self.set_scroll(g, x, y, false) { sk += 1 } }
            P::GPose(g, m, o, t, a) => { let gi = if g == 0 { 0 } else { match self.gid.get(&g) { Some(&i) => i, None => { sk += 1; continue } } };
                let gr = self.groups[gi as usize].as_mut().unwrap(); if gr.lm != m || gr.lo != o || gr.lt != t || gr.la != a { gr.lm = m; gr.lo = o; gr.lt = t; gr.la = a; gr.lp = None; gdirty = true } else if gr.lp.is_some() { gr.lp = None; gdirty = true } }
            P::GRect(g, rc, ct) => { let Some(&gi) = self.gid.get(&g) else { sk += 1; continue }; let gr = self.groups[gi as usize].as_mut().unwrap(); gr.rect = rc; gr.content = ct; gdirty = true; let (x, y) = (gr.scroll[0], gr.scroll[1]); self.set_scroll(g, x, y, false); }
        } }
        if structure { re.extend(self.zeros.iter().copied()) }
        re.sort(); re.dedup(); for n in re { self.retess(n) }
        if structure { self.ranges_update() } if gdirty { self.groups_update() } self.sweep();
        if pose_only { return sk } // a pose moves nothing on the CPU: no compaction
        let live: u32 = self.resident.iter().filter_map(|&n| self.nodes[n as usize].as_ref()).map(|n| n.cap).sum();
        if self.ranges().len() > 128 || (self.verts.len() as u32 > 4096 && self.verts.len() as u32 > 2 * live) { self.compact() }
        sk
    }
    fn set_scroll(&mut self, gidv: u32, x: f32, y: f32, ev: bool) -> bool {
        let Some(&g) = self.gid.get(&gidv) else { return false }; let gr = self.groups[g as usize].as_mut().unwrap();
        let mx = (gr.content[0] - gr.rect[2]).max(0.0); let my = (gr.content[1] - gr.rect[3]).max(0.0);
        let nx = if gr.flags & GF_SX != 0 && x.is_finite() { x.clamp(0.0, mx) } else { 0.0 }; let ny = if gr.flags & GF_SY != 0 && y.is_finite() { y.clamp(0.0, my) } else { 0.0 };
        if nx != gr.scroll[0] || ny != gr.scroll[1] { gr.scroll = [nx, ny]; if ev { self.push_ev(EV_SCROLL, gidv, self.last, f(nx), f(ny), 0) } self.groups_update(); self.sweep() }
        true
    }
    pub fn scroll_of(&self, gidv: u32) -> [f32; 2] { self.gid.get(&gidv).and_then(|&g| self.groups[g as usize].as_ref()).map(|g| g.scroll).unwrap_or([0.0; 2]) }
    fn push_ev(&mut self, k: u32, id: u32, p: [f32; 2], a: u32, b: u32, c: u32) { if self.events.len() < 1024 * EVW { self.events.extend_from_slice(&[k, id, f(p[0]), f(p[1]), self.buttons, a, b, c, f(self.vp[0]), f(self.vp[1]), self.pid, self.mods]); } self.flags |= F_EVENTS }
    /// topmost node with a hit region under p (scene px), and the point in that node's content space
    pub fn hit(&self, p: [f32; 2]) -> (u32, [f32; 2]) {
        // candidates: nodes filed at the point's content y in every group whose clip holds the point; the topmost match wins
        let mut c = vec![];
        for (gi, g) in self.groups.iter().enumerate() { let Some(g) = g else { continue };
            if self.clip_ok(gi, p) { let Some(q) = g_content(g, p) else { continue }; self.near_y(gi as u32, q[1], q[1], &mut c) } }
        let mut c: Vec<(u64, u32)> = c.into_iter().map(|n| (self.rk(n), n)).collect(); c.sort_unstable_by(|a, b| b.cmp(a)); c.dedup();
        for (_, ni) in c { let Some(Some(n)) = self.nodes.get(ni as usize) else { continue }; if n.flags & NF_HIDDEN != 0 { continue }
            // per-run hit regions of rich text (their own ids), checked before the node's own region
            if !n.sh.is_empty() { let Some(Some(g)) = self.groups.get(n.group as usize) else { continue };
                if self.clip_ok(n.group as usize, p) { let Some(q) = g_content(g, p) else { continue };
                    for &(id, r) in n.sh.iter().rev() { let a = xf(&n.xf, [r[0], r[1]]); let b = xf(&n.xf, [r[0] + r[2], r[1] + r[3]]);
                        if q[0] >= a[0].min(b[0]) && q[1] >= a[1].min(b[1]) && q[0] < a[0].max(b[0]) && q[1] < a[1].max(b[1]) { return (id, q) } } } }
            if n.flags & NF_HIT == 0 { continue }
            let hb = match n.hit { Some(r) => { let q = [xf(&n.xf, [r[0], r[1]]), xf(&n.xf, [r[0] + r[2], r[1]]), xf(&n.xf, [r[0], r[1] + r[3]]), xf(&n.xf, [r[0] + r[2], r[1] + r[3]])];
                    [q.iter().map(|v| v[0]).fold(f32::MAX, f32::min), q.iter().map(|v| v[1]).fold(f32::MAX, f32::min), q.iter().map(|v| v[0]).fold(f32::MIN, f32::max), q.iter().map(|v| v[1]).fold(f32::MIN, f32::max)] }
                None => n.bb };
            let Some(Some(g)) = self.groups.get(n.group as usize) else { continue };
            if !self.clip_ok(n.group as usize, p) { continue }
            // a singular group transform (scale 0) draws nothing, so nothing in it can be hit
            let Some(q) = g_content(g, p) else { continue };
            if q[0] >= hb[0] && q[1] >= hb[1] && q[0] < hb[2] && q[1] < hb[3] { return (n.id, q) } }
        (NONE, p)
    }
    /// innermost scrollable group under p that can still move by (dx, dy) (or any scrollable when dx = dy = 0)
    fn scroller(&self, p: [f32; 2], dx: f32, dy: f32) -> Option<u32> {
        let mut best: Option<(u32, u32)> = None; // (depth, id)
        for (gi, g) in self.groups.iter().enumerate() { let Some(g) = g else { continue }; if g.flags & (GF_SX | GF_SY) == 0 || g.id == 0 { continue }
            if !self.clip_ok(gi, p) { continue }
            let mx = (g.content[0] - g.rect[2]).max(0.0); let my = (g.content[1] - g.rect[3]).max(0.0);
            let can = (dx == 0.0 && dy == 0.0) || (g.flags & GF_SX != 0 && ((dx > 0.0 && g.scroll[0] < mx) || (dx < 0.0 && g.scroll[0] > 0.0))) || (g.flags & GF_SY != 0 && ((dy > 0.0 && g.scroll[1] < my) || (dy < 0.0 && g.scroll[1] > 0.0)));
            if !can { continue } let mut d = 0; let mut q = g.parent; while q != NONE && q != 0 { d += 1; q = self.groups[q as usize].as_ref().map(|x| x.parent).unwrap_or(NONE) }
            if best.map(|b| d >= b.0).unwrap_or(true) { best = Some((d, g.id)) } }
        best.map(|b| b.1)
    }
    fn set_hover(&mut self, id: u32, q: [f32; 2]) {
        if id != self.hover { if self.hover != NONE { self.push_ev(EV_LEAVE, self.hover, q, 0, 0, 0) } if id != NONE { self.push_ev(EV_ENTER, id, q, 0, 0, 0) } self.hover = id;
            let c = id != NONE; if c != self.cursor { self.cursor = c; self.flags |= F_CURSOR } }
    }
    /// point p (scene px) in the content space of node `id` (its group's offset removed): coordinates for a captured node
    fn capq(&self, id: u32, p: [f32; 2]) -> [f32; 2] { match self.nid.get(&id).and_then(|&i| self.nodes.get(i as usize)).and_then(|n| n.as_ref()).and_then(|n| self.groups.get(n.group as usize)).and_then(|g| g.as_ref()) {
        Some(g) => g_content(g, p).unwrap_or([f32::NAN, f32::NAN]), None => p } }
    fn nflags(&self, id: u32) -> u32 { self.nid.get(&id).and_then(|&i| self.nodes.get(i as usize)).and_then(|n| n.as_ref()).map(|n| n.flags).unwrap_or(0) }
    /// kind: 0 move, 1 down, 2 up, 3 leave, 4 cancel. While a button is down the node that got DOWN is captured: MOVE (NF_MOVE),
    /// UP, DRAGSTART / DRAG / DRAGEND (NF_DRAG, after the threshold) go to it with coordinates in its content space, even outside it.
    /// A press on an NF_DRAG node never scroll-drags a group. mods: 1 shift, 2 ctrl, 4 alt, 8 meta.
    pub fn pointer(&mut self, kind: u32, x: f32, y: f32, buttons: u32) -> u32 { self.pointer2(kind, x, y, buttons, 1, 0) }
    pub fn pointer2(&mut self, kind: u32, x: f32, y: f32, buttons: u32, pid: u32, mods: u32) -> u32 {
        if !(x.is_finite() && y.is_finite()) { return self.flags } let p = [x, y]; self.buttons = buttons; self.pid = pid; self.mods = mods; self.vp = p;
        match kind {
            3 | 4 => { if kind == 4 && self.press != NONE { let q = self.capq(self.press, p); if self.dragging && self.pdrag { self.push_ev(EV_DRAGEND, self.press, q, 0, 0, 1) } self.push_ev(EV_CANCEL, self.press, q, 0, 0, 0) }
                self.press = NONE; self.down = None; self.dragging = false; self.pdrag = false; self.set_hover(NONE, p) }
            _ => {
                if kind == 0 { if let Some(d) = self.down {
                    if self.press != NONE && self.pdrag { let q = self.capq(self.press, p); let (dx, dy) = (x - d[0], y - d[1]);
                        if !self.dragging && (dx.abs() > self.thr || dy.abs() > self.thr) { self.dragging = true; self.push_ev(EV_DRAGSTART, self.press, q, f(dx), f(dy), 0) }
                        if self.dragging { self.push_ev(EV_DRAG, self.press, q, f(dx), f(dy), 0) } else if self.nflags(self.press) & NF_MOVE != 0 { self.push_ev(EV_MOVE, self.press, q, 0, 0, 0) }
                        self.last = p; return self.flags }
                    if self.drag != NONE {
                    if !self.dragging && ((x - d[0]).abs() > 4.0 || (y - d[1]).abs() > 4.0) { self.dragging = true; if self.press != NONE { self.push_ev(EV_CANCEL, self.press, p, 0, 0, 0); self.press = NONE } }
                    if self.dragging { let s = self.scroll_of(self.drag); let (dx, dy) = (self.last[0] - x, self.last[1] - y); self.last = p; self.set_scroll(self.drag, s[0] + dx, s[1] + dy, true); return self.flags } } } }
                self.last = p;
                let (id, q) = self.hit(p);
                self.set_hover(id, q);
                if kind == 0 { let cap = self.press != NONE && self.down.is_some(); let t = if cap { self.press } else { id };
                    if t != NONE && self.nflags(t) & NF_MOVE != 0 { let qq = if cap { self.capq(t, p) } else { q }; self.push_ev(EV_MOVE, t, qq, 0, 0, 0) } }
                if kind == 1 { self.down = Some(p); self.dragging = false; self.press = id; self.pdrag = id != NONE && self.nflags(id) & NF_DRAG != 0;
                    self.drag = if self.pdrag { NONE } else { self.scroller(p, 0.0, 0.0).unwrap_or(NONE) }; if id != NONE { self.push_ev(EV_DOWN, id, q, 0, 0, 0); self.focus = id } }
                if kind == 2 { if self.press != NONE { let pr = self.press; let qq = self.capq(pr, p); self.push_ev(EV_UP, pr, qq, 0, 0, 0);
                        if self.dragging && self.pdrag { self.push_ev(EV_DRAGEND, pr, qq, 0, 0, 0) } else if id == pr && !self.dragging { self.push_ev(EV_CLICK, id, q, 0, 0, 0) } }
                    else if id != NONE { self.push_ev(EV_UP, id, q, 0, 0, 0) }
                    self.press = NONE; self.down = None; self.dragging = false; self.pdrag = false }
            }
        }
        self.flags
    }
    pub fn wheel(&mut self, x: f32, y: f32, dx: f32, dy: f32) -> u32 {
        if !(x.is_finite() && y.is_finite() && dx.is_finite() && dy.is_finite()) { return self.flags } self.last = [x, y];
        match self.scroller([x, y], dx, dy) { Some(g) => { let s = self.scroll_of(g); self.set_scroll(g, s[0] + dx, s[1] + dy, true); }
            None => { let (id, q) = self.hit([x, y]); self.push_ev(EV_WHEEL, id, q, f(dx), f(dy), 0) } }
        self.flags
    }
    pub fn key(&mut self, down: bool, code: u32) -> u32 { let id = if self.focus != NONE { self.focus } else { self.hover }; let l = self.last; self.push_ev(if down { EV_KEYDOWN } else { EV_KEYUP }, id, l, 0, 0, code); self.flags }
    pub fn clean(&mut self) { self.dirty.clear(); self.flags &= F_EVENTS; }
    pub fn take_events(&mut self) { self.events.clear(); self.flags &= !F_EVENTS }
    pub fn cursor(&self) -> bool { self.cursor }
}

// ---------------- binary parsing (DL v1 / patches) ----------------
fn words(b: &[u8], magic: &[u8; 4]) -> Option<Vec<u32>> {
    if b.len() < 8 || b.len() % 4 != 0 || &b[0..4] != magic { return None }
    let w: Vec<u32> = b.chunks_exact(4).map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]])).collect(); if w[1] != 1 { return None } Some(w)
}
struct Ops<'a> { w: &'a [u32], i: usize }
impl<'a> Ops<'a> {
    fn peek(&self) -> Option<(u32, usize)> { let h = *self.w.get(self.i)?; Some((h >> 24, (h & 0xFF_FFFF) as usize)) }
    /// take op header + payload
    fn take(&mut self) -> Option<(u32, &'a [u32])> { let (op, n) = self.peek()?; let p = self.w.get(self.i + 1..self.i + 1 + n)?; self.i += 1 + n; Some((op, p)) }
}
fn fl(p: &[u32], i: usize) -> f32 { f32::from_bits(p[i]) }
fn need(p: &[u32], n: usize) -> Option<()> { if p.len() >= n { Some(()) } else { None } }
pub enum Content { N(Node), G(Group, Vec<Content>) }
fn path_subs(p: &[u32]) -> Option<Vec<Sub>> {
    let mut subs: Vec<Sub> = vec![]; let mut i = 0; let mut cur: Option<Sub> = None;
    let fin = |c: &mut Option<Sub>, subs: &mut Vec<Sub>| { if let Some(s) = c.take() { if !s.verbs.is_empty() { subs.push(s) } } };
    while i < p.len() { let v = p[i]; i += 1;
        let np = match v { 0 | 1 => 1, 2 => 2, 3 => 3, 4 => 0, _ => return None }; need(&p[i..], np * 2)?;
        let pts: Vec<[f32; 2]> = (0..np).map(|k| [fl(p, i + 2 * k), fl(p, i + 2 * k + 1)]).collect(); i += np * 2;
        match v { 0 => { fin(&mut cur, &mut subs); cur = Some(Sub { start: pts[0], verbs: vec![], pts: vec![], closed: true }) }
            4 => fin(&mut cur, &mut subs),
            _ => { let s = cur.get_or_insert_with(|| Sub { start: [0.0, 0.0], verbs: vec![], pts: vec![], closed: true }); s.verbs.push(v as u8 - 1); s.pts.extend(pts) } } }
    fin(&mut cur, &mut subs); Some(subs)
}
/// path verbs for a stroke: like path_subs, but a subpath is closed only by Z (verb 4)
fn stroke_subs(p: &[u32]) -> Option<Vec<Sub>> {
    let mut subs: Vec<Sub> = vec![]; let mut i = 0; let mut cur: Option<Sub> = None;
    let fin = |c: &mut Option<Sub>, subs: &mut Vec<Sub>| { if let Some(s) = c.take() { subs.push(s) } };
    while i < p.len() { let v = p[i]; i += 1;
        let np = match v { 0 | 1 => 1, 2 => 2, 3 => 3, 4 => 0, _ => return None }; need(&p[i..], np * 2)?;
        let pts: Vec<[f32; 2]> = (0..np).map(|k| [fl(p, i + 2 * k), fl(p, i + 2 * k + 1)]).collect(); i += np * 2;
        match v { 0 => { fin(&mut cur, &mut subs); cur = Some(Sub { start: pts[0], verbs: vec![], pts: vec![], closed: false }) }
            4 => { if let Some(s) = cur.as_mut() { s.closed = true; let st = s.start; fin(&mut cur, &mut subs); cur = Some(Sub { start: st, verbs: vec![], pts: vec![], closed: false }) } }
            _ => { let s = cur.get_or_insert_with(|| Sub { start: [0.0, 0.0], verbs: vec![], pts: vec![], closed: false }); s.verbs.push(v as u8 - 1); s.pts.extend(pts) } } }
    fin(&mut cur, &mut subs);
    // a subpath left open with only its MoveTo after Z is not drawn; a lone MoveTo + nothing else draws nothing either (canvas)
    subs.retain(|s| !s.verbs.is_empty()); Some(subs)
}
/// most copies a TILE may make, and most items in one tile
pub const TILE_MAX: u32 = 4096; pub const TILE_ITEMS: u32 = 256;
/// what applies to the items still to come: a PAINT (the next item) and an open TILE (its next k items)
#[derive(Default)]
pub struct Pend { paint: Option<Paint>, tile: Option<(u32, u32, [f32; 2], usize, Option<Paint>, Vec<Item>)> }
impl Pend {
    /// a node or replace may not end inside a TILE (fail first: the whole list or patch is rejected)
    fn done(&self) -> Option<()> { if self.tile.is_some() { None } else { Some(()) } }
}
/// shape item ops: 2 rect, 3 rrect, 4 path, 5 text, 6 border, 7 hit, 8 text box, 9 rich text, 10 stroke, 11 paint (applies to the next item),
/// 12 tile (its next k items are one tiled item)
fn parse_item(op: u32, p: &[u32], items: &mut Vec<Item>, hit: &mut Option<[f32; 4]>, pend: &mut Pend) -> Option<()> {
    let n0 = items.len();
    match op {
        // TILE: nx, ny, dx, dy, k. A PAINT just before it paints the whole tiled item; PAINTs inside paint single items.
        12 => { need(p, 5)?; let (nx, ny, k) = (p[0], p[1], p[4]); let d = [fl(p, 2), fl(p, 3)];
            if pend.tile.is_some() || nx == 0 || ny == 0 || (nx as u64) * (ny as u64) > TILE_MAX as u64 || k == 0 || k > TILE_ITEMS || !d.iter().all(|v| v.is_finite()) { return None }
            pend.tile = Some((nx, ny, d, k as usize, pend.paint.take(), vec![])); return Some(()) }
        // STROKE: width, join, cap, miter limit, rgba, ndash, dash offset, ndash dash lengths, then path verbs
        10 => { need(p, 7)?; let nd = p[5] as usize; if nd > 4096 { return None } need(p, 7 + nd)?;
            let st = Style { width: fl(p, 0), join: p[1].min(2), cap: p[2].min(2), miter: if fl(p, 3).is_finite() { fl(p, 3) } else { 10.0 }, dash: (0..nd).map(|k| fl(p, 7 + k)).collect(), dash_off: fl(p, 6) };
            items.push(Item::Stroke { st, col: p[4], subs: stroke_subs(&p[7 + nd..])? }) }
        11 => { pend.paint = Some(crate::paint::parse(p)?); }
        2 => { need(p, 5)?; items.push(Item::Rect([fl(p, 0), fl(p, 1), fl(p, 2), fl(p, 3)], p[4])) }
        3 => { need(p, 6)?; items.push(Item::RRect([fl(p, 0), fl(p, 1), fl(p, 2), fl(p, 3), fl(p, 4)], p[5])) }
        6 => { need(p, 7)?; items.push(Item::Border([fl(p, 0), fl(p, 1), fl(p, 2), fl(p, 3), fl(p, 4), fl(p, 5)], p[6])) }
        4 => { need(p, 2)?; items.push(Item::Path { eo: p[0] & 1 == 1, col: p[1], subs: path_subs(&p[2..])? }) }
        5 => { need(p, 9)?; let n = p[8] as usize; need(p, 9 + n)?; items.push(Item::Text { x: fl(p, 0), y: fl(p, 1), size: fl(p, 2), col: p[3], font: p[4], maxw: fl(p, 5), align: p[6], flags: p[7] & 1, lh: 0.0, maxl: 0, cps: p[9..9 + n].to_vec() }) }
        // TEXTBOX: wrapped text (flags bit 1 ellipsis on the last line), line height (0 = 1.25 x size), max lines (0 = no limit)
        8 => { need(p, 11)?; let n = p[10] as usize; need(p, 11 + n)?; items.push(Item::Text { x: fl(p, 0), y: fl(p, 1), size: fl(p, 2), col: p[3], font: p[4], maxw: fl(p, 5), align: p[6], flags: (p[7] & 1) | 2, lh: fl(p, 8), maxl: p[9], cps: p[11..11 + n].to_vec() }) }
        7 => { need(p, 4)?; *hit = Some([fl(p, 0), fl(p, 1), fl(p, 2), fl(p, 3)]) }
        9 => items.push(Item::Rich(parse_rich(p)?)),
        _ => return None,
    }
    if items.len() > n0 { if let Some(pt) = pend.paint.take() { let it = items.pop().unwrap(); items.push(Item::Painted(Box::new(pt), Box::new(it))) } }
    if items.len() > n0 { if let Some(t) = pend.tile.as_mut() { let it = items.pop().unwrap();
        // rich text with hit runs has per-run hit regions, which a tile does not repeat: refused rather than dropped
        if let Item::Rich(r) = &it { if r.runs.iter().any(|x| x.hit != 0 && x.hit != NONE) { return None } }
        t.5.push(it); if t.5.len() == t.3 { let (nx, ny, d, _, pt, v) = pend.tile.take().unwrap(); let ti = Item::Tiled { nx, ny, d, items: v };
            items.push(match pt { Some(pt) => Item::Painted(Box::new(pt), Box::new(ti)), None => ti }) } } }
    Some(())
}
fn is_item(op: u32) -> bool { (2..=12).contains(&op) }
/// RICH: x, y (top of the first line), maxw, align, flags (bit 0 ellipsis), lh (line height factor, 0 = 1.25), maxl, nruns, then per
/// run: font, size, rgba, style (RS_*), bg rgba, pad, radius, hit id (0 = none), n, n codepoints
pub fn parse_rich(p: &[u32]) -> Option<Rich> { need(p, 8)?; let nr = p[7] as usize; if nr > 100_000 { return None } let mut i = 8; let mut runs = Vec::with_capacity(nr.min(256));
    for _ in 0..nr { need(&p[i..], 9)?; let n = p[i + 8] as usize; need(&p[i..], 9 + n)?;
        runs.push(Run { font: p[i], size: fl(p, i + 1), col: p[i + 2], style: p[i + 3], bg: p[i + 4], pad: fl(p, i + 5).max(0.0), rad: fl(p, i + 6), hit: p[i + 7], cps: p[i + 9..i + 9 + n].to_vec() }); i += 9 + n }
    Some(Rich { x: fl(p, 0), y: fl(p, 1), maxw: fl(p, 2), align: p[3], flags: p[4], lh: fl(p, 5), maxl: p[6], runs }) }
/// NODE (1) / GROUP_BEGIN (0x10) ... GROUP_END (0x11) sequence. In a patch (inner = true) it ends at END (0x2F).
fn parse_content(r: &mut Ops, inner: bool) -> Option<Vec<Content>> {
    let mut stack: Vec<(Group, Vec<Content>)> = vec![]; let mut top: Vec<Content> = vec![];
    loop {
        let Some((op, _)) = r.peek() else { break };
        if inner && op == 0x2F { r.take(); break }
        let (op, p) = r.take()?;
        let list = match stack.last_mut() { Some(s) => &mut s.1, None => &mut top };
        match op {
            1 => { need(p, 2)?; let fl_ = p[1]; let xf_ = if fl_ & NF_XF != 0 { need(p, 8)?; [fl(p, 2), fl(p, 3), fl(p, 4), fl(p, 5), fl(p, 6), fl(p, 7)] } else { IDM };
                let mut n = Node { id: p[0], group: 0, flags: fl_ & !NF_XF, xf: xf_, items: vec![], hit: None, start: 0, len: 0, cap: 0, bb: [0.0; 4], lazy: false, ix: vec![], sh: vec![], be: 0 };
                let mut pend = Pend::default(); while let Some((o2, _)) = r.peek() { if !is_item(o2) { break } let (o2, p2) = r.take()?; parse_item(o2, p2, &mut n.items, &mut n.hit, &mut pend)? } pend.done()?;
                if n.hit.is_some() { n.flags |= NF_HIT } // a HIT item implies the HIT flag (one source of truth for hit())
                list.push(Content::N(n)) }
            0x10 => { need(p, 8)?; stack.push((Group { id: p[0], parent: 0, flags: p[1], rect: [fl(p, 2), fl(p, 3), fl(p, 4).max(0.0), fl(p, 5).max(0.0)], content: [fl(p, 6), fl(p, 7)], scroll: [0.0; 2], kids: vec![], off: [0.0; 2], clip: [0.0; 4], lm: I4, lo: [0.0; 2], m: I4, la: 1.0, a: 1.0, lt: [0.0; 2], lp: None, w: I9, pj: false, ex: false, ki: I9, cr: [0.0; 4], first: 0, link: 0 }, vec![])) }
            0x11 => { let (g, k) = stack.pop()?; let list = match stack.last_mut() { Some(s) => &mut s.1, None => &mut top }; list.push(Content::G(g, k)) }
            _ => return None,
        }
    }
    if !stack.is_empty() { return None } Some(top)
}
pub enum P { Remove(u32), Insert(u32, Vec<Content>), Append(u32, Vec<Content>), Replace(u32, Vec<Item>, Option<[f32; 4]>, Option<u32>), ColorItem(u32, u32, u32), Xform(u32, [f32; 6]), Flags(u32, u32), Color(u32, u32), Scroll(u32, f32, f32), GRect(u32, [f32; 4], [f32; 2]), GPose(u32, [f32; 4], [f32; 2], [f32; 2], f32) }
fn parse_patch_op(r: &mut Ops) -> Option<P> {
    let (op, p) = r.take()?;
    Some(match op {
        0x20 => { need(p, 1)?; P::Remove(p[0]) }
        0x21 => { need(p, 1)?; P::Insert(p[0], parse_content(r, true)?) }
        0x22 => { need(p, 1)?; P::Append(p[0], parse_content(r, true)?) }
        0x23 | 0x29 => { need(p, if op == 0x29 { 2 } else { 1 })?; let mut items = vec![]; let mut hit = None;
            let mut pend = Pend::default(); loop { let (o2, _) = r.peek()?; if o2 == 0x2F { r.take(); break } let (o2, p2) = r.take()?; if !is_item(o2) { return None } parse_item(o2, p2, &mut items, &mut hit, &mut pend)? } pend.done()?;
            P::Replace(p[0], items, hit, if op == 0x29 { Some(p[1]) } else { None }) }
        0x2A => { need(p, 3)?; P::ColorItem(p[0], p[1], p[2]) }
        0x24 => { need(p, 7)?; P::Xform(p[0], [fl(p, 1), fl(p, 2), fl(p, 3), fl(p, 4), fl(p, 5), fl(p, 6)]) }
        0x25 => { need(p, 3)?; P::Scroll(p[0], fl(p, 1), fl(p, 2)) }
        0x26 => { need(p, 2)?; P::Flags(p[0], p[1]) }
        0x27 => { need(p, 2)?; P::Color(p[0], p[1]) }
        // GPOSE: group id, a b c d, origin x y, translation x y, opacity (0..1): set_group_pose in a patch (no retessellation)
        0x2B => { need(p, 10)?; let v = [fl(p, 1), fl(p, 2), fl(p, 3), fl(p, 4), fl(p, 5), fl(p, 6), fl(p, 7), fl(p, 8), fl(p, 9)]; if !v.iter().all(|x| x.is_finite()) || !(0.0..=1.0).contains(&v[8]) { return None }
            P::GPose(p[0], [v[0], v[1], v[2], v[3]], [v[4], v[5]], [v[6], v[7]], v[8]) }
        0x28 => { need(p, 7)?; P::GRect(p[0], [fl(p, 1), fl(p, 2), fl(p, 3).max(0.0), fl(p, 4).max(0.0)], [fl(p, 5), fl(p, 6)]) }
        _ => return None,
    })
}

// ---------------- host ABI (jrd_*) ----------------
static mut SC: Vec<Option<DlScene>> = Vec::new();
static mut DIN: Vec<u8> = Vec::new();
fn sc(h: u32) -> Option<&'static mut DlScene> { unsafe { SC.get_mut((h as usize).wrapping_sub(1)).and_then(|s| s.as_mut()) } }
/// input buffer for jrd_load / jrd_patch / jrd_font / jrd_measure (n bytes); valid until the next jrd_alloc
#[no_mangle] pub extern "C" fn jrd_alloc(n: u32) -> *mut u8 { unsafe { DIN = vec![0; n as usize]; DIN.as_mut_ptr() } }
#[no_mangle] pub extern "C" fn jrd_create(w: f32, h: f32, dpr: f32) -> u32 { unsafe {
    let mut s = DlScene::new(); s.resize(w, h, dpr); s.compact();
    let i = match SC.iter().position(|x| x.is_none()) { Some(i) => { SC[i] = Some(s); i } None => { SC.push(Some(s)); SC.len() - 1 } }; i as u32 + 1 } }
#[no_mangle] pub extern "C" fn jrd_free(h: u32) { unsafe { if let Some(s) = SC.get_mut((h as usize).wrapping_sub(1)) { *s = None } } }
#[no_mangle] pub extern "C" fn jrd_load(h: u32) -> i32 { match sc(h) { Some(s) => unsafe { s.load(&DIN) }, None => -3 } }
/// 1.8.192: load a stored level of detail (JRDM) from the input buffer; see DlScene::load_mesh (-3 no such scene)
#[no_mangle] pub extern "C" fn jrd_load_mesh(h: u32) -> i32 { match sc(h) { Some(s) => unsafe { s.load_mesh(&DIN) }, None => -3 } }
static mut MOUT: Vec<u8> = Vec::new();
/// 1.8.192: the scene as a stored level of detail (JRDM): its byte length, readable at jrd_ptr / jrd_len k = 7 until the next
/// export, or a negative error (DlScene::mesh_export; -3 no such scene)
#[no_mangle] pub extern "C" fn jrd_export_mesh(h: u32) -> i32 { match sc(h) { Some(s) => match s.mesh_export() { Ok(b) => unsafe { MOUT = b; MOUT.len() as i32 }, Err(e) => e }, None => -3 } }
#[no_mangle] pub extern "C" fn jrd_patch(h: u32) -> i32 { match sc(h) { Some(s) => unsafe { s.patch(&DIN) }, None => -3 } }
#[no_mangle] pub extern "C" fn jrd_resize(h: u32, w: f32, hh: f32, dpr: f32) -> u32 { sc(h).map(|s| s.resize(w, hh, dpr)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_compact(h: u32) -> u32 { sc(h).map(|s| { s.compact(); s.flags }).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_pointer(h: u32, kind: u32, x: f32, y: f32, buttons: u32) -> u32 { sc(h).map(|s| s.pointer(kind, x, y, buttons)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_pointer2(h: u32, kind: u32, x: f32, y: f32, buttons: u32, pid: u32, mods: u32) -> u32 { sc(h).map(|s| s.pointer2(kind, x, y, buttons, pid, mods)).unwrap_or(0) }
/// drag threshold in scene px (default 4): a press on an NF_DRAG node becomes a drag once it moves farther than this on x or y
#[no_mangle] pub extern "C" fn jrd_drag_threshold(h: u32, px: f32) { if let Some(s) = sc(h) { if px.is_finite() && px >= 0.0 { s.thr = px } } }
#[no_mangle] pub extern "C" fn jrd_wheel(h: u32, x: f32, y: f32, dx: f32, dy: f32) -> u32 { sc(h).map(|s| s.wheel(x, y, dx, dy)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_key(h: u32, down: u32, code: u32) -> u32 { sc(h).map(|s| s.key(down != 0, code)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_scroll(h: u32, gid: u32, x: f32, y: f32) -> u32 { sc(h).map(|s| { s.set_scroll(gid, x, y, false); s.flags }).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_scroll_x(h: u32, gid: u32) -> f32 { sc(h).map(|s| s.scroll_of(gid)[0]).unwrap_or(0.0) }
#[no_mangle] pub extern "C" fn jrd_scroll_y(h: u32, gid: u32) -> f32 { sc(h).map(|s| s.scroll_of(gid)[1]).unwrap_or(0.0) }
/// innermost scrollable group (id) under (x, y), or u32::MAX
#[no_mangle] pub extern "C" fn jrd_scroll_at(h: u32, x: f32, y: f32) -> u32 { sc(h).and_then(|s| s.scroller([x, y], 0.0, 0.0)).unwrap_or(NONE) }
/// flags of node `id` (0 if unknown)
#[no_mangle] pub extern "C" fn jrd_node_flags(h: u32, id: u32) -> u32 { sc(h).map(|s| s.nflags(id)).unwrap_or(0) }
#[no_mangle] pub extern "C" fn jrd_hit(h: u32, x: f32, y: f32) -> u32 { sc(h).map(|s| s.hit([x, y]).0).unwrap_or(NONE) }
#[no_mangle] pub extern "C" fn jrd_flags(h: u32) -> u32 { sc(h).map(|s| s.flags | if s.cursor { F_CURSOR_PTR } else { 0 } | if s.pending { F_PENDING } else { 0 }).unwrap_or(0) }
/// vertex budget for tessellating off-screen-margin nodes per sweep (scroll, patch, resize); 0 (default) = no limit
#[no_mangle] pub extern "C" fn jrd_budget(h: u32, verts: u32) { if let Some(s) = sc(h) { s.budget = verts } }
/// tessellate margin nodes a budgeted sweep left lazy, up to `verts` vertices (0 = all); returns jrd_flags (F_PENDING while some remain)
#[no_mangle] pub extern "C" fn jrd_work(h: u32, verts: u32) -> u32 { sc(h).map(|s| { s.work(verts); 0 }).unwrap_or(0); jrd_flags(h) }
#[no_mangle] pub extern "C" fn jrd_clean(h: u32) { if let Some(s) = sc(h) { s.clean() } }
#[no_mangle] pub extern "C" fn jrd_events_clear(h: u32) { if let Some(s) = sc(h) { s.take_events() } }
/// k: 0 vertices (16 B each), 1 group table (48 B each: offset xy + 2 pad, clip x0 y0 x1 y1, matrix a b c d), 2 uniform (32 B), 3 draw ranges (u32 first, count), 4 dirty vertex ranges
/// (u32 first, count), 5 events (32 B each), 6 WGSL source
#[no_mangle] pub extern "C" fn jrd_ptr(h: u32, k: u32) -> *const u8 {
    if k == 6 { return SHADER_DL.as_ptr() } if k == 7 { return unsafe { MOUT.as_ptr() } }
    match sc(h) { Some(s) => match k { 0 => s.verts.as_ptr() as _, 1 => s.gtab.as_ptr() as _, 2 => s.uni.as_ptr() as _, 3 => s.ranges().as_ptr() as _, 4 => s.dirty.as_ptr() as _, 5 => s.events.as_ptr() as _, _ => core::ptr::null() }, None => core::ptr::null() } }
#[no_mangle] pub extern "C" fn jrd_len(h: u32, k: u32) -> u32 {
    if k == 6 { return SHADER_DL.len() as u32 } if k == 7 { return unsafe { MOUT.len() as u32 } }
    match sc(h) { Some(s) => (match k { 0 => s.verts.len() * 16, 1 => s.gtab.len() * 4, 2 => 32, 3 => s.ranges().len() * 4, 4 => s.dirty.len() * 8, 5 => s.events.len() * 4, _ => 0 }) as u32, None => 0 } }
/// load a JRF font from the input buffer; returns a font id (>= 0) or -1
#[no_mangle] pub extern "C" fn jrd_font() -> i32 { unsafe { match Font::parse(&DIN) { Some(f) => { FONTS.push(Some(f)); FEPOCH = FEPOCH.wrapping_add(1).max(1); FONTS.len() as i32 - 1 } None => -1 } } }
fn cps_in() -> Vec<u32> { unsafe { DIN.chunks_exact(4).map(|c| u32::from_le_bytes([c[0], c[1], c[2], c[3]])).collect() } }
/// width in px of the codepoints (u32 LE) in the input buffer at this size
#[no_mangle] pub extern "C" fn jrd_measure(font: u32, size: f32) -> f32 { unsafe { match FONTS.get(font as usize) { Some(Some(f)) => f.width(&cps_in(), size), _ => -1.0 } } }
/// number of codepoints from the input buffer that fit in maxw; with ell != 0 the ellipsis width is reserved when truncating
#[no_mangle] pub extern "C" fn jrd_fit(font: u32, size: f32, maxw: f32, ell: u32) -> u32 { unsafe { match FONTS.get(font as usize) { Some(Some(f)) => {
    let e = if ell != 0 { f.width(&f.ellipsis(), size) } else { 0.0 }; f.fit(&cps_in(), size, maxw, e) as u32 } _ => 0 } } }
#[no_mangle] pub extern "C" fn jrd_font_metrics(font: u32, k: u32) -> f32 { unsafe { match FONTS.get(font as usize) { Some(Some(f)) => match k { 0 => f.upm, 1 => f.asc, 2 => f.desc, _ => (f.glyphs.len() - 1) as f32 }, _ => 0.0 } } }
/// 1 if the font has a real glyph for cp (else text draws the notdef box there)
#[no_mangle] pub extern "C" fn jrd_has_glyph(font: u32, cp: u32) -> u32 { unsafe { match FONTS.get(font as usize) { Some(Some(f)) => f.has(cp) as u32, _ => 0 } } }
/// i-th covered codepoint (0 <= i < glyph count, notdef excluded), or u32::MAX past the end
#[no_mangle] pub extern "C" fn jrd_glyph_cp(font: u32, i: u32) -> u32 { unsafe { match FONTS.get(font as usize) { Some(Some(f)) if (i as usize) + 1 < f.glyphs.len() => f.glyphs[i as usize].cp, _ => u32::MAX } } }
static mut WOUT: Vec<u32> = Vec::new();
/// word-wrap the codepoints in the input buffer; returns the line count (0 for an unknown font). Lines are readable at
/// jrd_wrap_ptr() as WRAPW (6) u32 each: start, end (codepoint indices, end excludes trailing spaces), ellipsis flag, width,
/// top, baseline (f32 px). lh is the line height in px (0, negative or not finite = 1.25 x size, so a host that omits the
/// argument gets the default). top and baseline come from wrap_lines, the same metrics rich_layout uses for a one-run layout
/// at y = 0; jrd_wrap does not move or redraw anything (TEXTBOX still puts line i's baseline at y + i x lh).
#[no_mangle] pub extern "C" fn jrd_wrap(font: u32, size: f32, maxw: f32, maxl: u32, ell: u32, lh: f32) -> u32 { unsafe { WOUT.clear(); let Some(Some(f)) = FONTS.get(font as usize) else { return 0 };
    let c = cps_in(); let ls = f.wrap(&c, size, maxw, maxl, ell != 0); let ew = f.width(&f.ellipsis(), size); let tb = f.wrap_lines(ls.len(), size, lh);
    for (&(a, b, e), &(top, base)) in ls.iter().zip(tb.iter()) { let w = f.width(&c[a as usize..b as usize], size) + if e { ew } else { 0.0 }; WOUT.extend_from_slice(&[a, b, e as u32, w.to_bits(), top.to_bits(), base.to_bits()]) } ls.len() as u32 } }
/// words per jrd_wrap line record
pub const WRAPW: usize = 6;
/// set group `gid`'s transform (0 = the root group): x' = a x + c y, y' = b x + d y about (ox, oy) in the group's content px,
/// applied on the GPU before the group's offset; no retessellation. Returns 0, -1 unknown group, -2 not finite, -3 rotation
/// or shear on a group with child groups, -5 no such scene. See DlScene::set_group_xform.
#[no_mangle] pub extern "C" fn jrd_group_xform(h: u32, gid: u32, a: f32, b: f32, c: f32, d: f32, ox: f32, oy: f32) -> i32 { match sc(h) { Some(s) => s.set_group_xform(gid, [a, b, c, d], [ox, oy]), None => -5 } }
/// set group `gid`'s transform and opacity (0..1) in one step, on the GPU, no retessellation: for loops that move, scale and fade
/// a part every frame. Returns 0, -1 unknown group, -2 not finite, -3 rotation or shear on a group with child groups, -5 no such
/// scene, -6 opacity outside 0..1. See DlScene::set_group_pose.
#[no_mangle] pub extern "C" fn jrd_group_pose(h: u32, gid: u32, a: f32, b: f32, c: f32, d: f32, ox: f32, oy: f32, tx: f32, ty: f32, al: f32) -> i32 { match sc(h) { Some(s) => s.set_group_pose(gid, [a, b, c, d], [ox, oy], [tx, ty], al), None => -5 } }
/// set group `gid`'s own transform to a projective 3x3 (row-major h0..h8, x' = (h0 x + h1 y + h2) / (h6 x + h7 y + h8)) on the GPU,
/// no retessellation; child groups and their clips follow it. Returns 0, -1 unknown group, -2 not finite, -5 no such scene.
/// See DlScene::set_group_matrix.
#[no_mangle] pub extern "C" fn jrd_group_matrix(h: u32, gid: u32, h0: f32, h1: f32, h2: f32, h3: f32, h4: f32, h5: f32, h6: f32, h7: f32, h8: f32) -> i32 { match sc(h) { Some(s) => s.set_group_matrix(gid, [h0, h1, h2, h3, h4, h5, h6, h7, h8]), None => -5 } }
/// set only group `gid`'s opacity (0..1); codes as jrd_group_pose
#[no_mangle] pub extern "C" fn jrd_group_alpha(h: u32, gid: u32, al: f32) -> i32 { match sc(h) { Some(s) => s.set_group_alpha(gid, al), None => -5 } }
/// group `gid`'s own opacity, or -1 (unknown group or scene)
#[no_mangle] pub extern "C" fn jrd_group_get_alpha(h: u32, gid: u32) -> f32 { match sc(h) { Some(s) => s.group_alpha(gid).unwrap_or(-1.0), None => -1.0 } }
/// retessellate group `gid` (and its child groups) at its current transform's scale; returns the node count, -1 unknown
/// group, -5 no such scene
#[no_mangle] pub extern "C" fn jrd_group_retess(h: u32, gid: u32) -> i32 { match sc(h) { Some(s) => s.retess_group(gid), None => -5 } }
/// largest stretch of group `gid`'s composed transform (>= 1; 1 for identity), what retess_group would tessellate for; -1 unknown
#[no_mangle] pub extern "C" fn jrd_group_scale(h: u32, gid: u32) -> f32 { match sc(h) { Some(s) => { let gi = if gid == 0 { Some(0) } else { s.gid.get(&gid).copied() }; match gi { Some(g) => s.gscale(g), None => -1.0 } } None => -1.0 } }
/// caret stops: n + 1 cumulative x offsets (f32 px) of the codepoints in the input buffer, at jrd_wrap_ptr(); returns n + 1
#[no_mangle] pub extern "C" fn jrd_advances(font: u32, size: f32) -> u32 { unsafe { WOUT.clear(); let Some(Some(f)) = FONTS.get(font as usize) else { return 0 }; let k = size / f.upm; let mut x = 0.0f32; WOUT.push(0f32.to_bits());
    for c in cps_in() { x += f.adv(c) * k; WOUT.push(x.to_bits()) } WOUT.len() as u32 } }
/// rich text layout of the RICH item payload (u32 words) in the input buffer. Returns the line count L; at jrd_wrap_ptr(): L line
/// records (top, baseline, height, width as f32, 4 words) then the frag records (run, start, end, line as u32, then box x, y, w, h,
/// text x as f32, ellipsis u32: 10 words); jrd_rich_frags() gives the frag count
static mut RFR: u32 = 0;
#[no_mangle] pub extern "C" fn jrd_rich() -> u32 { unsafe { WOUT.clear(); RFR = 0; let w = cps_in(); let Some(t) = parse_rich(&w) else { return 0 }; let (ls, fs) = rich_layout(&t);
    for l in &ls { WOUT.extend_from_slice(&[l.top.to_bits(), l.base.to_bits(), l.h.to_bits(), l.w.to_bits()]) }
    for fr in &fs { let b = frag_box(&t, &ls[fr.line as usize], fr); WOUT.extend_from_slice(&[fr.run, fr.a, fr.b, fr.line, b[0].to_bits(), b[1].to_bits(), b[2].to_bits(), b[3].to_bits(), fr.tx.to_bits(), fr.ell as u32]) }
    RFR = fs.len() as u32; ls.len() as u32 } }
#[no_mangle] pub extern "C" fn jrd_rich_frags() -> u32 { unsafe { RFR } }
#[no_mangle] pub extern "C" fn jrd_wrap_ptr() -> *const u8 { unsafe { WOUT.as_ptr() as _ } }
#[cfg(target_arch = "wasm32")] #[no_mangle] pub extern "C" fn jrd_mem_pages() -> u32 { core::arch::wasm32::memory_size(0) as u32 }
/// test hook: tessellate the contours in the input buffer (u32 n contours, then per contour u32 npts + f32 pairs) with rule eo;
/// returns the triangle point count; triangles are readable at jrd_ptr(0, 7)-like buffer via jrt_ptr/jrt_len
static mut TOUT: Vec<[f32; 2]> = Vec::new();
#[no_mangle] pub extern "C" fn jrt_tess(eo: u32) -> i32 { let w = cps_in(); let mut i = 0; let mut cs: Vec<Vec<[f32; 2]>> = vec![];
    let Some(&n) = w.get(0) else { return -1 }; i += 1;
    for _ in 0..n { let Some(&m) = w.get(i) else { return -1 }; i += 1; let m = m as usize; let Some(s) = w.get(i..i + 2 * m) else { return -1 };
        cs.push(s.chunks_exact(2).map(|c| [f32::from_bits(c[0]), f32::from_bits(c[1])]).collect()); i += 2 * m }
    let c: Vec<&[[f32; 2]]> = cs.iter().map(|v| &v[..]).collect(); unsafe { TOUT.clear(); tess(&c, eo != 0, &mut TOUT); TOUT.len() as i32 } }
#[no_mangle] pub extern "C" fn jrt_ptr() -> *const u8 { unsafe { TOUT.as_ptr() as _ } }
static mut EOUT: Vec<f32> = Vec::new();
/// test hook: ear clip (legacy fill_poly with the robust fallback on) of one contour from the input buffer; returns vertex count,
/// vertices at jrt_ear_ptr() as [x, y, id, a] f32 records
#[no_mangle] pub extern "C" fn jrt_ear() -> i32 { let w = cps_in(); let Some(&m) = w.get(0) else { return -1 }; let Some(s) = w.get(1..1 + 2 * m as usize) else { return -1 };
    let p: Vec<[f32; 2]> = s.chunks_exact(2).map(|c| [f32::from_bits(c[0]), f32::from_bits(c[1])]).collect();
    unsafe { let r = crate::geom::ROBUST; crate::geom::ROBUST = true; EOUT.clear(); crate::geom::fill_poly(&mut EOUT, &p, 0, 1.0); crate::geom::ROBUST = r; (EOUT.len() / 4) as i32 } }
#[no_mangle] pub extern "C" fn jrt_ear_ptr() -> *const u8 { unsafe { EOUT.as_ptr() as _ } }

#[cfg(test)]
mod xform_tests {
    //! Group transforms (GPU 2x2 + origin per group) and wrap baselines. FONTS is global, so the font test holds LOCK.
    use super::*;
    static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    fn fb(v: f32) -> u32 { v.to_bits() }
    fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
    fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
    const G: u32 = 7; const P: u32 = 8; const C: u32 = 9;
    /// root: a rect node; group G (scrolls y, at 20,30): rrect + hit node 100; group P at 10,10 with child group C
    fn scene() -> DlScene {
        let mut w = vec![0x4C44524A, 1];
        w.extend(op(1, &[1, 0])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(400.0), fb(300.0), 0xFFFFFFFF]));
        w.extend(op(0x10, &[G, 2, fb(20.0), fb(30.0), fb(200.0), fb(150.0), fb(200.0), fb(600.0)]));
        w.extend(op(1, &[100, 1])); w.extend(op(3, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0), fb(6.0), 0x336699FF])); w.extend(op(7, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0)]));
        w.extend(op(0x11, &[]));
        w.extend(op(0x10, &[P, 0, fb(10.0), fb(10.0), fb(100.0), fb(100.0), fb(100.0), fb(100.0)]));
        w.extend(op(0x10, &[C, 0, fb(0.0), fb(0.0), fb(50.0), fb(50.0), fb(50.0), fb(50.0)]));
        w.extend(op(1, &[200, 1])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(10.0), fb(10.0), 0xFF0000FF]));
        w.extend(op(0x11, &[])); w.extend(op(0x11, &[]));
        let mut s = DlScene::new(); s.resize(400.0, 300.0, 2.0); assert_eq!(s.load(&bytes(&w)), 0); s.clean(); s
    }
    fn rec(s: &DlScene, gid: u32) -> [f32; 12] { let gi = if gid == 0 { 0 } else { s.gid[&gid] } as usize; let mut r = [0.0; 12]; r.copy_from_slice(&s.gtab[gi * GW..gi * GW + 12]); r }

    #[test] fn group_records_are_128_bytes_and_identity_by_default() {
        let s = scene(); assert_eq!(s.gtab.len(), s.groups.len() * GW);
        for g in 0..s.groups.len() { assert_eq!(&s.gtab[g * GW + 8..g * GW + 12], &I4[..], "group {g} matrix"); assert_eq!(&s.gtab[g * GW + 12..g * GW + 16], &[0.0, 0.0, 1.0, 0.0], "group {g} projective row"); assert!(s.gtab[g * GW + 16..g * GW + 32].iter().all(|v| v.to_bits() == 0), "group {g} exact clip words") }
        let r = rec(&s, G); assert_eq!(&r[0..4], &[20.0, 30.0, 0.0, 0.0]); assert_eq!(&r[4..8], &[20.0, 30.0, 220.0, 180.0]);
        let r = rec(&s, C); assert_eq!(&r[0..2], &[10.0, 10.0]); assert_eq!(&r[4..8], &[10.0, 10.0, 60.0, 60.0]);
    }
    #[test] fn transform_is_a_group_table_write_with_no_retess() {
        let mut s = scene(); let v0 = s.verts.clone(); let r0 = s.ranges().clone(); let nodes0: Vec<(u32, u32, u32)> = s.nodes.iter().flatten().map(|n| (n.start, n.len, n.cap)).collect();
        assert_eq!(s.set_group_xform(G, [2.0, 0.0, 0.0, 2.0], [100.0, 50.0]), 0);
        assert_eq!(s.flags & (F_VERTS | F_REALLOC | F_RANGES), 0, "no vertex, slot or range change"); assert!(s.dirty.is_empty()); assert!(s.flags & F_GROUPS != 0);
        assert_eq!(s.verts, v0); assert_eq!(*s.ranges(), r0); assert_eq!(nodes0, s.nodes.iter().flatten().map(|n| (n.start, n.len, n.cap)).collect::<Vec<_>>());
        // t = offset + (o - M o) = (20, 30) + (100 - 200, 50 - 100)
        let r = rec(&s, G); assert_eq!(&r[0..2], &[-80.0, -20.0]); assert_eq!(&r[8..12], &[2.0, 0.0, 0.0, 2.0]);
        // the clip is the group's own rect, untouched by its own transform
        assert_eq!(&r[4..8], &[20.0, 30.0, 220.0, 180.0]);
        assert_eq!(s.group_xform(G), Some(([2.0, 0.0, 0.0, 2.0], [100.0, 50.0])));
        // back to identity: the table is exactly the original again
        let s0 = scene(); s.set_group_xform(G, I4, [0.0, 0.0]); assert_eq!(s.gtab, s0.gtab);
    }
    #[test] fn hit_test_inverts_the_group_transform() {
        let mut s = scene();
        // identity: node 100's hit rect is content 10..30, scene 30..50 x 40..60
        assert_eq!(s.hit([35.0, 45.0]).0, 100); assert_eq!(s.hit([55.0, 45.0]).0, NONE);
        // scale 2 about content (0, 0): content 10..30 -> scene 20 + 20..60 = 40..80 (clip 20..220)
        s.set_group_xform(G, [2.0, 0.0, 0.0, 2.0], [0.0, 0.0]);
        assert_eq!(s.hit([35.0, 45.0]).0, NONE); let (id, q) = s.hit([70.0, 80.0]); assert_eq!(id, 100); assert_eq!(q, [25.0, 25.0]);
        // 90 degrees about the rect centre (20, 20): x' = -y, y' = x; the square maps onto itself, a point rotates
        s.set_group_xform(G, [0.0, 1.0, -1.0, 0.0], [20.0, 20.0]); let (id, q) = s.hit([20.0 + 12.0, 30.0 + 28.0]); assert_eq!(id, 100);
        // scene (32, 58) - offset (20, 30) = (12, 28); about (20, 20): (-8, 8) -> inverse (8, 8) -> content (28, 28)
        assert!((q[0] - 28.0).abs() < 1e-4 && (q[1] - 28.0).abs() < 1e-4, "q {q:?}");
        // singular: nothing drawn, nothing hit
        s.set_group_xform(G, [0.0; 4], [0.0, 0.0]); assert_eq!(s.hit([35.0, 45.0]).0, NONE); assert_eq!(s.hit([70.0, 80.0]).0, NONE);
    }
    #[test] fn rotation_point_maps_exactly() {
        let mut s = scene(); s.set_group_xform(G, [0.0, 1.0, -1.0, 0.0], [20.0, 20.0]);
        // content (12, 28): M (p - o) + o = (-(8), -8) + (20, 20) = (12, 12); scene = (32, 42); inverse gives (12, 28)
        let (id, q) = s.hit([32.0, 42.0]); assert_eq!(id, 100); assert!((q[0] - 12.0).abs() < 1e-4 && (q[1] - 28.0).abs() < 1e-4, "q {q:?}");
    }
    #[test] fn bad_transforms_fail_and_change_nothing() {
        let mut s = scene(); let t0 = s.gtab.clone();
        assert_eq!(s.set_group_xform(999, I4, [0.0, 0.0]), -1); assert_eq!(s.set_group_xform(G, [f32::NAN, 0.0, 0.0, 1.0], [0.0, 0.0]), -2);
        assert_eq!(s.set_group_xform(G, I4, [f32::INFINITY, 0.0]), -2);
        assert_eq!(s.gtab, t0);
        // rotation or shear on a group with child groups (was -3 before projective groups) is fine: the child clip becomes exact
        let mut s2 = scene(); assert_eq!(s2.set_group_xform(P, [0.0, 1.0, -1.0, 0.0], [0.0, 0.0]), 0); assert_eq!(s2.set_group_xform(P, [1.0, 0.0, 0.5, 1.0], [0.0, 0.0]), 0);
        // a patch that puts a group into a rotated group (was -4) is applied
        assert_eq!(s.set_group_xform(G, [0.0, 1.0, -1.0, 0.0], [0.0, 0.0]), 0); let n1 = s.nodes.iter().flatten().count();
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[1])); w.extend(op(1, &[300, 0])); w.extend(op(0x2F, &[]));
        w.extend(op(0x22, &[G])); w.extend(op(0x10, &[301, 0, fb(0.0), fb(0.0), fb(5.0), fb(5.0), fb(5.0), fb(5.0)])); w.extend(op(0x11, &[])); w.extend(op(0x2F, &[]));
        assert!(s.patch(&bytes(&w)) >= 0); assert!(s.nodes.iter().flatten().count() >= n1); assert!(s.gid.contains_key(&301));
        // via a node inserted into G earlier in the same patch
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[G])); w.extend(op(1, &[302, 0])); w.extend(op(0x2F, &[]));
        w.extend(op(0x21, &[302])); w.extend(op(0x10, &[303, 0, fb(0.0), fb(0.0), fb(5.0), fb(5.0), fb(5.0), fb(5.0)])); w.extend(op(0x11, &[])); w.extend(op(0x2F, &[]));
        assert!(s.patch(&bytes(&w)) >= 0); assert!(s.gid.contains_key(&303));
        // nodes into a rotated group are fine
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[G])); w.extend(op(1, &[304, 0])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(4.0), fb(4.0), 0xFF])); w.extend(op(0x2F, &[]));
        assert_eq!(s.patch(&bytes(&w)), 0);
    }
    #[test] fn scaled_parent_places_child_clip_and_translation() {
        let mut s = scene(); assert_eq!(s.set_group_xform(P, [2.0, 0.0, 0.0, 2.0], [0.0, 0.0]), 0);
        // P: rect at 10,10 -> t = (10, 10), clip 10..110 (its own rect); C content -> P content (identity, at 0,0) -> scene 2x + 10
        let r = rec(&s, C); assert_eq!(&r[0..2], &[10.0, 10.0]); assert_eq!(&r[8..12], &[2.0, 0.0, 0.0, 2.0]); assert_eq!(&r[4..8], &[10.0, 10.0, 110.0, 110.0]);
        // node 200 (content 0..10 in C) is hit at scene 10..30
        assert_eq!(s.hit([25.0, 25.0]).0, 200); assert_eq!(s.hit([35.0, 25.0]).0, NONE);
        // flip x about P's content x = 50: x' = 100 - x; clip stays sorted
        s.set_group_xform(P, [-1.0, 0.0, 0.0, 1.0], [50.0, 0.0]); let r = rec(&s, C); assert_eq!(&r[4..8], &[60.0, 10.0, 110.0, 60.0]);
    }
    #[test] fn retess_group_refines_at_the_current_scale() {
        let mut s = scene(); let n = s.nid[&100] as usize; let l0 = s.nodes[n].as_ref().unwrap().len;
        s.set_group_xform(G, [8.0, 0.0, 0.0, 8.0], [0.0, 0.0]); assert_eq!(s.nodes[n].as_ref().unwrap().len, l0, "setting the transform does not retess");
        assert_eq!(s.gscale(s.gid[&G]), 8.0); assert_eq!(s.retess_group(G), 1); let l1 = s.nodes[n].as_ref().unwrap().len; assert!(l1 > l0, "{l1} > {l0}");
        assert_eq!(s.retess_group(12345), -1); assert_eq!(s.gscale(0), 1.0);
        // scale-down never coarsens below identity tolerance
        s.set_group_xform(G, [0.25, 0.0, 0.0, 0.25], [0.0, 0.0]); s.retess_group(G); assert_eq!(s.nodes[n].as_ref().unwrap().len, l0);
    }
    #[test] fn smax_is_the_largest_stretch() {
        assert_eq!(smax(&I4), 1.0); assert!((smax(&[3.0, 0.0, 0.0, 2.0]) - 3.0).abs() < 1e-6); let (c, sn) = (0.6f32, 0.8f32);
        assert!((smax(&[c * 2.0, sn * 2.0, -sn * 2.0, c * 2.0]) - 2.0).abs() < 1e-5); assert!(minv(&[0.0; 4]).is_none()); assert_eq!(minv(&[2.0, 0.0, 0.0, 4.0]), Some([0.5, 0.0, 0.0, 0.25]));
    }
    #[test] fn wrap_top_and_baseline_match_rich_layout_for_one_run() {
        let _l = LOCK.lock().unwrap();
        let fo = Font::parse(include_bytes!("../../../src/fonts/jr-font.jrf")).expect("font"); let id = unsafe { FONTS.push(Some(fo)); FONTS.len() as u32 - 1 };
        let f = unsafe { FONTS[id as usize].as_ref().unwrap() };
        let txt = |s: &str| s.chars().map(|c| c as u32).collect::<Vec<u32>>();
        for (s, size, maxw, factor, maxl, ell) in [("The quick brown fox jumps over the lazy dog again and again", 16.0f32, 120.0f32, 0.0f32, 0u32, false),
            ("one\ntwo\n\nfour", 17.0, 0.0, 1.5, 0, false), ("", 13.0, 50.0, 0.0, 0, false), ("trailing newline\n", 15.0, 300.0, 2.0, 0, false),
            ("a fairly long sentence that will be cut with an ellipsis at two lines", 16.0, 90.0, 1.25, 2, true), ("tight", 20.0, 0.0, 0.5, 0, false)] {
            let c = txt(s); let ls = f.wrap(&c, size, maxw, maxl, ell); let lh = size * factor; let tb = f.wrap_lines(ls.len(), size, lh);
            let t = Rich { x: 0.0, y: 0.0, maxw, align: 0, flags: ell as u32, lh: factor, maxl, runs: vec![Run { font: id, size, col: 0, style: 0, bg: 0, pad: 0.0, rad: 0.0, hit: 0, cps: c.clone() }] };
            let (rl, _) = rich_layout(&t); assert_eq!(rl.len(), ls.len(), "{s:?}: line count");
            for (i, (l, &(top, base))) in rl.iter().zip(tb.iter()).enumerate() { assert_eq!(l.top.to_bits(), top.to_bits(), "{s:?} line {i} top"); assert_eq!(l.base.to_bits(), base.to_bits(), "{s:?} line {i} baseline") }
        }
        // the ABI record: 6 words, top and baseline at words 4 and 5
        let c = txt("alpha beta gamma delta"); let p = jrd_alloc((c.len() * 4) as u32); unsafe { std::ptr::copy_nonoverlapping(c.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<u8>>().as_ptr(), p, c.len() * 4) }
        let n = jrd_wrap(id, 16.0, 60.0, 0, 0, f32::NAN) as usize; assert!(n >= 2); let w = unsafe { std::slice::from_raw_parts(jrd_wrap_ptr() as *const u32, n * WRAPW).to_vec() };
        let tb = f.wrap_lines(n, 16.0, 0.0); for i in 0..n { assert_eq!(f32::from_bits(w[i * 6 + 4]), tb[i].0); assert_eq!(f32::from_bits(w[i * 6 + 5]), tb[i].1) }
        assert_eq!(f32::from_bits(w[4]), 0.0); assert!(f32::from_bits(w[6 + 4]) >= 20.0);
    }
}

#[cfg(test)]
mod pose_tile_tests {
    //! Group opacity and pose (GPU, no retessellation), the GPOSE patch op, and the TILE item op (2026-11-22).
    use super::*;
    fn fb(v: f32) -> u32 { v.to_bits() }
    fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
    fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
    const G: u32 = 7; const P: u32 = 8; const C: u32 = 9;
    fn scene() -> DlScene {
        let mut w = vec![0x4C44524A, 1];
        w.extend(op(1, &[1, 0])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(400.0), fb(300.0), 0xFFFFFFFF]));
        w.extend(op(0x10, &[G, 0, fb(20.0), fb(30.0), fb(200.0), fb(150.0), fb(200.0), fb(150.0)]));
        w.extend(op(1, &[100, 1])); w.extend(op(3, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0), fb(6.0), 0x336699FF])); w.extend(op(7, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0)]));
        w.extend(op(0x11, &[]));
        w.extend(op(0x10, &[P, 0, fb(10.0), fb(10.0), fb(100.0), fb(100.0), fb(100.0), fb(100.0)]));
        w.extend(op(0x10, &[C, 0, fb(0.0), fb(0.0), fb(50.0), fb(50.0), fb(50.0), fb(50.0)]));
        w.extend(op(1, &[200, 1])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(10.0), fb(10.0), 0xFF0000FF]));
        w.extend(op(0x11, &[])); w.extend(op(0x11, &[]));
        let mut s = DlScene::new(); s.resize(400.0, 300.0, 2.0); assert_eq!(s.load(&bytes(&w)), 0); s.clean(); s
    }
    fn rec(s: &DlScene, gid: u32) -> [f32; 12] { let gi = if gid == 0 { 0 } else { s.gid[&gid] } as usize; let mut r = [0.0; 12]; r.copy_from_slice(&s.gtab[gi * GW..gi * GW + 12]); r }
    fn slots(s: &DlScene) -> Vec<(u32, u32, u32)> { s.nodes.iter().flatten().map(|n| (n.start, n.len, n.cap)).collect() }
    fn gpose(g: u32, m: [f32; 4], o: [f32; 2], a: f32) -> Vec<u32> { op(0x2B, &[g, fb(m[0]), fb(m[1]), fb(m[2]), fb(m[3]), fb(o[0]), fb(o[1]), 0, 0, fb(a)]) }
    fn patch(ops: &[Vec<u32>]) -> Vec<u8> { let mut w = vec![0x5044524A, 1]; for o in ops { w.extend_from_slice(o) } bytes(&w) }

    #[test] fn default_opacity_leaves_the_table_as_before() {
        let s = scene(); for g in 0..s.groups.len() { assert_eq!(s.gtab[g * GW + 2].to_bits(), 0, "group {g} fade word is +0"); assert_eq!(s.gtab[g * GW + 3].to_bits(), 0) }
        assert_eq!(s.group_alpha(G), Some(1.0)); assert_eq!(s.group_alpha(0), Some(1.0)); assert_eq!(s.group_alpha(999), None);
    }
    #[test] fn opacity_is_a_table_write_and_children_multiply() {
        let mut s = scene(); let v0 = s.verts.clone(); let sl0 = slots(&s);
        assert_eq!(s.set_group_alpha(P, 0.5), 0); assert_eq!(s.flags & (F_VERTS | F_REALLOC | F_RANGES), 0); assert!(s.flags & F_GROUPS != 0); assert!(s.dirty.is_empty());
        assert_eq!(s.verts, v0); assert_eq!(slots(&s), sl0);
        assert_eq!(rec(&s, P)[2], 0.5); assert_eq!(rec(&s, C)[2], 0.5, "child takes the parent's opacity");
        assert_eq!(s.set_group_alpha(C, 0.5), 0); assert_eq!(rec(&s, C)[2], 0.75, "0.5 x 0.5 = 0.25 opacity, fade 0.75"); assert_eq!(rec(&s, P)[2], 0.5);
        assert_eq!(s.set_group_alpha(0, 0.0), 0); assert_eq!(rec(&s, G)[2], 1.0); assert_eq!(rec(&s, 0)[2], 1.0);
        // opacity changes no hit
        assert_eq!(s.hit([35.0, 45.0]).0, 100);
        // back to 1 everywhere: exactly the original table
        let s0 = scene(); s.set_group_alpha(0, 1.0); s.set_group_alpha(P, 1.0); s.set_group_alpha(C, 1.0); assert_eq!(s.gtab, s0.gtab);
    }
    #[test] fn pose_sets_transform_and_opacity_with_no_retess() {
        let mut s = scene(); let v0 = s.verts.clone(); let sl0 = slots(&s); let r0 = s.ranges().clone();
        assert_eq!(s.set_group_pose(G, [1.5, 0.0, 0.0, 0.5], [20.0, 20.0], [0.0, 0.0], 0.25), 0);
        assert_eq!(s.flags & (F_VERTS | F_REALLOC | F_RANGES), 0); assert_eq!(s.verts, v0); assert_eq!(slots(&s), sl0); assert_eq!(*s.ranges(), r0);
        let r = rec(&s, G); assert_eq!(&r[8..12], &[1.5, 0.0, 0.0, 0.5]); assert_eq!(r[2], 0.75);
        // the same transform as set_group_xform gives the same words
        let mut t = scene(); t.set_group_xform(G, [1.5, 0.0, 0.0, 0.5], [20.0, 20.0]); let q = rec(&t, G); assert_eq!(&r[0..2], &q[0..2]); assert_eq!(&r[4..12], &q[4..12]);
        assert_eq!(s.group_xform(G), Some(([1.5, 0.0, 0.0, 0.5], [20.0, 20.0]))); assert_eq!(s.group_alpha(G), Some(0.25));
        // a translation adds to the offset after the matrix about the origin; back to 0 gives the words before
        assert_eq!(s.set_group_pose(G, [1.5, 0.0, 0.0, 0.5], [20.0, 20.0], [7.0, -3.0], 0.25), 0); let r2 = rec(&s, G);
        assert_eq!([r2[0], r2[1]], [r[0] + 7.0, r[1] - 3.0]); assert_eq!(s.verts, v0); assert_eq!(s.group_pose(G), Some(([1.5, 0.0, 0.0, 0.5], [20.0, 20.0], [7.0, -3.0], 0.25)));
        assert_eq!(s.set_group_pose(G, [1.5, 0.0, 0.0, 0.5], [20.0, 20.0], [0.0, 0.0], 0.25), 0); assert_eq!(rec(&s, G), r);
        // a translation alone on an identity matrix moves the group by exactly that
        let s0 = scene(); assert_eq!(s.set_group_pose(G, I4, [0.0, 0.0], [5.0, 6.0], 1.0), 0); let (a, b) = (rec(&s, G), rec(&s0, G)); assert_eq!([a[0], a[1]], [b[0] + 5.0, b[1] + 6.0]);
        assert_eq!(s.set_group_pose(G, I4, [0.0, 0.0], [0.0, 0.0], 1.0), 0); assert_eq!(s.gtab, s0.gtab);
        assert_eq!(s.set_group_pose(G, I4, [0.0, 0.0], [f32::NAN, 0.0], 1.0), -2);
    }
    #[test] fn bad_poses_fail_and_change_nothing() {
        let mut s = scene(); let t0 = s.gtab.clone();
        assert_eq!(s.set_group_pose(999, I4, [0.0, 0.0], [0.0, 0.0], 1.0), -1); assert_eq!(s.set_group_alpha(999, 0.5), -1);
        assert_eq!(s.set_group_pose(G, I4, [0.0, 0.0], [0.0, 0.0], f32::NAN), -2); assert_eq!(s.set_group_pose(G, [f32::INFINITY, 0.0, 0.0, 1.0], [0.0, 0.0], [0.0, 0.0], 1.0), -2);
        assert_eq!(s.set_group_pose(G, I4, [0.0, 0.0], [0.0, 0.0], 1.5), -6); assert_eq!(s.set_group_alpha(G, -0.01), -6);
        assert_eq!(s.gtab, t0);
        assert_eq!(s.set_group_pose(P, [0.0, 1.0, -1.0, 0.0], [0.0, 0.0], [0.0, 0.0], 1.0), 0, "rotation on a group with child groups is fine");
    }
    #[test] fn gpose_patch_poses_groups_with_no_retess() {
        let mut s = scene(); let v0 = s.verts.clone(); let sl0 = slots(&s);
        assert_eq!(s.patch(&patch(&[gpose(G, [2.0, 0.0, 0.0, 2.0], [100.0, 50.0], 0.5), gpose(C, I4, [0.0, 0.0], 0.0)])), 0);
        assert_eq!(s.flags & (F_VERTS | F_REALLOC | F_RANGES), 0); assert_eq!(s.verts, v0); assert_eq!(slots(&s), sl0);
        let mut t = scene(); t.set_group_pose(G, [2.0, 0.0, 0.0, 2.0], [100.0, 50.0], [0.0, 0.0], 0.5); t.set_group_pose(C, I4, [0.0, 0.0], [0.0, 0.0], 0.0); assert_eq!(s.gtab, t.gtab);
        // unknown group: skipped, as other patch ops
        assert_eq!(s.patch(&patch(&[gpose(999, I4, [0.0, 0.0], 1.0)])), 1);
        // not finite, opacity out of range: malformed (-2); rotation on a group with child groups (-3); with structural ops (-7); nothing applied
        let t1 = s.gtab.clone();
        assert_eq!(s.patch(&patch(&[gpose(G, I4, [0.0, 0.0], 0.5), gpose(G, I4, [f32::NAN, 0.0], 1.0)])), -2);
        assert_eq!(s.patch(&patch(&[gpose(G, I4, [0.0, 0.0], 2.0)])), -2);
        assert_eq!(s.patch(&patch(&[gpose(G, I4, [0.0, 0.0], 0.1), op(0x20, &[200])])), -7);
        assert_eq!(s.gtab, t1); assert!(s.nid.contains_key(&200));
        // with colour ops it is fine
        assert_eq!(s.patch(&patch(&[gpose(G, I4, [0.0, 0.0], 1.0), op(0x27, &[200, 0x00FF00FF])])), 0);
        // a pose-only patch never compacts: fragment the scene first, then pose
        let mut s = scene(); for k in 0..40u32 { let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[G])); w.extend(op(1, &[1000 + k, 0])); w.extend(op(2, &[fb(k as f32), fb(0.0), fb(2.0), fb(2.0), 0xFF])); w.extend(op(0x2F, &[])); s.patch(&bytes(&w)); }
        for k in (0..40u32).step_by(2) { s.patch(&patch(&[op(0x20, &[1000 + k])])); }
        s.clean(); let v1 = s.verts.clone(); assert_eq!(s.patch(&patch(&[gpose(G, [1.0, 0.0, 0.0, 1.0], [0.0, 0.0], 0.5)])), 0); assert_eq!(s.verts, v1); assert_eq!(s.flags & (F_VERTS | F_REALLOC), 0);
    }
    fn node_dl(items: &[Vec<u32>]) -> Vec<u8> { let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[5, 0])); for i in items { w.extend_from_slice(i) } bytes(&w) }
    fn rect(x: f32, y: f32, w: f32, h: f32, c: u32) -> Vec<u32> { op(2, &[fb(x), fb(y), fb(w), fb(h), c]) }
    fn verts(dl: &[u8]) -> (i32, Vec<[u32; 4]>, Vec<u32>, [f32; 4]) { let mut s = DlScene::new(); s.resize(400.0, 300.0, 1.0); let r = s.load(dl);
        let (ix, bb) = s.nid.get(&5).map(|&n| { let n = s.nodes[n as usize].as_ref().unwrap(); (n.ix.clone(), n.bb) }).unwrap_or((vec![], [0.0; 4])); (r, s.verts.clone(), ix, bb) }
    #[test] fn tile_draws_the_same_vertices_as_the_copies_written_out() {
        // a 3 x 2 grid of two rects (a tile: background and a mark), every 40 px across and 30 down
        let tiled = node_dl(&[op(12, &[3, 2, fb(40.0), fb(30.0), 2]), rect(0.0, 0.0, 40.0, 30.0, 0x112233FF), rect(10.0, 10.0, 8.0, 8.0, 0xAABBCCFF), rect(200.0, 0.0, 10.0, 10.0, 0xFF)]);
        let mut many = vec![]; for j in 0..2 { for i in 0..3 { let (x, y) = (i as f32 * 40.0, j as f32 * 30.0); many.push(rect(x, y, 40.0, 30.0, 0x112233FF)); many.push(rect(x + 10.0, y + 10.0, 8.0, 8.0, 0xAABBCCFF)) } }
        many.push(rect(200.0, 0.0, 10.0, 10.0, 0xFF)); let many = node_dl(&many);
        let (ra, va, ia, ba) = verts(&tiled); let (rb, vb, ib, bb) = verts(&many); assert_eq!((ra, rb), (0, 0));
        assert_eq!(va, vb, "same vertex bytes, in the same order"); assert_eq!(ba, bb, "same bounds");
        assert_eq!(ia.len(), 2, "the tile is one item, then the last rect"); assert_eq!(ib.len(), 13); assert_eq!(ia[0], ib[11]); assert_eq!(ia[1], ib[12]);
        assert!(tiled.len() * 2 < many.len(), "{} vs {} bytes", tiled.len(), many.len());
    }
    #[test] fn tile_paint_and_colour() {
        // a PAINT just before TILE paints the whole grid; COLORITEM on the tiled item recolours every copy
        let g = [1u32, 0, fb(0.0), fb(0.0), fb(120.0), fb(0.0), 0, 0, 2, fb(0.0), 0xFF0000FF, fb(1.0), 0xFFFF0000];
        let dl = node_dl(&[op(11, &g), op(12, &[3, 1, fb(40.0), fb(0.0), 1]), rect(0.0, 0.0, 40.0, 30.0, 0xFF)]);
        let mut s = DlScene::new(); s.resize(400.0, 300.0, 1.0); assert_eq!(s.load(&dl), 0);
        let n = s.nodes[s.nid[&5] as usize].as_ref().unwrap(); assert!(matches!(n.items[0], Item::Painted(_, ref t) if matches!(**t, Item::Tiled { .. })));
        let cols: BTreeSet<u32> = s.verts[n.start as usize..(n.start + n.len) as usize].iter().map(|v| v[2]).collect(); assert!(cols.len() > 2, "a gradient across the grid");
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x2A, &[5, 0, 0x00FF00FF])); assert_eq!(s.patch(&bytes(&w)), 0);
        let n = s.nodes[s.nid[&5] as usize].as_ref().unwrap(); assert!(s.verts[n.start as usize..(n.start + n.len) as usize].iter().all(|v| v[2] == 0x00FF00FF));
        // a PAINT inside the tile paints each copy in its own space
        let dl = node_dl(&[op(12, &[2, 1, fb(40.0), fb(0.0), 1]), op(11, &g), rect(0.0, 0.0, 40.0, 30.0, 0xFF)]); let (r, v, _, _) = verts(&dl); assert_eq!(r, 0);
        let h = v.len() / 2; for k in 0..h { assert_eq!(v[k][2], v[k + h][2], "both copies coloured alike"); assert_eq!(f32::from_bits(v[k][0]) + 40.0, f32::from_bits(v[k + h][0])) }
    }
    #[test] fn bad_tiles_reject_the_list() {
        let r = |items: &[Vec<u32>]| verts(&node_dl(items)).0;
        let one = rect(0.0, 0.0, 4.0, 4.0, 0xFF);
        assert_eq!(r(&[op(12, &[2, 2, fb(4.0), fb(4.0), 2]), one.clone()]), -2, "a node may not end inside a tile");
        assert_eq!(r(&[op(12, &[0, 2, fb(4.0), fb(4.0), 1]), one.clone()]), -2);
        assert_eq!(r(&[op(12, &[4097, 1, fb(4.0), fb(4.0), 1]), one.clone()]), -2);
        assert_eq!(r(&[op(12, &[64, 64, fb(4.0), fb(4.0), 1]), one.clone()]), 0, "4096 copies is the limit");
        assert_eq!(r(&[op(12, &[2, 2, fb(f32::NAN), fb(4.0), 1]), one.clone()]), -2);
        assert_eq!(r(&[op(12, &[2, 2, fb(4.0), fb(4.0), 0]), one.clone()]), -2);
        assert_eq!(r(&[op(12, &[2, 2, fb(4.0), fb(4.0), 2]), op(12, &[2, 2, fb(1.0), fb(1.0), 1]), one.clone(), one.clone()]), -2, "no tile in a tile");
        assert_eq!(r(&[op(12, &[2, 2, fb(4.0), fb(4.0), 1])]), -2);
        // in a patch REPLACE too
        let mut s = DlScene::new(); s.resize(100.0, 100.0, 1.0); assert_eq!(s.load(&node_dl(&[one.clone()])), 0);
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x23, &[5])); w.extend(op(12, &[2, 1, fb(4.0), fb(0.0), 2])); w.extend(one.clone()); w.extend(op(0x2F, &[])); assert_eq!(s.patch(&bytes(&w)), -2);
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x23, &[5])); w.extend(op(12, &[2, 1, fb(4.0), fb(0.0), 1])); w.extend(one.clone()); w.extend(op(0x2F, &[])); assert_eq!(s.patch(&bytes(&w)), 0);
        assert_eq!(s.nodes[s.nid[&5] as usize].as_ref().unwrap().len, 12);
    }
    #[test] fn tile_bounds_follow_negative_steps_and_hits_use_the_hit_rect() {
        let (r, _, _, bb) = verts(&node_dl(&[op(12, &[3, 2, fb(-10.0), fb(20.0), 1]), rect(0.0, 0.0, 5.0, 5.0, 0xFF)])); assert_eq!(r, 0); assert_eq!(bb, [-20.0, 0.0, 5.0, 25.0]);
    }
}
#[cfg(test)]
mod proj_tests {
    //! Projective group matrices (jrd_group_matrix), rotation on groups with child groups, and exact clips under rotated or
    //! projective parents (the GPU test is mirrored by clip_ok for hits).
    use super::*;
    fn fb(v: f32) -> u32 { v.to_bits() }
    fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
    fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
    const P: u32 = 8; const C: u32 = 9;
    /// group P at (100, 100), 200 x 200, holding group C (its full rect) with hit node 300 larger than C's clip
    fn scene() -> DlScene {
        let mut w = vec![0x4C44524A, 1];
        w.extend(op(0x10, &[P, 0, fb(100.0), fb(100.0), fb(200.0), fb(200.0), fb(200.0), fb(200.0)]));
        w.extend(op(0x10, &[C, 0, fb(0.0), fb(0.0), fb(200.0), fb(200.0), fb(200.0), fb(200.0)]));
        w.extend(op(1, &[300, 1])); w.extend(op(2, &[fb(-100.0), fb(-100.0), fb(400.0), fb(400.0), 0x336699FF])); w.extend(op(7, &[fb(-100.0), fb(-100.0), fb(400.0), fb(400.0)]));
        w.extend(op(0x11, &[])); w.extend(op(0x11, &[]));
        let mut s = DlScene::new(); s.resize(800.0, 600.0, 1.0); assert_eq!(s.load(&bytes(&w)), 0); s.clean(); s
    }
    fn gi(s: &DlScene, g: u32) -> usize { s.gid[&g] as usize }
    #[test] fn rotation_on_a_group_with_children_clips_exactly() {
        let mut s = scene(); let (c, sn) = (std::f32::consts::FRAC_PI_4.cos(), std::f32::consts::FRAC_PI_4.sin());
        assert_eq!(s.set_group_xform(P, [c, sn, -sn, c], [100.0, 100.0]), 0);
        // centre of P is still at (200, 200) and hits node 300 at content (100, 100)
        let (id, q) = s.hit([200.0, 200.0]); assert_eq!(id, 300); assert!((q[0] - 100.0).abs() < 1e-3 && (q[1] - 100.0).abs() < 1e-3, "{q:?}");
        // (105, 105) is inside C's clip bounds and node 300's hit box, but outside the rotated square: the exact clip refuses it
        let k = s.gtab[gi(&s, C) * GW + 4..gi(&s, C) * GW + 8].to_vec(); assert!(k[0] <= 105.0 && k[1] <= 105.0, "bounds {k:?}");
        assert_eq!(s.hit([105.0, 105.0]).0, NONE);
        // P's own clip is its rect in the root (its own transform does not move it, as before), so points inside both the rotated
        // square and P's rect hit; (110, 200) is 90 px left of the centre: inside the square
        assert_eq!(s.hit([200.0, 101.0]).0, 300); assert_eq!(s.hit([110.0, 200.0]).0, 300);
        // to have a clip turn with the content, transform the parent: the root's transform carries P's clip along
        let mut t = scene(); assert_eq!(t.set_group_xform(0, [c, sn, -sn, c], [200.0, 200.0]), 0);
        assert_eq!(t.hit([200.0, 200.0 - 139.0]).0, 300); assert_eq!(t.hit([200.0, 200.0 - 143.0]).0, NONE); assert_eq!(t.hit([105.0, 105.0]).0, NONE);
        // C's record: exact clip set, first = itself, rect in P's content px; P's record has none (its parent, the root, is straight)
        let r = &s.gtab[gi(&s, C) * GW..gi(&s, C) * GW + GW]; assert_eq!(r[15], (gi(&s, C) + 1) as f32); assert_eq!(&r[28..32], &[0.0, 0.0, 200.0, 200.0]); assert_eq!(r[19], 0.0);
        let r = &s.gtab[gi(&s, P) * GW..gi(&s, P) * GW + GW]; assert_eq!(r[15], 0.0); assert_eq!(&r[12..15], &[0.0, 0.0, 1.0]);
    }
    #[test] fn identity_matrix_gives_the_default_table() {
        let s0 = scene(); let mut s = scene(); assert_eq!(s.set_group_matrix(P, I9), 0); assert_eq!(s.gtab, s0.gtab);
        assert_eq!(s.set_group_matrix(P, [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.002, 0.0, 1.0]), 0); assert_ne!(s.gtab, s0.gtab);
        // any xform / pose call drops the projective matrix
        assert_eq!(s.set_group_xform(P, I4, [0.0, 0.0]), 0); assert_eq!(s.gtab, s0.gtab);
        assert_eq!(s.set_group_matrix(999, I9), -1); assert_eq!(s.set_group_matrix(P, [f32::NAN, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]), -2); assert_eq!(s.gtab, s0.gtab);
    }
    #[test] fn perspective_hits_follow_the_drawn_point_and_nothing_behind_the_camera() {
        let mut s = scene(); let h = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.002, 0.0, 1.0]; assert_eq!(s.set_group_matrix(P, h), 0);
        // content (100, 100): w = 1.2, drawn at (100 + 83.33, 100 + 83.33)
        let (id, q) = s.hit([100.0 + 100.0 / 1.2, 100.0 + 100.0 / 1.2]); assert_eq!(id, 300); assert!((q[0] - 100.0).abs() < 1e-2 && (q[1] - 100.0).abs() < 1e-2, "{q:?}");
        let r = &s.gtab[gi(&s, C) * GW..gi(&s, C) * GW + 16]; assert_eq!(&r[12..15], &[0.002, 0.0, 1.0]);
        // a map with w <= 0 past content x = 100: the mirror image of content x = 150 is never drawn and never hit
        let mut s = scene(); assert_eq!(s.set_group_matrix(P, [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, -0.01, 0.0, 1.0]), 0);
        assert_eq!(s.hit([-200.0, 0.0]).0, NONE); let (id, _) = s.hit([100.0 + 50.0 / 0.5, 100.0 + 50.0 / 0.5]); assert_eq!(id, 300);
    }
    #[test] fn perspective_raises_the_tessellation_scale() {
        let mut s = scene(); assert_eq!(s.gscale(gi(&s, C) as u32), 1.0);
        assert_eq!(s.set_group_matrix(P, [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, -0.004, 0.0, 1.0]), 0);
        let g = s.gscale(gi(&s, C) as u32); assert!(g > 1.5 && g <= 64.0, "{g}"); assert!(s.retess_group(P) >= 1);
    }
    #[test] fn nested_rotations_compose_and_patches_into_rotated_groups_apply() {
        let mut s = scene(); let (c, sn) = (0.3f32.cos(), 0.3f32.sin());
        assert_eq!(s.set_group_xform(P, [c, sn, -sn, c], [100.0, 100.0]), 0); assert_eq!(s.set_group_xform(C, [c, sn, -sn, c], [100.0, 100.0]), 0);
        // both turn about the same centre: C's content (100, 100) stays at (200, 200)
        let (id, q) = s.hit([200.0, 200.0]); assert_eq!(id, 300); assert!((q[0] - 100.0).abs() < 1e-3 && (q[1] - 100.0).abs() < 1e-3, "{q:?}");
        let mut w = vec![0x5044524A, 1]; w.extend(op(0x22, &[C])); w.extend(op(0x10, &[77, 0, fb(10.0), fb(10.0), fb(20.0), fb(20.0), fb(20.0), fb(20.0)])); w.extend(op(1, &[777, 1]));
        w.extend(op(2, &[fb(0.0), fb(0.0), fb(20.0), fb(20.0), 0xFF])); w.extend(op(7, &[fb(0.0), fb(0.0), fb(20.0), fb(20.0)])); w.extend(op(0x11, &[])); w.extend(op(0x2F, &[]));
        assert_eq!(s.patch(&bytes(&w)), 0); assert!(s.gid.contains_key(&77));
        // group 77 sits under two exact clips: its chain is 77's own -> C's
        let r = &s.gtab[gi(&s, 77) * GW..gi(&s, 77) * GW + GW]; assert_eq!(r[15], (gi(&s, 77) + 1) as f32); assert_eq!(r[19], (gi(&s, C) + 1) as f32);
    }
}
#[cfg(test)]
mod mesh_tests {
    //! 1.8.192 stored levels of detail: a scene exported as a mesh (JRDM) and loaded back draws the same vertices with the
    //! same group table under any axis-aligned root transform, and nothing in it is tessellated again.
    use super::*;
    fn fb(v: f32) -> u32 { v.to_bits() }
    fn op(c: u32, p: &[u32]) -> Vec<u32> { let mut w = vec![c << 24 | p.len() as u32]; w.extend_from_slice(p); w }
    fn bytes(w: &[u32]) -> Vec<u8> { w.iter().flat_map(|x| x.to_le_bytes()).collect() }
    const G: u32 = 7; const P: u32 = 8; const C: u32 = 9;
    fn dl() -> Vec<u8> {
        let mut w = vec![0x4C44524A, 1];
        w.extend(op(1, &[1, 0])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(400.0), fb(300.0), 0xFFFFFFFF]));
        w.extend(op(0x10, &[G, 2, fb(20.0), fb(30.0), fb(200.0), fb(150.0), fb(200.0), fb(600.0)]));
        w.extend(op(1, &[100, 1])); w.extend(op(3, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0), fb(6.0), 0x336699FF])); w.extend(op(7, &[fb(10.0), fb(10.0), fb(20.0), fb(20.0)]));
        w.extend(op(0x11, &[]));
        w.extend(op(0x10, &[P, 0, fb(10.0), fb(10.0), fb(100.0), fb(100.0), fb(100.0), fb(100.0)]));
        w.extend(op(0x10, &[C, 0, fb(0.0), fb(0.0), fb(50.0), fb(50.0), fb(50.0), fb(50.0)]));
        w.extend(op(1, &[200, 1])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(10.0), fb(10.0), 0xFF0000FF]));
        w.extend(op(0x11, &[])); w.extend(op(0x11, &[]));
        bytes(&w)
    }
    fn scene(w: f32, h: f32, dpr: f32) -> DlScene { let mut s = DlScene::new(); s.resize(w, h, dpr); assert_eq!(s.load(&dl()), 0); s.clean(); s }
    fn joined(s: &mut DlScene) -> Vec<[u32; 4]> { let r = s.ranges().clone(); let mut v = vec![]; for p in r.chunks_exact(2) { v.extend_from_slice(&s.verts[p[0] as usize..(p[0] + p[1]) as usize]) } v }
    fn mesh(b: &[u8], w: f32, h: f32, dpr: f32) -> DlScene { let mut m = DlScene::new(); m.resize(w, h, dpr); assert_eq!(m.load_mesh(b), 0); m }

    #[test] fn export_then_load_draws_the_same_vertices_and_table() {
        let mut s = scene(400.0, 300.0, 2.0); let b = s.mesh_export().expect("export");
        assert_eq!(&b[0..4], b"JRDM"); let mut m = mesh(&b, 400.0, 300.0, 2.0);
        assert_eq!(joined(&mut m), joined(&mut s)); assert_eq!(m.gtab, s.gtab); assert!(m.nodes.is_empty());
        let nv = m.verts.len() as u32; assert_eq!(*m.ranges(), vec![0, nv]); assert!(m.flags & (F_REALLOC | F_VERTS | F_RANGES | F_GROUPS) == F_REALLOC | F_VERTS | F_RANGES | F_GROUPS);
        // a mesh exports what it loaded
        assert_eq!(m.mesh_export().unwrap(), b);
    }
    #[test] fn root_scale_is_composed_like_a_live_scene() {
        let mut s = scene(400.0, 300.0, 2.0); let b = s.mesh_export().unwrap(); let mut m = mesh(&b, 400.0, 300.0, 2.0);
        for (k, o) in [([2.0, 0.0, 0.0, 2.0], [0.0, 0.0]), ([0.5, 0.0, 0.0, 0.5], [40.0, 20.0]), ([3.0, 0.0, 0.0, 1.5], [10.0, 10.0])] {
            assert_eq!(s.set_group_xform(0, k, o), 0); assert_eq!(m.set_group_xform(0, k, o), 0);
            for g in 0..s.groups.len() { let (a, c) = (&s.gtab[g * GW..g * GW + GW], &m.gtab[g * GW..g * GW + GW]);
                for i in 0..GW { assert!((a[i] - c[i]).abs() <= 1e-3 * a[i].abs().max(1.0), "group {g} word {i}: live {} mesh {} at {k:?}", a[i], c[i]) } }
        }
    }
    #[test] fn nothing_is_tessellated_again() {
        let s0 = scene(400.0, 300.0, 2.0); let b = { let mut s = s0; s.mesh_export().unwrap() }; let mut m = mesh(&b, 400.0, 300.0, 2.0); let v0 = m.verts.clone();
        m.flags = 0; m.resize(1600.0, 1200.0, 3.0); assert_eq!(m.verts, v0); assert_eq!(m.flags & (F_VERTS | F_REALLOC | F_RANGES), 0);
        m.compact(); assert_eq!(m.verts, v0); assert_eq!(m.set_group_xform(0, [8.0, 0.0, 0.0, 8.0], [0.0, 0.0]), 0); assert_eq!(m.verts, v0);
        assert_eq!(m.retess_group(0), 0); assert_eq!(m.verts, v0); assert_eq!(*m.ranges(), vec![0, v0.len() as u32]);
        assert_eq!(m.patch(&bytes(&[0x5044524A, 1])), -8, "a mesh takes no patches");
        assert_eq!(m.set_group_xform(0, [0.0, 1.0, -1.0, 0.0], [0.0, 0.0]), -3, "a mesh is not turned"); assert_eq!(m.hit([30.0, 40.0]).0, NONE);
    }
    #[test] fn export_fails_first() {
        // a scene smaller than what it draws leaves nodes untessellated: no level, no partial one
        let mut w = vec![0x4C44524A, 1]; w.extend(op(1, &[1, 0])); w.extend(op(2, &[fb(0.0), fb(0.0), fb(10.0), fb(10.0), 0xFFFFFFFF]));
        w.extend(op(1, &[2, 0])); w.extend(op(2, &[fb(5000.0), fb(5000.0), fb(10.0), fb(10.0), 0xFFFFFFFF]));
        let mut s = DlScene::new(); s.resize(100.0, 100.0, 1.0); assert_eq!(s.load(&bytes(&w)), 0); assert_eq!(s.mesh_export().err(), Some(-6));
        let mut s = DlScene::new(); s.resize(6000.0, 6000.0, 1.0); assert_eq!(s.load(&bytes(&w)), 0); assert!(s.mesh_export().is_ok());
        let mut s = scene(400.0, 300.0, 2.0); s.set_group_xform(0, [2.0, 0.0, 0.0, 2.0], [0.0, 0.0]); assert_eq!(s.mesh_export().err(), Some(-7));
        let mut s = scene(400.0, 300.0, 2.0); assert_eq!(s.set_group_xform(P, [0.0, 1.0, -1.0, 0.0], [0.0, 0.0]), 0); assert_eq!(s.mesh_export().err(), Some(-4), "exact clips are not stored");
    }
    #[test] fn load_fails_first_and_leaves_the_scene() {
        let mut s = scene(400.0, 300.0, 2.0); let b = s.mesh_export().unwrap(); let mut m = mesh(&b, 400.0, 300.0, 2.0); let (v0, g0) = (m.verts.clone(), m.gtab.clone());
        let mut bad = b.clone(); bad[0] = b'X'; assert_eq!(m.load_mesh(&bad), -1);
        let mut bad = b.clone(); bad[4] = 2; assert_eq!(m.load_mesh(&bad), -1, "another version");
        assert_eq!(m.load_mesh(&b[..b.len() - 4]), -2); let mut bad = b.clone(); bad.extend_from_slice(&[0; 16]); assert_eq!(m.load_mesh(&bad), -2);
        let ng = u32::from_le_bytes([b[16], b[17], b[18], b[19]]) as usize; let v0w = 6 + ng * GW;
        let mut bad = b.clone(); let at = (v0w + 3) * 4; bad[at..at + 4].copy_from_slice(&(ng as u32).to_le_bytes()); assert_eq!(m.load_mesh(&bad), -4, "unknown group");
        let mut bad = b.clone(); let at = v0w * 4; bad[at..at + 4].copy_from_slice(&f32::NAN.to_bits().to_le_bytes()); assert_eq!(m.load_mesh(&bad), -4, "not finite");
        let mut bad = b.clone(); let at = (6 + 14) * 4; bad[at..at + 4].copy_from_slice(&0.5f32.to_bits().to_le_bytes()); assert_eq!(m.load_mesh(&bad), -4, "projective row");
        assert_eq!(m.verts, v0); assert_eq!(m.gtab, g0);
        // a live load afterwards is a live scene again
        assert_eq!(m.load(&dl()), 0); assert!(m.mesh.is_none()); assert!(!m.nodes.is_empty());
    }
}
