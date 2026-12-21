# Exp7Composer: the composer's agent bridge as an Unreal MCP toolset

Exp7's composer bridge for the UE6 fork `exp7-platform`, the first step of the composer's integration with Unreal (botnotes,
2026-12-20). It gives an agent, through the editor's built-in Unreal MCP server, what the bridge script
(`exp7-bridge.py`, the lean's `composer-bridge` block) lets it do today, on the same drafts folder.

**In the fork it is a module of Epic's Toolset Registry plugin**, `Engine/Plugins/Experimental/ToolsetRegistry/Source/Exp7Composer`
(fork branch `local/exp7-composer-source`, local only), not this separate plugin. This folder is the copy the exp7-jrender
tests check; keep the two in step. The tools:

| Tool | Access | What it does |
| --- | --- | --- |
| `Exp7Composer.Bridge` | read | Says `exp7-bridge/1`, the composer version (11) and the drafts folder. |
| `Exp7Composer.ListDrafts` | read | View or app drafts: id and SHA-256, at most 64 by name, and how many are left. |
| `Exp7Composer.ReadDraft` | read | One draft as text, with its SHA-256. |
| `Exp7Composer.WriteDraft` | write | One whole draft, checked as the bridge's PUT checks it (format, id, 1 MiB, 64 drafts). |
| `Exp7Composer.ReadArt` | read | An art file of a layer's run, `art/VIEW/LAYER/RUN/PATH`, as base64. |
| `Exp7Composer.WriteArt` | write | An art file the agent made for a layer's run, as text or base64 (at most 2 MiB). |

- Every tool but `Bridge` takes `composer`, the version the agent's setup prompt names; any other fails, as a bridge for
  another composer fails. Each tool takes exactly its arguments.
- Never the atlas repo, never a delete (removing a view or an app is the person's, in the composer), nothing the person
  approves: the composer shows what the agent wrote as a draft, and the person approves every stage there.
- Strict fail and carry on: every call fails alone with `[status] why` (the bridge's 400, 404 or 413). A failed write
  leaves the file as it was (a `.tmp` file, then a rename). If the Toolset Registry is missing or refuses the toolset, the
  editor logs it and carries on without these tools.
- **The editor is the bridge** (step 2, 2026-12-21): when it starts, the module serves `exp7-bridge/1` on
  `127.0.0.1:47807` on the drafts folder, so the browser composer connects to the editor and no bridge script runs. Every
  request is answered exactly as the bridge script answers it (status, body, CORS headers, files): the same code file
  (`.exp7-bridge-code`, made once with mode 0600, or the script's own read as it is), the same Host and code checks, the
  same limits and errors. A peer that is not this computer gets 403. If the port is taken (the bridge script is running),
  the editor logs that and carries on; the tools still work. The console variable `exp7.Composer.ServeBridgeAtStart`
  (default on) and the command `exp7.Composer.Bridge start|stop|status` control it. The bridge code is in the log.
- The folder: the console variable `exp7.Composer.DraftsFolder`, or `~/Exp7/drafts` (the bridge's own default) when it is
  empty. Serving the bridge makes it (with `apps/` and the code file) as the script does. The tools need a folder made that
  way; otherwise every tool but `Bridge` fails and says so.
- **The composer's setup prompt as an agent skill** (step 3, 2026-12-21): `skills/exp7-composer/SKILL.md` is the
  composer's own prompt, word for word, after a short preface: the editor is the bridge, so the agent skips the steps that
  start it, and uses these tools with `composer: 11`. The Toolset Registry publishes it to agents when
  `AgentMarkdownSkills.Enabled` is on. It is made from the lean by `node tools/ue/make_skill.mjs`; when the composer
  changes, the ueskill tests fail until it is made again.
- `Source/Exp7Composer/Private/Exp7BridgeCore.*` and `Exp7BridgeServe.cpp` are standard C++ with no engine headers, so the
  exp7-jrender tests build and run them against the real bridge script (`node tests/run.mjs uecomposer uebridge`). The rest
  is the editor module (`Exp7ComposerModule.cpp`, `Exp7ComposerToolset.*`, `Exp7ComposerBridgeServer.*`).

## EULA and the project standard

The fork follows Unreal Engine licensee practice: Exp7 code may live inside Epic's engine and plugin source, as this
module now does inside the Toolset Registry plugin. The fork is an independently maintained fork of Unreal Engine and
keeps the Unreal Engine EULA (`LICENSE.md`, `LICENSE.txt`) at its root; what is built from it is under that EULA. The
files in this folder carry no Epic copyright (the uecomposer tests check that). The Toolset Registry and Unreal MCP are
experimental and NoRedist, so the module is editor-only and never goes into a packaged build. Nothing is pushed to the
fork for it.

## Build and try it on the Mac

0. Copy into the fork's module (`Engine/Plugins/Experimental/ToolsetRegistry/Source/Exp7Composer`) the files that changed:
   `Exp7BridgeCore.h/.cpp`, the new `Exp7BridgeServe.cpp` and `Exp7ComposerBridgeServer.h/.cpp`, `Exp7ComposerModule.cpp`,
   and add `"HTTPServer"` and `"Sockets"` to that module's Build.cs, as this folder's `Exp7Composer.Build.cs` has them. Copy
   `skills/exp7-composer/SKILL.md` to `Engine/Plugins/Experimental/ToolsetRegistry/skills/exp7-composer/SKILL.md`.
1. In the fork, on `local/exp7-composer-source`, build the editor:
   `Engine/Build/BatchFiles/Mac/Build.sh UnrealEditor Mac Development`. Do not also link this folder in as
   `Engine/Plugins/Exp7Composer`: two modules named Exp7Composer collide.
2. Open the editor. The module loads with the Toolset Registry and logs
   `Exp7Composer: the composer's bridge tools are offered`. In this build the Unreal MCP server starts by itself at
   `http://127.0.0.1:8000/mcp`.
3. The live tests, with the bridge script stopped and a throwaway folder that holds no drafts. In the editor console:
   `exp7.Composer.DraftsFolder /tmp/exp7-uetest/drafts`, `exp7.Composer.Bridge stop`, `exp7.Composer.Bridge start`, and
   `AgentMarkdownSkills.Enabled 1` then `AgentMarkdownSkills.Refresh`. Then in exp7-jrender (with `EXP7_LEAN=...` if no
   exp7-platform checkout sits next to exp7-jrender). The tests run the bridge script on a stand-in port (47817), so the
   editor keeps 47807 throughout:
   `EXP7_UE_MCP=http://127.0.0.1:8000/mcp EXP7_UE_DRAFTS=/tmp/exp7-uetest/drafts node tests/run.mjs uecomposer`, then
   `EXP7_UE_BRIDGE=1 EXP7_UE_DRAFTS=/tmp/exp7-uetest/drafts node tests/run.mjs uebridge` on a fresh empty folder (stop,
   delete the folder, start; after a stop the editor may need about 30 seconds before it can take 47807 again, which is
   kept on purpose so two editors never share the port), then `EXP7_UE_MCP=http://127.0.0.1:8000/mcp node tests/run.mjs ueskill`.
4. For real use, clear the console variable (back to `~/Exp7/drafts`) and restart the bridge in the editor
   (`exp7.Composer.Bridge stop`, then `start`), give the composer the bridge code from the log, and connect the agent to
   the editor's MCP server, for Claude Code `claude mcp add --transport http unreal http://127.0.0.1:8000/mcp`.
5. After changing a file here, copy it to the fork's module (or the other way), rebuild, and rerun the live test.
