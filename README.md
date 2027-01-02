# Exp7

Small apps of your own, made with an AI agent. You draw an app as named boxes with briefs, the agent builds what goes in them, and it runs on your phone and computer. Its data is encrypted in a GitHub repo of yours.

The code is released into the public domain under the [Unlicense](LICENSE). Parts made by others keep their own licences: the DejaVu Sans and Source Sans 3 fonts, whose licence texts are inside `exp7-platform/exp7-platform-lean.html` (the same fonts are in `exp7-jrender/src/fonts/`), and the npm packages the two servers download.

## The parts

| Folder | What it is |
|---|---|
| `exp7-platform/` | The platform: one HTML file that runs the apps, with the composer as one of them. `release.json` names its version and SHA-256. `exp7-paused-apps.json` holds two retired apps, read only if one is opened |
| `launcher/` | `exp7-launcher.html` signs in, downloads the platform (your own, when you have one), checks it and opens it. `exp7-viewer.html` shows one shared view to anyone, with no account. `screens/` are their screens |
| `exp7-composer-mcp/` | The composer: boxes and briefs, and **Push app**. An MCP app in the agent's chat, and the same screen and code as the app **Composer** in the platform |
| `exp7-apps-mcp/` | An MCP server through which an agent asks your apps things, and changes the ones you allow |
| `exp7-jrender/` | `src/` and `rust/`: JRender, the WebGPU renderer, and the circuit language. `tools/` packs them into the platform. `tests/`: all tests |
| `exp7-budget-studies/art/` | Source art of the platform's look and of its views |
| `docs/` | The circuit language, the design system, the launcher, the viewer. `research/`: research rounds, what was tested and what came of it, which the composer's `find_prior_work` searches |

How they fit:

1. The composer keeps your layouts in your data repo (`exp7-app-data`), sealed with the key of your apps, in `exp7-app-v1/composer/`. **Push app** writes an app to `layouts/ID.json` there, for anyone to read if the repo is public. On a computer both go through GitHub's own `gh`; in the platform's **Composer** app they go by your sign-in there. It is one set of layouts, whichever you use.
2. The launcher reads `exp7-platform/release.json` from this repo, branch `main`, without a key. It refuses a platform whose SHA-256 differs, and keeps the last one for when you are offline.
3. The platform lists your apps and runs each one sealed off from the page, your GitHub key and the network. It sends their data, encrypted, to `exp7-app-v1/apps/layout_ID/atlas.sealed.json`.
4. The apps MCP opens that backup on your computer, runs the app there out of sight, and passes on what the app answers.

Both servers take the code they share with the platform out of its HTML file when they are built, and the composer uses the apps MCP's code for the key and the sealing. The platform has the composer's screen and its code for layouts packed in it. So keep the folder names, build both, and build them again after the platform changes.

## Build and test

Node 22 or newer. The apps MCP runs apps on macOS, and on Linux where `unshare --user --map-root-user --net true` works.

```bash
(cd exp7-composer-mcp && npm ci && npm run build)
(cd exp7-apps-mcp && npm ci && npm run build)
cd exp7-jrender
node tests/run.mjs                                                 # the platform, the launcher, the viewer, the renderer
node tests/run.mjs appsmcp together composermcp research researchproof composersealed composerlive composeronline composerapp     # the two servers, and the composer app
```

Name any layers to run only those. `tests/composer-app/browser.mjs` and `tests/composer-app/more.mjs` run the composer app, and `tests/composer-app/platform.mjs` a person's own platform screens, in Chrome or WebKit, with the whole platform; `tests/launcher-browser.mjs` runs the launcher. They need `playwright-core`, so they are run by hand.

## Release

