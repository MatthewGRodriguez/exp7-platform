# Exp7Composer: the composer's agent bridge in the Toolset Registry

This editor module is Exp7's code, placed inside Epic's experimental Toolset Registry plugin in this independently
maintained fork of Unreal Engine. It registers the `Exp7Composer` toolset (Bridge, ListDrafts, ReadDraft, WriteDraft,
ReadArt, WriteArt) that the Unreal MCP server offers to agents, on the drafts folder that the console variable
`exp7.Composer.DraftsFolder` names, or `~/Exp7/drafts` when it is empty.

- Project standard: the fork follows Unreal Engine licensee practice. Exp7 code may live inside Epic's engine and plugin
  source, as here, under the Unreal Engine EULA (`LICENSE.md`, `LICENSE.txt` at the root), and the fork stays labelled as
  an independently maintained fork of Unreal Engine.
- It moved here from the separate plugin `ue/Plugins/Exp7Composer` in exp7-jrender, because an engine source module
  cannot depend on the Toolset Registry, which is a plugin. The module is the same code. The Toolset Registry and Unreal
  MCP are NoRedist, so this stays editor-only and never goes into a packaged build.
- `Private/Exp7BridgeCore.*` is standard C++ with no engine headers. The exp7-jrender tests build it against the real
  bridge script (`node tests/run.mjs uecomposer`); keep this copy and exp7-jrender's in step.
- Strict fail and carry on: every tool call fails alone with `[status] why`, and if the registry is missing or refuses
  the toolset, the editor logs it and carries on without these tools.
