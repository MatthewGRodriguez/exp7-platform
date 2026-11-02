//! Fish: a port of <swim-fish> v1.0.0 (07_finalize) to Wasm. Same parameters, same idle/follow/arrive/turn state machine,
//! same clip blend (swim loop / chase / arrive, rest-weight during turns), same analytic spine bend (now in the vertex
//! shader), band-set cross-fades, 11-key 3D turn with hull + band overlays, turn shadow, eye look + blinks.
//! Like the original, the idle loop wiggles forever. Only under reduced motion does it settle to a still pose and stop the frame loop.
//! (zero work); any pointer change wakes it.
use crate::rig::*;
const TAU: f32 = std::f32::consts::TAU;
fn clamp(v: f32, a: f32, b: f32) -> f32 { v.max(a).min(b) }
fn lerp(a: f32, b: f32, t: f32) -> f32 { a + (b - a) * t }
fn damp(c: f32, t: f32, r: f32, dt: f32) -> f32 { t + (c - t) * (-r * dt).exp() }
fn smooth(t: f32) -> f32 { let t = clamp(t, 0.0, 1.0); t * t * (3.0 - 2.0 * t) }
// DEFAULT_PARAMS (fl = fish lengths, s, 1/s)
const ART_LEN: f32 = 676.0; const PV: [f32; 2] = [560.0, 320.0]; const HEAD_OFF: f32 = 170.0; const EDGE: f32 = 0.55;
const M_CYCLE: f32 = 3.0; const M_GAIN: f32 = 4.0; const M_PITCH: f32 = 5.0; const M_CLIP: f32 = 5.0;
const I_HZ: f32 = 0.5; const I_TAIL: f32 = 0.35; const I_FIN: f32 = 0.5; const I_PEC: f32 = 0.9; const I_BOB: f32 = 1.0; const I_HOVER: f32 = 6.0; const I_HOVER_HZ: f32 = 0.22;
const I_BRAKE: f32 = 3.5; const I_WAKE: f32 = 0.35; const I_LOOKP: f32 = 6.0;
const F_VMAX: f32 = 1.6; const F_STEER: f32 = 2.8; const F_ACC: f32 = 3.5; const F_HZ: f32 = 1.5; const F_CB: [f32; 2] = [0.15, 0.75]; const F_PITCH: f32 = 28.0; const F_PFULL: f32 = 0.4;
const A_R: f32 = 0.7; const A_EXIT: f32 = 1.3; const A_STEER: f32 = 5.0; const A_SD: f32 = 0.06; const A_SS: f32 = 0.06; const A_CLIP: f32 = 1.0; const A_IN: f32 = 0.25; const A_OUT: f32 = 0.25;
const T_DUR: f32 = 0.5; const T_BEHIND: f32 = 0.12; const T_CD: f32 = 0.35; const T_SPEED: f32 = 0.3; const T_PRE: f32 = 0.1; const T_SETTLE: f32 = 8.0;
const E_RATE: f32 = 16.0; const E_FALL: f32 = 60.0; const E_EVERY: [f32; 2] = [2.2, 6.0]; const E_DOUBLE: f32 = 0.18;
const SH_MIN: f32 = 0.72; const RM_TURN: f32 = 0.25; const RM_PRE: f32 = 0.04;
#[derive(Clone, Copy, PartialEq, Debug)] pub enum St { Idle, Follow, Arrive, Turn }
struct Clip { rot: [Vec<f32>; 5], fish: Vec<f32>, eye: Vec<f32>, brow: Vec<f32>, bend: Vec<f32>, frames: f32 }
fn samp(a: &[f32], stride: usize, col: usize, x: f32) -> f32 {
    let n = a.len() / stride; if n == 0 { return 0.0 } let n = n - 1; let xc = clamp(x, 0.0, n as f32); let i = xc.floor() as usize; let t = xc - i as f32;
    lerp(a[i * stride + col], a[(i + 1).min(n) * stride + col], t)
}
#[derive(Default, Clone)] struct Pose { rot: [f32; 5], fish: [f32; 3], eye: f32, brow: f32, bend: Vec<[f32; 2]> }
const ROT: [&str; 5] = ["tail", "dorsal_fin", "anal_fin", "pelvic_fin", "pectoral_fin"];
impl Clip {
    fn load(sc: &crate::jrb::Scene, p: &str) -> Clip {
        let g = |k: &str| sc.f(&format!("{p}.{k}")).to_vec();
        Clip { rot: [g("tail"), g("dorsal_fin"), g("anal_fin"), g("pelvic_fin"), g("pectoral_fin")], fish: g("fish"), eye: g("eye_sy"), brow: g("brow"), bend: g("bend"), frames: g("n").first().copied().unwrap_or(1.0) }
    }
    /// gains: tail, fin, pec, bob
    fn pose(&self, x: f32, g: [f32; 4]) -> Pose {
        let mut r = [0f32; 5];
        for i in 0..5 { let gi = match i { 0 => g[0], 3 | 4 => g[2], _ => g[1] }; r[i] = samp(&self.rot[i], 1, 0, x) * gi }
        Pose { rot: r, fish: [samp(&self.fish, 3, 0, x) * g[3], samp(&self.fish, 3, 1, x) * g[3], samp(&self.fish, 3, 2, x) * g[3]],
            eye: if self.eye.is_empty() { 1.0 } else { samp(&self.eye, 1, 0, x) }, brow: if self.brow.is_empty() { 0.0 } else { samp(&self.brow, 1, 0, x) },
            bend: if self.bend.is_empty() { vec![] } else { vec![[samp(&self.bend, 2, 0, x), samp(&self.bend, 2, 1, x)]] } }
    }
}
struct Rng(u32);
impl Rng { fn next(&mut self) -> f32 { // mulberry32
    self.0 = self.0.wrapping_add(0x6D2B79F5); let mut t = (self.0 ^ (self.0 >> 15)).wrapping_mul(1 | self.0);
    t = (t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t))) ^ t; ((t ^ (t >> 14)) as f64 / 4294967296.0) as f32 } }
