//! JRP: lossless bitwise context-mixing coder (lpaq-style, integer-only so encoder and wasm decoder agree bit for bit).
// all indices below are masked/bounded by construction (tables sized to the masks), so skip the bounds-check panics (keeps fmt out of the wasm)
macro_rules! g { ($v:expr, $i:expr) => { *unsafe { $v.get_unchecked($i) } } }
macro_rules! gm { ($v:expr, $i:expr) => { unsafe { $v.get_unchecked_mut($i) } } }
/// zero-cost arena: wasm grows linear memory directly (no allocator, so no alloc-error/fmt code); native leaks a Vec
#[cfg(target_arch = "wasm32")]
pub static mut TOP: [usize; 2] = [0, 0]; // [arena base, bump]
#[cfg(target_arch = "wasm32")]
pub fn mk<T: Copy>(n: usize, v: T) -> &'static mut [T] { unsafe {
    use core::arch::wasm32::{memory_grow, memory_size};
    if TOP[0] == 0 { TOP[0] = memory_size(0) * 65536; TOP[1] = TOP[0] }
    let p = (TOP[1] + 7) & !7; let e = p + n * core::mem::size_of::<T>(); let have = memory_size(0) * 65536;
    if e > have { memory_grow(0, (e - have + 65535) / 65536); } TOP[1] = e;
    let s = core::slice::from_raw_parts_mut(p as *mut T, n); for x in s.iter_mut() { *x = v } s } }
#[cfg(not(target_arch = "wasm32"))]
pub fn mk<T: Copy>(n: usize, v: T) -> &'static mut [T] { std::vec![v; n].leak() }
pub const NC: usize = 7; // M7: the two weakest orders dropped (measured: -0.07% at 1x, -0.2% scene 10x/50x, +0.07%/+0.38% wasm 10x/50x)
pub const NI: usize = NC + 2; // inputs: context orders + match + bias
const TB: u32 = 18;
/// slots are stored xor TX so the initial state (p = 1/2, n = 0) is all-zero memory: tables are cleared with memory.fill
const TX: u32 = 1 << 31;
const LIM: u32 = 255;
fn squash(d: i32) -> i32 { // 1/(1+e^-d), d scaled by 256, out 12 bits
    if d > 2047 { return 4095 } if d < -2047 { return 1 }
    const T: [i32; 33] = [1,2,3,6,10,16,27,45,73,120,194,310,488,747,1101,1546,2047,2549,2994,3348,3607,3785,3901,3975,4022,4050,4068,4079,4085,4089,4092,4093,4094];
    let w = d & 127; let i = ((d >> 7) + 16) as usize; (g!(T, i) * (128 - w) + g!(T, i + 1) * w + 64) >> 7 }
