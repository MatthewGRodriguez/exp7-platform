# Checks for Matthew: Safari, iPhone and Shortcuts, 1.8.192 to 1.8.218 [USER-HW] [OPEN]

One runbook for everything since 1.8.192 that only your devices can settle. Each part says where to run it: **Mac Safari**,
**iPhone Safari**, and the **Siri Shortcuts web view** (WKWebView, a null origin: no IndexedDB, no localStorage). Use made-up data
only. Checked so far in Chrome on your Mac [MEAS] and in Node and headless Chrome on the box [MOCK]; nothing here has run in
Safari, on an iPhone or in Shortcuts.

Before starting, after merging 1.8.200: replace your saved launcher files (`launcher/exp7-launcher.html`, and the Budget or demo
ones if you keep them) and your saved viewer file (`launcher/exp7-viewer.html`) with the files on `ue6-main`. Old copies read the
platform from `main`, which the fork does not have.

## 1. The viewer: releases from `ue6-main`, and stored zoom levels (1.8.192, 1.8.199)

Open the Christmas party floor plan viewer (zoom on) in Mac Safari, iPhone Safari and Shortcuts.

1. It opens the plan and says platform 1.8.200. "Platform unavailable" or "repo unavailable (422)" means an old viewer file.
2. Pinch in as soon as the plan appears: the first zoom is as smooth and sharp as later ones, with no stall.
3. Pinch slowly from 100% to the most: sharp on every frame, no pop as it passes 2x and 4x. Let go mid pinch: nothing redraws.
4. Zoomed, drag with one finger (and two on the trackpad): smooth and sharp. Buttons, + - 0 and double tap move calmly.
5. Rotate the phone or resize the window while zoomed: the plan stays put and zoom keeps working.
6. `views/view1.json` in exp7-app-data has no stored levels (the audit below), so a viewer of it with zoom on says "Zoom is not
   available for this view." Re-export it from the composer if you want it to zoom.

## 2. The launcher: sign-in on `ue6-main` (1.8.198)

In Mac Safari and iPhone Safari (Shortcuts if you open it there), open the Exp7 launcher and sign in as usual.

1. It gets the platform and opens it at 1.8.200, with the composer.
2. Tell me any "Platform unavailable" line, and what follows it.

## 3. An app made in the composer (1.8.196 to 1.8.200)

In the composer, make a throwaway app from a view with a band at the top, a box for rows and a small button layer, and brief your
agent: a name box on the band (a Field placed on that layer), one row per name on the rows box (a Line), and the button layer
adds what was typed (a Button that takes the Field). Then, in Mac Safari and iPhone Safari:

1. **Typing on the art.** Tap the band: the box to type into fills it, with the band's look and no box of its own. Type a name,
   press the button layer anywhere: a row appears with its amount at the row's end.
2. **Forms and rows.** A Field under the art with Enter, a Button that sends with values, a Remove on one row: only that row goes.
   A number Field given "abc" adds nothing and a line says why.
3. **Saved as E7C2.** Reload: the rows are still there. In Safari's Web Inspector, Storage, IndexedDB, `exp7-app-ID-v1`, `kv`,
   `atlas` is a Uint8Array beginning 45 37 43 32 ("E7C2"). Data an app saved before 1.8.200 still opens, and becomes E7C2 at its
   next change.
4. **Backed up.** Signed in, each change ends with "Kept on this computer and backed up to OWNER/REPO at …", and the atlas repo
   has `exp7-app-v1/apps/ID/atlas.sealed.json` (no names readable in it).
5. **Restore.** Clear the site's data for the platform (Safari Settings, Privacy, Manage Website Data), open the app again: on
   the Mac with its key kept it offers Restore; with the key gone too it asks for the key code. Press Copy key code on the other
   device, paste it, then Restore: the rows come back.
6. **Another device.** Open the same app on the iPhone: it asks for the key code, then offers Restore. After a change on each
   device, the second one says the backup changed elsewhere and offers Restore and Replace; nothing is replaced until you choose.
7. In Shortcuts (null origin) the app's data cannot be kept: tell me exactly what it says.
8. At 390 wide nothing spills out of its layer, and the parts shrink to fit.

## 4. The GPU tier on real Metal (1.8.186)

`Exp7Exec.bits` moves to the GPU from `GPU_MIN` words, now 16,384 from no Mac data. Run `docs/tools/user-hw-1.8.186.html` (or
paste `docs/tools/user-hw-1.8.186.js` into the console) in Mac Safari and Chrome, press Run platform checks, then Copy results,
and send them back. The `gpu_sweep` field (2^12 to 2^20 words, xor and popcount) and its `suggested_GPU_MIN` settle the number.
On the iPhone, run the same page in Safari if you can.

## 5. The lean without the paused apps (1.8.201)

From 1.8.201 the paused apps' code is in `exp7-platform/exp7-paused-apps.json`, not in the lean
([payload-audit-1.8.201.md](./payload-audit-1.8.201.md)). Nothing to replace: the launchers and the viewer are the same files.

1. In Mac Safari, iPhone Safari and the Shortcuts WKWebView, open the launcher and the viewer once each after the merge. Note how
   long each takes to show the composer or the view, and say whether it feels quicker than 1.8.200.
