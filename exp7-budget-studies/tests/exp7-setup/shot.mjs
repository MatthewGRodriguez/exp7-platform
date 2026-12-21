// Stills of the standalone page for review: node shot.mjs <port> <page.html> <outdir>   (isolated HOME + test port only; never 8978)
import { chromium } from "playwright-core"; import { homedir } from "node:os";
const [PORT, PAGE, OUT] = process.argv.slice(2);
if (String(PORT) === "8978" || !/exp7-test-home/.test(homedir())) throw new Error("test bridge port and isolated HOME only");
const b = await chromium.launch({ executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
await p.goto("file://" + PAGE + "?pstore=shot-" + Date.now().toString(36));
await p.fill("#port", String(PORT)); await p.click("#btnConnect"); await p.waitForFunction(() => /connected to/.test(document.getElementById("connState").textContent), null, { timeout: 15000 });
await p.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /Set up everything/.test(x.textContent)); h.scrollIntoView(); });
await p.waitForTimeout(500); await p.screenshot({ path: OUT + "/standalone-setup-section-connected.png" });
await p.click("#btnComposerOpen"); await p.waitForFunction(() => window.__composer && window.__composer.r, null, { timeout: 90000 }); await p.waitForTimeout(6000);
await p.evaluate(() => { const m = document.getElementById("plComposerMount") || document.getElementById("plComposerWrap"); m.scrollIntoView({ block: "start" }); }); await p.waitForTimeout(4000);
const box = await p.evaluate(() => { const c = document.querySelector("#plComposerMount") || document.getElementById("plComposerWrap"); const sr = c.shadowRoot, cv = sr && sr.querySelector("canvas"); const r = (cv || c).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await p.screenshot({ path: OUT + "/standalone-composer.png", clip: { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.min(1500, box.w), height: Math.min(1000 - Math.max(0, box.y), box.h) } });
console.log("shots written; page errors: " + JSON.stringify(errs)); await b.close();
