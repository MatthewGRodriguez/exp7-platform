# Distribution and launcher

## Software vs data [REQ]

| Repo | Role |
|------|------|
| `MatthewGRodriguez/exp7-platform` | **Software / release** only (`release.json` + platform HTML) |
| User-owned public data repo (often `exp7-app-data`) | Personal Exp7 proposal ops / data — **never** overwritten by software updates |

Release format: `exp7-platform-release/1` with `version`, `file`, `sha256`, `minLauncherMajor` (+ optional `contains` metadata).

**Release PR rule [REQ]:** diff limited to those two release files — **except** an explicitly authorized documentation-only PR (this tree).

## Launcher requirements [REQ]

- One small HTML file; **embeds no platform**.  
- Fixed source of the original: owner / repo / `main` / `release.json`; since 1.8.253 one's own platform in one's own data repo comes before it (below) — no other source, no visible source config, file pickers, or manual manifest install in the happy path. (Branch `ue6-main` from 1.8.198 to 1.8.240; see below.)  
- **Gate:** masked key box + Register only. Paste / Enter / typing pause triggers check.  
- Fetch release **read-only without the key**, commit-pin, SHA-256 verify.  
- Cache in IndexedDB: current + previous; offline last-working fallback.  
- On success: gate disappears; platform fills the window.  
- **Key handoff:** in-memory same-window `postMessage`; platform accepts once, only if `e.source === window`, within ~15 s.  
- **Allow** a key that can also write the software repo, with a note in the status line (since launcher change 2026-11-10; it used to refuse one). A key that can create the data repo usually has that access. The launcher reads the platform without the key, pinned to a commit and checked against `release.json`, so the key is never used on the software repo.

## The launcher's screens (2026-12-29)

`launcher/exp7-launcher.html` shows the layout `launcher`, made in the composer: sign in (page 1), opening (page 2), what went wrong
(page 3), and since 1.8.253 whether to open one's own (page 4). Its file, `launcher/screens/launcher.exp7-app.json`, and the platform's own code that runs a layout are packed into the
launcher by `exp7-jrender/tools/pack_launcher.py` (run it after either changes; the `launcher` tests compare them). It still embeds no
platform. How the screens look is that layout's alone, not a theme: the launcher has no colour of its own.

- **The key** is typed into the launcher's own field, laid over the box "GitHub key", which tells it where. No box is given it: they
  are told only whether anything is typed. Since 1.8.221 the boxes are written in, not sealed, because the Shortcuts app runs no script
  in a sealed one ([circuit-language.md](./circuit-language.md), "The platform's own screens"); the tests refuse a box that reaches
  outside itself. The release is still read without the key.
- **What the boxes are told:** `launcher.app`, `.kept` (the version kept, or null), `.name`, `.step` (0 to 2), `.problem`, `.say`, `.back`, `.typed`,
  `.focus`, `.live`. **What they say:** `.create`, `.open` and `.again` count up when pressed; `.field` and `.ground` are where the field goes
  and the colour behind the boxes. The launcher decides which page shows.
- **Try again** after GitHub could not be reached or failed uses the same key, kept in memory only while that page shows. A key that
  was not accepted is dropped, and Try again goes back to the field.
- **Opening the kept version without a key** is on page 3 only: after something went wrong, or at once when the device says it has no
  connection. Until 2026-12-29 its button was always under the key field.
- **Gone with the old page:** the About text, and the line saying that a key can also write the software repo (with the request that asked).
  Such a key works as before and is never used there.
- **Checked** in Chrome on a cloud machine with a stand-in GitHub and made-up keys: every page above, Create a key and Back, a damaged
  download, GitHub's hourly limit, no connection, opened from a file, a short window **[MOCK]**. Real GitHub, Safari and iPhone **[OPEN]**.
- A saved launcher stays as it is until it is replaced by the new file. An old one keeps working.

## One's own platform (1.8.253)

Matthew, 2027-01-01: "the composer and platform itself is stored locally, except the launcher, but can be modified in whatever way". After the sign-in the launcher reads `engine/release.json` in `exp7-app-data` of whoever signed in, in the same format as the original's.

- **None there** (404): the original opens, as before.
- **New, or another SHA-256 than the one they said yes to:** page 4 asks, before the file is downloaded. It is given the GitHub key, so nothing opens it unasked. The yes is kept on the device, for that SHA-256 and that login.
- **Going back:** "Use the original Exp7" on page 1, and on page 3 when something went wrong. It is kept on the device, and the same button goes to one's own again. It is in the launcher and not in the platform, since a platform that does not start can't offer it.
- **Strict fail:** when GitHub can't say whether there is one, or the file is not the one its release names, it says so and opens nothing by itself.
- **The key** goes along on these reads: the repo is that person's own and can be private. The original is still read without it.
- **Kept:** one's own in IndexedDB beside the original's current and previous ones, never in their place. With no connection the one this device uses opens.
- **What the boxes are told and say:** `launcher.own`, `{ version, used }` or null; `.mine`, `.original` and `.swap` count up when pressed. Boxes: Own or original (page 1), Back to the original (page 3), Open your own (page 4).
- **Put there** by the composer's tool `push_platform` (`exp7-composer-mcp/src/engine.ts`), in one commit.
- The viewer reads only the original.
- **Checked** in Chrome with a stand-in GitHub and a made-up key: `exp7-jrender/tests/launcher-browser.mjs` **[MOCK]**. Real GitHub, Safari and the Shortcuts app **[OPEN]**.

