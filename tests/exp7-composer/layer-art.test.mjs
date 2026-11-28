// node tests/exp7-composer/layer-art.test.mjs
// Layer art: a finished run's stage 8 output (real views.json stores from earlier pipeline runs, in fixtures-art/) becomes the layer's
// view. The page renderer numbers its fonts 0 and 1, the composer's JRViews core 2 and 3, so the draw lists are remapped by font
// name on import. Versions are kept per view so an older one can be shown again.
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  VIEW_STORE_FORMAT, ART_FORMAT, DL_MAGIC, b64ToBytes, bytesToB64, dlWalk, dlFontsUsed, dlTexts, remapDLFonts, artFontMap, artDLs, artOverlayShift,
  artFromPageStore, artParse, artRef, artKeyOf, artSave, artLoad, artHash,
  viewStoreEmpty, viewStoreParse, viewStoreSerialize, viewStoreMerge, viewStoreAddEntry, viewStoreComplete, viewStoreRecordVersion, viewStoreMarkDrawn,
  viewStoreMarkNotDrawn, viewStoreSelectVersion, viewCurrentN, historyRows
} from "./composer-lib.mjs";

let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const load = (f) => JSON.parse(fs.readFileSync(new URL("./fixtures-art/" + f, import.meta.url), "utf8"));
const FIX = { d20: load("d20-views.json"), box: load("object-box-views.json"), parts: load("object-parts-views.json") };
const COMPOSER_IDS = { "jr-font-ss3": 2, "jr-font-ss3-semibold": 3 };       // what JRViews.core() gives the composer's fonts
const fontIdOf = (name) => COMPOSER_IDS[name];
const T0 = "2026-11-28T22:50:00.000Z";

/* a hand-made draw list: header, then ops (code << 24 | n words) */
const words = (ops) => { const w = [DL_MAGIC, 1]; ops.forEach(([code, payload]) => { w.push(((code << 24) | payload.length) >>> 0); payload.forEach((v) => w.push(v >>> 0)); }); return new Uint8Array(new Uint32Array(w).buffer); };
const f32 = (x) => new Uint32Array(new Float32Array([x]).buffer)[0];
const textOp = (font, s) => [5, [f32(1), f32(2), f32(17), 0xff112233, font, f32(0), 0, 0, [...s].length, ...[...s].map((c) => c.codePointAt(0))]];
const richOp = (fonts) => { const p = [f32(0), f32(0), f32(100), 0, 0, f32(0), 0, fonts.length]; fonts.forEach((f, i) => p.push(f, f32(12), 0xff000000, 0, 0, f32(0), f32(0), 0, 2, 65 + i, 66 + i)); return [9, p]; };

t("the page store's fonts are 0 and 1, the composer's 2 and 3: remap by name changes exactly the font words", () => {
  Object.keys(FIX).forEach((k) => {
    const art = artFromPageStore(FIX[k], { briefId: FIX[k].briefId });
    assert.deepEqual(art.fonts.map((f) => [f.id, f.fontId]), [["jr-font-ss3", 0], ["jr-font-ss3-semibold", 1]]);
    const map = artFontMap(art, fontIdOf); assert.deepEqual(map, { 0: 2, 1: 3 });
    const before = b64ToBytes(art.card.dl), after = artDLs(art, map).card;
    assert.deepEqual(dlFontsUsed(before), [0, 1]); assert.deepEqual(dlFontsUsed(after), [2, 3]);
    assert.equal(before.length, after.length);
    const a = new Uint32Array(before.buffer.slice(before.byteOffset, before.byteOffset + before.length)), b = new Uint32Array(after.buffer.slice(after.byteOffset, after.byteOffset + after.length));
    let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    const texts = dlTexts(before); assert.ok(texts.length >= 3, k + " card has its title, button and result text");
    assert.equal(diff, texts.length, k + ": only the font word of each text op changed (" + diff + " words)");
    const T0s = dlTexts(before), T1s = dlTexts(after);
    T0s.forEach((x, i) => { assert.equal(x.text, T1s[i].text); assert.equal(x.size, T1s[i].size); assert.equal(x.color, T1s[i].color); assert.equal(T1s[i].font, map[x.font]); });
  });
});

