//! Load the same JRB through (1) WASI 0.3 component `jrender:runtime/runtime@0.1.0`
//! and (2) core-wasm twin Host ABI; compare buffer digests after load/resize/frame.

use anyhow::{Result, bail};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use wasmtime::component::{Component, Linker as CLinker, ResourceTable};
use wasmtime::{Config, Engine, Linker as CoreLinker, Module, Store};
use wasmtime_wasi::{WasiCtx, WasiCtxView, WasiView};

wasmtime::component::bindgen!({
    path: "../jr_component/wit",
    world: "jr",
    imports: { default: async },
    exports: { default: async },
});

struct HostState { ctx: WasiCtx, table: ResourceTable }
impl WasiView for HostState {
    fn ctx(&mut self) -> WasiCtxView<'_> {
        WasiCtxView { ctx: &mut self.ctx, table: &mut self.table }
    }
}

fn wt<T>(r: std::result::Result<T, wasmtime::Error>) -> Result<T> {
    r.map_err(|e| anyhow::anyhow!("{e:#}"))
}
fn sha(b: &[u8]) -> String { format!("{:x}", Sha256::digest(b)) }

#[derive(Serialize)]
struct Side {
    kind: &'static str,
    aspect: f32,
    flags_frame: Vec<u32>,
    buf: std::collections::BTreeMap<u32, serde_json::Value>,
}

#[derive(Serialize)]
struct Report {
    jrb: String,
    component: String,
    core: String,
    wasi: &'static str,
    export: &'static str,
    equal: bool,
    mismatches: Vec<String>,
    component_side: Side,
    core_side: Side,
}

async fn run_component(engine: &Engine, wasm: &PathBuf, jrb: &[u8]) -> Result<Side> {
    let mut linker = CLinker::new(engine);
    wt(wasmtime_wasi::p3::add_to_linker(&mut linker))?;
    let component = wt(Component::from_file(engine, wasm))?;
    let mut store = Store::new(engine, HostState { ctx: WasiCtx::builder().build(), table: ResourceTable::new() });
    let jr = wt(Jr::instantiate_async(&mut store, &component, &linker).await)?;
    let rt = jr.jrender_runtime_runtime();
    let rc = wt(rt.call_load(&mut store, jrb, 400.0, 300.0, 1.0, false).await)?;
    if rc != 0 { bail!("component load rc={rc}"); }
    let _ = wt(rt.call_resize(&mut store, 400.0, 300.0, 2.0).await)?;
    let mut flags = Vec::new();
    for t in [0.0_f64, 16.0, 100.0, 1000.0] {
        flags.push(wt(rt.call_frame(&mut store, t).await)?);
    }
    let aspect = wt(rt.call_aspect(&mut store).await)?;
    let mut buf = std::collections::BTreeMap::new();
    for k in [0u32, 1, 2, 3, 5, 6] {
        let bytes = wt(rt.call_buf(&mut store, k).await)?;
        let len = wt(rt.call_buf_len(&mut store, k).await)?;
        buf.insert(k, serde_json::json!({"len": len, "sha256": sha(&bytes)}));
    }
    Ok(Side { kind: "wasip3-component", aspect, flags_frame: flags, buf })
}

