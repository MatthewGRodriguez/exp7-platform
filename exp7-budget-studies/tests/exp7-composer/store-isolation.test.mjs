// Tests never touch the live saved prompts (view store 'main') or the live bridge, and an entry can be removed on purpose without coming back.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as CL from "./composer-lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), tests = path.dirname(here);
const read = (p) => readFileSync(p, "utf8");

test("every test driver opens its page with its own ?pstore name, never main", () => {
  const files = [path.join(here, "proof.mjs"), path.join(tests, "exp7-matrix.mjs")]
    .concat(readdirSync(path.join(here, "gate-e2e")).filter((f) => /\.mjs$/.test(f)).map((f) => path.join(here, "gate-e2e", f)));
  let seen = 0;
  for (const f of files) {
    const src = read(f);
    const gotos = src.split("\n").filter((l) => /\.goto\(/.test(l));
    for (const l of gotos) { seen++; if (/goto\(URL0\)/.test(l)) { assert.match(src.split("\n").find((x) => /const URL0 =/.test(x)), /pstore=proof-/, "URL0 has a test pstore"); continue; } assert.match(l, /pstore=(gate-e2e|proof|matrix)-/, path.basename(f) + ": goto without a test pstore: " + l.trim().slice(0, 120)); assert.doesNotMatch(l, /pstore=main/); }
  }
  assert.ok(seen >= 5, "found the goto lines (" + seen + ")");
});

test("every test driver that talks to a bridge refuses the live port 8978", () => {
  const files = [path.join(tests, "exp7-matrix.mjs")].concat(["e2e-gates.mjs", "e2e-orphan.mjs", "runproof.mjs"].map((f) => path.join(here, "gate-e2e", f)));
  for (const f of files) assert.match(read(f), /String\(PORT\) === "8978"\) throw/, path.basename(f) + " has no live-port guard");
});

test("a proof or test load with no ?pstore gets a throwaway store name, not main", () => {
  const src = read(path.join(here, "composer-app.mjs"));
  const line = src.split("\n").find((l) => /const STORE_NAME =/.test(l));
  assert.ok(line, "STORE_NAME line");
  assert.match(line, /qget\('proof'\) === '1' \|\| qget\('resultToken'\)/);
  assert.match(line, /'proof-unnamed-'/);
  // evaluate the expression for the three cases
  const mk = (q) => { const qget = (k) => q[k]; const m = line.match(/const STORE_NAME = (.*);$/); return new Function("qget", "return " + m[1] + ";")(qget); };
  assert.equal(mk({}), "main");
  assert.equal(mk({ pstore: "Gate E2E 1" }), "gate-e2e-1");
  assert.match(mk({ proof: "1" }), /^proof-unnamed-/);
  assert.match(mk({ resultToken: "t" }), /^proof-unnamed-/);
  assert.notEqual(mk({ proof: "1" }), mk({ proof: "1" }), "two unnamed proof loads do not share a store");
});

const entry = (id, status, prompt) => ({ id, seq: 1, prompt, createdAt: "2026-11-29T01:00:00.000Z", updatedAt: "2026-11-29T01:00:00.000Z", status });
const mkStore = () => { const s = CL.viewStoreEmpty("2026-11-29T01:00:00.000Z"); s.views.budget = { id: "budget", name: "Calendar", version: 0, entries: [entry("p1", "failed", "iron"), entry("p2", "cancelled", "Make an iron (made-up gate test)"), entry("p3", "briefed", "A 2d House")] }; return s; };

test("removing a cancelled entry tombstones it and an older copy cannot bring it back", () => {
  const live = mkStore(), older = mkStore();
  const r = CL.viewStoreRemoveEntry(live, "budget", "p2", "2026-11-29T09:00:00.000Z", "Make an iron (made-up gate test)");
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(live.views.budget.entries.map((e) => e.id).sort(), ["p1", "p3"]);
  assert.ok(!live.views.budget.entries.some((e) => e.id === "p2"));
  assert.equal(live.removed.p2, "2026-11-29T09:00:00.000Z");
  for (const [a, b] of [[older, live], [live, older]]) {
    const m = CL.viewStoreMerge(a, b);
    assert.ok(!m.views.budget.entries.some((e) => e.id === "p2"), "tombstone wins in both merge orders");
    assert.ok(m.views.budget.entries.some((e) => e.id === "p1") && m.views.budget.entries.some((e) => e.id === "p3"), "the other entries are kept");
    assert.equal(m.removed.p2, "2026-11-29T09:00:00.000Z");
  }
  const back = CL.viewStoreParse(CL.viewStoreSerialize(live));
  assert.equal(back.removed.p2, "2026-11-29T09:00:00.000Z", "the tombstone survives a save and load");
});

test("removal refuses a running, briefed or done entry, a wrong prompt text and a missing entry", () => {
  const s = mkStore(); const before = JSON.stringify(s);
  assert.equal(CL.viewStoreRemoveEntry(s, "budget", "p3", "x", "A 2d House").ok, false);
  assert.equal(CL.viewStoreRemoveEntry(s, "budget", "p2", "x", "something else").ok, false);
  assert.equal(CL.viewStoreRemoveEntry(s, "budget", "nope", "x").ok, false);
  assert.equal(CL.viewStoreRemoveEntry(s, "nope", "p2", "x").ok, false);
  for (const st of ["running", "briefed", "done", "waiting"]) { const t = mkStore(); t.views.budget.entries[1].status = st; assert.equal(CL.viewStoreRemoveEntry(t, "budget", "p2", "x").ok, false, st); }
  assert.equal(JSON.stringify(s), before, "a refused removal changes nothing");
});

test("the composer applies purge.json once per mount, only through the guarded remove", () => {
  const src = read(path.join(here, "composer-app.mjs"));
  assert.match(src, /exp7-view-purge\/1/);
  assert.match(src, /CL\.viewStoreRemoveEntry\(prompts\.store/);
  assert.match(src, /let purgeDone = false/);
});

test("test bridges run with an isolated HOME (gates, saved prompts and token live under it), and the drivers refuse the real one", () => {
  const sb = read(path.join(here, "gate-e2e", "startbridge.sh")), run = read(path.join(here, "gate-e2e", "run.sh"));
  assert.match(sb, /export HOME="\$TEST_HOME"/); assert.match(sb, /exp7-test-home/); assert.match(sb, /--port 18979/); assert.doesNotMatch(sb, /8978/);
  assert.match(run, /HOME="\$REAL_HOME\/Downloads\/exp7-test-home"/);
  for (const f of [path.join(tests, "exp7-matrix.mjs"), path.join(here, "gate-e2e", "e2e-gates.mjs"), path.join(here, "gate-e2e", "e2e-orphan.mjs"), path.join(here, "gate-e2e", "runproof.mjs")]) assert.match(read(f), /exp7-test-home\/\.test\(/, path.basename(f));
  // the bridge derives both the gates copy and the saved prompts from os.homedir()
  const page = read(path.join(tests, "exp7-workflow.html"));
  assert.match(page, /function persistRoot\(\) \{ return path\.join\(os\.homedir\(\), "Downloads", "exp7-workflow-sandbox", "persist"\); \}/);
});

test("the pack ships purge.json with a valid list (an empty list unless something is being removed)", () => {
  const j = JSON.parse(read(path.join(here, "purge.json")));
  assert.equal(j.format, "exp7-view-purge/1"); assert.ok(Array.isArray(j.items));
  for (const it of j.items) { assert.equal(typeof it.view, "string"); assert.equal(typeof it.entry, "string"); assert.equal(typeof it.prompt, "string", "every item names the exact prompt text"); }
});