pub struct Model { dt: [i32; 1024], t: &'static mut [u32], st: [i16; 4096], h: [u32; NC], idx: [usize; NC], base: [usize; NC], w: &'static mut [i32], x: [i32; NI], pr: i32, mix: i32, m1: i32, m2: i32, ws2: usize,
    c0: u32, c4: u32, c8: u32, buf: &'static mut [u8], bl: usize, mt: &'static mut [u32], mp: usize, ml: u32, mbit: i32, apm: &'static mut [u16], ai: usize, pm: i32, ws: usize }
impl Model {
    pub fn new(n: usize) -> Model {
        let mut st = [0i16; 4096]; let mut pi = 0usize;
        for x in -2047..=2047i32 { let v = squash(x) as usize; for j in pi..=v { *gm!(st, j) = x as i16 } pi = v + 1 } for j in pi..4096 { *gm!(st, j) = 2047 }
        let apm = mk(1024 * 33, 0u16); for i in 0..1024 * 33 { *gm!(apm, i) = (squash(((i % 33) as i32 - 16) * 128) * 16) as u16 }
        let mut dt = [0i32; 1024]; for k in 0..1024 { *gm!(dt, k) = 65536 / (k as i32 + 2) }
        Model { dt, t: mk(NC << TB, 0u32), st, h: [0; NC], idx: [0; NC], base: [0; NC], w: mk((256 * 4 + 256 * 8) * NI, 1 << 14), x: [0; NI], pr: 2048, mix: 2048, m1: 2048, m2: 2048, ws2: 0,
            c0: 1, c4: 0, c8: 0, buf: mk(n + 1, 0u8), bl: 0, mt: mk(1 << 18, 0u32), mp: 0, ml: 0, mbit: 0, apm, ai: 0, pm: 2048, ws: 0 }
    }
    fn stretch(&self, p: i32) -> i32 { g!(self.st, p as usize & 4095) as i32 }
    pub fn p(&self) -> u32 { self.pr as u32 }
    /// nibble buckets: one hash per context per nibble picks a 16-slot (64-byte) block, the bits inside the nibble walk it,
    /// so a byte costs two cache lines per context instead of eight
    fn ctx(&mut self) {
        let nb = 32 - self.c0.leading_zeros() - 1; // bits of this byte seen
        if nb == 0 || nb == 4 { let c0 = self.c0.wrapping_mul(0x9E3779B1);
            for i in 0..NC { self.base[i] = (i << TB) | (((self.h[i] ^ c0).wrapping_mul(0x2545F491) >> (32 - TB + 4)) << 4) as usize } }
        let j = if nb < 4 { self.c0 } else { (self.c0 & ((1 << (nb - 4)) - 1)) | 1 << (nb - 4) } as usize; // 1..15 within the nibble
        for i in 0..NC { self.idx[i] = self.base[i] + j }
    }
    fn predict(&mut self) {
        self.ctx();
        for i in 0..NC { let e = g!(self.t, self.idx[i]) ^ TX; self.x[i] = if e & 1023 == 0 { 0 } else { self.stretch((e >> 20) as i32) } }
        // match model: predicted bit with confidence from match length
        self.mbit = -1; self.x[NC] = 0;
        if self.ml > 0 { let b = g!(self.buf, self.mp) as u32 | 256; let n = 32 - self.c0.leading_zeros() - 1; // bits known
            if (b >> (8 - n)) == self.c0 { let bit = (b >> (7 - n)) & 1; self.mbit = bit as i32; let s = (self.ml.min(32) as i32) * 64; self.x[NC] = if bit == 1 { s } else { -s } } else { self.ml = 0 } }
        self.x[NC + 1] = 256;
        let ml = if self.ml == 0 { 0 } else if self.ml < 16 { 1 } else if self.ml < 32 { 2 } else { 3 };
        self.ws = ((self.c0 as usize) * 4 + ml) * NI;
        self.ws2 = (256 * 4 + ((self.c4 & 0xff) as usize) * 8 + (self.bl & 1) * 4 + ml) * NI;
        let (mut d, mut e): (i64, i64) = (0, 0); for i in 0..NI { d += self.x[i] as i64 * g!(self.w, self.ws + i) as i64; e += self.x[i] as i64 * g!(self.w, self.ws2 + i) as i64 }
        let d = ((d >> 16) as i32).clamp(-2047, 2047); let e = ((e >> 16) as i32).clamp(-2047, 2047);
        self.m1 = squash(d); self.m2 = squash(e); self.mix = squash((d + e) >> 1);
        // APM on order-1 context
        let s = self.stretch(self.mix) + 2048; let lo = (s >> 7) as usize; let wt = s & 127;
        self.ai = ((self.c0 | (self.c4 & 0xff) << 8) as usize & 1023) * 33 + lo;
        self.pm = (g!(self.apm, self.ai) as i32 * (128 - wt) + g!(self.apm, self.ai + 1) as i32 * wt) >> 11;
        self.pr = ((self.mix + self.pm) >> 1).clamp(1, 4095);
    }
    pub fn update(&mut self, bit: u32) {
        let y = bit as i32;
        for i in 0..NC { let e = gm!(self.t, self.idx[i]); let v = *e ^ TX; let n = v & 1023; let p = (v >> 10) as i32; // 22-bit prob + count
            let tgt = if bit == 1 { (1 << 22) - 1 } else { 0 }; let p = p + (((tgt - p) as i64 * g!(self.dt, n as usize & 1023) as i64) >> 16) as i32; *e = (((p as u32) << 10) | (n + (n < LIM) as u32)) ^ TX }
        let e1 = ((y << 12) - self.m1) * 4; let e2 = ((y << 12) - self.m2) * 4;
        for i in 0..NI { *gm!(self.w, self.ws + i) += (self.x[i] * e1) >> 11; *gm!(self.w, self.ws2 + i) += (self.x[i] * e2) >> 11 }
        let g = (y << 16) + (y << 5) - y - y; let a = gm!(self.apm, self.ai); *a = (*a as i32 + ((g - *a as i32) >> 6)) as u16;
        let a = gm!(self.apm, self.ai + 1); *a = (*a as i32 + ((g - *a as i32) >> 6)) as u16;
        self.c0 = (self.c0 << 1) | bit;
        if self.c0 >= 256 { let c = (self.c0 & 255) as u8; self.byte(c); self.c0 = 1 }
        self.predict();
    }
    fn byte(&mut self, c: u8) {
        *gm!(self.buf, self.bl) = c; self.bl += 1; self.c8 = (self.c8 << 8) | (self.c4 >> 24); self.c4 = (self.c4 << 8) | c as u32;
        if self.ml > 0 { self.ml += 1; self.mp += 1 }
        let n = self.bl;
        let c4 = self.c4; let c8 = self.c8;
        self.h[0] = 0; self.h[1] = (c4 & 0xff) | 1 << 8; self.h[2] = (c4 & 0xffff) | 2 << 24; self.h[3] = (c4 & 0xffffff).wrapping_mul(0x3001) ^ 3;
        self.h[4] = c4.wrapping_mul(0x9E37) ^ 4;
        self.h[5] = ((c4 >> 24) | (c8 & 0xff000000) >> 16 | ((n & 3) as u32) << 16).wrapping_mul(0x6F4F2A1) ^ 6; // stride-4 (f32 lanes)
        self.h[6] = (c4 & 0xffff00).wrapping_mul(0x1F3D5B79) ^ 7;
        if n >= 6 { let hh = ((c4.wrapping_mul(0x2F0F1) ^ (c8 & 0xffff).wrapping_mul(0x51ED27)) >> 14) as usize & ((1 << 18) - 1);
            if self.ml == 0 { let cand = g!(self.mt, hh) as usize; if cand > 0 { self.mp = cand; let mut l = 0; while l < 32 && l < cand && g!(self.buf, cand - 1 - l) == g!(self.buf, n - 1 - l) { l += 1 } self.ml = if l >= 6 { l as u32 } else { 0 } } }
            *gm!(self.mt, hh) = n as u32 }
        if self.ml > 0 && self.mp >= n { self.ml = 0 }
    }
    pub fn start(&mut self) { self.predict() }
}
pub fn decode(src: &[u8]) -> &'static mut [u8] {
    let mut n = 0usize; for k in 0..4 { n |= (*src.get(k).unwrap_or(&0) as usize) << (8 * k) } let mut m = Model::new(n); m.start();
    let (mut x1, mut x2, mut x) = (0u32, 0xffffffffu32, 0u32); let mut ip = 4;
    let rd = |ip: &mut usize| -> u32 { let v = *src.get(*ip).unwrap_or(&0) as u32; *ip += 1; v };
    for _ in 0..4 { x = (x << 8) | rd(&mut ip) }
    let out = mk(n, 0u8);
    for o in 0..n { let mut c = 0u32;
        for _ in 0..8 { let xm = x1 + (((x2 - x1) as u64 * m.p() as u64) >> 12) as u32; let y = (x <= xm) as u32;
            if y == 1 { x2 = xm } else { x1 = xm + 1 } m.update(y); c = (c << 1) | y;
            while (x1 ^ x2) & 0xff000000 == 0 { x1 <<= 8; x2 = (x2 << 8) | 255; x = (x << 8) | rd(&mut ip) } }
        *gm!(out, o) = c as u8 }
    out
}
#[cfg(not(target_arch = "wasm32"))]
pub fn encode(src: &[u8]) -> std::vec::Vec<u8> {
    let mut m = Model::new(src.len()); m.start(); let mut out = std::vec::Vec::new(); out.extend_from_slice(&(src.len() as u32).to_le_bytes());
    let (mut x1, mut x2) = (0u32, 0xffffffffu32);
    for &c in src { for k in (0..8).rev() { let y = (c >> k) as u32 & 1; let xm = x1 + (((x2 - x1) as u64 * m.p() as u64) >> 12) as u32;
        if y == 1 { x2 = xm } else { x1 = xm + 1 } m.update(y);
        while (x1 ^ x2) & 0xff000000 == 0 { out.push((x2 >> 24) as u8); x1 <<= 8; x2 = (x2 << 8) | 255 } } }
    out.push((x1 >> 24) as u8); out.push(255); out.push(255); out.push(255); out
}
