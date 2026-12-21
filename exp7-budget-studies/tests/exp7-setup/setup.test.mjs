// The single html file sets the whole system up on its own. node tests/exp7-setup/setup.test.mjs
// Everything runs in temp folders with an isolated HOME and a random non-8978 port; the live bridge and the real HOME are never touched.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const HTML = path.resolve(here, "../exp7-workflow.html");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
// The bridge 0.9.8 source as deployed on the live port (SHA-256 of the extracted block). Bump together with BRIDGE_VERSION on purpose.
const BRIDGE_SHA256_0_9_8 = "b837676c99d7de141d7aba83714b3e10b99a02bfbb361c28f20e20e93ee07f26";
const h = fs.readFileSync(HTML, "utf8");
const LOADER = 'import{readFileSync as r}from"node:fs";const f=process.argv.find(a=>a.endsWith(".html"));const h=r(f,"utf8");const m=h.match(/^<script type="text\\/plain" data-exp7-setup>\\n([\\s\\S]*?)^<\\/script>/m);if(!m)throw new Error("no data-exp7-setup block");await import("data:text/javascript;charset=utf-8;base64,"+Buffer.from(m[1],"utf8").toString("base64"))';
const setup = (htmlPath, ...rest) => spawnSync("node", ["--input-type=module", "-e", LOADER, htmlPath, ...rest], { encoding: "utf8", env: { ...process.env, HOME: fs.mkdtempSync(path.join(os.tmpdir(), "exp7-sethome-")) } });
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const manifest = JSON.parse(h.match(/<script type="application\/json" data-exp7-manifest>\n([\s\S]*?)\n<\/script>/)[1]);

