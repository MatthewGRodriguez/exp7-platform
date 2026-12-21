// node tests/exp7-composer/layer-prompts.test.mjs
// Layer prompts: the exp7-view-store/1 store, newest-first history, the full workflow record, persistence, and the
// runner's gate rule (never runs a gated stage on an approval it did not see opened for its own run).
import assert from "node:assert/strict";
import {
  VIEW_STORE_FORMAT, viewStoreEmpty, viewStoreParse, viewStoreSerialize, viewStoreMerge, viewStoreAddEntry, viewStoreUpdateEntry,
  viewStoreFind, viewStoreActive, viewStoreComplete, viewStoreSave, viewStoreLoad, briefTextFor, fmtCT, historyRows,
  runnerPlan, runnerPatch, gateFreshForEntry, RUN_TERMINAL
} from "./composer-lib.mjs";

let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const T0 = "2026-11-28T22:30:00.000Z"; // 4:30 PM CT
const at = (min, s = 0) => new Date(Date.parse(T0) + min * 60000 + s * 1000).toISOString();
const STAGE_NAMES = ["refs", "params", "solid", "render", "trace", "art", "states", "moho", "views", "overlay", "qa", "composer"];
const GATED = [false, true, true, true, true, true, true, true, true, true, true, true];
const stagesOf = (statuses) => STAGE_NAMES.map((name, i) => ({ n: i, id: name, name, gated: GATED[i], status: statuses[i] || "NOT RUN", detail: statuses[i] ? "ok " + name : "", ms: statuses[i] ? 100 + i : null }));
const ps = (briefId, statuses) => ({ spec: briefId ? { briefId, title: "Board v2" } : null, stages: stagesOf(statuses) });
const gate = (stage, state, openedAt, decidedAt, seq) => ({ stage, seq: seq || stage + 20, state, decision: "decision " + stage, openedAt, decidedAt: decidedAt || null, note: null });

t("store format, round trip, strict parse", () => {
  const s = viewStoreEmpty(T0); assert.equal(s.format, VIEW_STORE_FORMAT); assert.equal(VIEW_STORE_FORMAT, "exp7-view-store/1");
  viewStoreAddEntry(s, "budget_board", "Board", "make the add form calmer", T0);
  const back = viewStoreParse(viewStoreSerialize(s));
  assert.deepEqual(back.views.budget_board.entries.map((e) => e.prompt), ["make the add form calmer"]);
  assert.equal(viewStoreParse("{nope"), null); assert.equal(viewStoreParse(JSON.stringify({ format: "other/1", views: {} })), null);
  const odd = viewStoreParse(JSON.stringify({ format: VIEW_STORE_FORMAT, views: { a: null, b: { name: "B", entries: [null, { id: "x1", prompt: "p" }, { prompt: "no id" }] } } }));
  assert.deepEqual(Object.keys(odd.views), ["b"], "a bad view is left out alone");
  assert.deepEqual(odd.views.b.entries.map((e) => e.id), ["x1"], "a bad entry is left out alone, the rest carry on");
});

t("newest entry first, in the store and in the rows", () => {
  const s = viewStoreEmpty(T0);
  const a = viewStoreAddEntry(s, "budget", "Calendar", "first", at(0)), b = viewStoreAddEntry(s, "budget", "Calendar", "second", at(5)), c = viewStoreAddEntry(s, "budget", "Calendar", "third", at(9));
  assert.deepEqual(s.views.budget.entries.map((e) => e.prompt), ["third", "second", "first"]);
  assert.ok(c.seq > b.seq && b.seq > a.seq);
  const rows = historyRows(s.views.budget, { expanded: () => false }), heads = rows.filter((r) => r.k === "head");
  assert.deepEqual(heads.map((r) => r.text.slice(0, 2)), ["#3", "#2", "#1"]);
  assert.ok(rows.findIndex((r) => r.text === "third") < rows.findIndex((r) => r.text === "first"));
  assert.ok(/CT/.test(heads[0].text), "the time is labelled CT");
  assert.equal(fmtCT(T0), "Nov 28, 4:30 PM CT");
  // views keep their own chains
  viewStoreAddEntry(s, "budget_board", "Board", "other view", at(10));
  assert.equal(s.views.budget.entries.length, 3); assert.equal(s.views.budget_board.entries.length, 1);
});

