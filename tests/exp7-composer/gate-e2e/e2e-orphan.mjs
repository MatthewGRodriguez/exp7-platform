// ORPHAN variant: a run the agent started with no prompt; its gate still has a place in the chain. Gates inside the context chain, end to end on a TEST bridge (own port + sandbox, never the live 8978) in headless Chrome with real mouse
// events (isTrusted). Made-up fixtures only. usage: node e2e-gates.mjs <port> <page.html> <spec.json> <outdir>
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { deflateSync } from "node:zlib";
const [PORT, PAGE, SPEC, OUT] = process.argv.slice(2); if (String(PORT) === "8978") throw new Error("refusing the LIVE bridge port 8978: tests use their own port and a ?pstore name"); if (!/exp7-test-home/.test(homedir() + "")) throw new Error("run with HOME set to an isolated exp7-test-home (the bridge keeps gates and saved prompts under $HOME; never the real one)"); mkdirSync(OUT, { recursive: true });
const token = () => readFileSync(homedir() + "/.exp7-workflow/bridge-" + PORT + ".token", "utf8").trim();
const call = async (name, args) => { const r = await fetch("http://127.0.0.1:" + PORT + "/call", { method: "POST", headers: { "Content-Type": "application/json", "x-exp7-token": token() }, body: JSON.stringify({ name, arguments: args || {} }) }); return r.json(); };
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const png = (w, h, f) => { const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y); const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; } const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); };
const STILLS = [["still-a.png", [200, 40, 40]], ["still-b.png", [40, 160, 60]], ["still-c.png", [50, 70, 210]]];
const res = { checks: [], errors: [] }; const ok = (name, c, d) => { res.checks.push({ name, pass: !!c, d: c ? undefined : d }); console.log((c ? "PASS " : "FAIL ") + name + (c ? "" : " " + JSON.stringify(d).slice(0, 300))); };
const save = () => writeFileSync(OUT + "/e2e-result.json", JSON.stringify(res, null, 1));
const b = await chromium.launch({ executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 1 });
p.on("pageerror", (e) => res.errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error") res.errors.push("console: " + m.text().slice(0, 300)); });
const ev = (f, a) => p.evaluate(f, a);
try {
  await p.goto("file://" + PAGE + "?pstore=gate-e2e-" + Date.now().toString(36)); await p.evaluate(() => localStorage.clear());
  await p.fill("#port", String(PORT)); for (let k = 0; ; k++) { await p.click("#btnConnect"); try { await p.waitForFunction(() => /connected to/.test(document.getElementById("connState").textContent), null, { timeout: 4000 }); break; } catch (e) { if (k > 4) throw e; } }
  for (const [name, c] of STILLS) { const o = await call("refs.put", { name, url: "https://example.invalid/" + name, source: "https://example.invalid/", license: "made-up", author: "test", note: "made-up still " + name, stage: "1", base64: png(96, 64, (x, y) => c.map((v) => Math.min(255, v + (x > 48 ? 20 : 0)))).toString("base64") }); if (!o.ok) throw new Error("refs.put " + JSON.stringify(o).slice(0, 200)); }
  await p.waitForFunction(() => Object.keys(window.exp7.pipelineState().refImgs).filter((k) => /^still-/.test(k) && !/#/.test(k)).length === 3, null, { timeout: 15000 });
  // 1. nothing outside: before any composer, the page has no approve control and says where approvals are
  const pre = await ev(() => ({ plGates: !!document.getElementById("plGates"), btns: document.querySelectorAll("button[data-gate]").length, gateCards: document.querySelectorAll(".gate").length, note: document.getElementById("plGateNote").textContent, openBtnHidden: document.getElementById("btnComposerOpen").hidden }));
  ok("page: no #plGates, no approve / changes buttons, no gate cards anywhere", !pre.plGates && pre.btns === 0 && pre.gateCards === 0, pre);
  ok("page: the Gates section only points at the composer and offers Open the composer", /composer/.test(pre.note) && !pre.openBtnHidden, pre);
  // 2. open the composer with a real click
  await p.click("#btnComposerOpen");
  await p.waitForFunction(() => window.__composer && window.__composer.prompts && document.getElementById("plComposerMount").shadowRoot && document.getElementById("plComposerMount").shadowRoot.getElementById("status") && /ready|Ready/.test(document.getElementById("plComposerMount").shadowRoot.getElementById("status").textContent || "") || (window.__composer && window.__composer.prompts && document.body.dataset.ready), null, { timeout: 90000 }).catch(() => {});
  await p.waitForFunction(() => window.__composer && window.__composer.prompts && window.__composer.r, null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  const geo = () => ev(() => { const C = window.__composer, cv = document.getElementById("plComposerMount").shadowRoot.querySelector("canvas"); cv.scrollIntoView({ block: "start" }); const rc = cv.getBoundingClientRect(); return { left: rc.left, top: rc.top, PW: C.prompts.PW, PWL: C.prompts.PWL }; });
  await p.fill("#briefText", "Orphan gate test (made-up)"); await p.click("#btnMake"); await p.waitForTimeout(300);
  const briefId = (await call("brief.get", {})).result.brief.id; const spec = JSON.parse(readFileSync(SPEC, "utf8")); spec.briefId = briefId; const ss = await call("pipeline.set_spec", { spec }); if (!ss.ok) throw new Error("set_spec " + JSON.stringify(ss).slice(0, 300));
  await ev(() => { const PL = window.exp7.pipelineState(); PL.st[0].status = "PASS"; PL.st[0].startedAt = new Date().toISOString(); });
  const o1 = await call("gate.open", { stage: 1, decision: "Made-up agent-run decision for stage 1.", refs: [STILLS[0][0]], questions: ["Fine?"] }); ok("bridge: gate opened for a run with no prompt", o1.ok, o1);
  await ev(() => { const PR = window.__composer.prompts; PR.open(PR.buttons()[0].comp); PR.draw(); }); await p.waitForTimeout(500);
  const info = await ev(() => { const rows = window.__composer.prompts.rows(); return { first: rows[0] && rows[0].text, kinds: rows.map((r) => r.k), pageBtns: document.querySelectorAll("button[data-gate]").length }; });
  ok("chain: the agent's run has its own item at the top with the gate inside", /Agent run, no prompt/.test(info.first) && info.kinds.includes("gate-btns") && info.pageBtns === 0, info);
  let q = null; for (let k = 0; k < 40 && !q; k++) { q = await ev(() => { const PR = window.__composer.prompts, hits = PR.state.hits, key = Object.keys(hits).find((x) => hits[x] && hits[x].type === "gate" && hits[x].state === "approved"); return key ? PR.state.rects[key] : null; }); if (!q) { const G = await geo(); await p.mouse.move(G.left + G.PW.x + 300, G.top + G.PW.y + G.PWL.y + 200); await p.mouse.wheel(0, 120); await p.waitForTimeout(120); } }
  ok("chain: Approve is on screen for the agent's run", !!q, {});
  const G = await geo(); await p.mouse.click(G.left + G.PW.x + q.x + 20, G.top + G.PW.y + q.y + 16);
  const w = await call("gate.wait", { stage: 1, timeoutMs: 8000 }); ok("click: a real click on Approve inside the agent-run item approves its gate", w.ok && w.result.gate.state === "approved", w);
  writeFileSync(OUT + "/panel-agent-run.png", await p.screenshot({ clip: { x: G.left + G.PW.x, y: G.top + G.PW.y, width: G.PW.w, height: G.PW.h } }));
} catch (e) { res.fatal = String(e && e.stack || e); console.log("FATAL " + res.fatal); }
save(); await b.close();
const bad = res.checks.filter((c) => !c.pass).length; console.log(res.checks.length - bad + " pass, " + bad + " fail" + (res.fatal ? ", FATAL" : "")); process.exit(bad || res.fatal ? 1 : 0);