test("the loader one-liner printed in the skill block is the one this test runs", () => {
  const skill = h.match(/<script type="text\/markdown" data-skill="exp7-setup">\n([\s\S]*?)\n<\/script>/)[1];
  assert.ok(skill.includes(LOADER.replace(/\\\\/g, "\\")) || skill.includes('data-exp7-setup>\\n([\\s\\S]*?)^<\\/script>/m'), "skill block carries the setup loader");
  for (const word of ["verify", "pack", "health", "x-exp7-token", "~/.exp7-workflow/bridge-PORT.token", "HOME=", "?pstore=", "Origin must be null", "never approves a gate", "64 KB", "25 s", "120 s", "Node 24"]) assert.ok(skill.includes(word), "skill block mentions " + word);
});
test("the bridge block is the deployed 0.9.8 bridge, byte for byte (SHA-256), and the manifest says so", () => {
  assert.equal(manifest.bridge.version, "0.9.8");
  assert.equal(manifest.bridge.sha256, BRIDGE_SHA256_0_9_8);
  const r = setup(HTML, "verify"); assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp("PASS bridge source SHA-256 " + BRIDGE_SHA256_0_9_8.slice(0, 16)));
});
test("the manifest lists every file the composer embed loads, and every embedded block decodes to its SHA-256", () => {
  const embed = h.match(/<script data-exp7-composer-embed>\n([\s\S]*?)\n<\/script>/)[1];
  const paths = new Set(manifest.pack.files.map((f) => f.path));
  for (const m of embed.matchAll(/"((?:gizmo-art|exp7-jrender|gizmo-probe)\/[^"]+|composer-app\.mjs|composer-lib\.mjs|fixtures-budget\.mjs|proof-run\.mjs)"/g)) if (/\.[a-z0-9]+$/.test(m[1])) assert.ok(paths.has(m[1]), "manifest lists " + m[1]);
  for (const id of ["distort", "move", "perspective", "pivot", "rotate-ne", "rotate-nw", "rotate-se", "rotate-sw", "scale-ew", "scale-nesw", "scale-ns", "scale-nwse", "skew-x", "skew-y"]) assert.ok(paths.has("gizmo-art/png32/" + id + ".png") && paths.has("gizmo-art/png64/" + id + "@2x.png"), "cursor " + id);
  assert.ok(paths.has("composer.html") && paths.has("purge.json"));
  assert.equal(paths.size, 48); for (const x of ["fixtures-art/d20-views.json", "fixtures-art/object-box-views.json", "fixtures-art/object-parts-views.json", "exp7-jrender/REVISION.txt"]) assert.ok(paths.has(x), x);
  const r = setup(HTML, "verify"); assert.equal(r.status, 0, r.stdout); assert.equal((r.stdout.match(/^PASS /gm) || []).length >= 52, true);
});
test("the embedded purge.json is the generic empty one (no real entry id travels in the file)", () => {
  const f = manifest.pack.files.find((x) => x.path === "purge.json");
  assert.equal(f.sha256, sha(Buffer.from('{"format":"exp7-view-purge/1","items":[]}\n')));
});
test("pack writes the 48 files byte-identical from a bare folder, a second run changes nothing, a changed file is refused without --force", () => {
  const dir = tmp("exp7-pack-"), htmlCopy = path.join(dir, "exp7-workflow.html"); fs.copyFileSync(HTML, htmlCopy);
  const a = setup(htmlCopy, "pack"); assert.equal(a.status, 0, a.stdout + a.stderr); assert.match(a.stdout, /48 written, 0 already identical/);
  for (const f of manifest.pack.files) assert.equal(sha(fs.readFileSync(path.join(dir, "composer", f.path))), f.sha256);
  const b = setup(htmlCopy, "pack"); assert.match(b.stdout, /0 written, 48 already identical/);
  fs.appendFileSync(path.join(dir, "composer", "purge.json"), " ");
  const c = setup(htmlCopy, "pack"); assert.equal(c.status, 1); assert.match(c.stdout, /different bytes; pass --force/);
  const d = setup(htmlCopy, "pack", "--force"); assert.equal(d.status, 0); assert.match(d.stdout, /1 written/);
});
test("verify fails when a pack byte or the bridge changes (tamper checks)", () => {
  const dir = tmp("exp7-tamper-"), p1 = path.join(dir, "a.html"), p2 = path.join(dir, "b.html");
  const i = h.indexOf('data-exp7-pack="composer-lib.mjs"'), j = h.indexOf("\n", h.indexOf("\n", i) + 1) - 3;
  fs.writeFileSync(p1, h.slice(0, j) + (h[j] === "A" ? "B" : "A") + h.slice(j + 1));
  const a = setup(p1, "verify"); assert.equal(a.status, 1); assert.match(a.stdout, /FAIL /);
  const k = h.indexOf("const BRIDGE_VERSION = ");
  fs.writeFileSync(p2, h.slice(0, k) + "const BRIDGE_VERSION = \"0.9.9\"" + h.slice(h.indexOf(";", k)));
  const b = setup(p2, "verify"); assert.equal(b.status, 1); assert.match(b.stdout, /FAIL bridge/);
  const r = setup(p1, "pack"); assert.match(r.stdout, /verify failed: nothing written/);
  assert.equal(fs.existsSync(path.join(dir, "composer")), false);
});
test("no secret in the file: no 48-hex token shape, no token file text, no home path of the user", () => {
  assert.equal(/\b[0-9a-f]{48}\b/.test(h), false);
  assert.equal(/x-exp7-token:\s*[0-9a-f]{20,}/i.test(h), false);
  assert.equal(/\/Users\/user-rodri\/\.exp7-workflow/.test(h), false, "no path into a real token folder");
});
test("from a bare folder and an isolated HOME, only the html: pack, start the bridge on a random port, health passes, /composer/ serves the same bytes, 8978 untouched", async () => {
  const dir = tmp("exp7-clean-"), home = tmp("exp7-test-home-"), htmlCopy = path.join(dir, "exp7-workflow.html"); fs.copyFileSync(HTML, htmlCopy);
  assert.equal(setup(htmlCopy, "pack").status, 0);
  const port = 20000 + Math.floor(Math.random() * 20000); assert.notEqual(port, 8978);
  const loader = 'import{readFileSync as r}from"node:fs";const f=process.argv.find(a=>typeof a==="string"&&a.endsWith(".html"));const h=r(f,"utf8");const m=h.match(/^<script type="text\\/plain" data-exp7-bridge>\\n([\\s\\S]*?)^<\\/script>/im);if(!m)throw new Error("no block");const s=m[1].replace(/<\\\\\\/script/gi,"<"+"/script").replace(/^#![^\\n]*\\n/,"");await import("data:text/javascript;charset=utf-8;base64,"+Buffer.from(s,"utf8").toString("base64"));';
  const env = { ...process.env, HOME: home };
  const live0 = await fetch("http://127.0.0.1:8978/health").then((r) => r.text()).catch(() => "none");
  const child = spawn("node", ["--input-type=module", "-e", loader, htmlCopy, "--port", String(port)], { env, stdio: ["ignore", "pipe", "pipe"] });
  let log = ""; child.stderr.on("data", (d) => { log += d; });
  try {
    let ok = false; for (let i = 0; i < 40 && !ok; i++) { await new Promise((r) => setTimeout(r, 250)); ok = await fetch("http://127.0.0.1:" + port + "/health").then((r) => r.ok).catch(() => false); }
    assert.ok(ok, "bridge came up: " + log.slice(-400));
    const r = spawnSync("node", ["--input-type=module", "-e", LOADER, htmlCopy, "health", "--port", String(port)], { encoding: "utf8", env });
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /GET \/composer\/composer-app\.mjs 200/);
    const tok = fs.readFileSync(path.join(home, ".exp7-workflow", "bridge-" + port + ".token"), "utf8").trim();
    assert.match(tok, /^[0-9a-f]{48}$/); assert.equal(h.includes(tok), false, "the token the bridge made is not in the file");
    assert.equal(fs.statSync(path.join(home, ".exp7-workflow", "bridge-" + port + ".token")).mode & 0o777, 0o600);
    assert.ok(fs.existsSync(path.join(home, "Downloads", "exp7-workflow-sandbox")), "sandbox is under the isolated HOME");
    const noTok = await fetch("http://127.0.0.1:" + port + "/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "sandbox.info", arguments: {} }) });
    assert.equal(noTok.status, 401, "POST /call without the token is refused");
    const withTok = await fetch("http://127.0.0.1:" + port + "/call", { method: "POST", headers: { "Content-Type": "application/json", "x-exp7-token": tok }, body: JSON.stringify({ name: "sandbox.info", arguments: {} }) }).then((r) => r.json());
    assert.equal(withTok.ok, true);
    const bad = await fetch("http://127.0.0.1:" + port + "/health", { headers: { Origin: "https://example.com" } }); assert.equal(bad.status, 403, "a web origin is refused");
  } finally { child.kill(); }
  const live1 = await fetch("http://127.0.0.1:8978/health").then((r) => r.text()).catch(() => "none");
  assert.equal(live1.replace(/"pageConnected":(true|false)/, ""), live0.replace(/"pageConnected":(true|false)/, ""), "the live port is unchanged (it is not even addressed)");
});