t("fonts keep their roles: the semibold title and button stay semibold, the regular result stays regular", () => {
  const art = artFromPageStore(FIX.d20, { briefId: FIX.d20.briefId }), card = artDLs(art, artFontMap(art, fontIdOf)).card;
  const by = {}; dlTexts(card).forEach((x) => { by[x.text] = x.font; });
  assert.equal(by["Roll a d20"], 3); assert.equal(by["Roll"], 3); assert.equal(by["Press Roll to roll"], 2);
  assert.deepEqual(dlFontsUsed(artDLs(art, artFontMap(art, fontIdOf)).over), [3], "the die numerals are semibold");
  assert.equal(dlTexts(artDLs(art, artFontMap(art, fontIdOf)).over).length, 101);
});

t("the draw list walker is strict: bad magic, cut off, unknown op, unmapped font, a rich text run that does not add up", () => {
  const good = words([[1, [1, 0]], textOp(0, "Hi"), textOp(1, "Yo")]);
  assert.deepEqual(remapDLFonts(good, { 0: 5, 1: 6 }).length, good.length);
  assert.deepEqual(dlFontsUsed(remapDLFonts(good, { 0: 5, 1: 6 })), [5, 6]);
  assert.throws(() => remapDLFonts(good, { 0: 5 }), /font id 1 has no entry/);
  const badMagic = good.slice(); badMagic[0] = 0; assert.throws(() => dlFontsUsed(badMagic), /bad magic/);
  assert.throws(() => dlFontsUsed(good.slice(0, good.length - 8)), /runs past the end|not a whole/);
  assert.throws(() => dlFontsUsed(good.slice(0, 7)), /whole number of words/);
  assert.throws(() => dlFontsUsed(words([[0x30, [1]]])), /unknown op 0x30/);
  assert.deepEqual(dlFontsUsed(words([richOp([0, 1, 0])])), [0, 1]);
  assert.deepEqual(dlFontsUsed(remapDLFonts(words([richOp([0, 1, 0])]), { 0: 8, 1: 9 })), [8, 9]);
  const badRich = words([richOp([0, 1])]); const u = new Uint32Array(badRich.buffer.slice(0)); u[2 + 1 + 7] = 5; // claims 5 runs
  assert.throws(() => dlFontsUsed(new Uint8Array(u.buffer)), /rich text/);
});

t("importing the page's store is strict: wrong brief, one view, no fonts, a font the table does not list, a bad draw list", () => {
  const ok = () => JSON.parse(JSON.stringify(FIX.d20));
  assert.equal(artFromPageStore(ok(), { briefId: ok().briefId }).format, ART_FORMAT);
  assert.throws(() => artFromPageStore(ok(), { briefId: "other" }), /built for brief/);
  assert.throws(() => artFromPageStore(null), /there is none/);
  const one = ok(); one.views.length = 1; assert.throws(() => artFromPageStore(one), /two views/);
  const nof = ok(); nof.resources.fonts = []; assert.throws(() => artFromPageStore(nof), /no font table/);
  const miss = ok(); miss.resources.fonts = [miss.resources.fonts[0]]; assert.throws(() => artFromPageStore(miss), /uses font id 1/);
  const cut = ok(); cut.views[0].dl = cut.views[0].dl.slice(0, 40); assert.throws(() => artFromPageStore(cut), /draw list/);
  const fmt = ok(); fmt.format = "nope/1"; assert.throws(() => artFromPageStore(fmt), /format/);
  const nogroup = ok(); delete nogroup.views[1].group; assert.throws(() => artFromPageStore(nogroup), /group id/);
});

