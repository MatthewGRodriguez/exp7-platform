// node tests/exp7-composer/gates-in-chain.test.mjs
// Gate approvals live INSIDE the layer prompt window's context chain: each gate is a block of rows in the chain item of the run it belongs to
// (decision, questions, scripts, stills, note slot, Approve / Request changes), nowhere else, never twice.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { viewStoreEmpty, viewStoreAddEntry, viewStoreUpdateEntry, historyRows, gateStillRects, gateStillsHeight, GATE_STILL, gateKey } from "./composer-lib.mjs";

let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
const T0 = "2026-11-29T07:00:00.000Z", at = (min) => new Date(Date.parse(T0) + min * 60000).toISOString();
const NAMES = ["refs", "params", "solid", "render", "trace", "art", "states", "moho", "views", "overlay", "qa", "composer"];
const stages = (pass) => NAMES.map((name, i) => ({ n: i, id: name, name, gated: i > 0, status: i < pass ? "PASS" : "NOT RUN", detail: "", ms: 10 }));
const gate = (stage, state, extra) => Object.assign({ stage, seq: 20 + stage, state, decision: "Decision for stage " + stage + ": the hover lift is 2.33 mm and the tone bands are 8. Approve to run it.", questions: ["Is the lift right?", "Do the eight tone bands read?"], refs: ["a.png", "b.png", "c.png", "d.png"], scripts: [], openedAt: at(10), decidedAt: state === "pending" ? null : at(20), note: null }, extra || {});
const live = (gates, briefId) => ({ briefId: briefId || "B1", gates, stageNames: NAMES, stillOk: (nm) => nm !== "d.png" });
function chain() {
  const s = viewStoreEmpty(T0);
  const old = viewStoreAddEntry(s, "cal", "Calendar", "older prompt", at(-60)); viewStoreUpdateEntry(s, old.id, { brief: { id: "B0", text: "x" }, status: "done", stages: stages(12) }, at(-50));
  const cur = viewStoreAddEntry(s, "cal", "Calendar", "iron please", at(1)); viewStoreUpdateEntry(s, cur.id, { brief: { id: "B1", text: "iron" }, status: "waiting-gate", stage: 1, stages: stages(1) }, at(2));
  return { s, old, cur, view: s.views.cal };
}
const wrap = (t, w, sz) => { const cpl = Math.max(8, Math.floor(w / (sz * 0.52))); const out = []; let line = ""; String(t).split(/\s+/).filter(Boolean).forEach((word) => { if ((line + " " + word).trim().length > cpl) { out.push(line); line = word; } else line = (line + " " + word).trim(); }); out.push(line); return out; };
const rowsOf = (view, o) => historyRows(view, Object.assign({ width: 528, wrap, expanded: (id) => id === view.entries[0].id }, o || {}));
const blockOf = (rows, entryId) => { const a = rows.findIndex((r) => r.k === "head" && r.entry === entryId), b = rows.findIndex((r, i) => i > a && r.k === "gap" && r.entry === entryId); return rows.slice(a, b + 1); };

