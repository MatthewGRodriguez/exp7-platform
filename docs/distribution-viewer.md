# Public Exp7 Viewer

**Status:** shipped in platform **1.8.173**; fixed in **1.8.174** (null-origin start, content-only screen) with [`launcher/exp7-viewer.html`](../launcher/exp7-viewer.html).  
Evidence classes: [EVIDENCE.md](./EVIDENCE.md).

## Intent [REQ]

A **Viewer** for sharing Exp7 content without a GitHub account or token:

1. **No account.** Unlike the launchers in [`launcher/`](../launcher/) (which paste a fine-grained key for a personal data repo), the viewer fetches content from a **public** GitHub repository with unauthenticated HTTPS only.
2. **Identifier only.** The viewer HTML is a template you copy into a public place (including your own public repo, or open in Safari / a Siri Shortcuts WKWebView). It carries the content **identifier**, never the payload.
3. **Live updates.** Each open fetches the latest tip of the content repo (commit-pinned raw URLs + `cache: "no-store"`). Changing a color in a JRender view / floor-plan layer on the atlas repo shows on the next open of the **same** viewer file — no re-download of the HTML.
4. **Real pipeline.** Drawing goes through the shipped platform: `Exp7Composer` + `JRViews` + JRender (same path as a person's view app), not a second renderer.

## Identifier format [REQ]

`window.__exp7Viewer` / the `CONTENT` object in the viewer file:

| Field | Required | Meaning |
|-------|----------|---------|
| `format` | yes | Always `exp7-viewer/1` |
| `owner` | yes | Public atlas repo owner (GitHub login) |
| `repo` | yes | Public atlas repo name (e.g. `exp7-app-data`) |
| `kind` | yes | `view` \| `pack` \| `scene` |
| `id` | usually | Content id (`views/{id}.json` or `packs/{id}.json`) |
| `ref` | no | Branch, tag, or commit (default `main`) |
| `path` | no | Relative path override inside the atlas repo |
| `name` | no | What the Opening screen calls it, 1 to 60 characters (1.8.222); without it the id, then the view's own name |

Path resolution:

| `kind` | Default path | Notes |
|--------|--------------|-------|
| `view` | `views/{id}.json` | Atlas composer view (`exp7-view/3`…`/5`) + `art/{sha256}.json` packs |
| `pack` | `packs/{id}.json` | Single `exp7-art-pack/1` drawn as one full-bleed Layer |
| `scene` | **requires `path`** | A view JSON or an art-pack JSON at that path (standalone floor plan / custom scene) |

Example (Matthew's Atlas, the existing `view1` floor-plan-style view):

```js
const CONTENT = Object.freeze({
  format: "exp7-viewer/1",
  owner: "MatthewGRodriguez",
  repo: "exp7-app-data",
  kind: "view",
  id: "view1",
  ref: "main"
});
```

## The viewer's screens (1.8.222)

The layout `viewer`, made in the composer: page 1 is Opening, with what went wrong; page 2 is the ground under what was shared. Its file,
`launcher/screens/viewer.exp7-app.json`, and the platform's own code that runs a layout are packed into `launcher/exp7-viewer.html` by
`exp7-jrender/tools/pack_launcher.py` (the `viewer` tests compare them). The viewer file still holds no content and no platform.

- **One screen over two programs.** The viewer file shows Opening while it gets the platform, then hands the layout over in
  `window.__exp7Viewer.screens`, with the ground as the page's background, so nothing flashes. The platform shows Opening again till what was
  shared is drawn whole, then page 2 with the drawing over it, on a sheet as white as before: its art was made for white.
- **Shared data:** `viewer.name`, `viewer.by` (the repo's owner) and `viewer.problem` (one plain sentence, or absent) are told to the boxes;
  `viewer.again` counts up when Try again is pressed (the viewer file asks again; the platform reloads the page); `viewer.ground` is the ground.
- **The last version that worked** opens by itself whenever the new one can't be had (it was checked when it was kept). Until 1.8.222 that
  was so only without a connection or at GitHub's limit; otherwise there was a button.
- **A viewer file saved before 1.8.222** brings no screens and is shown exactly as before, on white. Replace it to get the screens.
- The look is that layout's alone, not a theme. The boxes are the viewer file's own code, written in and not sealed, as the launcher's are and
  for the same reason (the Shortcuts app). No zoom buttons: `zoom` stays off unless `CONTENT` turns it on.

## The platform's release: `main` (1.8.241)

Matthew, 2026-12-31, "rename the branch from ue6-main to main"; the repo is no longer a fork of Unreal Engine. From 1.8.241
`PLATFORM.ref` is `main`. `CONTENT.ref` is unchanged, so what was shared before opens as it did. A viewer file saved before
1.8.241 keeps reading `ue6-main` until it is replaced by the new one, with its own `CONTENT` copied over. That branch was deleted
on 2027-01-01 (UTC), so such a file opens only the version it kept, where the browser keeps one (the Shortcuts app may not).

## The platform's release: `ue6-main` (1.8.199 to 1.8.240; until 2026-12-31)

The viewer reads the platform the way the launchers do: the tip of `PLATFORM.ref`, then `exp7-platform/release.json` and
the lean at that commit, SHA-256 checked. exp7-platform is now a fork of Unreal Engine whose default branch is `ue6-main`
and has no `main`, and 1.8.198 moved the three launchers but missed this file, so a viewer opened from it said the platform
was unavailable. From 1.8.199 `PLATFORM.ref` is `ue6-main`. `CONTENT.ref` is unchanged: it is the atlas repo's own branch
(`main` when none is given), since an atlas repo such as `exp7-app-data` still has `main`. A viewer file saved before 1.8.199
keeps reading the platform's `main` until it is replaced by the new one.

## Atlas repo layout (public) [REQ]

Aligned with the platform's atlas paths (1.8.136+):

```
exp7-app-data/                 # public GitHub repo
  views/
    view1.json                 # exp7-view/3..5 — layers, boxes, art sha256 refs
  art/
    <sha256>.json              # exp7-art-pack/1 Layer / layer.art pieces
    <sha256>.svg|.png|.webp    # other stage outputs (viewer draws the .json pack)
  packs/
    app1.json                  # instance art packs (kind: pack)
  screens/  apps/  groups/     # used by the full platform; not required for a view viewer
```

**Publish a view for sharing**

1. Have `views/ID.json` and `art/<sha>.json` in the public atlas repo. The platform's composer wrote them until 1.8.222; since 1.8.223 nothing on the platform does (write those files by hand in the same shape).
2. Copy [`launcher/exp7-viewer.html`](../launcher/exp7-viewer.html), set `CONTENT` to that owner/repo/kind/id.
3. Host or open the HTML (`https://`, `file://`, or Shortcuts WKWebView / null origin).
4. To change a color: update the layer art pack on the atlas repo (new `art/<sha>.json` + update the sha in `views/ID.json`). Reopen or reload the same viewer HTML.

## Fetch / CORS / cache [MEAS]

| Concern | Approach |
|---------|----------|
| Auth | None. No `Authorization` header. |
| CORS / null origin | Simple `GET` to `api.github.com` (tip commit, no custom `Accept`) and `raw.githubusercontent.com` (`Access-Control-Allow-Origin: *`). Avoids custom Accept preflights that break some WKWebView null-origin paths. |
| Cache bust | Resolve tip SHA, then `raw.githubusercontent.com/{owner}/{repo}/{sha}/{path}` with `cache: "no-store"`. Art blobs are content-addressed by sha256. |
| Platform integrity | Same as launchers: read `release.json`, SHA-256 verify the lean HTML (crypto.subtle, or a pure-JS SHA-256 where it is missing). The checked bytes are opened from memory; the IndexedDB copy is optional (it throws `SecurityError` on null-origin pages) and only reopens a platform offline. Content is **not** cached as the source of truth — each open re-reads the atlas tip. |

Spot-check (2026-12-12) [MEAS]:

- `GET https://raw.githubusercontent.com/MatthewGRodriguez/exp7-app-data/main/views/view1.json` → 200, `Access-Control-Allow-Origin: *`
- `OPTIONS` on `api.github.com` commits with `Origin: null` → 204, `Access-Control-Allow-Origin: *`
- Tip-commit pin: `raw.githubusercontent.com/.../{sha}/views/view1.json` returns the same body; art pack `art/<sha256>.json` matches its content hash
- Viewer file: single HTML, **ASCII-only** (base64-encodeable)
- Local Chromium smoke with `__exp7Viewer` → `view1`: tip + `views/view1.json` + art pack all HTTP 200; key gate hidden; ack `view1`. Headless GPU device-lost afterward is an environment limit, not a fetch failure **[MOCK]**
- 1.8.174 (2026-12-12): Chrome 157 with Vulkan SwiftShader (`--enable-features=Vulkan --use-vulkan=swiftshader --use-angle=swiftshader --disable-vulkan-fallback-to-gl-for-testing`, `VK_ICD_FILENAMES` set to Chrome's SwiftShader ICD; the default GLES compatibility adapter loses its device on the first submit) draws `christmasPartyFloorPlan` from `file://` and from a `sandbox="allow-scripts"` srcdoc iframe (origin `null`, IndexedDB `SecurityError`). From a `data:` URL the viewer verifies and opens the platform with the pure-JS SHA-256 and loads the content, but Chrome exposes no `navigator.gpu` on that non-secure page, so it shows the plain no-WebGPU error (no fallback renderer, by design) **[MEAS]**

## Platform handoff [REQ]

Like dedicated launchers (`window.__exp7Launch`), the viewer sets `window.__exp7Viewer` **before** `document.write` of the platform. Since 1.8.174 it also writes a script setting `window.__exp7Viewer` into the platform text right after `<head>` (after the SHA-256 check), so the config exists at parse time on every engine, even where `document.open()` clears window state. The platform acknowledges with `window.__exp7ViewerAck` and mounts a read-only public view surface. Older platforms are refused by the viewer file (`min` 1.8.174).

### Viewer mode (1.8.174) [REQ]

- Starts before anything else: no IndexedDB, no built-in digest, no saved profiles, no platform UI and no PlatformChromeJR. Only the content fetch, `Exp7Composer.show` and `JRViews` run, so a null-origin page (Siri Shortcuts WKWebView, `data:` URL, Safari `file:`) reaches the drawing.
- Content only: the top bar, back, avatar, account menu, key area, Debug button and panel, overlays, the app title and the view name are not shown, and no bar height is reserved. The stage is fitted to the window (`View.show(..., { maxVH })`).
- Status: `ID | owner/repo` while the platform and commit load, `ID | owner/repo@sha7 | live` while content loads and draws, then removed. Text stays on screen only for an error.
- A WebGPU device lost in the background is reopened when the page is visible again.

### Zoom and pan (1.8.188; smooth zoom 1.8.189; levels of detail baked ahead of time 1.8.190; stored levels of detail 1.8.192) [REQ]

Opt in per viewer: set `zoom:true` in the viewer file's `CONTENT` (`launcher/exp7-viewer.html` shows where). The launcher passes `zoom` in `window.__exp7Viewer` and only an exact `true` turns it on; an older platform ignores it, and a viewer without it is drawn exactly as before (a saved copy of an older viewer file has no zoom until it is replaced).
- Range 1 to 8. At zoom 1 the drawing is the unchanged path, so it is pixel-identical to 1.8.187 [MEAS].
- Sharp: the view is laid out again wider (the composer's `frameOf` takes `fit { rect, z }`, so the art scales exactly z times about the stage's corner and is not held to its natural size) and only the window on screen is drawn (JRViews `View.show` takes `opt.viewport { x, y, w, h }`; `View.setOffset` moves the scene for a pan at a zoom already drawn). It is vector, not a stretched picture; the backing store stays about the size of the screen. During a gesture the canvas is only moved and scaled with CSS (once per frame); the view is drawn again only after input has stopped (130 ms after a wheel, 200 ms after a button, 40 ms after release), never while a pointer or a gesture is down.
- Input, WebKit only: pointer events (one pointer drags, two pinch), Safari `gesturestart` / `gesturechange` (trackpad pinch on a Mac), ctrl or cmd + wheel (a trackpad pinch in other browsers), the wheel pans when zoomed, double tap or double click (2.5 times at that point, and back), keys `+`, `-`, `0` and the arrows, and three buttons (minus, the percentage which resets, plus) at the bottom right inside the safe area: soft pills with thin gold edges and a gentle blue focus ring, motion off for reduced motion. The canvas has `touch-action: none` so the browser's own page zoom does not fight the page's pinch.
- A zoomed draw that fails is recorded (`Exp7Fail` `CONTEXT_FAILED` in `viewer:zoom`, step `viewer_zoom`), says so on screen and shows the whole plan again. A view with no stage to zoom turns zoom off, recorded. There is no other fallback.
- The zoom is kept for the tab (`sessionStorage`, one key per content) so a reload that fetches a new tip of the content (a live edit) redraws at the same place. Where storage is refused (a null origin: the Shortcuts web view, a `data:` URL) it is not kept, and a recorded info step says so.
- [MEAS] headless Chrome 157 with SwiftShader on the box; [MOCK] CDP touch and synthetic Safari gesture events; [USER-HW] [OPEN] Safari on a Mac, Safari and the Shortcuts web view on an iPhone or iPad: `docs/user-hw-1.8.188.md`.

Smooth zoom (1.8.189) [MEAS] headless Chrome 157 with SwiftShader on the box, CPU throttle 1 and 4, medians of 2 and 3 interleaved runs, 1.8.188 against 1.8.189 (exp7-jrender `tools/bench/viewer-zoom.mjs` and `provenance/bench/viewer-zoom-1.8.189.json`):
- The lag was the commit. Every sharp redraw loaded the whole zoomed scene (all 524 items) into the renderer core in one synchronous task: 106, 156 and 218 ms at 2x, 4x and 8x (the profile's `s.load` tessellation; layout was 8 to 11 ms and the composer 0.5 ms). A pan at a drawn zoom also redrew the whole scene on every move, the CSS transform was cleared two frames after the new picture (so the new picture showed scaled twice for a moment), and the commit could fire on a pause in the middle of a gesture.
- `View.show` takes `opt.cull`: an item wholly outside the screen window (`path`, `stroke`, `rect`, `rrect`; a stroke counts its width and a miter) is not emitted, and anything it cannot bound is kept, so a zoomed load costs what the screen shows. `opt.layout` hands a laid out view back for a pan refill. Nothing visible is dropped: the zoomed picture is pixel-identical to 1.8.188's at 2.5x and at 8x (one place) and differs by at most 15 isolated edge pixels (largest step 76 of 255) in the three other states checked [MEAS].
- The drawn picture carries a margin of about 4% of the screen (whole pixels, inside a 7 000 000 backing-pixel budget, none on a very large or dense screen), so a pan inside it is a CSS `translate` only and a refill (about 3 ms) comes only when the margin is half used. The picture is not replaced until the new one is drawn; its CSS transform is cleared in the frame it is drawn.
- Commit (`View.show`) at 4x 154 to 11 ms and at 8x 174 to 12 ms (CPU 4x: 549 to 45 and 704 to 36); at 2x 111 to 88 ms (CPU 4x 435 to 344): the screen still holds about 210 filled paths, about 0.3 ms each in the core. The longest task in a wheel stream with 200 ms gaps: 194 ms to none (CPU 4x: 727 to 68 ms). Drag pan at 8x: frame p50 50 to 16.7 ms. Key pan at 8x: p95 100 to 16.8 ms.
- Not measured: a real GPU compositor, Safari, the Shortcuts web view, an iPhone. SwiftShader makes a redraw cost about 50 ms whatever is drawn and makes a canvas larger than the window slow to move, so the frame numbers show the work done on the main thread, not what a phone GPU does. The headless browser delivers CDP touch events at about 55 ms each on both builds, so the touch pinch frame times say nothing about either build.

Levels of detail baked ahead of time (1.8.190) [MEAS] headless Chrome 157 with SwiftShader on the box, CPU throttle 1 and 4, two interleaved runs each, 1.8.189 against 1.8.190 (exp7-jrender tools/bench/zoom-lod-prof.mjs, provenance/bench/viewer-zoom-lod-1.8.190.json):
- Matthew, 2026-12-14: "Just build it where all of the lods are basically done ahead of time". In 1.8.189 the picture was CSS-scaled during a gesture and drawn sharp again only after input stopped. Now the sharp picture is drawn on every frame of the gesture.
- Bake: after the first draw, vzBake lays out the view at 2x, 4x and 8x (composer fit { rect, z }), builds each display list (JRViews.fullDL, nothing culled) and loads it into its own renderer scene. One level at a time, with a pause between levels, on the main thread (no Worker). It runs again after a new screen size: the levels of the old size are dropped (vzLodStale), and a zoomed picture drawn from them goes back to the zoom-1 drawing until the new levels are baked. Cost on the box [MEAS]: level 2 layout 7 to 11 ms and load 98 to 106 ms, level 4 11 to 12 ms and 125 to 135 ms, level 8 8 to 10 ms and 165 to 187 ms; 0.43 to 0.69 s in all. Vertex buffers 3,228,048 + 4,057,344 + 5,277,936 bytes (about 12.6 MB); the renderer's wasm memory is about 36.6 MB with the levels loaded, and its GPU bytes went from 19.5 MB to 38.5 MB by the end of the profile run.
- Frame: while zoomed, vzLive picks the level (vzLodPick: the coarsest baked level at least as fine as the zoom, so a level is never magnified; 2x, 4x and 8x draw their own level), sets that level's root group transform to scale z / level about the stage corner, places the level at the pan offset plus the margin, and draws. The canvas is the screen plus the margin, as in 1.8.189. On the main thread this is under 1 ms per frame [MEAS] (vzLive p50 0.1 ms). Nothing is laid out, tessellated or loaded, and the commit after a gesture only saves the zoom.
- Buttons, keys and double tap animate the camera over 180 ms with the same sharp frames (vzAnimStart). Back at 100%, vzLeave lists the zoom-1 scene again and restores the canvas, and the picture is pixel-identical to the unzoomed drawing [MEAS].
- Failures: a bake that fails is recorded (viewer_zoom fail, Exp7Fail CONTEXT_FAILED viewer:zoom), and zoom keeps the 1.8.189 path. A level that cannot be drawn goes through the recorded zoom failure, says so and shows the whole plan. There is no silent fallback.
- Tiles: splitting the items into spatial tiles was tried. It broke paint order (items of one tile are drawn together) and did not change frame time on SwiftShader, so the levels are whole scenes and nothing is culled by tile.
- Pixels against 1.8.189 [MEAS], 1280 x 800: zoom 1 and after reset to 100% identical; 2x, 4x and 8x identical to 1.8.189 drawn straight from 100% at that zoom and place. Between levels the differences are edge antialiasing only (all differing pixels are within 5 px of an edge): 1.6x (level 2) 39,706 pixels differ by more than 32 of 255, 2.5x 3,365, 3.3x 7,093, 5.5x 1,089; crops look the same. 1.8.189 itself is not stable: once the zoomed layout height differs from its estimate by more than 1.5 px (from about 4.2x) it moves the stage height, depending on the zooms drawn before, and when panned to the bottom the picture sits 1 to 2 px away from where it is when drawn straight from 100%. 1.8.190 keeps the height measured at zoom 1, so at the bottom it differs from 1.8.189 by that 1 to 2 px shift with the same picture.
- Frame pacing [MEAS, SwiftShader, which draws on the CPU, so these are not GPU numbers]: during a pinch or wheel pan 1.8.189 moved the picture with CSS at 16.7 ms per frame and redrew after release (longest frame after release 83 ms at CPU 1, 383 to 433 ms at CPU 4). 1.8.190 draws every frame sharp: p50 16.7 ms, p95 42 to 83 ms, and after release no redraw (longest frame 17 to 67 ms). Mouse drags are slower on SwiftShader: p50 108 to 142 ms against 16.7 ms. Nothing here says what a phone or Mac GPU does [USER-HW].

Stored levels of detail (1.8.192), replacing 1.8.190's bake at runtime:
- Matthew, 2026-12-15: "there is a slight issue where the first zoom lags, I think it's because the lods are done then", then "it would be even better if the lods were calculated as part of the view creation, in the composer, that means they would be stored in as data, and then durning runtime just loaded. That's closer to how Nanite works too", and "Store the levels". Cause [MEAS, his Mac]: 1.8.190's levels were baked 267 to 287 ms after the view was ready, so a first zoom in that time had 108 to 115 ms frame gaps.
- A level is the view drawn at a fixed scale of its own space (1, 2, 4, 8 and 16 px per view px, whatever the screen), tessellated once and stored as a mesh (JRDM: the renderer scene's group table and vertices, gzipped). It sits beside the view in the same repo: `levels/<view path without .json>/levels.json` (`exp7-levels/1`: the view file's path and sha256, the view's reach, and for each level its scale, file, sha256, sizes and where the view's origin lands) and one `<sha256>.jrdm.gz` per level, named by its own sha256.
- (Until 1.8.222; since 1.8.223 nothing makes them, and a view changed since has no zoom.) Made where the view is made: the composer makes them after it writes a view to the atlas repo (level files first, levels.json last), and once a session for a view whose levels.json does not name its file as it is now. A view whose levels cannot be made is recorded (`composer_levels`) and never stops the view. The mesher is the renderer's own; Matthew, 2026-12-15: "We will note to make our mesher faster in the future" (noted, not in this release).
- Only loaded by the viewer: levels.json is read at the same commit as the view, while the art is; the view file's sha256 must be the one levels.json names; the levels this screen can use (from zoom 1 to the top zoom, by the view's frame scale and the pixel ratio) are fetched, checked against their sha256, unpacked and put on the GPU before the load is complete (`renderReady`, `M.appMount.lodMs`). No zoom is taken while the view opens. A zoomed frame is the camera alone: the coarsest loaded level at least as fine as the screen needs, its root group scaled by zoom x frame scale / level, placed at the pan. Nothing is laid out or tessellated while zooming, and nothing at runtime.
- Fail first: a view with no stored levels, levels for another version of the view, or a level that does not check or load has no zoom (recorded, `CONTEXT_FAILED` `viewer:zoom`, "Zoom is not available for this view."), whatever was loaded is freed, and the view still shows. There is no runtime bake to fall back to.
- A new screen size keeps the loaded levels (they do not depend on the screen) and loads any more it now needs after the draw.

### Root causes fixed in 1.8.174 [MEAS]

1. Viewer file: `fetchRelease()` and `start()` awaited IndexedDB with no catch; on null-origin pages `indexedDB.open` throws `SecurityError`, so the viewer stopped before `launch()`. It also read the platform back from IndexedDB instead of memory.
2. Viewer file and platform: `crypto.subtle` is missing on insecure / null-origin pages (`data:`), so the SHA-256 check threw (`Cannot read properties of undefined (reading 'digest')`).
3. Platform: viewer mode ran after `sha256bytes`, `dbOpen`, `pkgState`, `pkgStatus`, `showProfiles`, `renderUI` and `PlatformChromeJR.start()`; any of them failing on a null origin ended startup before `viewerOpen()`.
4. Atlas pack `packs/christmasPartyFloorPlan.json`: `supports` allowed a 1 x 1 slot, where the 6 px walls fall outside the box, so `Exp7Art.load` rejected the piece (`ART_OUTSIDE`) and the stage was empty. Its text outlines were DejaVu Sans Bold (wider than the approved Arial/Helvetica render); they are now Liberation Sans (Arial metrics) outlines.

## Relation to launchers

| | Launcher | Viewer |
|---|----------|--------|
| File | `launcher/exp7-launcher.html` (and budget/demo) | `launcher/exp7-viewer.html` |
| GitHub key | Required for personal data | Never |
| What it embeds | Identifier of the **software** host only | Software host + **content** identifier |
| Content | From the signed-in user's data repo | From a **public** atlas repo |
| Live content updates | Via signed-in sync | Via public tip fetch each open |

See also [distribution-launcher.md](./distribution-launcher.md).

## Limits / open

- Drawing needs WebGPU / real JRender (same as the platform). Without it, the surface fails with diagnostics — no fallback renderer [REQ].
- Section-only layout views (Budget instance layouts with `section` layers and no art) need the app runtime; the public viewer is for art layers / packs / standalone scenes.
- End-to-end Safari / Shortcuts WKWebView GPU paint remains **[USER-HW]** for Matthew's machine; CORS and ASCII checks above are **[MEAS]** in this environment.
