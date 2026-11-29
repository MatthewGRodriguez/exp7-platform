// Live check of the 0.9.6 Blender job on this Mac (not the bridge, not a pipeline run): makes params for spec-v3 (iron with fading steam)
// at a few frames and low samples, writes the fixed job out of exp7-workflow.html, and runs Blender on the authored geometry and look.
// node live-run.mjs <exp7-workflow.html> <workdir> <object.obj> <look.py> [frames=8] [samples=48]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import { join } from "node:path";
const [htmlPath, work, obj, look, frames = "8", samples = "48"] = process.argv.slice(2);
const html = readFileSync(htmlPath, "utf8"), ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(html.match(/<script id="exp7-pipeline">\n([\s\S]*?)<\/script>/)[1], ctx);
const P = ctx.window.Exp7Pipeline, spec = JSON.parse(readFileSync(new URL("../spec-v3.json", import.meta.url), "utf8"));
spec.poses.framesPerMotion = +frames; spec.render.samples = +samples;
const v = P.validate(spec); if (!v.ok) throw new Error(JSON.stringify(v.errors));
const params = JSON.parse(JSON.stringify(P.object.params(spec)));
mkdirSync(join(work, "blender"), { recursive: true }); mkdirSync(join(work, "geometry"), { recursive: true }); mkdirSync(join(work, "authored"), { recursive: true });
writeFileSync(join(work, "spec.json"), JSON.stringify(spec, null, 1)); writeFileSync(join(work, "params.json"), JSON.stringify(params, null, 1));
copyFileSync(obj, join(work, "geometry", "object.obj")); copyFileSync(look, join(work, "authored", "look.py"));
const bridge = html.match(/^<script type="text\/plain" data-exp7-bridge>\n([\s\S]*?)^<\/script>/m)[1];
const job = new Function("return " + bridge.match(/^const BLENDER_JOB_PY = (".*");$/m)[1])(); writeFileSync(join(work, "job.py"), job);
console.log("poses", params.poses.length, "fade parts", params.geometry.fadeParts, "catcher", params.render.catcher);
const t0 = Date.now();
const r = spawnSync("/Applications/Blender.app/Contents/MacOS/Blender", ["--background", "--factory-startup", "--python", join(work, "job.py"), "--", join(work, "params.json"), join(work, "geometry", "object.obj"), join(work, "blender"), join(work, "authored", "look.py")], { encoding: "utf8", maxBuffer: 1 << 28 });
writeFileSync(join(work, "blender.log"), (r.stdout || "") + "\n--- stderr\n" + (r.stderr || ""));
console.log("blender exit", r.status, ((Date.now() - t0) / 1000).toFixed(0), "s"); if (r.status !== 0) { console.log((r.stdout || "").split("\n").slice(-25).join("\n")); console.log((r.stderr || "").split("\n").slice(-25).join("\n")); process.exit(1); }
