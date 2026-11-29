Gates inside the context chain: end-to-end checks (Nov 29). Run on the Mac against a TEST bridge (own port 18979, never 8978) with
real mouse events in headless Chrome (isTrusted). Made-up fixtures only. playwright-core is installed next to the scripts (npm i playwright-core).
  e2e-gates.mjs  <port> <page.html> <spec.json> <outdir>   28 checks: page has no approve control; chain holds the gates; painted pixels; stills; real click approves; ticker runs the stage; typed note; untrusted click refused
  e2e-orphan.mjs <port> <page.html> <spec.json> <outdir>   a run the agent started with no prompt gets its own item in the chain with the gate inside
  runproof.mjs   <port> <out.json>                          all composer proofs (core, prompts, art, gates in chain) in Chrome against the pack the bridge serves
The page.html must sit next to a composer/ folder holding the pack (the bridge serves /composer/ from there); open it with ?pstore=<unique> so the view store is fresh.
