# Evidence classes

Labels used across this documentation tree. Prefer labeling over soft wording like “seems fine.”

| Label | Meaning | Acceptance use |
|-------|---------|----------------|
| **[REQ]** | Matthew stated it as a requirement (date noted when known) | Binding product/process rule until he changes it |
| **[MEAS]** | Measured on a known machine or via exact public HTTP (status, headers, bytes, SHA) | Facts about that measurement only |
| **[USER-HW]** | Matthew reported from his Mac or other personal hardware | Only source for rendering/UX device verdicts |
| **[MOCK]** | jsdom, fake IndexedDB, mocked GitHub, CPU GPU recorder, headless/cloud browser without Mac confirmation | Development signal only; **not** visual/Mac acceptance |
| **[CLAIM]** | Cursor/cloud agent or PR body asserted a result | **Not accepted** until re-verified; especially never equals [USER-HW] |
| **[OPEN]** | Unresolved question or gap | Do not close by assumption |
| **[PENDING]** | Expected inbound material (e.g. Lore package) not yet available | Do not invent contents |

## Hard rules derived from history [REQ]

1. **Never fabricate** pass results, hosted releases, presets, or Mac/visual/GitHub outcomes from mocks.  
2. **Checksum ≠ publisher trust.** SHA-256 proves file↔manifest match, not who should be trusted with keys.  
3. **Box browser previews are not Exp7 visual proof.** Managed Chrome may block loopback; box often has no usable GPU adapter. Deliver HTML for Safari on Matthew’s Mac.  
4. **Inferring `main` from PR text is a failure mode.** Always re-read the commit and files.

## E7C2 stored form (1.8.186; E7C1 before it): how it is labelled

- The decision that the binary form is the only stored form is **[REQ]** (Matthew, 2026-12-13, "let's not make the compact optional"). Reworking it so it beats JSON and the structured clone is also **[REQ]** (Matthew, 2026-12-13, "Maybe we continue to improve the binary so it's actually better than the json").
- Its costs in runtime-upgrade.md ("Before and after") are **[MEAS]** on the box in headless Chrome 157 (a real IndexedDB, SwiftShader). They are not Safari or the Mac. The structured-clone size is V8's serialized size counted in Node. The 2,000-item write is reported as not faster than the structured clone (1.9 against 1.6 to 2.1 ms). It must not be called a win.
- Exactness is **[MEAS]** in Node (tests/layer-codec.mjs: round trips plus a seeded fuzz). The GitHub tip in the Christmas viewer live-edit check is **[MOCK]**.
- Whether it is acceptable on the Mac and in Shortcuts is **[USER-HW]**, **[OPEN]** until docs/user-hw-1.8.186.md step 0 and the `codec` field come back.


The historical handoff indexes paths such as `/workspace/deliver/...` on **Grok Bot’s box**. Those paths are **not** present on a Cursor VM unless separately attached. Treat them as an **evidence index**, not as files in this repository.
