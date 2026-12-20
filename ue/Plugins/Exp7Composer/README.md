# Exp7Composer: the composer's agent bridge as an Unreal MCP toolset

Exp7's own plugin for the UE6 fork `exp7-platform`, the first step of the composer's integration with Unreal (botnotes,
2026-12-20). It gives an agent, through the editor's built-in Unreal MCP server, what the bridge script
(`exp7-bridge.py`, the lean's `composer-bridge` block) lets it do today, on the same drafts folder:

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
- The browser composer still reaches the drafts through the bridge script on port 47807; this plugin does not serve that
  port. Both write the same files, so what the agent writes through Unreal is what the composer reads.
- The folder: the console variable `exp7.Composer.DraftsFolder`, or `~/Exp7/drafts` (the bridge's own default) when it is
  empty. It must be a folder the bridge script made (it holds `.exp7-bridge-code`, which this plugin never reads, and
  `apps/`); otherwise every tool but `Bridge` fails and says to start the bridge once with `--dir`.
- `Source/Exp7Composer/Private/Exp7BridgeCore.*` is standard C++ with no engine headers, so the exp7-jrender tests build
  and run it against the real bridge script (`node tests/run.mjs uecomposer`). The rest is the editor module.

## EULA

No Epic code is in this folder. The plugin is built only inside the fork, which is an independently maintained fork of
Unreal Engine and keeps the Unreal Engine EULA (`LICENSE.md`, `LICENSE.txt`) at its root; what is built from it is under
that EULA. It depends on two experimental, NoRedist engine plugins (Toolset Registry, Unreal MCP), so it is editor-only and
never goes into a packaged build. Nothing is pushed to the fork for it.

## Build and try it on the Mac

1. Put the plugin in the fork checkout as an engine plugin, as a local link that is not committed:
   `ln -s ~/Home/Dev/exp7-jrender/ue/Plugins/Exp7Composer ~/UnrealEngine-ue6/Engine/Plugins/Exp7Composer`
   (use the paths of your exp7-jrender and fork checkouts).
2. Build the editor: from the fork, `Engine/Build/BatchFiles/Mac/Build.sh UnrealEditor Mac Development`.
3. Open the editor, turn on **Exp7 Composer Bridge** under Edit > Plugins (Exp7), and restart. Start the MCP server in its
   settings (Unreal MCP is off until started; default `http://127.0.0.1:8000/mcp`).
4. The live test, with the bridge script stopped (it uses port 47807 itself) and a throwaway folder:
   in the editor console `exp7.Composer.DraftsFolder /tmp/exp7-uetest/drafts`, then in exp7-jrender
   `EXP7_UE_MCP=http://127.0.0.1:8000/mcp EXP7_UE_DRAFTS=/tmp/exp7-uetest/drafts node tests/run.mjs uecomposer`.
5. For real use, clear the console variable (back to `~/Exp7/drafts`), start the bridge script as the composer's prompt
   says, and connect the agent to the editor's MCP server, for Claude Code
   `claude mcp add --transport http unreal http://127.0.0.1:8000/mcp`.