## Releases from `main` (1.8.241)

Matthew, 2026-12-31, "rename the branch from ue6-main to main". `MatthewGRodriguez/exp7-platform` is a new repo of its own; its default branch is `main`. From 1.8.241 the launcher reads `exp7-platform/release.json` on `main`, commit-pinned and checked against its SHA-256 as before, and the platform reads the paused apps' file there. Nothing else in the launcher changed.

- **A launcher already installed** keeps reading `ue6-main` until it is replaced by the new file, and never reads another branch. That branch was deleted on 2027-01-01 (UTC) and stays deleted, so such a launcher says `release repo unavailable (422)` and offers the version it kept, if any. Replace it with the new file.

## Releases from `ue6-main` (1.8.198 to 1.8.240; until 2026-12-31)

Matthew, 2026-12-20, "Point at ue6-main". `MatthewGRodriguez/exp7-platform` now has the default branch `ue6-main`, with the Exp7 files at its root; it has no `main` branch. Until 1.8.198 every launcher (`exp7-launcher.html`, `budget-launcher.html`, `demo-launcher.html`) read the release from `main`, so after the move it could not get one: it says `Platform unavailable: release repo unavailable (404)`, and offers "Open last working platform" when it has one cached. From 1.8.198 each one reads `exp7-platform/release.json` on `ue6-main`, commit-pinned and checked against its SHA-256 as before. Nothing else in the launchers changed.

- **A launcher already installed** keeps reading `main` until it is replaced by the new file: open the 1.8.198 launcher (or save it again where the old one was). Strict fail and carry on: an old launcher fails its fetch, says so and offers the release it cached, if any; it never reads another branch.
- The viewer (`exp7-viewer.html`) reads the person's public atlas repo, not this one, so it is unchanged.

## Launcher variants (1.8.60; on `main` since PR #92) [REQ 2026-11-11]

| File | Opens | Other apps reachable |
|---|---|---|
| `launcher/exp7-launcher.html` | Last app, with the app picker and Back to it | Yes. Its screens are from the composer (2026-12-29). |

**Public Viewer (1.8.173):** [`launcher/exp7-viewer.html`](../launcher/exp7-viewer.html) — no GitHub key; content identifier only; live fetch from a public atlas repo. See [distribution-viewer.md](./distribution-viewer.md).

- The dedicated launchers (Budget and Demo, no longer in this repo) were generated from the universal launcher as it was before 2026-12-29 and differ from that only in the title, an About line, and the launch step.
- A dedicated launcher sets `window.__exp7Launch = {app, only: true}` before it writes the platform. It refuses a platform older than 1.8.60, which could not honour the limit, and closes the page if the platform does not acknowledge it (`window.__exp7LaunchAck`).
- The platform applies the limit where apps mount, so it holds for navigation routes and not only for visible buttons: the picker, the saved last app, app routes and direct mounts are refused and recorded as `app_boundary`.
- Back still works inside the app (Budget: day, month, Home) and stops there.
- Checked with the real launcher files and platform in a cloud browser; the release read from GitHub was a test double **[MOCK]**. Fetching the real release, and Safari, are **[OPEN]**.
- They were two new files outside the two-file release rule. See [budget-direction.md](./budget-direction.md).

## Register flow (historical fix on Grok Bot box) [MOCK / OPEN]

Handoff reports the 7 055 B launcher had an invalid nested Register control (`button` inside `a`, no handler). A fix restored Atlas-sync-style **same-tab** navigation to GitHub fine-grained PAT creation, with a non-secret pending flag in sessionStorage and focus return on Back.

- Deliverable path cited: `/workspace/deliver/exp7-launcher-register-fix/` (Grok Bot box index only).  
- Size/SHA cited in handoff; mocks 31/31 against 1.2 / 1.3 candidates **[MOCK]**.  
- **Real browser, partial [MEAS 2026-11-09]:** gate, key messages, sign-in, IndexedDB cache, one-shot handoff and offline fallback checked in Chromium on Matthew’s Mac ([mac-test-2026-11-09.md](./mac-test-2026-11-09.md)). Write-key refusal and the Register→Back flow still **[OPEN]**; Safari **[USER-HW][OPEN]**.  
- **In this repo since PR #59 (merged 2026-11-10):** [`launcher/exp7-launcher.html`](../launcher/exp7-launcher.html), **8,351 B**, SHA-256 `5bbe061d67a1dca9926f9f72aef261d57d0dc55db81db20b2ab9c7be89a15cc8` **[MEAS]**. Size and SHA prefix match the Register-fix deliverable above, so this is that file. Edit the launcher there; it is not part of `release.json`.

## Public fetch spot-check [MEAS 2026-11-08]

`GET https://raw.githubusercontent.com/MatthewGRodriguez/exp7-platform/main/exp7-platform/release.json` → HTTP **200**, body matches git `origin/main` **1.8.3** manifest (SHA `2033acab…`; CORS/`Access-Control-Allow-Origin` not re-validated in this docs pass; earlier 1.2.0 handoff noted `*` [MEAS historical]).

## Platform ↔ launcher compatibility

Verified `main` shell documents launcher handoff acceptance (one-shot, sign-out must not silently reuse stale handoff). Full end-to-end launcher→platform on Matthew’s Safari remains **[USER-HW] / [OPEN]** for current **1.8.3** pairing with whatever launcher file he actually opens.