1. Change the platform. Parts built elsewhere are packed in, from `exp7-jrender/`:
   - renderer: `python3 tools/pack.py --html-in LEAN --src src --html-out LEAN` (`rust/tools/build_dl_index.sh` builds its wasm)
   - circuit language: `rust/tools/build_lang.sh`, then `python3 tools/embed_lang.py LEAN`
   - the code that runs an app, in the launcher and the viewer: `python3 tools/pack_launcher.py`
   - the platform's own screens, when `exp7-platform/screens/platform.exp7-app.json` changed: `python3 tools/pack_screens.py`, then the composer as below
   - the composer, when its screen (`screen/composer.exp7-app.json` is what of it is made in the composer) or `src/` changed: `npm run build` in `exp7-composer-mcp`, then `python3 tools/pack_composer.py`
2. Raise `SHELL_VERSION` in the platform and `version` in `release.json`, put the file's new SHA-256 there, and say what changed under `contains`.
3. Build both servers, run the tests, and open a pull request. Once it is merged to `main`, it is live.

## The Composer app

In Exp7, sign in and open **Composer** in the Apps list, on any device. It has your layouts, the same ones your agent's composer has. Draw boxes, write their briefs, add pictures, and press **Send**. No agent listens there, so what you sent waits in the layout. Tell your agent "build what I sent in Exp7": it finds it with `list_sent` and builds it. You see which box it is on and what it built within seconds, with nothing pressed, and can go on changing the layout meanwhile: [Live, with your agent](exp7-composer-mcp/README.md#live-with-your-agent). What it can and can't do: [In the Exp7 app](exp7-composer-mcp/README.md#in-the-exp7-app).

In Preview, **My real data** runs what is built on your own data, as this device has it, and **Finished file** gives you the app's file to keep (1.8.244): [In the Exp7 app](exp7-composer-mcp/README.md#in-the-exp7-app).

Build the composer's server again when you get a new version: one from before 1.8.242 leaves out a layout that has something waiting, and one from before 1.8.243 can't show which box it is on.

## Your own platform

The top bar, the Apps list and the Account page are an app too, made in the composer. Change them without touching this repo:

1. In the composer, press **+** and open **Platform**. With a layout `platform` there already, that one opens.
2. Change it with your agent as any app, and press **Push app**. It goes to your data repo, as `layouts/platform.json`. Like any pushed app it can be read by anyone if that repo is public.
3. At its next sync Exp7 uses it on each of your devices, and asks whether to keep it. It is not in the Apps list. On the Account page, **Original screens** and **My screens** go from one to the other.

To share yours, people paste `exp7-app:YOUR_LOGIN/exp7-app-data/platform` on their Account page, under **People**. Exp7 asks them first, and again each time yours changes and they take it. Screens run sealed, as any app, and can't read the GitHub key. But they can ask Exp7 to add a person to an app, delete an app or sign out, so use only those of someone you trust.

With screens of your own, the rest of the platform still comes from this repo and is still updated. Changes to the original screens don't reach yours. For the rest of the platform, read on.

### The rest of it too

The launcher is the same for everyone. After the sign-in it looks for a platform in your own data repo first, and opens the one from here when there is none.

1. Ask your agent to change `exp7-platform/exp7-platform-lean.html` in the copy of this repo on your computer, the one the composer's server runs from. Have it raise `SHELL_VERSION` there and run the tests.
2. Tell it to push your platform: the composer's tool `push_platform` puts the file and its release in `engine/` of your data repo. Anyone can read it there if that repo is public.
3. At your next sign-in the launcher asks whether to open it, on each device, and again each time it changed, since it is given your GitHub key. **Use the original Exp7**, on the launcher's first page, goes back, also when yours does not start.

Updates of the original stop reaching you then: have your agent bring them in (`git pull`, or merge), and push again. `push_platform` with `back` takes yours out for good. It takes the launcher from 1.8.253 or later; an older one opens the original only. Views you share are still opened with the original, by the viewer.

## Your own composer

The composer is made in the composer too, one part at a time. So far that is its toolbar (the tabs, the buttons and the bar behind them), the line at the bottom (what it says, and its buttons), the box list with the pages under it, and the panel (name, brief, images, Change this, New layout and Push app), the position numbers, and what is drawn over the artboard (the outline of what is picked, its handles, and the marks). They are boxes of a layout named `composer`, and the composer runs them as it runs any built box.

1. In the composer, press **+** and open **Composer**. With a layout `composer` there already, that one opens.
2. Change any box on the bar, or the boxes Status line, Box list, Name and brief, Reference images, Change this, New layout, Push app, Position and size and Artboard, or put another on one of them: brief it and press **Send**, or ask your agent. In Preview they work on made-up layouts.
3. In Preview, press **Push app**. It is written to `layouts/composer.json` in your data repo, and the composer uses it from the next time it opens: in the chat, and in Exp7.

**Use the original**, at the bottom right, brings back what comes with the composer till you open it again. That button is the composer's own, and so is the red line that says when a box fails, so a screen that fails can always be put away.

Showing what is built and hearing the drags stay the composer's own, so a box can't take them away: Artboard draws what is seen of them, and can set the artboard's colors. What a box is told and may ask is in [Your own composer](exp7-composer-mcp/README.md#your-own-composer).

## Connect the two servers to an agent

Both run on your computer over stdio, for any agent that can start a local MCP server. Use full paths (`which node`, `which gh`); `~` is not understood. Sign in first with `gh auth login`.

```json
{ "mcpServers": {
  "exp7-composer": { "command": "/path/to/node", "args": ["/path/to/repo/exp7-composer-mcp/dist/server.js",
    "--home", "/path/to/apps-mcp", "--platform", "you/exp7-app-data", "--gh", "/path/to/gh"] },
  "exp7-apps": { "command": "/path/to/node", "args": ["/path/to/repo/exp7-apps-mcp/dist/server.js",
    "--home", "/path/to/apps-mcp", "--platform", "you/exp7-app-data", "--gh", "/path/to/gh"] } } }
```

- **Claude Desktop:** Settings, Developer, Edit Config. Merge this in, then quit and open Claude again.
- **Cursor:** the same JSON in `~/.cursor/mcp.json`.
- **Grok Bot:** Add a custom connector, choose **This computer**: `node`'s full path as the command, the rest as arguments. It runs on your own Mac, so it works only while the Mac is awake and Grok Bot is running. Grok Bot doesn't draw MCP Apps screens, so the composer's screen doesn't show there; use the **Composer** app in Exp7 beside it. Its tools work, including those marked "Screen only". Tested 2026-12-31 with both servers: `list_apps`, `list_layouts`, `read_layout`, `create_layout`, `write_result` and `finish_layout`.
- **Anything else:** the same command and arguments. The composer's screen needs an agent that supports MCP Apps, or use the **Composer** app in Exp7; the apps MCP has no screen.

`--home` is one folder for both servers, made for you: your key is there. **No key goes in a config, a command or a chat.** An app is off until you switch it on, in a terminal:

```bash
alias exp7-apps='node /path/to/repo/exp7-apps-mcp/dist/server.js --home /path/to/apps-mcp'
exp7-apps --set-key         # paste the key code, unseen: in Exp7, open an app, then your account page, Copy key code
exp7-apps --on budget       # an agent may ask this app; add --changes to let it change it
exp7-apps --status
```

The key code is then in `key.json` in that folder, readable by your user alone. `--off budget` and `--forget-key` undo it. The composer opens your layouts with the same key; without it, it says so and does nothing.

[Optional: wake your agent when you press Send](exp7-composer-mcp/README.md#optional-wake-your-agent-when-you-press-send) describes an add-on for an agent that is not already listening.

Your layouts are still in a folder on your computer? The composer goes on working with it (`--dir FOLDER` in place of `--home FOLDER`) until you move them: [Move your layouts](exp7-composer-mcp/README.md#move-your-layouts-into-your-data-repo). Each server's own README has the rest.
