// Live run of brief bmwxuthbqgz on Matthew's bridge (8978, loopback). Opens each gate and WAITS for Matthew's in-page decision;
// it never approves anything. Stops at a gate that is not approved within 20 minutes, at "changes requested", or at a failed stage.
// usage: [STEP=1] node live.mjs <fromStage>   (log: live.log next to it). An approved gate is used as it is and an open
// (pending) gate at <fromStage> is waited on, never reopened. STEP=1: stop as soon as the next gate opens, and after stage 3
// (the Blender renders exist; gate 4 is opened first), so the agent can tell Matthew.
import { readFileSync, appendFileSync, writeFileSync } from "node:fs"; import { homedir } from "node:os";
const PORT = 8978, BRIEF = "bmwxuthbqgz", HERE = new URL(".", import.meta.url).pathname;
const FROM = +(process.argv[2] || 0);
const tok = () => readFileSync(homedir() + "/.exp7-workflow/bridge-" + PORT + ".token", "utf8").trim();
const log = (...a) => { const l = new Date().toTimeString().slice(0, 8) + " " + a.join(" "); console.log(l); appendFileSync(HERE + "live.log", l + "\n"); };
const call = async (name, args) => { const r = await fetch("http://127.0.0.1:" + PORT + "/call", { method: "POST", headers: { "Content-Type": "application/json", "x-exp7-token": tok() }, body: JSON.stringify({ name, arguments: args || {} }) }); return r.json(); };
const status = (state, text) => call("brief.set_status", { id: BRIEF, state, status: text.slice(0, 500) });
const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
const spec = JSON.parse(readFileSync(HERE + "door.json", "utf8"));
const REFS = ["handle-rose-lever-closed.jpg", "handle-rose-lever-closed-2.jpg", "handle-plate-lever-closed.jpg", "handle-hand-on-lever.jpg"];
const D = {
  1: { d: "Parameters: a door handle on a long backplate (48 x 200 mm, rounded corners, raised rose boss) with a curved satin-nickel lever (17 mm round arm on a 3D curve, hub and square spindle). Press and hold pulls the lever down 38 deg about the spindle in 200 ms; release springs it back in 360 ms with a 3 deg overshoot. One area light 0.5 m at az -55 / el 42; camera 135 mm (shortest lens under 3% bend), el 18, az -34. Card: Door handle / Press and hold / Latched -> Unlatched.", r: REFS, q: ["Is 38 deg of travel right, or do you want more (45)?"] },
  2: { d: "Geometry: SolidCraft runs authored/solidcraft.json (14 steps): backplate box with 16 mm corner fillets, a rose boss joined and filleted, the spindle, the hub, the arm swept along a 3D spline with a 9.3 mm ball grip end, and a fillet on the hub face. Checked: two closed one-piece bodies (Plate, Lever) inside their declared bounds, pivot on the lever.", r: ["handle-rose-lever-closed.jpg", "handle-plate-lever-closed.jpg"] },
  3: { d: "Blender look: authored/look.py (shown below with its SHA-256; only these exact bytes run, under sandbox-exec, no network). Brushed satin nickel (metallic, stretched-noise roughness grain, light coat on the lever), small bevels and weighted normals, two countersunk screws on the plate. The wrapper keeps its one key light and a black world and fails if the script adds light, emission or camera changes. 22 poses + a per-part id pass.", r: ["handle-rose-lever-closed.jpg", "handle-hand-on-lever.jpg"], s: true },
  4: { d: "Trace: per-part masks from the id pass give each part's outline and up to 4 tone bands with gradients from the Blender renders; the shadow is fitted from the lift renders (for an authored part it is the bounds-box hull, a rough shape).", r: ["handle-rose-lever-closed.jpg"] },
  5: { d: "Drawing: DesignCraft builds 19 pages (idle, hover, 8 press frames, end, 8 release frames) from the trace plus the card, and they must read back to the SVG subset.", r: ["handle-rose-lever-closed.jpg"] },
  6: { d: "States: idle, hover, pressing, held, releasing. Press and hold plays the pull frames and holds at Unlatched; release (up or leaving) plays the spring-back frames; a press during release turns it around.", r: ["handle-hand-on-lever.jpg"] },
  7: { d: "Moho: render-only and there is no Moho project for this, so the stage is skipped (no Moho file is invented).", r: ["handle-rose-lever-closed.jpg"] },
  8: { d: "Views: the card and the traced object go into the Exp7 store and load back into JRender on WebGPU; you can press and hold the handle (or the button) in this page.", r: ["handle-hand-on-lever.jpg"] },
  9: { d: "Slot: card 400x320 and object 320x320 side by side plus the overlay layout; the handle takes the pointer over its art only.", r: ["handle-rose-lever-closed.jpg"] },
  10: { d: "QA: the automatic checks (contrast, words, frame timing, click path, layout); some are blocked (Safari WebGPU, screen reader, release pack) and are reported as blocked.", r: ["handle-rose-lever-closed.jpg"] },
};
let DIR = null;
async function run(n) {
  const t0 = Date.now(); let r = await call("pipeline.run_stage", { stage: n, waitMs: 100000 }); r = r.ok ? r.result : { status: "ERROR", detail: JSON.stringify(r.error || r).slice(0, 600) };
  while (r.status === "RUNNING") { await sleep(5000); const s = (await call("pipeline.status", {})).result; const st = (s.stages || []).find((x) => x.n === n) || {}; if (st.status && st.status !== "RUNNING") r = { status: st.status, detail: st.detail }; if (Date.now() - t0 > 1200000) { r = { status: "TIMEOUT", detail: "stage still running after 20 min" }; break; } }
  log("stage", n, r.status, Math.round((Date.now() - t0) / 1000) + "s", (r.detail || "").slice(0, 700)); return r;
}
async function gate(n) {
  const cur = await call("gate.status", { stage: n }); if (cur.ok && cur.result.gate && cur.result.gate.state === "approved") { log("gate", n, "already approved by Matthew, seq", cur.result.gate.seq, cur.result.gate.decidedAt || ""); return "approved"; }
  const pendingNow = cur.ok && cur.result.gate && cur.result.gate.state === "pending";
  if (pendingNow && process.env.STEP && n !== FROM) { log("gate", n, "pending (already open), seq", cur.result.gate.seq); return "opened"; }
  if (pendingNow && n === FROM) { log("gate", n, "already open (seq", cur.result.gate.seq + "), waiting for Matthew without reopening it"); return await waitGate(n); }
  const g = D[n], args = { stage: n, decision: g.d, refs: g.r }; if (g.q) args.questions = g.q; if (g.s) args.scripts = [DIR + "/" + spec.authoring.look];
  const o = await call("gate.open", args); if (!o.ok) { log("gate.open", n, "FAILED", JSON.stringify(o).slice(0, 400)); return "error"; }
  const sc = o.result.gate.scripts; log("gate", n, "open, seq", o.result.gate.seq, sc ? "script " + sc.map((x) => x.path + " sha256 " + x.sha256 + " " + x.bytes + " B").join(", ") : "");
  if (process.env.STEP) return "opened";
  return await waitGate(n);
}
async function waitGate(n) {
  const t0 = Date.now();
  while (Date.now() - t0 < (+process.env.GATEMIN || 20) * 60000) {
    const w = await call("gate.wait", { stage: n, timeoutMs: 25000 });
    if (!w.ok) { log("gate.wait", n, "error", JSON.stringify(w).slice(0, 300)); await sleep(5000); continue; }
    const st = w.result.gate.state; if (st !== "pending") { log("gate", n, st, w.result.gate.note ? "note: " + w.result.gate.note : "", JSON.stringify(w.result.gate.comment || w.result.gate.feedback || "").slice(0, 400)); return st; }
  }
  log("gate", n, "still pending after " + (+process.env.GATEMIN || 20) + " min"); return "timeout";
}
log("live run from stage", FROM);
if (FROM === 0) {
  const ss = await call("pipeline.set_spec", { spec }); if (!ss.ok) { log("set_spec FAILED", JSON.stringify(ss).slice(0, 800)); await status("working", "The spec was refused by the page: " + JSON.stringify(ss.error || ss).slice(0, 300)); process.exit(1); }
  log("set_spec ok", JSON.stringify(ss.result).slice(0, 300));
}
DIR = (await call("pipeline.status", {})).result.dir; log("dir", DIR);
if (FROM === 0) {
  for (const k of ["solid", "look"]) { const rel = spec.authoring[k]; const w = await call("sandbox.write", { path: DIR + "/" + rel, contents: readFileSync(HERE + "door.authored/" + rel.split("/").pop(), "utf8") }); log("sandbox.write", rel, w.ok ? "ok" : JSON.stringify(w).slice(0, 300)); if (!w.ok) process.exit(1); }
  const r0 = await run(0);
  await status("working", "Spec set and authored files written (authored/solidcraft.json, authored/look.py). Stage 0 references: " + r0.status + ". Stage 1 gate is open below for your Approve or Request changes.");
}
for (let n = Math.max(1, FROM); n <= 10; n++) {
  const g = await gate(n);
  if (g === "opened") { await status("working", "The stage " + n + " gate is open below for your Approve or Request changes."); log("PAUSE gate", n, "opened, waiting for Matthew"); process.exit(0); }
  if (g !== "approved") { await status("working", "Stopped at the stage " + n + " gate (" + g + "). " + (g === "timeout" ? "It is still open; approve it and I continue." : "I will read your note and change the plan.")); log("STOP at gate", n, g); process.exit(0); }
  const r = await run(n);
  writeFileSync(HERE + "live-last.json", JSON.stringify({ stage: n, status: r.status }));
  if (r.status !== "PASS" && r.status !== "SKIPPED") { await status("working", "Stage " + n + " " + r.status + ": " + (r.detail || "").slice(0, 380)); log("STOP stage", n, r.status); process.exit(0); }
  if (n === 3 && process.env.STEP) { await status("working", "Stage 3 " + r.status + ": the Blender renders exist (lighting reference, not shipped). " + (r.detail || "").slice(0, 250)); log("PAUSE after stage 3 render"); /* open gate 4 so Matthew is not idle */ await gate(4); process.exit(0); }
  await status(n === 10 ? "done" : "working", "Stage " + n + " " + r.status + ": " + (r.detail || "").slice(0, 300) + (n < 10 ? " Next: the stage " + (n + 1) + " gate." : " All stages done."));
}
log("ALL DONE");
