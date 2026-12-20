# [USER-HW] acceptance for 1.8.186 (E7C2 is the stored form; runtime upgrade follow-up)

Everything in this release that the box could only check headless ([MEAS] for the box, [MOCK] for GPU) needs Matthew's Mac. Matthew,
2026-12-13: "let's not make the compact optional", then "Maybe we continue to improve the binary so it's actually better than the json".
Since 1.8.186 Budget's IndexedDB records (`atlasState`, `state`) and bsSeal's plaintext (`atlas.sealed`) are always written as E7C2;
there is no flag and no way back to the old form. Records stored before are still read (E7C2 or E7C1 by their magic, else as stored)
and become E7C2 only when Budget next saves them. The script only reads and times: it saves nothing to Budget, uses a scratch
IndexedDB that it deletes, and changes nothing Budget stored.

## 0. The E7C2 default on the Mac (do this first; it is the new part)

1. **Existing data still opens.** Open Budget in Safari (and in the Shortcuts web view) on the Mac that already has data saved by 1.8.185
   or earlier. Everything must be there (same items, boards, plan, proposals). Nothing is rewritten by opening it.
2. **The next normal save writes E7C2.** Make one ordinary change (add a made-up cost, then delete it). Reload: the data is the same.
   In Safari's Web Inspector > Storage > IndexedDB > the Budget database > kv, `atlasState` and `state` are now a Uint8Array that
   begins 45 37 43 32 ("E7C2"), not an object. (Chrome: DevTools > Application > IndexedDB.)
3. **Nothing fails loudly on a normal save.** In the console `Exp7Fail.records()` has no `codec:exp7-store/*` entry after steps 1 and 2.
4. **Sealed copy.** If Budget sync is set up, push a saved copy and open it again (restore on this Mac, or on the other device): it
   must open whole. A copy sealed before this release must still open.
5. **How it feels.** On the box (headless Chrome) a 2,000-item save takes about 1.9 ms with E7C2 against 1.6 to 2.1 ms for the old
   form, and a load about 1 ms against 2 ms (see [runtime-upgrade.md](./runtime-upgrade.md)). Safari may differ: the `codec` field
   below measures it. Say if a Budget save or open feels slower on the Mac.

## 1. Safari and Chrome on the Mac (console)

Open the 1.8.186 lean (the launcher on the `upgrade/e7c1-default` branch, `main` once merged, or the testpage), open the JavaScript
console (Safari: Develop > Show JavaScript Console; Chrome: View > Developer > JavaScript Console), paste the whole of
[tools/user-hw-1.8.186.js](./tools/user-hw-1.8.186.js) and press Return. Wait for the JSON (one to two minutes; the GPU sweep is the
longest), then run `copy(JSON.stringify(window.__exp7UserHw))` and paste the result back.

## 2. Safari, Chrome and the Siri Shortcuts web view (probe page)

[tools/user-hw-1.8.186.html](./tools/user-hw-1.8.186.html) runs the same script on the lean it fetches (default: `main`), and checks the
viewer three times (as it is, then with GitHub's API answering 429 twice).

- Safari / Chrome: open the file, press **Run platform checks**, then **Run viewer 403/429 check**, then **Copy results**.
- Shortcuts (null origin, as the data: viewer): Get Contents of URL (the raw URL of `docs/tools/user-hw-1.8.186.html`) >
  Base64 Encode > Text `data:text/html;base64,` followed by the Base64 Encoded variable > Show Web Page (or Quick Look). Press the
  same buttons and copy the text (or screenshot it). The null origin has no IndexedDB, so the codec step says it is refused there.

## What comes back and what it decides

| Check | Field | Decides |
|---|---|---|
| NewCost 2,000-item save, whole and kept | `saves` | the Step 1 gain on WebKit / Apple silicon |
| Tap to second frame | `tap` | the tap latency on the Mac (whatever is on screen) |
| 1,000 / 10,000 tier 1 against routed | `scores` | whether tier 2 (Workers) pays off in Safari; SMALL |
| bits xor / popcount, 2^12 to 2^20 words; Life 1024 x 1024 | `gpu_sweep` | **GPU_MIN** (`suggested_GPU_MIN`), now 16,384 from no Mac data |
| JFEngine route, host job | `jfengine`, `host_job` | JFEngine on JRender's Metal device; a `<suspends>` job on real Workers |
| E7C2 through IndexedDB: write, load, bytes, sealed restore | `codec` | what the E7C2 default costs on the Mac and in Shortcuts (`has_opt_in` false, `writes_e7c2` and `magic_e7c2` true; `write_structured_ms` against `write_e7c2_ms`, `load_structured_ms` against `load_e7c2_ms`, `e7c2_bytes` against `json_bytes`, `sealed_restore_e7c2_ms` against `sealed_restore_json_ms`; `e7c1_still_reads` true) |
| Worker, WebGPU, IndexedDB, localStorage at this origin | `origin` | null-origin WebKit behaviour (Shortcuts) |
| Viewer runs 1-3 | `viewer.runs` | 403/429: run 2 opens on the last tip or cached platform, run 3 makes 0 API calls (https/file:); null origin says it is limited |
