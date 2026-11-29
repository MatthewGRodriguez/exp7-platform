import { readFileSync } from "node:fs";
import * as CL from "/Users/user-rodri/Downloads/exp7-workflow/composer/composer-lib.mjs";
const store = JSON.parse(readFileSync(process.env.HOME + "/Downloads/exp7-workflow-sandbox/persist/view-store/main.json", "utf8"));
const live = JSON.parse(readFileSync("live-gates.json", "utf8"));
const v = store.views.budget;
const wrap = (t, w, s) => { const cpl = Math.max(8, Math.floor(w / ((s || 13) * 0.52))); const out = []; String(t).split("\n").forEach((p) => { let l = ""; p.split(/\s+/).filter(Boolean).forEach((x) => { if ((l + " " + x).trim().length > cpl) { out.push(l); l = x; } else l = (l + " " + x).trim(); }); out.push(l); }); return out; };
const rows = CL.historyRows(v, { width: 528, wrap, expanded: (id) => id === v.entries[0].id, live: { briefId: live.briefId, gates: live.gates, stageNames: {1: "Parameters file"}, stillOk: () => true } });
let cur = null; for (const r of rows) { if (r.k === "head") console.log("ENTRY", r.text.slice(0, 80)); else if (/^gate/.test(r.k)) console.log("   ", r.k.padEnd(16), (r.text || (r.buttons ? r.buttons.map((b) => "[" + b.label + "]").join(" ") : r.stills ? r.stills.map((s) => s.name).join(",") : "")).slice(0, 110)); }
