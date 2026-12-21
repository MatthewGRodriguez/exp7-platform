<script type="text/markdown" data-skill="exp7-setup">
---
name: exp7-setup
description: Set up the whole Exp7 workflow system (bridge, composer pack, page, gates) from this one html file alone, verify it, and use it. Written for an agent that has only read this file.
---

# Set up everything from this one file

This html file carries every part of the system. Nothing else is needed from the repo. Parts, all inside this file:

1. **The bridge** (a Node 24 program, zero npm dependencies): the inert block marked `data-exp7-bridge`. Version and SHA-256 are in the manifest block (`data-exp7-manifest`).
2. **The composer pack** (the layer prompt window with the gates inside each chain entry, gizmos, layers, view store, JRender with projective groups, the Exp7 platform lean page, cursors and gizmo art): the inert blocks marked `data-exp7-pack` (one per file, gzip + base64, each with its SHA-256, all listed in the manifest).
3. **The setup tool** (`verify`, `pack`, `health`): the block marked `data-exp7-setup`.
4. **The page** (this file, opened in a browser): connects to the bridge by WebSocket, runs the page stages, relays Matthew's real gate clicks.

## What the machine needs

- Node 24 (stdlib only). Check with `node -v`.
- Loopback only: nothing leaves 127.0.0.1. No network is used by the setup tool except `health` against 127.0.0.1.
- Optional apps, found by the bridge on PATH or in /Applications (or ~/Applications). A missing app fails alone and is shown as unavailable in `cli.status`; the page and gates still work without them:
  - SolidCraft, DesignCraft, PhotoCraft, AniCraft: `<name>-cli mcp ...` servers. The bridge starts each one confined to the sandbox folder and lists their tools (MCP protocol 2025-06-18) next to its own.
  - Blender (Cycles) for pipeline stage 3 and the cube/box renders; macOS runs it under `/usr/bin/sandbox-exec` with a fixed profile. Inkscape for svg/png export. Moho for `moho -r` renders of a template bundled inside Moho.app. git, python3 for the allowlisted read-only clones and the platform extract/pack tools.
- A browser to open this file: Safari or the Shortcuts WKWebView (the acceptance host, WebGPU on) or Chrome. Open it as a file (origin null or file:), never from a web server.

## Steps (copy exactly; replace PATH with where this file is saved, e.g. ~/exp7/exp7-workflow.html)

1. Save this file as PATH. Work from its folder.
2. Verify the embedded parts. This checks the bridge block and every pack file against the manifest and fails on any difference:

```
node --input-type=module -e 'import{readFileSync as r}from"node:fs";const f=process.argv.find(a=>a.endsWith(".html"));const h=r(f,"utf8");const m=h.match(/^<script type="text\/plain" data-exp7-setup>\n([\s\S]*?)^<\/script>/m);if(!m)throw new Error("no data-exp7-setup block");await import("data:text/javascript;charset=utf-8;base64,"+Buffer.from(m[1],"utf8").toString("base64"))' ./exp7-workflow.html verify
```

3. Write the composer pack next to the page (folder `composer/` beside the html; or any folder with `--dir D` and then start the bridge with the environment variable `EXP7_COMPOSER_DIR=D`). It refuses to overwrite a different existing file unless you add `--force`; it re-checks every written file. Same one-liner, last word `pack` (add `--dir D` or `--force` after it):

```
... ./exp7-workflow.html pack
```

4. Start the bridge. The page has the exact one-liner in its Start the bridge section (textarea `bridgeCmd`); it reads the bridge block from this file, writes nothing to disk and listens on 127.0.0.1 only. Use any free port (default 8978). Isolation for tests: run it with `HOME=/some/empty/dir` so its sandbox (`~/Downloads/exp7-workflow-sandbox/`), gates and saved prompts (`.../persist/`) and token all live under that folder, and load the page with `?pstore=SOMENAME` so the page's saved prompts use a different store name than the default `main`. Never run a test against another person's live port.
5. Health check (the bridge must be running; the call checks the version and that `/composer/` serves the byte-identical pack):

