# [USER-HW] acceptance for 1.8.185 (runtime upgrade follow-up)

Everything in this release that the box could only check headless ([MEAS] for the box, [MOCK] for GPU) needs Matthew's Mac. The
script only reads and times: it saves nothing to Budget, uses a scratch IndexedDB that it deletes, and never changes the E7C1 opt-in.

## 1. Safari and Chrome on the Mac (console)

Open the 1.8.185 lean (the launcher on the `upgrade/land-stack-on-main` branch, `main` once merged, or the testpage), open the JavaScript console
(Safari: Develop > Show JavaScript Console; Chrome: View > Developer > JavaScript Console), paste the whole of
[tools/user-hw-1.8.185.js](./tools/user-hw-1.8.185.js) and press Return. Wait for the JSON (one to two minutes; the GPU sweep is the
longest), then run `copy(JSON.stringify(window.__exp7UserHw))` and paste the result back.

## 2. Safari, Chrome and the Siri Shortcuts web view (probe page)

[tools/user-hw-1.8.185.html](./tools/user-hw-1.8.185.html) runs the same script on the lean it fetches (default: the branch's raw
file), and checks the viewer three times (as it is, then with GitHub's API answering 429 twice).

- Safari / Chrome: open the file, press **Run platform checks**, then **Run viewer 403/429 check**, then **Copy results**.
- Shortcuts (null origin, as the data: viewer): Get Contents of URL (the raw URL of `docs/tools/user-hw-1.8.185.html` on the branch) >
  Base64 Encode > Text `data:text/html;base64,` followed by the Base64 Encoded variable > Show Web Page (or Quick Look). Press the
  same buttons and copy the text (or screenshot it).

## What comes back and what it decides

| Check | Field | Decides |
|---|---|---|
| NewCost 2,000-item save, whole and kept | `saves` | the Step 1 gain on WebKit / Apple silicon |
| Tap to second frame | `tap` | the tap latency on the Mac (whatever is on screen) |
| 1,000 / 10,000 tier 1 against routed | `scores` | whether tier 2 (Workers) pays off in Safari; SMALL |
| bits xor / popcount, 2^12 to 2^20 words; Life 1024 x 1024 | `gpu_sweep` | **GPU_MIN** (`suggested_GPU_MIN`), now 16,384 from no Mac data |
| JFEngine route, host job | `jfengine`, `host_job` | JFEngine on JRender's Metal device; a `<suspends>` job on real Workers |
| E7C1 through IndexedDB | `codec` | whether opting in is worth it on the Mac (headless: E7C1 slower) |
| Worker, WebGPU, IndexedDB, localStorage at this origin | `origin` | null-origin WebKit behaviour (Shortcuts) |
| Viewer runs 1-3 | `viewer.runs` | 403/429: run 2 opens on the last tip or cached platform, run 3 makes 0 API calls (https/file:); null origin says it is limited |
