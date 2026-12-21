// Scratch preview data for the house (NOT a pipeline run): the real params (Exp7Pipeline.object.params) plus each part's mesh, for preview-blender.py.
// node prep-preview.mjs <exp7-workflow.html> <spec.json> <outdir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import vm from "node:vm";
const [html, specPath, out] = process.argv.slice(2);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(readFileSync(html, "utf8").match(/<script id="exp7-pipeline">\n([\s\S]*?)<\/script>/)[1], ctx);
const P = ctx.window.Exp7Pipeline, spec = JSON.parse(readFileSync(specPath, "utf8"));
const v = P.validate(spec); if (!v.ok) throw new Error(JSON.stringify(v.errors));
const params = JSON.parse(JSON.stringify(P.object.params(spec)));
const parts = spec.object.parts.map((sp) => {
  const m = sp.mesh ? { V: sp.mesh.vertices, F: sp.mesh.faces } : P.object.primMesh(sp.primitive), at = sp.at || [0, 0, 0];
  const mk = sp.material.color + "-r" + Math.round(sp.material.roughness * 100);
  return { name: sp.name, V: m.V.map((q) => [q[0] + at[0], q[1] + at[1], q[2] + at[2]]), F: m.F, material: params.materials[mk], parent: sp.parent || null };
});
mkdirSync(out, { recursive: true });
writeFileSync(out + "/params.json", JSON.stringify(params)); writeFileSync(out + "/parts.json", JSON.stringify({ parts }));
console.log("parts", parts.length, "poses", params.poses.length, "panel px", params.render.w, "x", params.render.h);
