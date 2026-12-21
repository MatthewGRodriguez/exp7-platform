//! Multi-tick Wasmtime host for WASI 0.3 component exporting `jrender:sm-pose/mixer@0.1.0`.
//! Links wasi:*@0.3.0 via wasmtime_wasi::p3. Not wasip2. No WebGPU here (host glue later).

use anyhow::{Result, bail};
use serde::Serialize;
use std::path::PathBuf;
use wasmtime::component::{Component, Linker, ResourceTable};
use wasmtime::{Config, Engine, Store};
use wasmtime_wasi::{WasiCtx, WasiCtxView, WasiView};

wasmtime::component::bindgen!({
    path: "../sm_pose_component/wit",
    world: "sm",
    imports: { default: async },
    exports: { default: async },
});

struct HostState {
    ctx: WasiCtx,
    table: ResourceTable,
}

impl WasiView for HostState {
    fn ctx(&mut self) -> WasiCtxView<'_> {
        WasiCtxView {
            ctx: &mut self.ctx,
            table: &mut self.table,
        }
    }
}

#[derive(Serialize, Clone)]
struct PoseSnap {
    t_ms: f64,
    dirty: u32,
    cur: u32,
    scale: f32,
    lift: f32,
    op: f32,
    ring: f32,
}

#[derive(Serialize)]
struct Report {
    component: String,
    bytes: u64,
    wasi: &'static str,
    export: &'static str,
    toolchain: serde_json::Value,
    samples: Vec<PoseSnap>,
    checks: Vec<String>,
    ok: bool,
}

fn approx(a: f32, b: f32, eps: f32) -> bool {
    (a - b).abs() <= eps
}

fn wt<T>(r: std::result::Result<T, wasmtime::Error>) -> Result<T> {
    r.map_err(|e| anyhow::anyhow!("{e:#}"))
}

#[tokio::main]
async fn main() -> Result<()> {
    let wasm = std::env::args()
        .nth(1)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("../artifacts/sm_pose_wasip3.wasm"));
    let out = std::env::args().nth(2).map(PathBuf::from);

    let mut config = Config::new();
    config.wasm_component_model(true);
    config.wasm_component_model_async(true);
    let engine = wt(Engine::new(&config))?;

    let mut linker = Linker::new(&engine);
    wt(wasmtime_wasi::p3::add_to_linker(&mut linker))?;

    let component = wt(Component::from_file(&engine, &wasm))?;
    let bytes = std::fs::metadata(&wasm)?.len();

    let wasi = WasiCtx::builder().build();
    let mut store = Store::new(
        &engine,
        HostState {
            ctx: wasi,
            table: ResourceTable::new(),
        },
    );

    // One instance; multi-tick + second go share state (spike previously lacked this).
    let sm = wt(Sm::instantiate_async(&mut store, &component, &linker).await)?;
    let mixer = sm.jrender_sm_pose_mixer();

    wt(mixer.call_set_edge_ms(&mut store, 120.0).await)?;
    let rc = wt(mixer.call_go(&mut store, 3, 0.0).await)?;
    if rc != 0 {
        bail!("go(invalid) returned {rc}");
    }

    let mut samples = Vec::new();
    for t in [0.0_f64, 30.0, 60.0, 90.0, 120.0, 200.0] {
        let dirty = wt(mixer.call_tick(&mut store, t).await)?;
        let cur = wt(mixer.call_cur(&mut store).await)?;
        let p = wt(mixer.call_get_pose(&mut store).await)?;
        samples.push(PoseSnap {
            t_ms: t,
            dirty,
            cur,
            scale: p.scale,
            lift: p.lift,
            op: p.op,
            ring: p.ring,
        });
    }

    wt(mixer.call_go(&mut store, 2, 1000.0).await)?;
    for t in [1000.0_f64, 1060.0, 1120.0] {
        let dirty = wt(mixer.call_tick(&mut store, t).await)?;
        let cur = wt(mixer.call_cur(&mut store).await)?;
        let p = wt(mixer.call_get_pose(&mut store).await)?;
        samples.push(PoseSnap {
            t_ms: t,
            dirty,
            cur,
            scale: p.scale,
            lift: p.lift,
            op: p.op,
            ring: p.ring,
        });
    }

    let mut checks = Vec::new();
    let mut ok = true;
    let end = samples.iter().find(|s| (s.t_ms - 120.0).abs() < 1e-9).unwrap();
    if end.dirty != 0 {
        ok = false;
        checks.push(format!("FAIL settled dirty={} at 120ms", end.dirty));
    } else {
        checks.push("OK settled at edgeMs".into());
    }
    if !approx(end.scale, 1.0374, 1e-4) || !approx(end.ring, 3.0, 1e-4) {
        ok = false;
        checks.push(format!(
            "FAIL invalid pose scale={} ring={} (want 1.0374 / 3)",
            end.scale, end.ring
        ));
    } else {
        checks.push("OK invalid pose matches ViewStates POSES".into());
    }
    let mid = samples.iter().find(|s| (s.t_ms - 60.0).abs() < 1e-9).unwrap();
    if mid.dirty != 1 {
        ok = false;
        checks.push(format!("FAIL mid-edge dirty={} (want 1)", mid.dirty));
    } else {
        checks.push("OK mid-edge still animating".into());
    }
    let press = samples.iter().find(|s| (s.t_ms - 1120.0).abs() < 1e-9).unwrap();
    if !approx(press.scale, 0.985, 1e-4) || press.cur != 2 {
        ok = false;
        checks.push(format!(
            "FAIL pressed after 2nd go: scale={} cur={}",
            press.scale, press.cur
        ));
    } else {
        checks.push("OK same-instance 2nd transition -> pressed".into());
    }

    let report = Report {
        component: wasm.display().to_string(),
        bytes,
        wasi: "0.3 (wasm32-wasip3; imports wasi:clocks@0.3.0 + wasi:cli@0.3.0)",
        export: "jrender:sm-pose/mixer@0.1.0",
        toolchain: serde_json::json!({
            "rustc_nightly": "1.101.0-nightly (249c1e4e3 2026-11-05)",
            "target": "wasm32-wasip3",
            "wasmtime": "51.0.0-rc.1",
            "wasm_tools": "1.263.0",
        }),
        samples,
        checks: checks.clone(),
        ok,
    };
    let json = serde_json::to_string_pretty(&report)?;
    println!("{json}");
    if let Some(p) = out {
        std::fs::write(&p, &json)?;
        eprintln!("wrote {}", p.display());
    }
    if !ok {
        bail!("multi-tick checks failed: {:?}", checks);
    }
    Ok(())
}
