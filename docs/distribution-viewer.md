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

1. Establish the view in the composer so `views/ID.json` and `art/<sha>.json` land on the public atlas repo (or write those files by hand in the same shape).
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