t("the art record round trips, is content-addressed and refuses a tampered copy", () => {
  const a = artFromPageStore(FIX.box, { briefId: FIX.box.briefId, now: T0 });
  assert.match(a.hash, /^[a-f0-9]{16}$/); assert.equal(a.id, a.hash);
  assert.equal(artFromPageStore(FIX.box, { briefId: FIX.box.briefId }).hash, a.hash, "same content, same hash");
  assert.notEqual(artFromPageStore(FIX.d20, { briefId: FIX.d20.briefId }).hash, a.hash);
  const back = artParse(JSON.stringify(a)); assert.equal(back.hash, a.hash);
  const bad = JSON.parse(JSON.stringify(a)); bad.card.dl = bad.card.dl.slice(0, -8) + "AAAAAAAA"; assert.equal(artParse(bad), null, "a changed draw list no longer matches its hash");
  assert.equal(artParse("{"), null); assert.equal(artParse({ format: "x" }), null);
  assert.equal(artHash(a), a.hash);
  const st = mem(), key = artKeyOf("main", a.hash); assert.equal(key, "exp7.view-art/1:main:" + a.hash);
  assert.ok(artSave(st, key, a).ok); assert.equal(artLoad(st, key).hash, a.hash); assert.equal(artLoad(st, "exp7.view-art/1:main:nothere"), null);
  assert.equal(artSave({ setItem() { throw new Error("quota"); } }, key, a).ok, false, "a full storage is reported");
  assert.equal(artOverlayShift(a), 60, "the art group sits at card width minus art width, as stage 9's overlay does");
  assert.equal(artRef(a, 123).bytes, 123);
});

t("the layer prompt store and the page's view store share a format name but never read as each other", () => {
  assert.equal(VIEW_STORE_FORMAT, "exp7-view-store/1");
  assert.equal(viewStoreParse(JSON.stringify(FIX.d20)), null, "the page's store has views as an array: not a prompt store");
});

const finished = (s, viewId, name, prompt, at, art) => {
  const e = viewStoreAddEntry(s, viewId, name, prompt, at); viewStoreComplete(s, e.id, { replaced: false, note: "x" }, at);
  const rec = viewStoreRecordVersion(s, e.id, { art: art ? artRef(art, 1000) : null, error: art ? null : "no art" }, at); return { e, rec };
};
t("a version is recorded not drawn, becomes drawn only when the composer says so, and an older one can be selected or reverted", () => {
  const s = viewStoreEmpty(T0), a1 = artFromPageStore(FIX.d20, { briefId: FIX.d20.briefId }), a2 = artFromPageStore(FIX.box, { briefId: FIX.box.briefId });
  const r1 = finished(s, "budget_board", "Board", "first look", "2026-11-28T22:51:00.000Z", a1);
  assert.equal(r1.rec.n, 1); assert.equal(r1.rec.replaced, false); assert.equal(r1.e.result.replaced, false, "recording a version does not mean it is drawn");
  assert.equal(viewCurrentN(s.views.budget_board), 0, "the original is still what the layer shows");
  viewStoreMarkDrawn(s, r1.e.id, { ink: { w: 360, h: 240 } }, "2026-11-28T22:52:00.000Z");
  assert.equal(r1.rec.replaced, true); assert.equal(r1.e.result.replaced, true); assert.equal(viewCurrentN(s.views.budget_board), 1); assert.match(r1.e.result.note, /Board layer now shows/);
  const r2 = finished(s, "budget_board", "Board", "second look", "2026-11-28T22:53:00.000Z", a2);
  viewStoreMarkDrawn(s, r2.e.id, { ink: { w: 420, h: 320 } }, "2026-11-28T22:54:00.000Z");
  assert.deepEqual(s.views.budget_board.versions.map((v) => v.n), [1, 2], "each version is kept");
  assert.equal(viewCurrentN(s.views.budget_board), 2);
  assert.equal(viewStoreSelectVersion(s, "budget_board", 1, "2026-11-28T22:55:00.000Z").art.hash, a1.hash);
  assert.equal(viewCurrentN(s.views.budget_board), 1, "an older version is shown again");
  assert.equal(viewStoreSelectVersion(s, "budget_board", 0, "2026-11-28T22:56:00.000Z").kind, "original"); assert.equal(viewCurrentN(s.views.budget_board), 0, "revert to the original");
  assert.equal(viewStoreSelectVersion(s, "budget_board", 9, "2026-11-28T22:57:00.000Z"), null, "a version that does not exist cannot be selected");
  const r3 = finished(s, "budget_board", "Board", "third, no art", "2026-11-28T22:58:00.000Z", null);
  assert.equal(r3.rec.kind, "record"); assert.equal(viewStoreSelectVersion(s, "budget_board", 3, "2026-11-28T22:59:00.000Z"), null, "a version with no art cannot be selected");
  viewStoreMarkNotDrawn(s, r2.e.id, "the layer drew nothing", "2026-11-28T23:00:00.000Z");
  assert.equal(r2.e.result.replaced, false); assert.match(r2.e.result.note, /^Not drawn on the layer: the layer drew nothing/);
});

