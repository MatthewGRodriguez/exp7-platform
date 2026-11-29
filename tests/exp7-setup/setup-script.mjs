// exp7 setup tool. Lives in exp7-workflow.html as an inert data-exp7-setup block (type text/plain); run it with the loader one-liner
// from the data-skill="exp7-setup" block (no other file). Node 24 stdlib only. It never touches the network except 127.0.0.1 for `health`,
// never reads or prints a bridge token, and writes nothing outside --dir.
//   verify                       check the bridge block and every embedded pack file against the manifest (SHA-256)
//   pack [--dir D] [--force]     write the composer pack to D (default: <folder of the html>/composer), verifying each file
//   health [--port N]            ask a running bridge (127.0.0.1 only): version, tools, and that /composer/ serves the same bytes
//   help                         print the commands
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";

const argv = process.argv.slice(1);
const html = argv.find((a) => typeof a === "string" && a.endsWith(".html"));
const cmd = argv.find((a) => ["verify", "pack", "health", "help"].includes(a)) || "help";
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt; };
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
let fails = 0;
const say = (ok, msg) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + msg); };

function bridgeSource(h) {
  const m = h.match(/^<script type="text\/plain" data-exp7-bridge>\n([\s\S]*?)^<\/script>/im);
  if (!m) return null;
  return m[1].replace(/<\\\/script/gi, "<" + "/script").replace(/^#![^\n]*\n/, "");
}
function parseAll(h) {
  const man = h.match(/<script type="application\/json" data-exp7-manifest>\n([\s\S]*?)\n<\/script>/);
  if (!man) throw new Error("no data-exp7-manifest block in " + html);
  const manifest = JSON.parse(man[1]);
  const files = new Map();
  const re = /^<script type="text\/plain" data-exp7-pack="([^"]+)" data-sha256="([0-9a-f]{64})" data-bytes="(\d+)" data-enc="gz-b64">\n([\s\S]*?)\n<\/script>/gm;
  let m; while ((m = re.exec(h))) files.set(m[1], { sha256: m[2], bytes: +m[3], b64: m[4].replace(/\s+/g, "") });
  return { manifest, files };
}
function decode(rec) { return zlib.gunzipSync(Buffer.from(rec.b64, "base64")); }
const safeRel = (rel) => !(path.isAbsolute(rel) || rel.split("/").some((p) => p === ".." || p === "" || p === "."));

function verify(h) {
  const { manifest, files } = parseAll(h);
  const src = bridgeSource(h);
  say(!!src, "bridge block found");
  if (src) {
    const s = sha(Buffer.from(src, "utf8")), v = (src.match(/const BRIDGE_VERSION = "([^"]+)"/) || [])[1];
    say(s === manifest.bridge.sha256, "bridge source SHA-256 " + s.slice(0, 16) + "... equals the manifest (" + Buffer.byteLength(src) + " B)");
    say(v === manifest.bridge.version, "bridge version " + v + " equals the manifest " + manifest.bridge.version);
  }
  const listed = new Set(manifest.pack.files.map((f) => f.path));
  say(listed.size === files.size && [...listed].every((p) => files.has(p)), "the manifest lists exactly the " + files.size + " embedded pack files");
  for (const f of manifest.pack.files) {
    const rec = files.get(f.path);
    if (!rec) { say(false, f.path + " has no embedded block"); continue; }
    let buf; try { buf = decode(rec); } catch (e) { say(false, f.path + " does not decompress: " + e.message); continue; }
    say(safeRel(f.path) && sha(buf) === f.sha256 && f.sha256 === rec.sha256 && buf.length === f.bytes && rec.bytes === f.bytes, f.path + " " + buf.length + " B sha256 " + f.sha256.slice(0, 12) + "...");
  }
  say(!/\b[0-9a-f]{48}\b/.test(h), "no 48-hex bridge-token-shaped string anywhere in the file");
  return { manifest, files };
}

async function pack(h) {
  const { manifest, files } = verify(h);
  if (fails) { console.log("verify failed: nothing written"); return; }
  const dir = path.resolve(opt("--dir", path.join(path.dirname(path.resolve(html)), "composer")));
  const force = argv.includes("--force");
  let wrote = 0, same = 0;
  for (const f of manifest.pack.files) {
    const abs = path.resolve(dir, f.path);
    if (abs !== dir && !abs.startsWith(dir + path.sep)) throw new Error("path escapes the pack folder: " + f.path);
    const buf = decode(files.get(f.path));
    let cur = null; try { cur = fs.readFileSync(abs); } catch { /* new file */ }
    if (cur && sha(cur) === f.sha256) { same++; continue; }
    if (cur && !force) { say(false, abs + " exists with different bytes; pass --force to replace it"); continue; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, buf);
    say(sha(fs.readFileSync(abs)) === f.sha256, "wrote " + f.path);
    wrote++;
  }
  console.log("pack folder " + dir + ": " + wrote + " written, " + same + " already identical");
}

async function health(h) {
  const { manifest } = parseAll(h);
  const port = +opt("--port", "8978");
  if (!(port >= 1 && port <= 65535)) throw new Error("bad --port");
  const base = "http://127.0.0.1:" + port;
  let hb; try { hb = await (await fetch(base + "/health")).json(); } catch (e) { say(false, "no bridge answers on " + base + " (" + e.message + ")"); return; }
  say(hb.ok === true && hb.name === "exp7-workflow-bridge", "bridge answers: " + hb.name + " " + hb.version + ", " + hb.toolCount + " tools, pageConnected " + hb.pageConnected);
  say(hb.version === manifest.bridge.version, "running version equals the embedded bridge " + manifest.bridge.version);
  for (const f of manifest.pack.files) {
    let r; try { r = await fetch(base + "/composer/" + f.path); } catch (e) { say(false, "GET /composer/" + f.path + " " + e.message); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    say(r.ok && sha(buf) === f.sha256, "GET /composer/" + f.path + " " + r.status + " sha256 " + (r.ok ? sha(buf).slice(0, 12) : "-") + "...");
  }
}

if (cmd === "help" || !html) {
  console.log("usage: node ... <path-to-exp7-workflow.html> verify | pack [--dir D] [--force] | health [--port N]\nsee the data-skill=\"exp7-setup\" block in the file");
} else {
  const h = fs.readFileSync(html, "utf8");
  if (cmd === "verify") verify(h); else if (cmd === "pack") await pack(h); else if (cmd === "health") await health(h);
  console.log(fails ? fails + " check(s) FAILED" : "all checks passed");
  process.exitCode = fails ? 1 : 0;
}
