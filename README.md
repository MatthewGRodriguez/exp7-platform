# Exp7

Small apps of your own, made with an AI agent. You draw an app as named boxes with briefs, the agent builds what goes in them, and it runs on your phone and computer. Its data is encrypted in a GitHub repo of yours.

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

1. The composer writes an app to `layouts/ID.json` in your data repo (`exp7-app-data`), with GitHub's own `gh`.
2. The launcher reads `exp7-platform/release.json` from this repo, branch `ue6-main`, without a key. It refuses a platform whose SHA-256 differs, and keeps the last one for when you are offline.
3. The platform lists your apps and runs each one sealed off from the page, your GitHub key and the network. It sends their data, encrypted, to `exp7-app-v1/apps/layout_ID/atlas.sealed.json`.
4. The apps MCP opens that backup on your computer, runs the app there out of sight, and passes on what the app answers.

Both servers take the code they share with the platform out of its HTML file when they are built. So keep the folder names, and build them again after the platform changes.

## Build and test

Node 22 or newer. The apps MCP runs apps on macOS, and on Linux where `unshare --user --map-root-user --net true` works.

```bash
(cd exp7-composer-mcp && npm ci && npm run build)
(cd exp7-apps-mcp && npm ci && npm run build)
cd exp7-jrender
node tests/run.mjs static bounds screens rollback journeys states app demo lang userapps keep layouts launcher viewer paused perf idle chrome lower exec resident jfgpu codec host appsmcp together composermcp composeronline xform frames paints
```

With no names, `run.mjs` also runs `art`, `glyphs`, `views`, `journal` and `testpage`, which compare with files that are not in this repo, and fail.

## Release

1. Change the platform. Parts built elsewhere are packed in, from `exp7-jrender/`:
   - renderer: `python3 tools/pack.py --html-in LEAN --src src --html-out LEAN` (`rust/tools/build_dl_index.sh` builds its wasm)
   - circuit language: `rust/tools/build_lang.sh`, then `python3 tools/embed_lang.py LEAN`
   - the code that runs an app, in the launcher and the viewer: `python3 tools/pack_launcher.py`
2. Raise `SHELL_VERSION` in the platform and `version` in `release.json`, put the file's new SHA-256 there, and say what changed under `contains`.
3. Build both servers, run the tests, and open a pull request. Once it is merged to `ue6-main`, it is live.

## Connect the two servers to an agent

Both run on your computer over stdio, for any agent that can start a local MCP server. Use full paths (`which node`, `which gh`); `~` is not understood. Sign in first with `gh auth login`.

```json
{ "mcpServers": {
  "exp7-composer": { "command": "/path/to/node", "args": ["/path/to/repo/exp7-composer-mcp/dist/server.js",
    "--dir", "/path/to/layouts", "--platform", "you/exp7-app-data", "--gh", "/path/to/gh"] },
  "exp7-apps": { "command": "/path/to/node", "args": ["/path/to/repo/exp7-apps-mcp/dist/server.js",
    "--home", "/path/to/apps-mcp", "--platform", "you/exp7-app-data", "--gh", "/path/to/gh"] } } }
```

- **Claude Desktop:** Settings, Developer, Edit Config. Merge this in, then quit and open Claude again.
- **Cursor:** the same JSON in `~/.cursor/mcp.json`.
- **Grok Bot:** Connect apps, Add a custom connector, Type **Command**: `node`'s path as the command, the rest as arguments. By its documentation this runs on the Bot's own cloud computer, so the repo, `gh` and the key code would have to be there, and the composer shows no screen.
- **Anything else:** the same command and arguments. The composer's screen needs an agent that supports MCP Apps; the apps MCP has no screen.

The layouts folder must exist. `--home` is made for you. **No key goes in a config, a command or a chat.** An app is off until you switch it on, in a terminal:

```bash
alias exp7-apps='node /path/to/repo/exp7-apps-mcp/dist/server.js --home /path/to/apps-mcp'
exp7-apps --set-key         # paste the key code, unseen: in Exp7, open an app, then your account page, Copy key code
exp7-apps --on budget       # an agent may ask this app; add --changes to let it change it
exp7-apps --status
```

The key code is then in `key.json` in that folder, readable by your user alone. `--off budget` and `--forget-key` undo it. Each server's own README has the rest.