```
... ./exp7-workflow.html health --port 8978
```

   `curl -s http://127.0.0.1:PORT/health` should say ok true, name exp7-workflow-bridge, the version in the manifest, and a toolCount (97 with the four Craft helpers found and no page connected; 109 once the page is connected; fewer when apps are missing).
6. Open the page (file://.../exp7-workflow.html), set the same Port, press Connect to bridge. The page shows connected, and `pageConnected` is true in /health. (For a test host that cannot click: `file://.../exp7-workflow.html?composer-proof=1&port=PORT&connect=1` connects to that loopback port on load and runs the host proof.)
7. Open the composer (Open the composer button, or the Layers prompt window of a layer). A prompt typed into a layer's prompt window is a brief the agent reads with `brief.get`.

## The token (no secret is in this file)

On start the bridge makes a random call token (24 random bytes, hex), keeps it in memory, hands it to the page in the WebSocket hello, and writes it to `~/.exp7-workflow/bridge-PORT.token` (folder 700, file 600). It is never logged, never in this file, never in a commit. `POST /call` needs it in header `x-exp7-token`. Read it from that file in your own shell; do not paste it anywhere.

## Safety rules the bridge enforces (do not work around them)

- Loopback only: every non-loopback socket is closed. WebSocket Origin must be null, empty or file:. HTTP origins are checked too.
- File reads and writes are confined to the sandbox folder. No arbitrary shell: only a fixed allowlist of command templates (`cli.run`, `pipeline.*`).
- Caps and timeouts: tool calls to the page or an MCP helper time out after 120 s; allowlisted CLI templates default to 120 s; the Blender job for a pipeline run allows 15 min (stage 3 free path: 6 h, Blender); an authored script is limited to 64 KB; `gate.wait` returns after at most 25 s (poll it); composer files over 32 MB are not served.
- Gates: `gate.open` shows a decision card inside the entry of that layer prompt; only a real (trusted) click by the person on Approve or Request changes decides it. An agent never approves a gate. Silence is not approval. A gate approved for an older run is ignored; a new run needs a fresh gate. Gate state persists under the sandbox `persist/` folder and survives a bridge restart.
- Stage scripts (for example `look.py`) are written by the agent into `pipeline/<brief id>/authored/`, shown on the gate with their SHA-256, and run only if their exact bytes were approved.

## Using the system (after the page is connected)

HTTP: `GET /health`, `GET /tools`, `POST /call` with `{"name": TOOL, "arguments": {...}}` and the token header. The main tools: `brief.get`, `brief.set_status`, `refs.put` (stage 0 references with source and licence), `pipeline.set_spec`, `pipeline.status`, `pipeline.run_stage`, `gate.open`, `gate.status`, `gate.wait`, `report.get`, `sandbox.*`, `cli.status`, `cli.run`. The same tools are served as an MCP stdio server by the same program. Stages run in order; a gated stage runs only after a fresh approved gate; each stage fails alone.

## Verify the whole setup

- `verify` all PASS, `pack` writes every file the manifest lists, `health` all PASS.
- Page: connected, Open the composer shows the layers view; a gate opened with `gate.open` appears inside the owning entry of the layer prompt window (newest first) with Approve / Request changes; approving with a real click makes the composer ticker run that stage.
- Tests in the repo (not needed to run the system): `tests/exp7-composer/gate-e2e/` (real-mouse Chrome end to end on a test bridge) and `tests/exp7-setup/`.

## Known limits

- Real clicks are needed to approve: synthetic clicks are refused on purpose, so a headless WKWebView cannot approve.
- Apps (SolidCraft, Blender, Moho, ...) are not in this file; they are third-party. The bridge shows each as found or missing.
- The embedded Exp7 platform lean page (`gizmo-probe/lean-1.8.125.html`) is the page the composer's live views come from; the page's own JRender (exp7-jrender main 8be9160) has no projective groups, so the composer uses the renderer in the pack (exp7-jrender with PR #53, commit a47f807).
</script>