t("brief text: new prompt first, older context newest first, within the page's 4000 character cap", () => {
  const s = viewStoreEmpty(T0);
  viewStoreAddEntry(s, "budget_board", "Board", "older prompt", at(0)); viewStoreAddEntry(s, "budget_board", "Board", "middle prompt", at(3));
  const e = viewStoreAddEntry(s, "budget_board", "Board", "newest prompt", at(6));
  const txt = briefTextFor(s.views.budget_board, e);
  assert.ok(txt.indexOf("newest prompt") < txt.indexOf("middle prompt") && txt.indexOf("middle prompt") < txt.indexOf("older prompt"));
  assert.ok(/budget_board/.test(txt) && /Board/.test(txt));
  const big = viewStoreAddEntry(s, "budget_board", "Board", "x".repeat(3000), at(7));
  assert.ok(briefTextFor(s.views.budget_board, big).length <= 4000);
});

t("an entry holds the full workflow record: brief, spec, stages 0-11, gates with times, result", () => {
  const s = viewStoreEmpty(T0);
  const e = viewStoreAddEntry(s, "budget_board", "Board", "calmer add form", at(0));
  viewStoreUpdateEntry(s, e.id, { brief: { id: "bAB12", text: briefTextFor(s.views.budget_board, e), time: at(0, 2) } }, at(0, 2));
  const gates = {}; for (let k = 1; k <= 11; k++) gates[k] = gate(k, "approved", at(k, 1), at(k, 20));
  const all = Array(12).fill("PASS"); all[7] = "SKIPPED";
  const plan = runnerPlan({ entry: s.views.budget_board.entries[0], pipeline: ps("bAB12", all), gates });
  assert.equal(plan.action, "done");
  viewStoreUpdateEntry(s, e.id, runnerPatch(s.views.budget_board.entries[0], plan, at(13)), at(13));
  viewStoreComplete(s, e.id, { dir: "pipeline/bAB12" }, at(13, 5));
  const rec = viewStoreFind(s, e.id).entry;
  assert.equal(rec.prompt, "calmer add form"); assert.equal(rec.brief.id, "bAB12"); assert.equal(rec.spec.briefId, "bAB12");
  assert.equal(rec.stages.length, 12); assert.deepEqual(rec.stages.map((x) => x.n), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.ok(rec.stages.every((x) => x.status && x.name && "detail" in x && x.ranAt));
  assert.equal(rec.stages[7].status, "SKIPPED");
  assert.equal(rec.gates.length, 11); assert.ok(rec.gates.every((g) => g.state === "approved" && g.openedAt && g.decidedAt));
  assert.equal(rec.status, "done"); assert.equal(rec.result.version, 1); assert.equal(s.views.budget_board.version, 1);
  const rows = historyRows(s.views.budget_board, { expanded: () => true });
  assert.equal(rows.filter((r) => r.k === "stage").length, 12, "every stage shows");
  assert.equal(rows.filter((r) => r.k === "gate").length, 11);
  assert.ok(rows.some((r) => r.k === "gate" && /approved by you at/.test(r.text) && /CT/.test(r.text)));
  const res = rows.find((r) => r.k === "result"); assert.ok(res && res.hit && res.hit.type === "result" && /v1/.test(res.text), "the link to the result view version");
  assert.ok(rows.some((r) => r.k === "brief") && rows.some((r) => r.k === "spec"));
});

t("the runner starts with the brief, then waits for the agent's spec, then runs stage 0 (no gate)", () => {
  const e = { id: "p1", createdAt: at(0), brief: null };
  assert.equal(runnerPlan({ entry: e, pipeline: null, gates: {} }).action, "make-brief");
  e.brief = { id: "bX" };
  assert.equal(runnerPlan({ entry: e, pipeline: ps(null, []), gates: {} }).action, "wait-spec");
  assert.equal(runnerPlan({ entry: e, pipeline: ps("bOLD", ["PASS"]), gates: {} }).action, "wait-spec", "another brief's spec is not ours");
  e.specDraft = { format: "exp7-pipeline/1" };
  assert.equal(runnerPlan({ entry: e, pipeline: ps(null, []), gates: {} }).action, "set-spec", "an agent-written draft is set through pipeline.set_spec");
  const p0 = runnerPlan({ entry: e, pipeline: ps("bX", []), gates: {} });
  assert.deepEqual([p0.action, p0.stage], ["run", 0]);
});

t("gates are never auto-approved: pending, stale, missing and changes-requested gates do not run the stage", () => {
  const e = { id: "p1", createdAt: at(10), brief: { id: "bX" } };
  const st = ["PASS"];
  const none = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: {} });
  assert.deepEqual([none.action, none.stage], ["wait-gate", 1]);
  const stale = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: { 1: gate(1, "approved", at(-60), at(-59)) } });
  assert.equal(stale.action, "wait-gate", "an approval from before this run is ignored"); assert.ok(/older approval is ignored/.test(stale.reason));
  assert.equal(gateFreshForEntry(gate(1, "approved", at(-60), at(-59)), e), false); assert.equal(gateFreshForEntry(gate(1, "approved", at(11), at(12)), e), true);
  const pend = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: { 1: gate(1, "pending", at(11)) } });
  assert.equal(pend.action, "wait-gate"); assert.deepEqual(pend.gateRecs.map((g) => g.state), ["pending"]);
  const chg = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: { 1: Object.assign(gate(1, "changes", at(11), at(12)), { note: "no" }) } });
  assert.equal(chg.action, "blocked"); assert.ok(/no/.test(chg.reason));
  const ok = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: { 1: gate(1, "approved", at(11), at(12)) } });
  assert.deepEqual([ok.action, ok.stage], ["run", 1]);
  // a later gate that is approved does not let an earlier gated stage skip its own gate
  const skip = runnerPlan({ entry: e, pipeline: ps("bX", st), gates: { 2: gate(2, "approved", at(11), at(12)) } });
  assert.deepEqual([skip.action, skip.stage], ["wait-gate", 1]);
});

