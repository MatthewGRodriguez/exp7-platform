//! JRB v0 reader (see ../../format/JRB.md).
pub const IDM: [f32; 6] = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0];
pub enum Paint { Solid([f32; 4]), Grad { lin: bool, prm: [f32; 4], m: [f32; 6], stops: Vec<(f32, [f32; 4])> } }
#[derive(Clone, Copy, Debug)] pub enum NodeKind { Group, Fill(u32, u32), Pattern(u32, usize, [f32; 6], f32, f32), Use(usize), FillRule(u32, u32, bool) }
pub struct Node { pub kind: NodeKind, pub tf: [f32; 6], pub children: Vec<usize> }
/// verbs: 0 line(1 pt), 1 quad(2), 2 cubic(3)
#[derive(Clone)] pub struct Sub { pub start: [f32; 2], pub verbs: Vec<u8>, pub pts: Vec<[f32; 2]>, pub closed: bool }
/// rig item: kind 0 fill nonzero, 1 fill evenodd, 2 stroke (w = full width, cap/join codes)
pub struct Item { pub kind: u8, pub path: u32, pub paint: u32, pub w: f32, pub cap: u8, pub join: u8 }
pub struct Layer { pub name: String, pub flags: u8, pub items: Vec<Item> }
/// timeline track: prop 0 rotateY deg, 1 scale, 2 opacity, 3 rotate deg; keys (offset 0..1, value, ease index)
pub struct Track { pub layer: String, pub prop: u8, pub keys: Vec<(f32, f32, u8)> }
pub struct Timeline { pub dur: f32, pub eases: Vec<[f32; 4]>, pub tracks: Vec<Track> }
pub enum Data { F(Vec<f32>), S(String) }
pub struct ElState { pub lift: f32, pub tilt: f32, pub scale: f32, pub op: f32, pub ring: u8 }
pub struct Trans { pub from: u8, pub to: u8, pub ev: u8, pub ms: u16, pub ease: u8, pub click: u8 }
pub struct Machine { pub eases: Vec<[f32; 4]>, pub states: Vec<ElState>, pub trans: Vec<Trans>, pub button: [f32; 5], pub initial: usize, pub pressed: usize }
pub struct Scene { pub ver: u8, pub vbw: f32, pub vbh: f32, pub paths: Vec<Vec<Sub>>, pub paints: Vec<Paint>, pub nodes: Vec<Node>, pub sm: Option<Machine>,
    pub layers: Vec<Layer>, pub tl: Option<Timeline>, pub data: Vec<(String, Data)> }
impl Scene {
    pub fn f(&self, k: &str) -> &[f32] { for (n, d) in &self.data { if n == k { if let Data::F(v) = d { return v } } } &[] }
    pub fn s(&self, k: &str) -> &str { for (n, d) in &self.data { if n == k { if let Data::S(v) = d { return v } } } "" }
}