t("versions and which one is showing survive a save, a load and a merge with the bridge's copy (the newer choice wins)", () => {
  const s = viewStoreEmpty(T0), a1 = artFromPageStore(FIX.d20, { briefId: FIX.d20.briefId }), a2 = artFromPageStore(FIX.box, { briefId: FIX.box.briefId });
  const r1 = finished(s, "reqs", "Plan", "p1", "2026-11-28T22:51:00.000Z", a1); viewStoreMarkDrawn(s, r1.e.id, {}, "2026-11-28T22:52:00.000Z");
  const local = viewStoreParse(viewStoreSerialize(s)); assert.equal(viewCurrentN(local.views.reqs), 1); assert.equal(local.views.reqs.versions[0].art.hash, a1.hash);
  const remote = viewStoreParse(viewStoreSerialize(s)); const r2 = finished(remote, "reqs", "Plan", "p2", "2026-11-28T22:53:00.000Z", a2); viewStoreMarkDrawn(remote, r2.e.id, {}, "2026-11-28T22:54:00.000Z");
  const m = viewStoreMerge(local, remote); assert.deepEqual(m.views.reqs.versions.map((v) => v.n), [1, 2]); assert.equal(viewCurrentN(m.views.reqs), 2);
  viewStoreSelectVersion(local, "reqs", 0, "2026-11-28T22:59:00.000Z");
  assert.equal(viewCurrentN(viewStoreMerge(local, remote).views.reqs), 0, "his later revert wins over the bridge's older choice");
});

t("the history shows what is drawn: head text, a version row that is a link, the original at the end", () => {
  const s = viewStoreEmpty(T0), a1 = artFromPageStore(FIX.d20, { briefId: FIX.d20.briefId }), a2 = artFromPageStore(FIX.box, { briefId: FIX.box.briefId });
  const r1 = finished(s, "budget_board", "Board", "first", "2026-11-28T22:51:00.000Z", a1); viewStoreMarkDrawn(s, r1.e.id, {}, "2026-11-28T22:52:00.000Z");
  const r2 = finished(s, "budget_board", "Board", "second", "2026-11-28T22:53:00.000Z", a2); viewStoreMarkNotDrawn(s, r2.e.id, "the layer drew nothing", "2026-11-28T22:54:00.000Z");
  const rows = historyRows(s.views.budget_board, { expanded: () => true });
  const heads = rows.filter((r) => r.k === "head").map((r) => r.text);
  assert.match(heads[0], /v2 not drawn/); assert.match(heads[1], /view v1/);
  const vr = rows.filter((r) => r.k === "version");
  assert.equal(vr.length, 3, "two entries and the original");
  assert.equal(vr[0].hit.n, 2); assert.match(vr[0].text, /Try drawing v2/);
  assert.equal(vr[1].hit, null); assert.match(vr[1].text, /Showing now on the layer \(v1\)/);
  assert.deepEqual(vr[2].hit, { type: "use", entry: null, n: 0 }); assert.match(vr[2].text, /Revert to the original view/);
  assert.ok(rows.lastIndexOf(vr[2]) > rows.indexOf(vr[0]), "the original comes after the chain");
  viewStoreSelectVersion(s, "budget_board", 0, "2026-11-28T22:55:00.000Z");
  const vr0 = historyRows(s.views.budget_board, { expanded: () => true }).filter((r) => r.k === "version");
  assert.match(vr0[2].text, /Original view \(v0\): showing now/); assert.equal(vr0[2].hit, null); assert.match(vr0[1].text, /Show v1 on the layer again/);
});

console.log(n + " passed");
