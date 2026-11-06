# WASI 0.3 continuation (after stage 3 partial)

## Done this workstream (stage 3)

| Deliverable | Evidence |
|---|---|
| Artist `dl.rs`/`tess.rs`/`dl.wgsl` + geom/jrb merge onto Mac SoT | runtime sources; backup `_backup_runtime_pre_dl_*`; feature `dl` default |
| `runtime::host` + `dl_host` preserved/added | `runtime/src/lib.rs` |
| WIT `jrender:runtime/{runtime,drawlist}@0.1.0` | `jr_component/wit/world.wit`; wasip3 exports both |
| Geometry parity after DL merge | `host_jr_compare` ui_slab + room **equal:true** SHA-identical |
| jco + preview3-shim async path | `loader/run_jrender_runtime.mjs` **PASS** (counters on runtime+drawlist); Node `--experimental-wasm-jspi` |
| Core twin rebuilt with DL | `artifacts/jrender_core_twin.wasm` |

### VCS
- JRender local git: commit this stage (no remotes)
- Demo HTML: **unchanged** (v11); matrix **not** re-run (demo not wired)

## Exp7 (JEditor Lore) — parallel stage
- Expanded `exp7:eval/engine@0.1.0`: scoreItem (blueprint outs.score), pickAlts (user≠Best), occurrences/charges/dayMap/ledger/walkOne, circuit score lowering
- Goldens **20/20 PASS** (`from_js_engine.json` base+ext) via Wasmtime p3 host

## Remaining (not done — full migration)

1. **Private demo HTML** not wired to wasip3 components. Investigation: default `jco transpile` JS imports `node:fs/promises` to load `*.core.wasm` — browser single-file incompatible without (a) `--instantiation async` + inlined base64 `getCoreModule`, (b) browser `@bytecodealliance/preview3-shim`, (c) **JSPI** (`WebAssembly.Suspending`). No Wasmtime server proxy (standing rule). Demo stays v11 self-contained until that packaging lands.
2. jco smoke `bufLen(0)` = 152 vs Wasmtime twin 4056 on ui_slab (other k match; aspect matches) — diagnose before demo stamp.
3. Exp7 still incomplete vs full `atlas/eval.js`: formula compiler (paid/grank/hshare/…), deps/SCC pass scheduling, sync proposal ops, async Best runner, full circuit `on` rules, itemFlags/conflicts measure, moneyPreset end-to-end.
4. Fish/coin/button: covered by `runtime.frame` when JRBX loaded (jr_*); not separately instrumented in demo.
5. GPU1/0 file/http matrix: blocked on demo integration.
6. Reduce wasip3 CLI import surface.

## Host glue forever
WebGPU · canvas · rAF · TextField/IME — not provided by WASI.
