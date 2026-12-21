exp7-setup: tests/exp7-workflow.html sets the whole system up from that one file (Nov 29)

In the html: the bridge (data-exp7-bridge, 0.9.8), the setup tool (data-exp7-setup), a manifest (data-exp7-manifest: SHA-256 of the bridge source and of every
pack file) and the composer pack (data-exp7-pack blocks, gzip+base64), plus the agent-readable steps (data-skill="exp7-setup") and a visible section.

Files here
  setup-script.mjs   the source of the data-exp7-setup block (verify | pack | health). Node 24 stdlib only; no network but 127.0.0.1 for health; never reads a token.
  skill-block.md     the source of the data-skill="exp7-setup" block (steps, token rule, safety rules, caps, limits).
  build-embed.mjs    node build-embed.mjs <html> <pack-dir>: regenerates the manifest, setup block and pack blocks between the exp7-setup:begin/end markers.
                     Deterministic; refuses if the bridge block's SHA-256 would change. <pack-dir> is the composer pack (the files in the manifest);
                     it can be rebuilt from the html itself with `pack`.
  setup.test.mjs     node tests (isolated temp HOME, random port, never 8978): manifest/blocks, bridge SHA-256, tamper checks, pack, bring-up from the html alone.
  mac-proof.sh       the proof on the Mac with only the html in a clean folder and an empty isolated HOME: verify, pack, start the bridge with the page's own
                     one-liner, health, real-mouse Chrome e2e (gate-e2e/e2e-gates.mjs), stills (shot.mjs), WKWebView host proof with ?port=N&connect=1.
  shot.mjs           stills of the standalone page.
  evidence-2026-11-29/   results of that proof (stills, e2e result, WKWebView result, excerpt of the test bridge log; no token).

When the bridge changes: bump BRIDGE_VERSION, update BRIDGE_SHA256 in setup.test.mjs on purpose, rerun build-embed.mjs.
