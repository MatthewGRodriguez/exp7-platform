// Test matrix: one made-up spec per run through every stage the page can run, against a TEST bridge (its own port and
// sandbox; never Matthew's live page or 8978). Gates for these test briefs are approved by real clicks in this test page.
// Stage 0 needs references; reference gathering is on hold, so the harness marks stage 0 seeded for specs without refs.
// usage: node matrix.mjs <port> <chrome> <page.html> <spec.json> <out.json> [refs-dir]
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [PORT, CHROME, PAGE, SPEC, OUT, REFS, SEED0] = process.argv.slice(2);
let REF0 = null;
const base = "http://127.0.0.1:" + PORT;
const call = async (name, args) => { const r = await fetch(base + "/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, arguments: args }) }); return r.json(); };
const res = { spec: SPEC, stages: {}, clicks: [], errors: [] };
const save = () => writeFileSync(OUT, JSON.stringify(res, null, 1));
const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1200, height: 1000 } });
p.on("pageerror", (e) => res.errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error") res.errors.push("console: " + m.text().slice(0, 300)); });
try {
  await p.goto("file://" + PAGE);
  await p.evaluate(() => localStorage.clear());
  await p.fill("#port", String(PORT)); for (let k = 0; ; k++) { await p.click("#btnConnect"); try { await p.waitForFunction(() => /connected to/.test(document.getElementById("connState").textContent), null, { timeout: 15000 }); break; } catch (e) { const st = await p.evaluate(() => document.getElementById("connState").textContent); console.log("connect try " + (k + 1) + " failed: " + st); if (k >= 3) throw e; } }
  const spec = JSON.parse(readFileSync(SPEC, "utf8"));
  if (REFS) { const refs = JSON.parse(readFileSync(REFS + "/refs-put.json", "utf8")); REF0 = refs[0].name; for (const r of refs) { const x = await call("refs.put", Object.assign({}, r, { base64: readFileSync(REFS + "/" + r.name).toString("base64") })); if (!x.ok) throw new Error("refs.put " + r.name + ": " + JSON.stringify(x).slice(0, 200)); } }
  await p.fill("#briefText", "Matrix test: " + spec.title + " (made-up)"); await p.click("#btnMake"); await p.waitForTimeout(300);
  const id = (await call("brief.get", {})).result.brief.id; spec.briefId = id; res.briefId = id;
  const ss = await call("pipeline.set_spec", { spec }); res.setSpec = ss.ok ? ss.result : ss; if (!ss.ok) throw new Error("set_spec: " + JSON.stringify(ss).slice(0, 600));
  async function status() { const s = await call("pipeline.status", {}); return s.result; }
  async function run(n) {
    const t0 = Date.now(); let r = await call("pipeline.run_stage", { stage: n, waitMs: 100000 }); r = r.ok ? r.result : { status: "ERROR", detail: r.error };
    while (r.status === "RUNNING") { await new Promise((z) => setTimeout(z, 5000)); const s = await status(); const st = (s.stages || []).find((x) => x.n === n) || {}; if (st.status && st.status !== "RUNNING") r = { stage: n, status: st.status, detail: st.detail }; if (Date.now() - t0 > 1200000) { r = { status: "TIMEOUT" }; break; } }
    res.stages[n] = { status: r.status, detail: (r.detail || "").slice(0, 1500), s: Math.round((Date.now() - t0) / 100) / 10 }; save();
    console.log("stage", n, r.status, (r.detail || "").slice(0, 300)); return r.status;
  }
  async function approve(n) {
    const o = await call("gate.open", { stage: n, decision: "matrix test gate " + n + " for a made-up spec (test bridge, not Matthew's page)", refs: [REF0] });
    if (!o.ok) throw new Error("gate.open " + n + ": " + JSON.stringify(o).slice(0, 300));
    await p.waitForSelector(`button[data-gate="approved"][data-stage="${n}"]`); await p.click(`button[data-gate="approved"][data-stage="${n}"]`);
    const w = await call("gate.wait", { stage: n, timeoutMs: 5000 }); if (!w.ok || w.result.gate.state !== "approved") throw new Error("gate " + n + " " + JSON.stringify(w).slice(0, 200));
  }
  if (!SEED0) await run(0);
  else { await p.evaluate(() => { const PL = window.exp7.pipelineState(); PL.st[0].status = "PASS"; PL.st[0].detail = "seeded by the matrix harness: reference gathering is on hold"; PL.st[0].startedAt = new Date().toISOString(); }); res.stages[0] = { status: "SEEDED", detail: "reference gathering on hold (Matthew): stage 0 marked passed by the harness; the stored shipping-box refs are only there because gate.open must name a stored reference" }; }
  for (let n = 1; n <= 9; n++) {
    await approve(n); const st = await run(n);
    if (st !== "PASS" && st !== "SKIPPED") break;
    if (n === 8) {
      // real pointer clicks on the object (hover, press, click), as Matthew would
      const v = await p.evaluate(() => { const w = window.exp7.pipelineState().view; return w.box ? { hits: w.boxV.hits.idle, cw: w.cardV.size.w, frames: w.boxV.frames.length, frameMs: w.boxV.frameMs, toggle: w.boxV.toggle, interrupt: w.boxV.interrupt } : { d20: true }; });
      await p.locator("#plCanvas").scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      const bb = await p.locator("#plCanvas").boundingBox();
      const snap = async (label) => { const s = await p.evaluate(() => { const w = window.exp7.pipelineState().view; return w.box ? { shown: w.shown, anim: w.anim, atEnd: w.atEnd, queued: w.queued } : { state: w.state, result: w.result }; }); s.text = await p.textContent("#plResult"); s.label = label; res.clicks.push(s); console.log(label, JSON.stringify(s)); };
      if (v.d20) { const r = await call("pipeline.roll", {}); res.clicks.push({ roll: r }); await p.waitForTimeout(2500); await snap("after roll"); }
      else {
        const cx = bb.x + v.cw + v.hits[0] + v.hits[2] / 2, cy = bb.y + v.hits[1] + v.hits[3] / 2, run = (v.frames + 1) * v.frameMs;
        await p.mouse.move(cx, cy); await p.waitForTimeout(200); await snap("hover");
        await p.mouse.down(); await p.waitForTimeout(40); await snap("pressed"); await p.mouse.up(); await p.waitForTimeout(Math.min(150, run / 3)); await snap("click 1 running");
        if (!v.toggle) { await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(30); await snap("click 2 while running (" + v.interrupt + ")"); await p.waitForTimeout(2 * run + 300); await snap("after"); }
        else { await p.waitForTimeout(run + 300); await snap("at end"); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(run + 300); await snap("back"); }
        await p.mouse.move(5, 5); await p.waitForTimeout(200);
      }
      await p.screenshot({ path: OUT.replace(/\.json$/, "-views.png"), fullPage: true });
    }
  }
  if (res.stages[9] && res.stages[9].status === "PASS") await run(10);
} catch (e) { res.fatal = String(e && e.stack || e).slice(0, 2000); console.log("FATAL", res.fatal); }
save(); await b.close();
