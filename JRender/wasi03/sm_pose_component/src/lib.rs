#[allow(warnings)]
mod bindings;

use bindings::exports::jrender::sm_pose::mixer::{Guest, Pose};
use core::sync::atomic::{AtomicU32, Ordering};
use std::time::Instant;
static BOOT: std::sync::OnceLock<Instant> = std::sync::OnceLock::new();

static mut FROM: Pose = Pose { scale: 1.0, lift: 0.0, op: 1.0, ring: 0.0 };
static mut TO: Pose = Pose { scale: 1.0, lift: 0.0, op: 1.0, ring: 0.0 };
static mut POSE: Pose = Pose { scale: 1.0, lift: 0.0, op: 1.0, ring: 0.0 };
static mut T0: f64 = 0.0;
static mut EDGE_MS: f32 = 120.0;
static CUR: AtomicU32 = AtomicU32::new(0);

fn pose_of(state: u32) -> Option<Pose> {
    Some(match state {
        0 => Pose { scale: 1.0, lift: 0.0, op: 1.0, ring: 0.0 },
        1 => Pose { scale: 1.0012, lift: 2.0, op: 1.0, ring: 0.0 },
        2 => Pose { scale: 0.985, lift: 0.0, op: 1.0, ring: 0.0 },
        3 => Pose { scale: 1.0374, lift: 0.0, op: 1.0, ring: 3.0 },
        _ => return None,
    })
}

fn mix(a: Pose, b: Pose, t: f32) -> Pose {
    let u = t.clamp(0.0, 1.0);
    let e = 1.0 - (1.0 - u) * (1.0 - u);
    Pose {
        scale: a.scale + (b.scale - a.scale) * e,
        lift: a.lift + (b.lift - a.lift) * e,
        op: a.op + (b.op - a.op) * e,
        ring: if e < 0.5 { a.ring } else { b.ring },
    }
}

struct Component;

impl Guest for Component {
    fn go(state: u32, t_ms: f64) -> i32 {
        let Some(to) = pose_of(state) else { return -1 };
        unsafe {
            FROM = POSE;
            TO = to;
            T0 = t_ms;
        }
        CUR.store(state, Ordering::SeqCst);
        let _ = BOOT.get_or_init(Instant::now).elapsed();
        0
    }

    fn tick(t_ms: f64) -> u32 {
        unsafe {
            let dur = EDGE_MS as f64;
            let u = if dur <= 0.0 { 1.0 } else { ((t_ms - T0) / dur).min(1.0) as f32 };
            POSE = mix(FROM, TO, u);
            if u >= 1.0 { 0 } else { 1 }
        }
    }

    fn cur() -> u32 { CUR.load(Ordering::SeqCst) }

    fn set_edge_ms(ms: f32) {
        unsafe { EDGE_MS = if ms < 0.0 { 0.0 } else { ms }; }
    }

    fn get_pose() -> Pose { unsafe { POSE } }
}

bindings::export!(Component with_types_in bindings);
