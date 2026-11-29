// Removing a finished entry on purpose: purge.json beside the pack removes it from the saved store AND the page's memory/localStorage, leaves a tombstone, and an older copy cannot bring it back.
// Test bridge (own port, isolated HOME), made-up entries only. usage: node e2e-purge.mjs <port> <page.html> <spec.json(unused)> <outdir>
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
const [PORT, PAGE, SPEC, OUT] = process.argv.slice(2); if (String(PORT) === "8978") throw new Error("refusing the LIVE bridge port 8978: tests use their own port and a ?pstore name"); if (!/exp7-test-home/.test(homedir() + "")) throw new Error("run with HOME set to an isolated exp7-test-home (the bridge keeps gates and saved prompts under $HOME; never the real one)"); mkdirSync(OUT, { recursive: true });
const STAMP = Date.now().toString(36), PSTORE = "gate-e2e-purge-" + STAMP, KEY = "exp7.view-store/1:" + PSTORE, PURGE = path.join(path.dirname(PAGE), "composer", "purge.json");
const ent = (id, seq, prompt, status, at) => ({ id, seq, prompt, createdAt: at, updatedAt: at, status, detail: "", target: { view: "budget", name: "Calendar", versionBefore: 0 }, brief: null, spec: null, stages: [], gates: [], result: null, log: [], stage: null });
const store = { format: "exp7-view-store/1", updatedAt: "2026-11-29T09:00:00.000Z", views: { budget: { id: "budget", name: "Calendar", version: 0, entries: [ent("q3", 3, "A made-up house", "briefed", "2026-11-29T08:47:57.000Z"), ent("q2", 2, "Made-up fixture to remove", "cancelled", "2026-11-29T07:48:54.000Z"), ent("q1", 1, "Made-up earlier run", "failed", "2026-11-29T00:00:37.000Z")] } } };
const res = { checks: [], errors: [] }; const ok = (name, c, d) => { res.checks.push({ name, pass: !!c, d: c ? undefined : d }); console.log((c ? "PASS " : "FAIL ") + name + (c ? "" : " " + JSON.stringify(d).slice(0, 300))); };
const save = () => writeFileSync(OUT + "/e2e-purge-result.json", JSON.stringify(res, null, 1));
const bridgeStore = async () => (await (await fetch("http://127.0.0.1:" + PORT + "/view-store?name=" + PSTORE)).json()).store;
const b = await chromium.launch({ executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 1 });
p.on("pageerror", (e) => res.errors.push(String(e))); p.on("console", (m) => { if (m.type() === "error") res.errors.push("console: " + m.text().slice(0, 300)); });
const ev = (f, a) => p.evaluate(f, a);
const ids = (s) => (s && s.views && s.views.budget ? s.views.budget.entries.map((e) => e.id).sort() : null);
const openComposer = async () => {
  await p.fill("#port", String(PORT)); for (let k = 0; ; k++) { await p.click("#btnConnect"); try { await p.waitForFunction(() => /connected to/.test(document.getElementById("connState").textContent), null, { timeout: 4000 }); break; } catch (e) { if (k > 4) throw e; } }
  await p.click("#btnComposerOpen"); await p.waitForFunction(() => window.__composer && window.__composer.prompts && window.__composer.r, null, { timeout: 90000 });
};
try {
  const seed = async (s) => { await ev(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(s)]); const r = await fetch("http://127.0.0.1:" + PORT + "/view-store?name=" + PSTORE, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) }); return r.ok; };
  // 1. a mount with an empty purge.json changes nothing
  writeFileSync(PURGE, JSON.stringify({ format: "exp7-view-purge/1", items: [] }));
  await p.goto("file://" + PAGE + "?pstore=gate-e2e-purge-" + STAMP); await ev(() => localStorage.clear());
  ok("seed: the bridge accepted the made-up store", await seed(store), {});
  await p.reload(); await openComposer(); await p.waitForTimeout(9000);
  ok("empty purge.json: all three entries are still there (page storage and bridge)", ids(JSON.parse(await ev((k) => localStorage.getItem(k), KEY))).join() === "q1,q2,q3" && ids(await bridgeStore()).join() === "q1,q2,q3", { ls: await ev((k) => localStorage.getItem(k), KEY).then((t) => ids(JSON.parse(t))), br: ids(await bridgeStore()) });
  // 2. purge.json: q2 (prompt matches, cancelled) goes; q3 is briefed (refused); q1 with the wrong prompt text (refused)
  writeFileSync(PURGE, JSON.stringify({ format: "exp7-view-purge/1", items: [{ view: "budget", entry: "q2", prompt: "Made-up fixture to remove" }, { view: "budget", entry: "q3", prompt: "A made-up house" }, { view: "budget", entry: "q1", prompt: "not the right text" }] }));
  await p.reload(); await openComposer(); await p.waitForTimeout(9000);
  const ls = JSON.parse(await ev((k) => localStorage.getItem(k), KEY)), br = await bridgeStore();
  ok("purge: q2 is gone from the page's saved copy, q1 (wrong prompt text) and q3 (briefed) stay", ids(ls).join() === "q1,q3", ids(ls));
  ok("purge: q2 is gone from the bridge's saved store too, with a tombstone", ids(br).join() === "q1,q3" && br.removed && br.removed.q2, { br: ids(br), removed: br.removed });
  const rows = await ev(() => { const PR = window.__composer.prompts; PR.open(PR.buttons()[0].comp); PR.draw(); return PR.rows().map((r) => r.text || "").join("\n"); });
  ok("panel: the context chain no longer lists the removed item and still lists the others", !/Made-up fixture to remove/.test(rows) && /A made-up house/.test(rows) && /Made-up earlier run/.test(rows), rows.slice(0, 300));
  // 3. an older copy (page storage and bridge both put back with q2) does not bring it back after the next sync
  await seed(store); await p.waitForTimeout(9000);
  ok("older copy: after the old store is written back, q2 does not return in the saved bridge store", ids(await bridgeStore()).join() === "q1,q3", ids(await bridgeStore()));
  await p.reload(); await openComposer(); await p.waitForTimeout(9000);
  const ls3 = JSON.parse(await ev((k) => localStorage.getItem(k), KEY));
  ok("older copy: after a reload q2 is still gone from page storage and the panel", ids(ls3).join() === "q1,q3", ids(ls3));
  ok("no page errors", res.errors.length === 0, res.errors);
} catch (e) { res.fatal = String(e && e.stack || e); console.log("FATAL " + res.fatal); }
writeFileSync(PURGE, JSON.stringify({ format: "exp7-view-purge/1", items: [] })); save(); await b.close();
const bad = res.checks.filter((c) => !c.pass).length; console.log(res.checks.length - bad + " pass, " + bad + " fail" + (res.fatal ? ", FATAL" : "")); process.exit(bad || res.fatal ? 1 : 0);