t("a failed stage stops there and says so; a running stage waits; later stages are not started", () => {
  const e = { id: "p1", createdAt: at(0), brief: { id: "bX" } };
  const g = { 1: gate(1, "approved", at(1), at(2)), 2: gate(2, "approved", at(1), at(2)) };
  const f = runnerPlan({ entry: e, pipeline: ps("bX", ["PASS", "FAIL"]), gates: g });
  assert.deepEqual([f.action, f.stage], ["failed", 1]); assert.ok(/failed/.test(f.reason));
  const r = runnerPlan({ entry: e, pipeline: ps("bX", ["PASS", "RUNNING"]), gates: g });
  assert.deepEqual([r.action, r.stage], ["running", 1]);
  assert.equal(runnerPatch(e, f, at(3)).status, "failed");
  assert.ok(RUN_TERMINAL.indexOf("failed") >= 0 && RUN_TERMINAL.indexOf("running") < 0);
});

t("persistence: the store saves to storage and a fresh load gives the same chain; merge keeps the newest record", () => {
  const storage = mem(), KEY = "exp7.view-store/1:test";
  const s = viewStoreEmpty(T0);
  viewStoreAddEntry(s, "reqs", "Plan", "one", at(0)); const two = viewStoreAddEntry(s, "reqs", "Plan", "two", at(2));
  assert.deepEqual(viewStoreSave(storage, KEY, s), { ok: true });
  const fresh = viewStoreLoad(storage, KEY);
  assert.deepEqual(fresh.views.reqs.entries.map((e) => e.prompt), ["two", "one"]);
  assert.deepEqual(fresh, s);
  assert.equal(viewStoreLoad(mem(), KEY), null);
  const remote = viewStoreParse(viewStoreSerialize(s)); viewStoreUpdateEntry(remote, two.id, { status: "done", specDraft: { a: 1 } }, at(9));
  viewStoreAddEntry(remote, "reqs", "Plan", "three from the bridge", at(8));
  const m = viewStoreMerge(s, remote);
  assert.deepEqual(m.views.reqs.entries.map((e) => e.prompt), ["three from the bridge", "two", "one"]);
  assert.equal(viewStoreFind(m, two.id).entry.status, "done", "the entry updated last wins");
  assert.equal(viewStoreActive(viewStoreMerge(s, viewStoreEmpty())).entry.prompt, "one", "the oldest run still going is the active one");
  assert.equal(viewStoreSave({ setItem() { throw new Error("quota"); } }, "k", s).ok, false, "a storage failure is reported, not hidden");
});

console.log(n + " passed");