struct R<'a> { b: &'a [u8], i: usize }
type Res<T> = Result<T, &'static str>;
impl<'a> R<'a> {
    fn u8(&mut self) -> Res<u8> { let v = *self.b.get(self.i).ok_or("eof")?; self.i += 1; Ok(v) }
    fn u16(&mut self) -> Res<u16> { Ok(self.u8()? as u16 | (self.u8()? as u16) << 8) }
    fn f32(&mut self) -> Res<f32> { let s = self.b.get(self.i..self.i + 4).ok_or("eof")?; self.i += 4; Ok(f32::from_le_bytes([s[0], s[1], s[2], s[3]])) }
    fn uv(&mut self) -> Res<u64> { let mut v = 0u64; let mut sh = 0; loop { let b = self.u8()?; v |= ((b & 0x7f) as u64) << sh; if b & 0x80 == 0 { return Ok(v) } sh += 7; if sh > 63 { return Err("varint") } } }
    fn sv(&mut self) -> Res<i64> { let u = self.uv()?; Ok((u >> 1) as i64 ^ -((u & 1) as i64)) }
    fn n(&mut self) -> Res<usize> { Ok(self.uv()? as usize) }
    fn str(&mut self) -> Res<String> { let n = self.n()?; let s = self.b.get(self.i..self.i + n).ok_or("eof")?; self.i += n; Ok(String::from_utf8_lossy(s).into_owned()) }
    fn m6(&mut self) -> Res<[f32; 6]> { let mut m = [0f32; 6]; for v in m.iter_mut() { *v = self.f32()? } Ok(m) }
}
pub fn parse(b: &[u8]) -> Res<Scene> {
    if b.len() < 16 || &b[0..4] != b"JRB\0" { return Err("magic") }
    let ver = b[4]; if ver > 2 { return Err("version") }
    let mut r = R { b, i: 6 }; let q = r.u16()? as f32; let vbw = r.f32()?; let vbh = r.f32()?;
    let mut sc = Scene { ver, vbw, vbh, paths: vec![], paints: vec![], nodes: vec![], sm: None, layers: vec![], tl: None, data: vec![] };
    while r.i < b.len() {
        let tag = r.u8()?; let len = r.n()?; let end = r.i + len; if end > b.len() { return Err("section") }
        let mut s = R { b: &b[..end], i: r.i };
        match tag {
            1 => { let n = s.n()?;
                for _ in 0..n { let ns = s.n()?; let (mut px, mut py) = (0i64, 0i64); let mut subs = vec![]; // deltas restart per path let mut subs = vec![];
                    for _ in 0..ns { let nv0 = s.n()?; let (nv, closed) = if ver >= 1 { (nv0 >> 1, nv0 & 1 == 1) } else { (nv0, true) }; let mut verbs = Vec::with_capacity(nv);
                        let nb = (nv + 3) / 4; let mut packed = vec![]; for _ in 0..nb { packed.push(s.u8()?) }
                        for k in 0..nv { verbs.push((packed[k / 4] >> (2 * (k % 4))) & 3) }
                        let npts = 1 + verbs.iter().map(|v| *v as usize + 1).sum::<usize>();
                        let mut pts = Vec::with_capacity(npts);
                        for _ in 0..npts { px += s.sv()?; py += s.sv()?; pts.push([px as f32 / q, py as f32 / q]) }
                        subs.push(Sub { start: pts[0], verbs, pts: pts[1..].to_vec(), closed });
                    }
                    sc.paths.push(subs);
                } }
            2 => { let n = s.n()?; for _ in 0..n { let t = s.u8()?;
                if t == 0 { let c = [s.u8()?, s.u8()?, s.u8()?, s.u8()?]; sc.paints.push(Paint::Solid(c.map(|v| v as f32 / 255.0))) }
                else { let prm = [s.f32()?, s.f32()?, s.f32()?, s.f32()?]; let m = s.m6()?; let ns = s.u8()?; let mut stops = vec![];
                    for _ in 0..ns { let o = s.u16()? as f32 / 65535.0; let c = [s.u8()?, s.u8()?, s.u8()?, s.u8()?]; stops.push((o, c.map(|v| v as f32 / 255.0))) }
                    sc.paints.push(Paint::Grad { lin: t == 1, prm, m, stops }) } } }
            3 => { let n = s.n()?; let mut parents = vec![];
                for _ in 0..n { let kind = s.u8()?; let flags = s.u8()?; let parent = s.n()? as i64 - 1;
                    let tf = if flags & 1 != 0 { s.m6()? } else { IDM };
                    let k = match kind { 0 => { s.u8()?; NodeKind::Group }
                        1 => NodeKind::Fill(s.n()? as u32, s.n()? as u32),
                        2 => { let p = s.n()? as u32; let t = s.n()?; let m = s.m6()?; let w = s.f32()?; let h = s.f32()?; NodeKind::Pattern(p, t, m, w, h) }
                        3 => NodeKind::Use(s.n()?),
                        4 => NodeKind::FillRule(s.n()? as u32, s.n()? as u32, s.u8()? & 1 == 1), _ => return Err("node kind") };
                    sc.nodes.push(Node { kind: k, tf, children: vec![] }); parents.push(parent);
                }
                for (i, p) in parents.iter().enumerate() { if *p >= 0 { sc.nodes[*p as usize].children.push(i) } } }
            4 => { let ne = s.n()?; let mut eases = vec![]; for _ in 0..ne { eases.push([s.f32()?, s.f32()?, s.f32()?, s.f32()?]) }
                let ns = s.n()?; let mut states = vec![]; for _ in 0..ns { states.push(ElState { lift: s.f32()?, tilt: s.f32()?, scale: s.f32()?, op: s.f32()?, ring: s.u8()? }) }
                let nt = s.n()?; let mut trans = vec![]; for _ in 0..nt { trans.push(Trans { from: s.u8()?, to: s.u8()?, ev: s.u8()?, ms: s.u16()?, ease: s.u8()?, click: s.u8()? }) }
                let _nsub = s.n()?; let button = [s.f32()?, s.f32()?, s.f32()?, s.f32()?, s.f32()?]; let initial = s.u8()? as usize;
                let pressed = trans.iter().find(|t| t.ev == 2).map(|t| t.to as usize).unwrap_or(usize::MAX);
                sc.sm = Some(Machine { eases, states, trans, button, initial, pressed }) }
            8 => { let n = s.n()?; for _ in 0..n { let name = s.str()?; let flags = s.u8()?; let ni = s.n()?; let mut items = vec![];
                for _ in 0..ni { let kind = s.u8()?; let path = s.n()? as u32; let paint = s.n()? as u32;
                    let (w, cap, join) = if kind == 2 { (s.f32()?, s.u8()?, s.u8()?) } else { (0.0, 0, 0) };
                    items.push(Item { kind, path, paint, w, cap, join }) }
                sc.layers.push(Layer { name, flags, items }) } }
            5 => { let dur = s.f32()?; let ne = s.n()?; let mut eases = vec![]; for _ in 0..ne { eases.push([s.f32()?, s.f32()?, s.f32()?, s.f32()?]) }
                let nt = s.n()?; let mut tracks = vec![];
                for _ in 0..nt { let layer = s.str()?; let prop = s.u8()?; let nk = s.n()?; let mut keys = vec![];
                    for _ in 0..nk { keys.push((s.f32()?, s.f32()?, s.u8()?)) } tracks.push(Track { layer, prop, keys }) }
                sc.tl = Some(Timeline { dur, eases, tracks }) }
            9 => { let n = s.n()?; for _ in 0..n { let name = s.str()?; let t = s.u8()?;
                let d = if t == 1 { Data::S(s.str()?) } else { let c = s.n()?; let mut v = Vec::with_capacity(c); for _ in 0..c { v.push(s.f32()?) } Data::F(v) };
                sc.data.push((name, d)) } }
            _ => {} // unknown/optional sections (e.g. 7 names) are skipped
        }
        r.i = end;
    }
    if sc.nodes.is_empty() && sc.layers.is_empty() { return Err("no nodes") }
    Ok(sc)
}
