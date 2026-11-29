// Gates inside the context chain, end to end on a TEST bridge (own port + sandbox, never the live 8978) in headless Chrome with real mouse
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
  const geo = () => ev(() => { const C = window.__composer, cv = document.getElementById("plComposerMount").shadowRoot.querySelector("canvas"); cv.scrollIntoView({ block: "start" }); const rc = cv.getBoundingClientRect(); return { left: rc.left, top: rc.top, w: rc.width, h: rc.height, PW: C.prompts.PW, PWL: C.prompts.PWL, PWF: C.prompts.PWF }; });
  let G = await geo(); await p.waitForTimeout(200); G = await geo();
  const mouse = async (x, y) => { G = await geo(); await p.mouse.click(G.left + x, G.top + y); await p.waitForTimeout(250); };
  const btn = await ev(() => window.__composer.prompts.buttons()[0]);
  ok("page: Open the composer hides once the composer is mounted", await ev(() => document.getElementById("btnComposerOpen").hidden), {});
  await mouse(btn.rect[0] + btn.rect[2] / 2, btn.rect[1] + btn.rect[3] / 2);
  ok("composer: a real click on a Layers row's prompt button opens the prompt window", await ev(() => window.__composer.prompts.isOpen()), {});
  await mouse(G.PW.x + G.PWF.x + 40, G.PW.y + G.PWF.y + 30); await p.keyboard.type("Make an iron (made-up gate test)", { delay: 5 });
  await mouse(G.PW.x + 16 + 80, G.PW.y + 218 + 17);   // Run full workflow
  await p.waitForFunction(() => { const v = window.__composer.prompts.store().views; return Object.keys(v).some((k) => v[k].entries[0] && v[k].entries[0].brief); }, null, { timeout: 20000 });
  const briefId = (await call("brief.get", {})).result.brief.id;
  const spec = JSON.parse(readFileSync(SPEC, "utf8")); spec.briefId = briefId; const ss = await call("pipeline.set_spec", { spec }); if (!ss.ok) throw new Error("set_spec " + JSON.stringify(ss).slice(0, 300));
  await ev(() => { window.__composer.prompts.setNoTimer(true); const PL = window.exp7.pipelineState(); PL.st[0].status = "PASS"; PL.st[0].detail = "seeded by the gate test"; PL.st[0].startedAt = new Date().toISOString(); });
  const DIR = await ev(() => window.exp7.pipelineState().dir);
  await call("sandbox.write", { path: DIR + "/authored/look.py", contents: "import bpy\nprint('made-up look script')\n", encoding: "utf8" });
  const o1 = await call("gate.open", { stage: 1, decision: "Made-up decision for stage 1: the hover lift is 2.33 mm and the shadow has 36 soft rings. Approve to run the parameters stage.", refs: STILLS.map((s) => s[0]), questions: ["Is the lift right?", "Do the rings read as soft?"] });
  const o2 = await call("gate.open", { stage: 2, decision: "Made-up decision for stage 2: the solid is one part.", refs: [STILLS[0][0]], questions: ["Is the part split right?"] });
  const o3 = await call("gate.open", { stage: 3, decision: "Made-up decision for stage 3: the look script.", refs: [STILLS[1][0]], scripts: [DIR + "/authored/look.py"] });
  ok("bridge: gates 1, 2 and 3 opened (test bridge)", o1.ok && o2.ok && o3.ok, { o1, o2, o3 });
  await ev(() => { window.__composer.prompts.draw(); }); await p.waitForTimeout(600);
  // 3. DOM placement
  const dom = await ev(() => { const PR = window.__composer.prompts, v = PR.store().views, comp = Object.keys(v).find((k) => v[k].entries[0] && v[k].entries[0].brief), rows = PR.rows(), eid = v[comp].entries[0].id;
    const head = rows.findIndex((r) => r.k === "head" && r.entry === eid), gap = rows.findIndex((r, i) => i > head && r.k === "gap" && r.entry === eid), inside = rows.slice(head, gap + 1);
    return { headIdx: head, gapIdx: gap, gateRowsInside: inside.filter((r) => /^gate/.test(r.k)).length, gateRowsTotal: rows.filter((r) => /^gate/.test(r.k)).length, kinds: inside.map((r) => r.k), pageGates: document.querySelectorAll("button[data-gate], .gate, #plGates").length, note: document.getElementById("plGateNote").textContent }; });
  ok("chain: every gate row is inside the run's own item (between its head and its end)", dom.gateRowsInside > 8 && dom.gateRowsInside === dom.gateRowsTotal, dom);
  const heads = await ev(() => window.__composer.prompts.rows().filter((r) => r.k === "gate").map((r) => r.text.slice(0, 20))); const nb = await ev(() => window.__composer.prompts.rows().filter((r) => r.k === "gate-btns").length);
  ok("chain: the item holds gates 1, 2 and 3 once each, with the buttons of each", heads.length === 3 && /Gate \d+ \(stage 1 /.test(heads[0]) && /Gate \d+ \(stage 2 /.test(heads[1]) && /Gate \d+ \(stage 3 /.test(heads[2]) && nb === 3, { heads, nb });
  ok("page: still no approve control outside after gates are open (no duplicate)", dom.pageGates === 0 && /\d+ gates open, 3 waiting for your click/.test(dom.note), dom);
  // 4. painted pixels on the canvas: the Approve button accent, the Request changes white, inside the list, inside this item
  const paint = await ev(async () => { const C = window.__composer, PR = C.prompts, r = C.r, P = PR.PW; const buf = await r.read(); const n = buf.length / 4, cw = C.P.artW + C.P.panelW, ch = C.P.artH + C.P.stripH, dpr = Math.max(1, Math.round(Math.sqrt(n / (cw * ch)))), bw = cw * dpr;
    const px = (x, y) => { const i = (Math.round(y * dpr) * bw + Math.round(x * dpr)) * 4; return [buf[i], buf[i + 1], buf[i + 2]]; };
    const rects = PR.state.rects, hits = PR.state.hits, out = [];
    Object.keys(hits).forEach((k) => { const h = hits[k]; if (h && h.type === "gate") { const q = rects[k]; out.push({ stage: h.stage, state: h.state, rect: q, tl: px(P.x + q.x + 5, P.y + q.y + 5), inner: px(P.x + q.x + 5, P.y + q.y + q.h - 6), right: px(P.x + q.x + q.w - 5, P.y + q.y + 5) }); } });
    return { buttons: out, accent: window.__composer.T ? null : null, list: { y0: P.y + PR.PWL.y, y1: P.y + PR.PWL.y + PR.PWL.h }, dpr }; });
  res.paint = paint;
  const ap = paint.buttons.filter((x) => x.state === "approved"), ch = paint.buttons.filter((x) => x.state === "changes");
  ok("painted: Approve buttons for the visible pending gates are the accent colour (not white, not ink)", ap.length >= 1 && ap.every((x) => x.tl[2] > x.tl[0] && x.tl.some((c) => c < 200)), paint);
  ok("painted: Request changes buttons are paper-white inside their border", ch.length >= 1 && ch.every((x) => x.right.every((c) => c >= 240)), paint);
  // 5. stills: image elements over the canvas, inside the list, with the fixture's colours, and in the page screenshot
  const st = await ev(() => { const sb = document.getElementById("plComposerMount").shadowRoot.querySelector("[data-gate-stills]"); if (!sb) return null; const PR = window.__composer.prompts, cv = document.getElementById("plComposerMount").shadowRoot.querySelector("canvas"), cr = cv.getBoundingClientRect(), br = sb.getBoundingClientRect();
    const imgs = [...sb.querySelectorAll("img")].filter((i) => i.style.display !== "none").map((i) => { const q = i.getBoundingClientRect(); const c = document.createElement("canvas"); c.width = 4; c.height = 4; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 4, 4); const d = g.getImageData(1, 1, 1, 1).data; return { name: i.getAttribute("data-gate-still"), x: q.left - cr.left, y: q.top - cr.top, w: q.width, h: q.height, nat: i.naturalWidth, rgb: [d[0], d[1], d[2]] }; });
    return { box: { x: br.left - cr.left, y: br.top - cr.top, w: br.width, h: br.height }, imgs, PW: PR.PW, PWL: PR.PWL, pe: getComputedStyle(sb).pointerEvents }; });
  res.stills = st;
  ok("stills: the images are laid over the window's list area only (clipped), taking no pointer events", !!st && Math.abs(st.box.x - st.PW.x) < 1.5 && Math.abs(st.box.y - (st.PW.y + st.PWL.y)) < 1.5 && Math.abs(st.box.h - st.PWL.h) < 1.5 && st.pe === "none", st);
  ok("stills: made-up still-a/b/c are there for gate 1 (and still-a for gate 2), each inside the list and decoded", !!st && st.imgs.length >= 3 && st.imgs.every((i) => i.nat === 96 && i.x >= st.PW.x && i.x + i.w <= st.PW.x + st.PW.w && i.y >= st.PW.y + st.PWL.y && i.y + i.h <= st.PW.y + st.PWL.y + st.PWL.h), st);
  const near = (a, c) => a.every((v, i) => Math.abs(v - c[i]) <= 24);
  ok("stills: each image decodes to its fixture colour", !!st && STILLS.every(([n, c]) => st.imgs.filter((i) => i.name === n).every((i) => near(i.rgb, c))) , st);
  G = await geo(); const shot = await p.screenshot({ clip: { x: G.left + G.PW.x, y: G.top + G.PW.y, width: G.PW.w, height: G.PW.h } }); writeFileSync(OUT + "/panel-gates-inside.png", shot);
  const shotPix = await ev(async (b64) => { const bmp = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob()), c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; const g = c.getContext("2d"); g.drawImage(bmp, 0, 0); return { w: bmp.width, get: null, data: Array.from(g.getImageData(0, 0, bmp.width, bmp.height).data) }; }, shot.toString("base64"));
  const sp = (x, y) => { const i = (Math.round(y) * shotPix.w + Math.round(x)) * 4; return [shotPix.data[i], shotPix.data[i + 1], shotPix.data[i + 2]]; };
  const a1 = st.imgs.find((i) => i.name === "still-a.png"), b1 = st.imgs.find((i) => i.name === "still-b.png"), c1 = st.imgs.find((i) => i.name === "still-c.png");
  const at = (i) => sp(i.x - st.PW.x + 12, i.y - st.PW.y + 12);
  ok("painted (screenshot): at the still-a / b / c slots the page shows the fixture colours, over the canvas", near(at(a1), STILLS[0][1]) && near(at(b1), STILLS[1][1]) && near(at(c1), STILLS[2][1]), { a: at(a1), b: at(b1), c: at(c1) });
  // 6. synthetic (untrusted) click on Approve is refused; a real one with an empty note on Request changes is refused with a message
  const rect = async (state, stage) => ev((a) => { const PR = window.__composer.prompts, hits = PR.state.hits, k = Object.keys(hits).find((x) => hits[x] && hits[x].type === "gate" && hits[x].state === a[0] && hits[x].stage === a[1]); return k ? PR.state.rects[k] : null; }, [state, stage]);
  async function reveal(state, stage) { for (let k = 0; k < 60; k++) { const q = await rect(state, stage); if (q) return q; G = await geo(); await p.mouse.move(G.left + G.PW.x + 300, G.top + G.PW.y + G.PWL.y + 200); await p.mouse.wheel(0, 120); await p.waitForTimeout(120); } return null; }
  await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); });
  const q2 = await reveal("approved", 2); G = await geo();
  const t1 = await ev((q) => { const PR = window.__composer.prompts, cv = document.getElementById("plComposerMount").shadowRoot.querySelector("canvas"), cr = cv.getBoundingClientRect(); const x = cr.left + PR.PW.x + q.x + 20, y = cr.top + PR.PW.y + q.y + 14; cv.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, bubbles: true, pointerId: 9, button: 0, isPrimary: true })); return { x, y }; }, q2);
  await p.waitForTimeout(400);
  const g2 = (await call("gate.status", { stage: 2 })).result.gate, m2 = await ev(() => window.__composer.prompts.state.msg);
  ok("click: a scripted (untrusted) pointerdown on Approve does nothing: gate 2 stays pending, the window says so", !!q2 && !!t1 && g2.state === "pending" && /not a real user click/.test(m2), { g2, m2, q2 });
  let q = await reveal("changes", 1); if (!q) { await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); }); q = await reveal("changes", 1); }
  ok("chain: Request changes of gate 1 is reachable by scrolling the window", !!q, {});
  await mouse(G.PW.x + q.x + 20, G.PW.y + q.y + 16);
  const g1a = (await call("gate.status", { stage: 1 })).result.gate;
  ok("click: a real click on Request changes with no note is refused (needs a note), nothing sent", g1a.state === "pending" && /needs a note/.test(await ev(() => window.__composer.prompts.state.msg)), { g1a });
  // 7. a real click on Approve of gate 1 approves it; the ticker then runs stage 1 on its own; the item shows approved, buttons gone
  q = await reveal("approved", 1); ok("chain: Approve of gate 1 is reachable", !!q, {});
  await ev(() => window.__composer.prompts.setNoTimer(false));
  await mouse(G.PW.x + q.x + 20, G.PW.y + q.y + 16);
  const w = await call("gate.wait", { stage: 1, timeoutMs: 8000 });
  ok("click: a real (trusted) click on Approve inside the chain approves gate 1 through the page", w.ok && w.result.gate.state === "approved", w);
  await p.waitForFunction(() => window.exp7.pipelineState().st[1].status === "PASS" || window.exp7.pipelineState().st[1].status === "FAIL", null, { timeout: 60000 }).catch(() => {});
  const s1 = await ev(() => ({ st: window.exp7.pipelineState().st[1], entry: (() => { const v = window.__composer.prompts.store().views; const k = Object.keys(v).find((x) => v[x].entries[0] && v[x].entries[0].brief); const e = v[k].entries[0]; return { status: e.status, stage: e.stage, lastRun: e.lastRun, log: (e.log || []).slice(-4).map((l) => l.text) }; })() }));
  ok("run: the composer's ticker ran stage 1 by itself after the click (stage 1 PASS)", s1.st.status === "PASS", s1);
  const after = await ev(() => { const PR = window.__composer.prompts; PR.draw(); const rows = PR.rows(); const g = rows.filter((r) => r.k === "gate" && r.gate.stage === 1)[0]; return { head: g && g.text, btns1: rows.filter((r) => r.k === "gate-btns" && r.gate.stage === 1).length, open: g && g.gateOpen }; });
  ok("chain: gate 1 now reads approved by you, folded, with no buttons; the other gates keep theirs", /approved by you at/.test(after.head) && after.btns1 === 0, after);
  G = await geo(); await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); }); await p.waitForTimeout(300);
  writeFileSync(OUT + "/panel-after-approve.png", await p.screenshot({ clip: { x: G.left + G.PW.x, y: G.top + G.PW.y, width: G.PW.w, height: G.PW.h } }));
  // 8. gate 3's script: exact path and full SHA-256 in the item; a real click on its row shows the text
  ok("chain: gate 3 lists its exact script with SHA-256", await ev(() => { const rows = window.__composer.prompts.rows(); return rows.some((r) => r.k === "gate-script-head") && rows.some((r) => r.k === "gate-sha" && /SHA-256 [0-9a-f]{64}/.test(r.text)); }), {});
  await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); });
  const sq = await ev(async () => { const PR = window.__composer.prompts; return null; });
  let scr = null; for (let k = 0; k < 60 && !scr; k++) { scr = await ev(() => { const PR = window.__composer.prompts, hits = PR.state.hits, k = Object.keys(hits).find((x) => hits[x] && hits[x].type === "gate-script"); return k ? PR.state.rects[k] : null; }); if (!scr) { G = await geo(); await p.mouse.move(G.left + G.PW.x + 300, G.top + G.PW.y + G.PWL.y + 200); await p.mouse.wheel(0, 120); await p.waitForTimeout(120); } }
  ok("chain: the script row is reachable", !!scr, {});
  await mouse(G.PW.x + scr.x + 120, G.PW.y + scr.y + 8);
  ok("click: a real click on the script row shows the exact script text inside the item", await ev(() => window.__composer.prompts.rows().some((r) => r.k === "gate-script-line" && /import bpy/.test(r.text))), {});
  await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); }); G = await geo(); await p.waitForTimeout(300);
  // 9. a typed note: real click into gate 2's note box, real typing, real click on Request changes sends that note for gate 2 only
  await ev(() => { window.__composer.prompts.state.scroll = 0; window.__composer.prompts.draw(); });
  const qc2 = await reveal("changes", 2); G = await geo();
  const nrect = await ev(() => { const PR = window.__composer.prompts; return PR.state.noteRects.find((q) => /\|2:\d+$/.test(q.key)) || null; });
  ok("chain: gate 2's note box is on screen with its buttons", !!qc2 && !!nrect, { qc2, nrect });
  await mouse(G.PW.x + nrect.x + 40, G.PW.y + nrect.y + 16); await p.keyboard.type("move the split", { delay: 5 }); await p.waitForTimeout(200);
  const typed = await ev(() => { const PR = window.__composer.prompts; return { value: PR.state.gtf && PR.state.gtf.value, focused: !!(PR.state.gtf && PR.state.gtf.focused), stored: JSON.stringify(PR.state.gateNotes) }; });
  ok("note: the real click focuses gate 2's note box and typing reaches it (no programmatic focus)", typed.focused && typed.value === "move the split", typed);
  await mouse(G.PW.x + qc2.x + 20, G.PW.y + qc2.y + 16);
  const g2c = (await call("gate.status", { stage: 2 })).result.gate, g3c = (await call("gate.status", { stage: 3 })).result.gate;
  ok("click: Request changes with that note sets gate 2 to changes with the note; gate 3 stays pending", g2c.state === "changes" && g2c.note === "move the split" && g3c.state === "pending", { g2c, g3c: g3c.state });
  ok("no page errors", res.errors.length === 0, res.errors);
} catch (e) { res.fatal = String(e && e.stack || e); console.log("FATAL " + res.fatal); }
save(); await b.close();
const bad = res.checks.filter((c) => !c.pass).length; console.log(res.checks.length - bad + " pass, " + bad + " fail" + (res.fatal ? ", FATAL" : ""));
process.exit(bad || res.fatal ? 1 : 0);