t("a pending gate sits inside its own chain item: after the stages, before the item's end, with decision, questions, stills, note slot and both buttons", () => {
  const { view, cur } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending") }) }), blk = blockOf(rows, cur.id);
  const kinds = blk.map((r) => r.k), gi = kinds.indexOf("gate");
  assert.ok(gi > 0, "gate header is in the item"); assert.ok(kinds.lastIndexOf("stage") < gi || kinds.indexOf("stage") < 0, "after the stage lines");
  const after = blk.slice(gi), want = ["gate", "gate-decision", "gate-q", "gate-stills", "gate-note", "gate-btns"];
  want.forEach((k) => assert.ok(after.some((r) => r.k === k), "missing " + k));
  assert.match(blk[gi].text, /^Gate 21 \(stage 1 params\): open since .*waiting for your click/);
  assert.equal(after.filter((r) => r.k === "gate-q").length, 2);
  const btns = after.find((r) => r.k === "gate-btns"); assert.deepEqual(btns.buttons.map((b) => b.label), ["Approve stage 1", "Request changes"]);
  assert.deepEqual(btns.buttons.map((b) => b.hit.state), ["approved", "changes"]); assert.ok(btns.buttons.every((b) => b.hit.entry === cur.id && b.hit.stage === 1 && b.hit.seq === 21));
  assert.ok(after.findIndex((r) => r.k === "gate-note") < after.findIndex((r) => r.k === "gate-btns"), "note before the buttons");
});
t("nowhere else: the older item, other views and the rows outside any item carry no gate rows (no duplicate)", () => {
  const { view, old, cur } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending"), 2: gate(2, "approved") }), expanded: () => true });
  const gateRows = rows.filter((r) => /^gate/.test(r.k));
  assert.ok(gateRows.length > 8); assert.ok(gateRows.every((r) => r.entry === cur.id), "every gate row belongs to the run's item");
  assert.equal(blockOf(rows, old.id).filter((r) => /^gate/.test(r.k)).length, 0, "the older run (other brief) has none");
  assert.equal(rows.filter((r) => r.k === "gate" && /Gate 21/.test(r.text)).length, 1, "one header per gate, once");
  assert.equal(rows.filter((r) => r.k === "gate-btns").length, 1, "only the pending gate has buttons");
  const src = readFileSync(new URL("../exp7-workflow.html", import.meta.url), "utf8");
  assert.ok(!/id="plGates"/.test(src), "the old gate container is gone from the page"); assert.ok(!/data-gate="approved"/.test(src) && !/data-gate="changes"/.test(src), "no approve / changes buttons in the page markup");
  assert.ok(!/class="gate gate-/.test(src), "the old gate card markup is gone");
});
t("an approved gate keeps its decision, questions and stills but has no note slot or buttons; changes-requested shows its note", () => {
  const { view } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "approved"), 2: gate(2, "changes", { note: "lift higher" }) }), gateOpen: () => true });
  const g1 = rows.filter((r) => r.gate && r.gate.stage === 1), g2 = rows.filter((r) => r.gate && r.gate.stage === 2);
  assert.match(g1[0].text, /approved by you at/); assert.ok(g1.some((r) => r.k === "gate-decision") && g1.some((r) => r.k === "gate-q") && g1.some((r) => r.k === "gate-stills"));
  assert.ok(!g1.some((r) => r.k === "gate-note" || r.k === "gate-btns"));
  assert.match(g2[0].text, /changes requested at .* - lift higher/); assert.ok(!g2.some((r) => r.k === "gate-btns"));
});
t("a pending gate opens by default, an approved one is folded to its header until opened", () => {
  const { view } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "approved"), 2: gate(2, "pending") }) });
  assert.ok(!rows.some((r) => r.gate && r.gate.stage === 1 && r.k !== "gate"), "approved gate folded");
  assert.ok(rows.some((r) => r.gate && r.gate.stage === 2 && r.k === "gate-btns"), "pending gate open");
  const hdr = rows.find((r) => r.k === "gate" && r.gate.stage === 1); assert.equal(hdr.hit.type, "gate-toggle"); assert.equal(hdr.hit.open, false);
});
t("stills: one slot per reference, laid out in a grid inside the item, those with no image loaded say so by name only", () => {
  const { view } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending") }) }), st = rows.find((r) => r.k === "gate-stills");
  assert.deepEqual(st.stills.map((s) => [s.name, s.ok]), [["a.png", true], ["b.png", true], ["c.png", true], ["d.png", false]]);
  assert.equal(st.h, gateStillsHeight(4, 528)); const rc = gateStillRects(4, 528);
  assert.ok(rc.every((r) => r.w === GATE_STILL.w && r.h === GATE_STILL.h) && rc[0].y === GATE_STILL.pad);
  assert.ok(rc[3].y > rc[0].y, "the fourth wraps to a second line"); assert.ok(rc.every((r) => 64 + r.x + r.w <= 560), "inside the window");
  assert.equal(gateStillsHeight(0, 528), 0);
});
t("scripts: the exact script path, size and full SHA-256 are in the item; the body shows only when opened", () => {
  const sc = { path: "p/authored/look.py", bytes: 321, sha256: "ab".repeat(32), text: "import bpy\nx = 1" };
  const { view } = chain(); const closed = rowsOf(view, { live: live({ 1: gate(1, "pending", { scripts: [sc] }) }) });
  assert.ok(closed.some((r) => r.k === "gate-script-head")); assert.ok(closed.some((r) => r.k === "gate-sha" && r.text === "SHA-256 " + "ab".repeat(32)));
  assert.ok(!closed.some((r) => r.k === "gate-script-line"));
  const open = rowsOf(view, { live: live({ 1: gate(1, "pending", { scripts: [sc] }) }), scriptOpen: () => true });
  assert.deepEqual(open.filter((r) => r.k === "gate-script-line").map((r) => r.text), ["import bpy", "x = 1"]);
});
t("a collapsed item with a waiting gate says so in its summary", () => {
  const { view } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending") }), expanded: () => false });
  assert.ok(rows.some((r) => r.k === "summary" && /1 gate waiting for your click - open this item/.test(r.text))); assert.ok(!rows.some((r) => /^gate/.test(r.k)));
});
t("a run the agent started with no prompt gets its own item at the top of the chain, so its gates still have a place", () => {
  const { view, cur } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending") }, "OTHER"), expanded: (id) => id === "(agent)" });
  assert.equal(rows[0].k, "head"); assert.equal(rows[0].entry, "(agent)"); assert.match(rows[0].text, /Agent run, no prompt/);
  assert.ok(rows.some((r) => r.k === "gate-btns" && r.entry === "(agent)")); assert.ok(!blockOf(rows, cur.id).some((r) => /^gate/.test(r.k)));
});
t("only the newest item with the active brief takes the gates; a stale gate (opened before the item) is not shown in it", () => {
  const { view, cur } = chain(); const rows = rowsOf(view, { live: live({ 1: gate(1, "pending", { openedAt: at(-5) }) }) });
  assert.ok(!blockOf(rows, cur.id).some((r) => r.k === "gate-btns"));
});
t("without live gates the item shows the recorded gate line as before", () => {
  const { s, view, cur } = chain(); viewStoreUpdateEntry(s, cur.id, { gates: [{ stage: 1, seq: 21, state: "approved", decision: "d", openedAt: at(10), decidedAt: at(20), note: null }] }, at(21));
  const rows = rowsOf(view); const g = rows.filter((r) => r.k === "gate"); assert.equal(g.length, 1); assert.match(g[0].text, /^Gate 21 \(stage 1 params\): approved by you at/); assert.equal(g[0].hit, null);
  assert.equal(rows.filter((r) => /^gate-/.test(r.k)).length, 0);
});
t("row heights are explicit for the tall rows, so the window scrolls them whole", () => {
  const { view } = chain(), rows = rowsOf(view, { live: live({ 1: gate(1, "pending") }) });
  for (const k of ["gate-stills", "gate-note", "gate-btns"]) assert.ok(rows.find((r) => r.k === k).h >= 40, k);
});
console.log(n + " passed");
