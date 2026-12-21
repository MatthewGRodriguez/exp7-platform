# Stage7: real component-owned production layout/diff; overall migration still partial

New `jrender:runtime/drawlist@0.1.0` exports:
- `layout(request: string) -> result<string,string>`: raw DOM node/attribute/text tree, root index, viewport width, loaded normal/bold font ids. Returns original stable node IDs, event/field/hover metadata, all text-fit boxes, dimensions, counts and actual JRDL bytes as JSON. No precomputed geometry or JS computation callback.
- `layout-patch(before: string, after: string) -> result<string,string>`: immutable previous/current layout packets. Returns actual original keyed-LIS JRDP bytes and original operation stats. Font changes require full scene reload explicitly. Existing exports unchanged.

`jr_component/src/layout.rs` ports the original production jrender2/jrv.js layout/fullDL/diff section: style/color/Number/parseFloat behavior, atoms/rich flow, columns, grids, day cells and full label fitting, tables/colspan, UTF16 FNV stable IDs/collision bands, rich/normal text measurement through actual Rust dl_host, JRDL, keyed LIS and JRDP. DOM node bound100000 and depth256 fail clearly, not truncate. Missing fonts, bad topology/root/width, malformed packets and unknown item kinds are errors. This is not a complete new app or a port of the remaining original View event/IME/WebGPU driver.

Build (no HTML generated): `sh wasi03/loader/build_layout.sh`.

Actual tests on same final WASI0.3 artifact:682 original-source layout/diff assertions,81 successful exported layouts,39 patches; full original standard views at900/480/220 plus full42-cell fit, styles, spans, Unicode, fields, duplicate keys and attached/detached DOM at900/480/180. Exact JRDL/JRDP/IDs/stats; actual geometry all7 buffers on standard views. Wasmtime51rc1 real p3 host repeats81 layouts+39 patches+6 unsupported-input errors and requires exact full export result/error strings against jco JSPI with identical component/fonts/input/state.22 drawing/text/hit/patch and150 real fish/coin/button/JRBX regression checks also pass.

JEditor production pipeline now calls these real exports. Remaining JS HTML/model/custom10-tab UI and nested engine semantics are explicitly not claimed as migrated. Accepted baseline HTML unchanged; no new conformance HTML/proxy/fallback or GPU verification.
