// all composer proofs (core + layer prompts + layer art + gates in chain) in Chrome against the pack the TEST bridge serves
import { chromium } from "playwright-core"; import { writeFileSync } from "node:fs";
const [PORT, OUT] = process.argv.slice(2); if (String(PORT) === "8978") throw new Error("refusing the LIVE bridge port 8978: tests use their own port and a ?pstore name"); if (!/exp7-test-home/.test(process.env.HOME + "")) throw new Error("run with HOME set to an isolated exp7-test-home (the bridge keeps gates and saved prompts under $HOME; never the real one)");
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-features=WebGPU"] });
const p = await b.newPage({ viewport: { width: 1600, height: 1040 }, deviceScaleFactor: 2 }); const logs = []; p.on("pageerror", e => logs.push("pageerror: " + e.message));
await p.goto("http://127.0.0.1:" + PORT + "/composer/composer.html?dpr=2&pstore=proof-" + Date.now().toString(36)); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 90000 });
const res = await p.evaluate(async () => (await import(new URL("proof-run.mjs", location.href).href)).runProof());
writeFileSync(OUT, JSON.stringify(res, null, 1));
for (const x of res) if (!x.pass || /gates in chain/.test(x.name)) console.log((x.pass ? "PASS " : "FAIL ") + x.name + (x.pass ? "" : " " + JSON.stringify(x.d).slice(0, 500)));
console.log(res.filter(x => x.pass).length + " pass, " + res.filter(x => !x.pass).length + " fail"); console.log(logs.join("\n")); await b.close(); process.exit(res.every(x => x.pass) ? 0 : 1);