2. In the Shortcuts WKWebView (its page has no origin), open the composer and an app of your own, type into a Field and press a
   Button. Nothing should ask for the paused apps' file.
3. If you have a Budget copy or instance in the composer, open its layout once with the network on: it reads the paused file
   (from GitHub at `ue6-main`, then from this computer). Then open it with the network off: it should open from this computer,
   or say why it could not.

## 6. Dates (1.8.202)

From 1.8.202 a Field may take a date, with Pick a day beside it ([circuit-language.md](./circuit-language.md), "Dates").

1. In Mac Safari and iPhone Safari, open an app of your own with a date Field (any made-up one: a box for the day you paid,
   and a list that shows each day with `shortday`). Type a day written YYYY-MM-DD and press Enter (Go on the iPhone keyboard);
   then press Pick a day, move a month on and back, and press a day. The box should show that day and the list should show it.
2. On the iPhone at 390 wide, does the month fit the width with nothing cut, and is each day easy to press?
3. Is the day marked as today your own date (not a day off, near midnight)?

## 7. Money (1.8.203)

In Mac Safari and iPhone Safari, open an app of your own whose rows show amounts with `dollars` (any made-up list). Add an
amount like 1234.5 and a negative one: they should read $1,234.50 and -$12.50, the same as in Chrome, with nothing cut at 390.

## 8. Budget's data names (1.8.204)

Nothing new to check by device: who owns a part is worked out the same in every browser. If you open your atlas apps in Mac
Safari or the Shortcuts WKWebView, an app of your own that owns `items` should load there with no "Left out" line.

## 9. Layers that grow (1.8.205)
In Mac Safari and iPhone Safari, open an app of your own whose list layer is in `grow` (any made-up list) and add ten or more
rows: each row should stay at the size of the first, the layers below should move down, and the page should scroll to them,
with nothing drawn on top of anything else at 390.

## 10. Room inside a layer (1.8.206)
In Mac Safari and iPhone Safari, open an app of your own whose card art gives room (any made-up one): the parts on the card
should sit inside its margins, clear of its rules, the same as in Chrome at 390.

## 11. Buttons on a layer (1.8.207)
In Mac Safari and iPhone Safari, open an app of your own with two Buttons on a card among other lines (any made-up one): each
should look like a button, centred, and a tap beside a button (on the card but off the button) should do nothing.

## 12. A press that did nothing (1.8.208)
In Mac Safari and iPhone Safari, open an app of your own with a Button its circuit can refuse (for example Done today pressed
twice on one day): the line under the parts should say "Done today did nothing: ..." with the reason, and go away after a press
that works.

## 13. Apps shown full width (1.8.209)
In iPhone Safari and the Shortcuts web view, open an app of your own: its view should run edge to edge of the screen (less a
small inset), its name shown once above it, and the page should scroll to the bottom of a tall view. In Mac Safari it should
fill the window's column.

## 14. Stage files you can open (1.8.210)
In Mac Safari, open a layer whose stages have files and press Open on a .md or .json file: its text should show under it,
with a line saying how many lines it has. Press Open on a .png: it should say it is a picture, not text. Close should close it.

## 15. A setup prompt listing only usable components (1.8.211)
In the composer, press Agent setup: step 10 should say it is for an instance of a built-in only, and TopBar, AppsPanel and
Gizmo should appear only in the line saying they are not parts. In the UE editor, copy the new SKILL.md in (ue/tools/setup_mac.sh)
along with the new composer-setup-390.dl.

## 16. Approvals reach the agent by itself (1.8.212)
With your agent's bridge running, ask your agent to save the new bridge script and work a layer's stages: after it sets a
stage, approve it in the composer and say nothing in your agent's chat. The agent should start the next stage by itself
within a few seconds (its --watch returns). In the UE editor, copy the new SKILL.md in again (ue/tools/setup_mac.sh).

## 17. SVG stage files drawn on Open (1.8.213)
In Mac Safari, press Open on a stage's .svg file: its picture should draw under it at the panel's width (not larger than the
file), with its text in place, and a line naming anything it leaves out.

## 18. Markdown drawn on Open (1.8.214)
In Mac Safari, press Open on a stage's .md file: its headings, lists and code should draw as Markdown, not as # and - marks.

## 19. Stages for the whole app (1.8.215)
In Mac Safari, give an app a brief: its card should list Plan, Data, Circuit and Screens, and Approve each before the app's result shows.

## 20. A relative artboard (1.8.216)
In Mac Safari, add a view and a layer, then press Desktop and Phone portrait: the whole artboard should stay on the stage, and the layer should keep its place across it.

## 21. The rebuilt circuit language (1.8.217)
In Mac Safari and iPhone Safari, open an app you made before: it should open, press and save as it did.

## 22. The planners in the setup prompt (1.8.218)
In Mac Safari, press Copy prompt and give it to your agent, then brief an app that has to plan times: its circuit should call FindSchedule.

## What to send back

For each part, which device and browser, what you saw, and any line that says a fail. Part 4's JSON as it is.