struct Key { order: Vec<String>, m: Vec<(String, [f32; 6])> }
pub struct Fish {
    pub rig: Rig,
    lpart: Vec<String>, lset: Vec<Option<(u8, bool)>>, lfar: Vec<bool>, lturnonly: Vec<i32>, look: Vec<usize>, brow: Option<usize>, s1: Option<usize>, c4: Option<usize>, shadow: Option<usize>,
    swim: Clip, chase: Clip, arrive: Clip, blink: Vec<[f32; 2]>, keys: Vec<Key>, nkeys: usize, attached: Vec<String>, bendp: [f32; 4],
    piv: Vec<(String, [f32; 2])>, sp: [f32; 2], ec: [f32; 2], pc: [f32; 2], pmax: f32, tshadow: Vec<[f32; 2]>,
    // simulation (CSS px of the canvas)
    pub x: f32, pub y: f32, vx: f32, vy: f32, pub facing: f32, pitch: f32, pitch_t: f32, phase: f32, time: f32, turn_cd: f32,
    pub target: Option<[f32; 2]>, pub lookp: Option<[f32; 2]>, pub s: f32, pub fl: f32, pub bounds: [f32; 4], pub reduced: bool,
    pub state: St, idle_time: f32, arrive_t: f32, arrive_w: f32, arrive_dur: f32, turn_t: f32, turn_dir: f32, turn_pre: f32, turn_dur: f32, rest_w: f32,
    motor: [f32; 3], intent: [f32; 3], blink_t: f32, next_blink: f32, pending_double: bool, pupil: [f32; 2], rng: Rng,
    live: f32, still: u32, pub asleep: bool, prev: Vec<f32>, placed: bool, last_brow: f32, pub turns: u32,
}
impl Fish {
    pub fn new(rig: Rig, seed: u32) -> Fish {
        let sc = &rig.sc; let n = sc.layers.len();
        let mut lpart = vec![]; let mut lset = vec![]; let mut lfar = vec![]; let mut lturnonly = vec![-1; n]; let mut look = vec![];
        let (mut brow, mut s1, mut c4, mut shadow) = (None, None, None, None);
        for (i, l) in sc.layers.iter().enumerate() {
            let (p, c) = l.name.split_once('/').unwrap_or((l.name.as_str(), ""));
            lpart.push(p.to_string()); lfar.push(p.ends_with("_far"));
            if let Some(k) = p.strip_prefix("hull_k") { lturnonly[i] = k.parse().unwrap_or(0) }
            if let Some(k) = p.strip_prefix("bands_k") { lturnonly[i] = 100 + k.parse::<i32>().unwrap_or(0) }
            if c == "look" { look.push(i) } if l.name == "brow/brow_art" { brow = Some(i) } if l.name == "body/body_art_s1" { s1 = Some(i) } if l.name == "body/body_art_c4" { c4 = Some(i) }
            if l.name == "shadow" { shadow = Some(i) }
            // ^(.+?)_(shade|highlight|cast)(_chase|_arrive)?(_L)?$
            let mut set = None;
            for kind in ["_shade", "_highlight", "_cast"] { if let Some(at) = c.find(kind) { if at > 0 {
                let rest = &c[at + kind.len()..]; let (rest, left) = match rest.strip_suffix("_L") { Some(r) => (r, true), None => (rest, false) };
                let k = match rest { "" => Some(0), "_chase" => Some(1), "_arrive" => Some(2), _ => None };
                if let Some(k) = k { set = Some((k, left)) } } } }
            lset.push(set);
        }
        let nkeys = sc.f("turn.n").first().copied().unwrap_or(12.0) as usize;
        let mut keys = vec![];
        for k in 0..nkeys { let kk = format!("{:02}", k);
            let order = sc.s(&format!("turn.k{kk}.order")).split(',').filter(|s| !s.is_empty()).map(String::from).collect();
            let mn: Vec<String> = sc.s(&format!("turn.k{kk}.mn")).split(',').filter(|s| !s.is_empty()).map(String::from).collect();
            let mv = sc.f(&format!("turn.k{kk}.m"));
            let m = mn.into_iter().enumerate().map(|(i, nm)| (nm, [mv[i * 6], mv[i * 6 + 1], mv[i * 6 + 2], mv[i * 6 + 3], mv[i * 6 + 4], mv[i * 6 + 5]])).collect();
            keys.push(Key { order, m }) }
        let mut piv = vec![];
        for (nm, d) in &sc.data { if let (Some(p), crate::jrb::Data::F(v)) = (nm.strip_prefix("pivot."), d) { piv.push((p.to_string(), [v[0], v[1]])) } }
        // blink curve from the moho keys (blinkCurve)
        let bk = sc.f("blink"); let fps = *bk.last().unwrap_or(&24.0); let mk: Vec<[f32; 2]> = bk[..bk.len().saturating_sub(1)].chunks(2).map(|c| [c[0], c[1]]).collect();
        let mut lo = 0; for i in 0..mk.len() { if mk[i][1] < mk[lo][1] { lo = i } }
        let (mut s, mut e) = (lo, lo); while s > 0 && mk[s][1] < 1.0 { s -= 1 } while e + 1 < mk.len() && mk[e][1] < 1.0 { e += 1 }
        let blink: Vec<[f32; 2]> = mk[s..=e].iter().map(|k| [(k[0] - mk[s][0]) / fps, k[1]]).collect();
        let b = sc.f("bend"); let eye = sc.f("eye");
        let attached = sc.s("bend.attached").split(',').map(String::from).collect();
        let sp = sc.f("pivot.shadow"); let sp = [sp[0], sp[1]];
        let swim = Clip { rot: ROT.map(|r| sc.f(&format!("swim.{r}")).to_vec()), fish: sc.f("swim.fish").to_vec(), eye: vec![], brow: vec![], bend: vec![], frames: sc.f("swim.n")[0] };
        let chase = Clip::load(sc, "chase"); let arrive = Clip::load(sc, "arrive"); let afps = sc.f("fps")[0];
        let mut f = Fish { lpart, lset, lfar, lturnonly, look, brow, s1, c4, shadow, swim, chase, arrive_dur: 0.0, arrive, blink, keys, nkeys, attached, bendp: [b[0], b[1], b[2], b[3]],
            piv, sp, ec: [eye[0], eye[1]], pc: [eye[2], eye[3]], pmax: eye[4], tshadow: vec![],
            x: 0.0, y: 0.0, vx: 0.0, vy: 0.0, facing: 1.0, pitch: 0.0, pitch_t: 0.0, phase: 0.0, time: 0.0, turn_cd: 0.0, target: None, lookp: None, s: 0.3, fl: 200.0,
            bounds: [0.0, 0.0, 1.0, 1.0], reduced: false, state: St::Idle, idle_time: 0.0, arrive_t: 0.0, arrive_w: 0.0, turn_t: 0.0, turn_dir: 1.0, turn_pre: 0.0, turn_dur: T_DUR, rest_w: 0.0,
            motor: [I_HZ, 0.0, 1.0], intent: [I_HZ, 0.0, 1.0], blink_t: -1.0, next_blink: 0.0, pending_double: false, pupil: [eye[2], eye[3]], rng: Rng(seed),
            live: 1.0, still: 0, asleep: false, prev: vec![], placed: false, last_brow: 0.0, turns: 0, rig };
        f.arrive_dur = (f.arrive.frames - 1.0) / afps; f.next_blink = f.rand_blink();
        f
    }
    pub fn shape(&self) -> [f32; 4] { self.bendp }
    fn rand_blink(&mut self) -> f32 { lerp(E_EVERY[0], E_EVERY[1], self.rng.next()) }
    fn pivot(&self, n: &str) -> Option<[f32; 2]> { self.piv.iter().find(|p| p.0 == n).map(|p| p.1) }
    fn key_m(&self, k: usize, part: &str) -> M3 { self.keys[k].m.iter().find(|m| m.0 == part).map(|m| aff(&m.1)).unwrap_or(I3) }
    fn bbox_of(&self, k: i32) -> [f32; 2] {
        let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN];
        let mut add = |m: &M3, b: [f32; 4]| { if b[0] > b[2] { return } for p in [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]] { let q = apply(m, p); bb = [bb[0].min(q[0]), bb[1].min(q[1]), bb[2].max(q[0]), bb[3].max(q[1])] } };
        if k < 0 {
            for i in 0..self.lpart.len() { if self.lfar[i] || self.lturnonly[i] >= 0 || Some(i) == self.shadow { continue } add(&I3, self.rig.layers[i].bb) }
        } else { let k = k as usize;
            for (i, _) in self.turn_layers(k).iter().map(|&i| (i, ())) { let m = if self.lturnonly[i] >= 0 { I3 } else { self.key_m(k, &self.lpart[i]) }; add(&m, self.rig.layers[i].bb) } }
        [(bb[0] + bb[2]) * 0.5, bb[2] - bb[0]]
    }
    pub fn dbg_shadow(&self) -> Vec<[f32; 2]> { self.tshadow.clone() }
    /// turn shadow table from the tessellated layer bounds (Engine.measureTurnShadow used getBBox)
    pub fn measure_turn_shadow(&mut self) {
        let n = self.nkeys; let r0 = self.bbox_of(-1); let mut c = vec![[0f32; 2]; n + 1]; c[0] = r0;
        for k in 1..n { c[k] = self.bbox_of(k as i32) } c[n] = [2.0 * PV[0] - r0[0], r0[1]];
        self.tshadow = c.iter().map(|v| [v[0] - r0[0], clamp(v[1] / r0[1], 0.0, 1.0)]).collect();
    }
    /// draw order for turn key k: per key.order part (hull before body), then the band overlay; sets hidden; 'turning' hides body stroke + child 4
    fn turn_layers(&self, k: usize) -> Vec<usize> {
        let mut out = vec![];
        for n in &self.keys[k].order {
            if n == "body" { for i in 0..self.lpart.len() { if self.lturnonly[i] == k as i32 { out.push(i) } } }
            for i in 0..self.lpart.len() { if &self.lpart[i] == n && self.lset[i].is_none() && Some(i) != self.s1 && Some(i) != self.c4 { out.push(i) } }
        }
        for i in 0..self.lpart.len() { if self.lturnonly[i] == 100 + k as i32 { out.push(i) } }
        out
    }
    // ---------------- layout (Engine.layout, follow mode); size chosen by the host
    pub fn layout(&mut self, w: f32, h: f32, fl: f32) {
        self.fl = fl; self.s = fl / ART_LEN;
        let (mx, my) = ((EDGE * fl).min(w / 2.0), (0.32 * fl).min(h / 2.0));
        self.bounds = [mx, my, w - mx, (h - my * 1.4).max(my)];
        if !self.placed && w > 8.0 { self.x = (self.bounds[0] + self.bounds[2]) / 2.0; self.y = (self.bounds[1] + self.bounds[3]) / 2.0; self.placed = true }
        self.x = clamp(self.x, self.bounds[0], self.bounds[2]); self.y = clamp(self.y, self.bounds[1], self.bounds[3]);
        self.wake();
    }
    pub fn wake(&mut self) { self.asleep = false; self.still = 0 }
    // ---------------- Fish model
    fn can_swim(&self) -> bool { !self.reduced }
    fn speed(&self) -> f32 { self.vx.hypot(self.vy) }
    fn goal(&self) -> Option<[f32; 5]> {
        let t = self.target?; let b = self.bounds;
        let gx = clamp(t[0] - self.facing * HEAD_OFF * self.s, b[0], b[2]); let gy = clamp(t[1], b[1], b[3]);
        let (dx, dy) = (gx - self.x, gy - self.y); Some([gx, gy, dx, dy, dx.hypot(dy)])
    }
    fn look_point(&self) -> Option<[f32; 2]> { self.lookp.or(self.target) }
    fn target_behind(&self) -> bool { match self.target { Some(t) if self.turn_cd <= 0.0 => (t[0] - self.x) * self.facing < -T_BEHIND * self.fl, _ => false } }
    fn look_behind(&self) -> bool { match self.look_point() { Some(p) if self.turn_cd <= 0.0 => (p[0] - self.x) * self.facing < -T_BEHIND * self.fl, _ => false } }
    fn steer(&mut self, g: [f32; 5], rate: f32, sf: f32, dt: f32) {
        let vmax = F_VMAX * self.fl * sf; let k = F_VMAX / A_R; let sp = vmax.min(g[4] * k); let inv = if g[4] > 1e-6 { 1.0 / g[4] } else { 0.0 };
        let e = 1.0 - (-rate * dt).exp(); let (mut dvx, mut dvy) = ((g[2] * inv * sp - self.vx) * e, (g[3] * inv * sp - self.vy) * e);
        let dv = dvx.hypot(dvy); let cap = F_ACC * self.fl * dt; if dv > cap { dvx *= cap / dv; dvy *= cap / dv }
        self.vx += dvx; self.vy += dvy;
    }
    fn move_intent(&mut self) {
        let n = clamp(self.speed() / (F_VMAX * self.fl), 0.0, 1.0); let w = smooth((n - F_CB[0]) / (F_CB[1] - F_CB[0]));
        self.intent = [lerp(I_HZ, F_HZ, w), w, 1.0 - n];
        let full = clamp(self.speed() / (F_VMAX * self.fl * F_PFULL), 0.0, 1.0);
        self.pitch_t = if self.speed() > 1e-3 { clamp(self.vy.atan2(self.vx.abs() + 1e-3).to_degrees(), -F_PITCH, F_PITCH) * full } else { 0.0 };
    }
    fn set_state(&mut self, s: St) {
        if s == self.state { return }
        if self.state == St::Arrive { self.arrive_w = 0.999 }
        self.state = s;
        match s { St::Idle => self.idle_time = 0.0, St::Arrive => { self.arrive_t = 0.0; self.arrive_w = 1.0 }
            St::Turn => { self.turn_dir = if self.facing > 0.0 { 1.0 } else { -1.0 }; self.turn_t = 0.0; self.turns += 1;
                self.turn_dur = if self.reduced { RM_TURN } else { T_DUR }; self.turn_pre = if self.reduced { RM_PRE } else { T_PRE } }
            St::Follow => {} }
    }
    fn upd(&mut self, dt: f32) -> Option<St> {
        match self.state {
            St::Idle => { self.idle_time += dt; let b = (-I_BRAKE * dt).exp(); self.vx *= b; self.vy *= b; self.intent = [I_HZ, 0.0, 1.0];
                let g = self.goal();
                self.pitch_t = match self.look_point() { Some(l) => clamp((l[1] - self.y).atan2((l[0] - self.x).abs() + 1e-3).to_degrees(), -I_LOOKP, I_LOOKP), None => 0.0 };
                if self.look_behind() { return Some(St::Turn) }
                if let Some(g) = g { if self.can_swim() && g[4] > I_WAKE * self.fl { return Some(St::Follow) } } None }
            St::Follow => { let Some(g) = self.goal().filter(|_| self.can_swim()) else { return Some(St::Arrive) };
                if self.target_behind() { return Some(St::Turn) }
                self.steer(g, F_STEER, 1.0, dt); self.move_intent();
                if g[4] < A_R * self.fl { return Some(St::Arrive) } None }
            St::Arrive => { let g = if self.can_swim() { self.goal() } else { None }; self.arrive_t += dt * A_CLIP;
                if g.is_some() && self.target_behind() { return Some(St::Turn) }
                if let Some(g) = g { self.steer(g, A_STEER, 1.0, dt) } else { let b = (-3.0 * dt).exp(); self.vx *= b; self.vy *= b }
                self.move_intent(); self.intent[1] = 0.0;
                let d = g.map(|g| g[4]).unwrap_or(0.0);
                if g.is_some() && d > A_R * A_EXIT * self.fl { return Some(St::Follow) }
                if self.arrive_t >= self.arrive_dur && d < A_SD * self.fl * 3.0 && self.speed() < A_SS * self.fl * 3.0 { return Some(St::Idle) } None }
            St::Turn => { let g = if self.can_swim() { self.goal() } else { None };
                if self.turn_pre > 0.0 { self.turn_pre -= dt } else { self.turn_t = (self.turn_t + dt / self.turn_dur).min(1.0) }
                if let Some(g) = g { self.steer(g, F_STEER, T_SPEED, dt) } else { let b = (-4.0 * dt).exp(); self.vx *= b; self.vy *= b }
                self.intent = [I_HZ, 0.0, 0.0]; self.pitch_t = 0.0;
                if self.turn_t >= 1.0 { self.facing = -self.facing; self.turn_cd = T_CD;
                    return Some(match g { None => St::Idle, Some(g) => if g[4] < A_R * self.fl { St::Arrive } else { St::Follow } }) } None }
        }
    }
    fn update(&mut self, dt: f32) {
        self.time += dt; self.turn_cd = (self.turn_cd - dt).max(0.0);
        for _ in 0..3 { match self.upd(dt) { Some(n) if n != self.state => self.set_state(n), _ => break } }
        if self.can_swim() { self.x += self.vx * dt; self.y += self.vy * dt } else { self.vx = 0.0; self.vy = 0.0 }
        let b = self.bounds; self.x = clamp(self.x, b[0], b[2]); self.y = clamp(self.y, b[1], b[3]);
        let (i, m) = (self.intent, &mut self.motor);
        m[0] = damp(m[0], i[0], M_CYCLE, dt); m[1] = damp(m[1], if self.reduced { 0.0 } else { i[1] }, M_CLIP, dt); m[2] = damp(m[2], i[2], M_GAIN, dt);
        if self.state != St::Arrive { self.arrive_w = damp(self.arrive_w, 0.0, M_CLIP * 2.0, dt) }
        self.pitch = damp(self.pitch, self.pitch_t, if self.state == St::Turn { 12.0 } else { M_PITCH }, dt);
        let pre = if self.reduced { RM_PRE } else { T_PRE };
        self.rest_w = if self.state == St::Turn { damp(self.rest_w, 1.0, 3.0 / pre.max(0.02), dt) } else { damp(self.rest_w, 0.0, T_SETTLE, dt) };
        self.phase = (self.phase + self.motor[0] * dt) % 1.0;
        // settle-to-still (JRender): fade the idle loop once idle for 2 s with no motion; any wake restores it
        let settled = self.reduced && self.state == St::Idle && self.idle_time > 2.0 && self.speed() < 0.01 * self.fl;
        self.live = if settled { damp(self.live, 0.0, 2.5, dt) } else { damp(self.live, 1.0, 6.0, dt) };
        if self.live < 2e-3 && settled { self.live = 0.0 }
    }
    /// pointer/target changed by more than a hair: restart the idle clock (wakes the idle loop)
    pub fn set_target(&mut self, t: Option<[f32; 2]>, look: Option<[f32; 2]>) {
        let moved = match (t, self.target) { (Some(a), Some(b)) => (a[0] - b[0]).hypot(a[1] - b[1]) > 0.5, (None, None) => false, _ => true };
        let lmoved = look != self.lookp;
        self.target = t; self.lookp = look;
        if moved || lmoved { self.wake(); if self.state == St::Idle && t.map(|t| (t[0] - self.x).hypot(t[1] - self.y) > 0.05 * self.fl).unwrap_or(false) { self.idle_time = self.idle_time.min(1.0) } }
    }
    fn blink_scale(&self) -> f32 {
        if self.blink_t < 0.0 { return 1.0 } let c = &self.blink; let t = self.blink_t;
        for i in 0..c.len() - 1 { if t <= c[i + 1][0] { return lerp(c[i][1], c[i + 1][1], smooth((t - c[i][0]) / (c[i + 1][0] - c[i][0]).max(1e-6))) } } 1.0
    }
    /// Engine.step; returns true while the fish needs frames
    pub fn step(&mut self, dt: f32) -> bool {
        if self.asleep { return false }
        self.update(dt);
        if self.blink_t >= 0.0 { self.blink_t += dt; let end = self.blink[self.blink.len() - 1][0];
            if self.blink_t > end { self.blink_t = -1.0;
                if !self.pending_double && self.rng.next() < E_DOUBLE { self.pending_double = true; self.next_blink = 0.09 } else { self.pending_double = false; self.next_blink = self.rand_blink() } } }
        else if self.live > 0.5 { self.next_blink -= dt; if self.next_blink <= 0.0 { self.blink_t = 0.0 } }
        true
    }
    fn clip_pose(&mut self) -> (Pose, f32, f32) {
        let rm = if self.reduced { 0.0 } else { 1.0 } * self.live; let m = self.motor;
        let gi = [I_TAIL * rm, I_FIN * rm, I_PEC * rm, I_BOB * rm]; let gc = [rm; 4]; let ga = [rm; 4];
        let mut wc = m[1]; let mut wa = 0.0; let mut ax = 0.0;
        if self.state == St::Arrive || self.arrive_w > 0.001 {
            let n = self.arrive.frames; ax = clamp(self.arrive_t * 24.0, 0.0, n - 1.0);
            let u = ax / (n - 1.0); let fade = clamp((1.0 - u) / A_OUT, 0.0, 1.0);
            wa = (if self.state == St::Arrive { 1.0 } else { self.arrive_w }) * smooth(self.arrive_t / A_IN) * smooth(fade);
            if self.state == St::Arrive { self.arrive_w = wa }
        }
        wc *= 1.0 - wa;
        let mut list = vec![(self.swim.pose(self.phase * self.swim.frames, gi), 1.0 - wc - wa)];
        if wc > 0.001 { list.push((self.chase.pose(self.phase * self.chase.frames, gc), wc)) }
        if wa > 0.001 { list.push((self.arrive.pose(ax, ga), wa)) }
        let mut p = Pose::default();
        for (q, w) in &list { if *w <= 0.0 { continue } for i in 0..5 { p.rot[i] += q.rot[i] * w } for i in 0..3 { p.fish[i] += q.fish[i] * w } p.eye += q.eye * w; p.brow += q.brow * w;
            for b in &q.bend { p.bend.push([b[0] * w, b[1]]) } }
        let k = 1.0 - self.rest_w;
        if self.rest_w > 1e-3 { for r in p.rot.iter_mut() { *r *= k } for v in p.fish.iter_mut() { *v *= k } for b in p.bend.iter_mut() { b[0] *= k }
            p.eye = 1.0 + (p.eye - 1.0) * k; p.brow *= k; wc *= k; wa *= k }
        (p, wc, wa)
    }
    fn bend_dy(&self, bends: &[[f32; 2]], x: f32) -> f32 {
        let b = self.bendp; let mut dy = 0.0;
        for bb in bends { if bb[0] == 0.0 { continue } let s = b[0] - x; let env = (s / (b[0] - b[1])).max(0.0).powf(b[3]); dy += bb[0] * env * (TAU * (bb[1] - s / b[2])).sin() }
        dy
    }
    /// Engine.render: per-layer state + draw order. `room` maps canvas CSS px -> scene units; `ss` = scene units per CSS px.
    pub fn render(&mut self, dt: f32, room: &M3, upx: f32, ls: &mut Vec<LState>, order: &mut Vec<usize>) {
        let n = self.nkeys; let s = self.s;
        let mut tk: i32 = -1;
        if self.state == St::Turn { let st = ((self.turn_t * n as f32 + 1e-6).floor() as usize).min(n) as i32; tk = if self.turn_dir > 0.0 { st } else { n as i32 - st }; if tk <= 0 || tk >= n as i32 { tk = -1 } }
        let facing = if tk > 0 { 1.0 } else { self.facing }; let ang = self.pitch * facing;
        let world = m3(&m3(&m3(&tr(self.x, self.y), &rot(ang)), &sc(facing * s, s)), &tr(-PV[0], -PV[1]));
        let base = m3(room, &world);
        let si = if tk > 0 { tk as usize } else if self.facing > 0.0 { 0 } else { n };
        let sh = self.tshadow.get(si).copied().unwrap_or([0.0, 1.0]);
        let w = SH_MIN + (1.0 - SH_MIN) * sh[1]; let hgt = 1.0 + 0.25 * (1.0 - sh[1]);
        ls.clear(); ls.resize(self.lpart.len(), LState { alpha: 0.0, ..Default::default() }); order.clear();
        let ssc = s * upx; let bend_shape; let mut lk: Vec<(usize, M3)> = vec![];
        let mut pf = [0f32; 3]; let mut bob = [0f32; 2];
        if tk > 0 {
            let k = tk as usize;
            for i in self.turn_layers(k) {
                let m = if self.lturnonly[i] >= 0 { I3 } else { self.key_m(k, &self.lpart[i]) };
                let m = m3(&base, &m); if self.look.contains(&i) { lk.push((i, m)) }
                ls[i] = LState { m, alpha: if Some(i) == self.brow { self.last_brow } else { 1.0 }, ss: ssc, bend: [0.0; 4] }; order.push(i)
            }
            bend_shape = [0.0; 4];
        } else {
            let (p, wc, wa) = self.clip_pose(); pf = p.fish;
            let hover = if self.reduced { 0.0 } else { self.motor[2] * I_HOVER * self.live * (TAU * I_HOVER_HZ * self.time).sin() };
            bob = [p.fish[0], p.fish[1] + hover];
            let fishm = m3(&base, &m3(&tr(p.fish[0], p.fish[1] + hover), &about(rot(p.fish[2]), PV[0], PV[1])));
            let active = p.bend.iter().any(|b| b[0].abs() > 0.02);
            let mut bend = [0f32; 4]; if active { for (j, b) in p.bend.iter().take(2).enumerate() { bend[j * 2] = b[0]; bend[j * 2 + 1] = b[1] } }
            bend_shape = self.bendp;
            let (wr, fsl) = (1.0 - wc - wa, self.facing < 0.0);
            let brow = clamp(p.brow, 0.0, 1.0); self.last_brow = brow;
            let blink = self.blink_scale() * p.eye;
            let mut pm: Vec<(String, M3)> = vec![];
            for i in 0..self.lpart.len() {
                if self.lfar[i] || self.lturnonly[i] >= 0 || Some(i) == self.shadow { continue }
                let part = self.lpart[i].clone();
                let mp = if let Some(m) = pm.iter().find(|q| q.0 == part) { m.1 } else {
                    let m = match self.pivot(&part) { None => I3, Some(pv) => {
                        let ri = ROT.iter().position(|r| *r == part); let mut r = ri.map(|i| p.rot[i]).unwrap_or(0.0); let mut ty = 0.0;
                        if active && self.attached.iter().any(|a| *a == part) { ty = self.bend_dy(&p.bend, pv[0]);
                            r += ((self.bend_dy(&p.bend, pv[0] + 2.0) - self.bend_dy(&p.bend, pv[0] - 2.0)) / 4.0).atan().to_degrees() }
                        let mut m = m3(&tr(0.0, ty), &about(rot(r), pv[0], pv[1]));
                        if part == "eye" && (blink - 1.0).abs() > 1e-3 { m = m3(&m, &about(sc(1.0, blink), pv[0], pv[1])) }
                        m } };
                    pm.push((part.clone(), m)); m };
                // band sets: showSets
                let mut alpha = 1.0;
                if let Some((kind, left)) = self.lset[i] {
                    let has = |k: u8| self.lset.iter().zip(&self.lpart).any(|(s, pp)| *pp == part && *s == Some((k, fsl)));
                    let mut ws = [wr, wc, wa];
                    if !has(1) { ws[0] += ws[1]; ws[1] = 0.0 } if !has(2) { ws[0] += ws[2]; ws[2] = 0.0 }
                    let wgt = if left == fsl { ws[kind as usize] } else { 0.0 };
                    alpha = if wgt > 0.004 { if wgt >= 0.996 { 1.0 } else { wgt } } else { 0.0 };
                }
                if Some(i) == self.brow { alpha = brow }
                if alpha <= 0.0 { continue }
                let m = m3(&fishm, &mp); if self.look.contains(&i) { lk.push((i, m)) }
                let flags = self.rig.sc.layers[i].flags & 1 != 0;
                ls[i] = LState { m, alpha, ss: ssc, bend: if flags { bend } else { [0.0; 4] } }; order.push(i);
            }
        }
        self.render_look(dt, ang, facing, bob);
        // pupil may have moved: refresh look layers
        for (i, m) in lk { ls[i].m = m3(&m, &tr(self.pupil[0] - self.pc[0], self.pupil[1] - self.pc[1])) }
        let _ = bend_shape;
        if let Some(i) = self.shadow {
            let b = if tk > 0 { 0.0 } else { 1.0 }; let sp = self.sp;
            let sw = m3(&m3(&tr(self.x + ((sp[0] - PV[0]) + sh[0]) * s, self.y + (sp[1] - PV[1]) * s), &sc(w * s, hgt * s)), &tr(-sp[0], -sp[1]));
            ls[i] = LState { m: m3(room, &m3(&sw, &tr(pf[0] * facing * b, pf[1] * 0.25 * b))), alpha: 1.0, ss: ssc, bend: [0.0; 4] }; order.insert(0, i);
        }
    }
    fn render_look(&mut self, dt: f32, ang: f32, facing: f32, bob: [f32; 2]) {
        let (ec, pc) = (self.ec, self.pc); let (mut tx, mut ty) = (pc[0], pc[1]);
        if let Some(lp) = self.look_point() {
            let (qx, qy) = (lp[0] - self.x, lp[1] - self.y); let a = -ang.to_radians(); let (sn, c) = a.sin_cos();
            let (rx, ry) = (qx * c - qy * sn, qx * sn + qy * c);
            let (qx, qy) = (rx / (facing * self.s) + PV[0] - bob[0], ry / self.s + PV[1] - bob[1]);
            let (dx, dy) = (qx - ec[0], qy - ec[1]); let d = dx.hypot(dy); let amt = self.pmax * clamp(d / E_FALL, 0.0, 1.0);
            if d > 1e-6 { tx = ec[0] + dx / d * amt; ty = ec[1] + dy / d * amt } else { tx = ec[0]; ty = ec[1] }
        }
        if dt > 0.0 { self.pupil[0] = damp(self.pupil[0], tx, E_RATE, dt); self.pupil[1] = damp(self.pupil[1], ty, E_RATE, dt) } else { self.pupil = [tx, ty] }
        let (ox, oy) = (self.pupil[0] - ec[0], self.pupil[1] - ec[1]); let o = ox.hypot(oy);
        if o > self.pmax { self.pupil = [ec[0] + ox / o * self.pmax, ec[1] + oy / o * self.pmax] }
    }
    /// after writing the layer table: sleep once nothing has changed for a few frames
    pub fn settle(&mut self, table: &[f32]) {
        let same = self.prev.len() == table.len() && self.prev.iter().zip(table).all(|(a, b)| (a - b).abs() < 2e-4);
        if same && self.live == 0.0 && self.blink_t < 0.0 && self.state == St::Idle { self.still += 1 } else { self.still = 0 }
        if self.still >= 3 { self.asleep = true }
        self.prev.clear(); self.prev.extend_from_slice(table);
    }
}
