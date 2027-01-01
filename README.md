# Exp7

Small apps of your own, made with an AI agent. You draw an app as named boxes with briefs, the agent builds what goes in them, and it runs on your phone and computer. Its data is encrypted in a GitHub repo of yours.

The code is released into the public domain under the [Unlicense](LICENSE). Parts made by others keep their own licences: the DejaVu Sans and Source Sans 3 fonts, whose licence texts are inside `exp7-platform/exp7-platform-lean.html` (the same fonts are in `exp7-jrender/src/fonts/`), and the npm packages the two servers download.

## The parts

| Folder | What it is |
|---|---|
| `exp7-platform/` | The platform: one HTML file that runs the apps. `release.json` names its version and SHA-256. `exp7-paused-apps.json` holds two retired apps, read only if one is opened |
| `launcher/` | `exp7-launcher.html` signs in, downloads the platform, checks it and opens it. `exp7-viewer.html` shows one shared view to anyone, with no account. `screens/` are their screens |
| `exp7-composer-mcp/` | The composer, an MCP app: boxes and briefs in the agent's chat, and **Push app** |
| `exp7-apps-mcp/` | An MCP server through which an agent asks your apps things, and changes the ones you allow |
| `exp7-jrender/` | `src/` and `rust/`: JRender, the WebGPU renderer, and the circuit language. `tools/` packs them into the platform. `tests/`: all tests |
| `exp7-budget-studies/art/` | Source art of the platform's look and of its views |
| `docs/` | The circuit language, the design system, the launcher, the viewer |

How they fit:

1. The composer keeps your layouts in your data repo (`exp7-app-data`), sealed with the key of your apps, in `exp7-app-v1/composer/`. **Push app** writes an app to `layouts/ID.json` there, for anyone to read if the repo is public. Both go through GitHub's own `gh`.
2. The launcher reads `exp7-platform/release.json` from this repo, branch `main`, without a key. It refuses a platform whose SHA-256 differs, and keeps the last one for when you are offline.
3. The platform lists your apps and runs each one sealed off from the page, your GitHub key and the network. It sends their data, encrypted, to `exp7-app-v1/apps/layout_ID/atlas.sealed.json`.
4. The apps MCP opens that backup on your computer, runs the app there out of sight, and passes on what the app answers.

Both servers take the code they share with the platform out of its HTML file when they are built, and the composer uses the apps MCP's code for the key and the sealing. So keep the folder names, build both, and build them again after the platform changes.

## Build and test

Node 22 or newer. The apps MCP runs apps on macOS, and on Linux where `unshare --user --map-root-user --net true` works.

```bash
(cd exp7-composer-mcp && npm ci && npm run build)
(cd exp7-apps-mcp && npm ci && npm run build)
cd exp7-jrender
node tests/run.mjs                                                 # the platform, the launcher, the viewer, the renderer
node tests/run.mjs appsmcp together composermcp composersealed composeronline     # the two servers
```

Name any layers to run only those.

## Release

1. Change the platform. Parts built elsewhere are packed in, from `exp7-jrender/`:
   - renderer: `python3 tools/pack.py --html-in LEAN --src src --html-out LEAN` (`rust/tools/build_dl_index.sh` builds its wasm)
   - circuit language: `rust/tools/build_lang.sh`, then `python3 tools/embed_lang.py LEAN`
   - the code that runs an app, in the launcher and the viewer: `python3 tools/pack_launcher.py`
2. Raise `SHELL_VERSION` in the platform and `version` in `release.json`, put the file's new SHA-256 there, and say what changed under `contains`.
3. Build both servers, run the tests, and open a pull request. Once it is merged to `main`, it is live.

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
- **Grok Bot:** Add a custom connector, choose **This computer**: `node`'s full path as the command, the rest as arguments. It runs on your own Mac, so it works only while the Mac is awake and Grok Bot is running. Grok Bot doesn't draw MCP Apps screens, so the composer's screen doesn't show there. Its tools work, including those marked "Screen only". Tested 2026-12-31 with both servers: `list_apps`, `list_layouts`, `read_layout`, `create_layout`, `write_result` and `finish_layout`.
- **Anything else:** the same command and arguments. The composer's screen needs an agent that supports MCP Apps; the apps MCP has no screen.

`--home` is one folder for both servers, made for you: your key is there. **No key goes in a config, a command or a chat.** An app is off until you switch it on, in a terminal:

```bash
alias exp7-apps='node /path/to/repo/exp7-apps-mcp/dist/server.js --home /path/to/apps-mcp'
exp7-apps --set-key         # paste the key code, unseen: in Exp7, open an app, then your account page, Copy key code
exp7-apps --on budget       # an agent may ask this app; add --changes to let it change it
exp7-apps --status
```

The key code is then in `key.json` in that folder, readable by your user alone. `--off budget` and `--forget-key` undo it. The composer opens your layouts with the same key; without it, it says so and does nothing.

Your layouts are still in a folder on your computer? The composer goes on working with it (`--dir FOLDER` in place of `--home FOLDER`) until you move them: [Move your layouts](exp7-composer-mcp/README.md#move-your-layouts-into-your-data-repo). Each server's own README has the rest.
