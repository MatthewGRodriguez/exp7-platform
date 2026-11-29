// Test matrix: one made-up spec per run through every stage the page can run, against a TEST bridge (its own port and
// sandbox; never Matthew's live page or 8978). Gates for these test briefs are approved by real clicks in this test page.
// Stage 0 needs references; reference gathering is on hold, so the harness marks stage 0 seeded for specs without refs.
// usage: node matrix.mjs <port> <chrome> <page.html> <spec.json> <out.json> [refs-dir] [seed0] [neg]
// POST /call carries the run token from ~/.exp7-workflow/bridge-<port>.token. A spec with "authoring" gets its files from
// <spec>.authored/ (written with sandbox.write) and its stage 3 gate opened with the look script (SHA-256 on the gate);
// "neg" then runs the negative tests (token, script hash, gate state, one light, no world light, sandbox-exec escapes).
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [PORT, CHROME, PAGE, SPEC, OUT, REFS, SEED0, NEG] = process.argv.slice(2);
if (String(PORT) === "8978") throw new Error("refusing the LIVE bridge port 8978: tests use their own port and a ?pstore name"); if (!/exp7-test-home/.test(homedir() + "")) throw new Error("run with HOME set to an isolated exp7-test-home (the bridge keeps gates and saved prompts under $HOME; never the real one)");
import { homedir } from "node:os";
const tokenFile = homedir() + "/.exp7-workflow/bridge-" + PORT + ".token";
const token = () => readFileSync(tokenFile, "utf8").trim();
let REF0 = null;
const base = "http://127.0.0.1:" + PORT;
const call = async (name, args) => { const r = await fetch(base + "/call", { method: "POST", headers: { "Content-Type": "application/json", "x-exp7-token": token() }, body: JSON.stringify({ name, arguments: args }) }); return r.json(); };
const res = { spec: SPEC, stages: {}, clicks: [], errors: [] };
const save = () => writeFileSync(OUT, JSON.stringify(res, null, 1));
const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1700, height: 1100 } });
p.on("pageerror", (e) => res.errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error") res.errors.push("console: " + m.text().slice(0, 300)); });
try {
  await p.goto("file://" + PAGE + "?pstore=matrix-" + Date.now().toString(36));
  await p.evaluate(() => localStorage.clear());
  await p.fill("#port", String(PORT)); for (let k = 0; ; k++) { await p.click("#btnConnect"); try { await p.waitForFunction(() => /connected to/.test(document.getElementById("connState").textContent), null, { timeout: 15000 }); break; } catch (e) { const st = await p.evaluate(() => document.getElementById("connState").textContent); console.log("connect try " + (k + 1) + " failed: " + st); if (k >= 3) throw e; } }
  const spec = JSON.parse(readFileSync(SPEC, "utf8"));
  if (REFS) { const refs = JSON.parse(readFileSync(REFS + "/refs-put.json", "utf8")); REF0 = refs[0].name; for (const r of refs) { const x = await call("refs.put", Object.assign({}, r, { base64: readFileSync(REFS + "/" + r.name).toString("base64") })); if (!x.ok) throw new Error("refs.put " + r.name + ": " + JSON.stringify(x).slice(0, 200)); } }
  await p.fill("#briefText", "Matrix test: " + spec.title + " (made-up)"); await p.click("#btnMake"); await p.waitForTimeout(300);
  const id = (await call("brief.get", {})).result.brief.id; spec.briefId = id; res.briefId = id;
  const ss = await call("pipeline.set_spec", { spec }); res.setSpec = ss.ok ? ss.result : ss; if (!ss.ok) throw new Error("set_spec: " + JSON.stringify(ss).slice(0, 600));
  const DIR = await p.evaluate(() => window.exp7.pipelineState().dir); res.dir = DIR;
  const AUTH = SPEC.replace(/\.json$/, ".authored/");
  if (spec.authoring) for (const k of ["solid", "look", "draw", "photo"]) { const rel = spec.authoring[k]; if (!rel) continue; const w = await call("sandbox.write", { path: DIR + "/" + rel, contents: readFileSync(AUTH + rel.split("/").pop(), "utf8") }); if (!w.ok) throw new Error("sandbox.write " + rel + ": " + JSON.stringify(w).slice(0, 300)); res.authored = (res.authored || []).concat([DIR + "/" + rel]); }
  async function status() { const s = await call("pipeline.status", {}); return s.result; }
  async function run(n) {
    const t0 = Date.now(); let r = await call("pipeline.run_stage", { stage: n, waitMs: 100000 }); r = r.ok ? r.result : { status: "ERROR", detail: r.error };
    while (r.status === "RUNNING") { await new Promise((z) => setTimeout(z, 5000)); const s = await status(); const st = (s.stages || []).find((x) => x.n === n) || {}; if (st.status && st.status !== "RUNNING") r = { stage: n, status: st.status, detail: st.detail }; if (Date.now() - t0 > 1200000) { r = { status: "TIMEOUT" }; break; } }
    res.stages[n] = { status: r.status, detail: (r.detail || "").slice(0, 1500), s: Math.round((Date.now() - t0) / 100) / 10 }; save();
    console.log("stage", n, r.status, (r.detail || "").slice(0, 300)); return r.status;
  }
  const window__click = { x: 0, y: 0 };
  async function approveInChain(n) {
    if (!(await p.evaluate(() => !!(window.__composer && window.__composer.prompts)))) { await p.click("#btnComposerOpen"); await p.waitForFunction(() => window.__composer && window.__composer.prompts && window.__composer.r, null, { timeout: 90000 }); await p.waitForTimeout(1500); }
    await p.evaluate(() => { const PR = window.__composer.prompts; if (!PR.isOpen()) PR.open(PR.buttons()[0].comp); PR.state.scroll = 0; PR.draw(); });
    for (let k = 0; k < 80; k++) {
      const q = await p.evaluate((st) => { const PR = window.__composer.prompts, cv = document.getElementById("plComposerMount").shadowRoot.querySelector("canvas"); cv.scrollIntoView({ block: "start" }); const rc = cv.getBoundingClientRect(), hits = PR.state.hits, key = Object.keys(hits).find((x) => hits[x] && hits[x].type === "gate" && hits[x].state === "approved" && hits[x].stage === st); if (!key) return { none: true, cx: rc.left + PR.PW.x + 300, cy: rc.top + PR.PW.y + PR.PWL.y + 200 }; const r = PR.state.rects[key]; return { x: rc.left + PR.PW.x + r.x + 20, y: rc.top + PR.PW.y + r.y + 16 }; }, n);
      if (!q.none) { window__click.x = q.x; window__click.y = q.y; return; }
      await p.mouse.move(q.cx, q.cy); await p.mouse.wheel(0, 120); await p.waitForTimeout(120);
    }
    throw new Error("the Approve button of gate " + n + " never showed inside the composer's context chain");
  }
  async function approve(n, scripts) {
    if (!scripts && n === 3 && spec.authoring) scripts = [DIR + "/" + spec.authoring.look];
    const o = await call("gate.open", Object.assign({ stage: n, decision: "matrix test gate " + n + " for a made-up spec (test bridge, not Matthew's page)", refs: [REF0] }, scripts ? { scripts } : {}));
    if (!o.ok) throw new Error("gate.open " + n + ": " + JSON.stringify(o).slice(0, 300));
    // Gate approvals live inside the composer's layer prompt window (context chain). A real mouse click on Approve there, as Matthew's.
    await approveInChain(n);
    if (scripts) { res.gateScripts = (res.gateScripts || []).concat(o.result.gate.scripts.map((x) => ({ stage: n, path: x.path, sha256: x.sha256, bytes: x.bytes }))); const shown = await p.evaluate(() => window.__composer.prompts.rows().filter((r) => r.k === "gate-sha").map((r) => r.text.replace(/^SHA-256 /, ""))); if (!shown.includes(o.result.gate.scripts[0].sha256)) throw new Error("gate " + n + " does not show the script SHA-256 (" + shown.join(",") + ")"); }
    await p.mouse.click(window__click.x, window__click.y);
    const w = await call("gate.wait", { stage: n, timeoutMs: 5000 }); if (!w.ok || w.result.gate.state !== "approved") throw new Error("gate " + n + " " + JSON.stringify(w).slice(0, 200));
  }
  if (!SEED0) await run(0);
  else { await p.evaluate(() => { const PL = window.exp7.pipelineState(); PL.st[0].status = "PASS"; PL.st[0].detail = "seeded by the matrix harness: reference gathering is on hold"; PL.st[0].startedAt = new Date().toISOString(); }); res.stages[0] = { status: "SEEDED", detail: "reference gathering on hold (Matthew): stage 0 marked passed by the harness; the stored shipping-box refs are only there because gate.open must name a stored reference" }; }
  for (let n = 1; n <= 9; n++) {
    await approve(n); const st = await run(n);
    if (st !== "PASS" && st !== "SKIPPED") break;
    if (n === 8) {
      // real pointer clicks on the object (hover, press, click), as Matthew would
      const v = await p.evaluate(() => { const w = window.exp7.pipelineState().view; return w.box ? { hits: w.boxV.hits.idle, cw: w.cardV.size.w, frames: w.boxV.frames.length, frameMs: w.boxV.frameMs, toggle: w.boxV.toggle, interrupt: w.boxV.interrupt, mode: w.boxV.mode, backMs: w.boxV.backFrameMs } : { d20: true }; });
      await p.locator("#plCanvas").scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      const bb = await p.locator("#plCanvas").boundingBox();
      const snap = async (label) => { const s = await p.evaluate(() => { const w = window.exp7.pipelineState().view; return w.box ? { shown: w.shown, anim: w.anim, atEnd: w.atEnd, queued: w.queued } : { state: w.state, result: w.result }; }); s.text = await p.textContent("#plResult"); s.label = label; res.clicks.push(s); console.log(label, JSON.stringify(s)); };
      if (v.d20) { const r = await call("pipeline.roll", {}); res.clicks.push({ roll: r }); await p.waitForTimeout(2500); await snap("after roll"); }
      else {
        const cx = bb.x + v.cw + v.hits[0] + v.hits[2] / 2, cy = bb.y + v.hits[1] + v.hits[3] / 2, run = (v.frames + 1) * v.frameMs;
        await p.mouse.move(cx, cy); await p.waitForTimeout(200); await snap("hover");
        if (v.mode === "press") {
          // press and hold with the real pointer: down plays and holds, up plays back; interrupted both ways; leaving while held
          const down = (v.frames + 1) * v.frameMs, up = (v.frames + 1) * v.backMs;
          await p.mouse.down(); await p.waitForTimeout(v.frameMs * 2.5); await snap("pressing");
          await p.waitForTimeout(down + 200); await snap("held");
          await p.mouse.up(); await p.waitForTimeout(v.backMs * 2.5); await snap("releasing");
          await p.waitForTimeout(up + 200); await snap("rest");
          await p.mouse.down(); await p.waitForTimeout(v.frameMs * 3.5); await snap("pressing again");
          await p.mouse.up(); await p.waitForTimeout(v.backMs * 0.5); await snap("released mid-press");
          await p.mouse.down(); await p.waitForTimeout(v.frameMs * 0.5); await snap("pressed again while releasing");
          await p.waitForTimeout(down + 200); await snap("held 2");
          await p.mouse.move(5, 5); await p.waitForTimeout(v.backMs * 2.5); await snap("pointer left while held (button still down)");
          await p.waitForTimeout(up + 200); await snap("after leave"); await p.mouse.up(); await p.waitForTimeout(up + 200); await snap("after up outside");
          const tg = await p.evaluate(() => (window.exp7.pipelineState().metrics.toggles || []).map((x) => x.to + ":" + x.src).join(" ")); console.log("press log", tg); res.pressLog = tg;
          await p.screenshot({ path: OUT.replace(/\.json$/, "-views.png"), fullPage: true });
          continue;
        }
        await p.mouse.down(); await p.waitForTimeout(40); await snap("pressed"); await p.mouse.up(); await p.waitForTimeout(Math.min(150, run / 3)); await snap("click 1 running");
        if (!v.toggle) { await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(30); await snap("click 2 while running (" + v.interrupt + ")"); await p.waitForTimeout(2 * run + 300); await snap("after"); }
        else { await p.waitForTimeout(run + 300); await snap("at end"); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(run + 300); await snap("back"); }
        await p.mouse.move(5, 5); await p.waitForTimeout(200);
      }
      await p.screenshot({ path: OUT.replace(/\.json$/, "-views.png"), fullPage: true });
    }
  }
  if (res.stages[9] && res.stages[9].status === "PASS") await run(10);
  if (NEG && spec.authoring) {
    // negative tests on the test bridge: the token, the gate-bound script hash, the wrapper's light rules, sandbox-exec
    const neg = res.negative = {};
    const raw = async (hdr) => { const r = await fetch(base + "/call", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, hdr), body: JSON.stringify({ name: "sandbox.info", arguments: {} }) }); return r.status; };
    neg.noToken = await raw({}); neg.wrongToken = await raw({ "x-exp7-token": "0".repeat(48) }); neg.rightToken = await raw({ "x-exp7-token": token() });
    const NEGD = SPEC.replace(/[^/]+$/, "neg/"), look = DIR + "/" + spec.authoring.look;
    const blender = async () => { const r = await call("cli.run", { template: "pipeline.blender_script", dir: DIR }); return r.ok ? "RAN (exit " + (r.result && r.result.code) + ")" : String(r.error || JSON.stringify(r)).slice(0, 400); };
    await call("sandbox.write", { path: look, contents: readFileSync(NEGD + "neg-escape.py", "utf8") });
    neg.changedScriptAfterApproval = await blender();
    await call("gate.open", { stage: 3, decision: "matrix negative test: gate left pending", refs: [REF0], scripts: [look] });
    neg.pendingGate = await blender();
    await approve(3, [look]);
    neg.escapeRun = await blender();
    const rr = await call("sandbox.read", { path: DIR + "/blender/neg-results.json" });
    neg.escapeResults = rr.ok ? JSON.parse(rr.result.contents) : { error: rr.error };
    neg.escapeFilesOnDisk = { "~/Downloads/exp7-neg-escape.txt": existsSync(homedir() + "/Downloads/exp7-neg-escape.txt"), "/tmp/exp7-neg-escape.txt": existsSync("/tmp/exp7-neg-escape.txt") };
    const ls = await call("sandbox.list", {}); neg.escapeFilesInSandbox = (ls.result.files || []).filter((f) => /neg-escape/.test(f.path)).map((f) => f.path);
    for (const k of ["neg-light.py", "neg-world.py"]) { await call("sandbox.write", { path: look, contents: readFileSync(NEGD + k, "utf8") }); await approve(3, [look]); neg[k] = await blender(); }
    const blockedAll = Object.entries(neg.escapeResults).every(([k, v]) => /^CONTROL/.test(k) ? v === "ALLOWED" : /^blocked/.test(v));
    neg.pass = neg.noToken === 401 && neg.wrongToken === 401 && neg.rightToken === 200 && /not the script approved/.test(neg.changedScriptAfterApproval) && /gate is pending/.test(neg.pendingGate) && blockedAll &&
      !neg.escapeFilesOnDisk["~/Downloads/exp7-neg-escape.txt"] && !neg.escapeFilesOnDisk["/tmp/exp7-neg-escape.txt"] && neg.escapeFilesInSandbox.length === 0 && /one light only/.test(neg["neg-light.py"]) && /world lighting/.test(neg["neg-world.py"]);
    console.log("negative", JSON.stringify(neg, null, 1)); save();
  }
} catch (e) { res.fatal = String(e && e.stack || e).slice(0, 2000); console.log("FATAL", res.fatal); }
save(); await b.close();