fn run_core(engine: &Engine, wasm: &PathBuf, jrb: &[u8]) -> Result<Side> {
    let module = wt(Module::from_file(engine, wasm))?;
    let mut linker = CoreLinker::new(engine);
    let mut store = Store::new(engine, ());
    let instance = wt(linker.instantiate(&mut store, &module))?;
    let alloc = wt(instance.get_typed_func::<u32, i32>(&mut store, "jr_alloc"))?;
    let init = wt(instance.get_typed_func::<(f32, f32, f32, u32), i32>(&mut store, "jr_init"))?;
    let resize = wt(instance.get_typed_func::<(f32, f32, f32), u32>(&mut store, "jr_resize"))?;
    let frame = wt(instance.get_typed_func::<f64, u32>(&mut store, "jr_frame"))?;
    let aspect = wt(instance.get_typed_func::<(), f32>(&mut store, "jr_aspect"))?;
    let ptr = wt(instance.get_typed_func::<u32, i32>(&mut store, "jr_ptr"))?;
    let len = wt(instance.get_typed_func::<u32, u32>(&mut store, "jr_len"))?;
    let memory = instance.get_memory(&mut store, "memory").ok_or_else(|| anyhow::anyhow!("no memory"))?;

    let p = wt(alloc.call(&mut store, jrb.len() as u32))? as usize;
    memory.data_mut(&mut store)[p..p + jrb.len()].copy_from_slice(jrb);
    let rc = wt(init.call(&mut store, (400.0, 300.0, 1.0, 0)))?;
    if rc != 0 { bail!("core init rc={rc}"); }
    let _ = wt(resize.call(&mut store, (400.0, 300.0, 2.0)))?;
    let mut flags = Vec::new();
    for t in [0.0_f64, 16.0, 100.0, 1000.0] {
        flags.push(wt(frame.call(&mut store, t))?);
    }
    let aspect_v = wt(aspect.call(&mut store, ()))?;
    let mut buf = std::collections::BTreeMap::new();
    for k in [0u32, 1, 2, 3, 5, 6] {
        let n = wt(len.call(&mut store, k))? as usize;
        let p = wt(ptr.call(&mut store, k))? as usize;
        let bytes = memory.data(&store)[p..p + n].to_vec();
        buf.insert(k, serde_json::json!({"len": n as u32, "sha256": sha(&bytes)}));
    }
    Ok(Side { kind: "core-wasm-twin", aspect: aspect_v, flags_frame: flags, buf })
}

#[tokio::main]
async fn main() -> Result<()> {
    let root = PathBuf::from(std::env::var("JR_WASI03").unwrap_or_else(|_| "..".into()));
    let jrb_path = std::env::args().nth(1).map(PathBuf::from)
        .unwrap_or_else(|| root.join("../../web/ui_slab.jrb"));
    let comp = root.join("artifacts/jrender_runtime_wasip3.wasm");
    let core = root.join("artifacts/jrender_core_twin.wasm");
    let out = std::env::args().nth(2).map(PathBuf::from)
        .unwrap_or_else(|| root.join("artifacts/jr_compare_report.json"));

    let jrb = std::fs::read(&jrb_path)?;
    let mut config = Config::new();
    config.wasm_component_model(true);
    config.wasm_component_model_async(true);
    let engine = wt(Engine::new(&config))?;

    let component_side = run_component(&engine, &comp, &jrb).await?;
    // Core engine can share Config (component flags ignored for modules)
    let core_side = run_core(&engine, &core, &jrb)?;

    let mut mismatches = Vec::new();
    if (component_side.aspect - core_side.aspect).abs() > 1e-6 {
        mismatches.push(format!("aspect {} vs {}", component_side.aspect, core_side.aspect));
    }
    if component_side.flags_frame != core_side.flags_frame {
        mismatches.push(format!("frame flags {:?} vs {:?}", component_side.flags_frame, core_side.flags_frame));
    }
    for k in [0u32, 1, 2, 3, 5, 6] {
        if component_side.buf.get(&k) != core_side.buf.get(&k) {
            mismatches.push(format!("buf[{k}] {:?} vs {:?}", component_side.buf.get(&k), core_side.buf.get(&k)));
        }
    }
    let equal = mismatches.is_empty();
    let report = Report {
        jrb: jrb_path.display().to_string(),
        component: comp.display().to_string(),
        core: core.display().to_string(),
        wasi: "0.3 (wasm32-wasip3; wasi:clocks@0.3.0 + wasi:cli@0.3.0)",
        export: "jrender:runtime/runtime@0.1.0",
        equal,
        mismatches: mismatches.clone(),
        component_side,
        core_side,
    };
    let json = serde_json::to_string_pretty(&report)?;
    println!("{json}");
    std::fs::write(&out, &json)?;
    eprintln!("wrote {}", out.display());
    if !equal { bail!("geometry mismatch: {mismatches:?}"); }
    Ok(())
}
