#!/usr/bin/env python3
"""Build provenance for exp7-platform-lean.html (runtime upgrade phase 4, exp7-platform 1.8.184; the paused apps' file from 1.8.201).

Maps every embedded block of the lean to where it comes from, with its size and SHA-256, and checks the size labels the lean
carries (jr-asset-sizes, the jrender block's header comment) against the bytes actually embedded.
  python3 tools/build_manifest.py --lean LEAN [--out MANIFEST.json] [--check]
Blocks built in this repo (exp7-jrender) are compared byte for byte with the file here and named with this repo's commit:
  jrender, jrender-images        src/jrender.js, src/jrender-images.js (what tools/pack.py writes back)
  jr-wasm, jr-font*              src/jrender.wasm, src/fonts/*.jrf (decoded from basE91)
  circuit-wasm                   rust/web/circuit.wasm (rust/tools/build_lang.sh)
Every other block is authored in the lean itself (exp7-platform); art and screens blocks are generated there from
exp7-budget-studies and exp7-app-data and are listed with their hash only (their generators are not in this repo).
--check exits 1 when a block built here differs from its file, or a size label in the lean is not the embedded size.
"""
from __future__ import annotations
import argparse, base64, hashlib, json, re, subprocess, sys
from pathlib import Path
TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
sys.path.insert(0, str(TOOLS))
import b91  # noqa: E402

SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)<\/script>", re.S | re.I)
ATTR_RE = re.compile(r'([a-zA-Z0-9-]+)="([^"]*)"')
BUILT_HERE = {
    "jrender": ("src/jrender.js", "js"), "jrender-images": ("src/jrender-images.js", "js"),
    "jr-wasm": ("src/jrender.wasm", "b91"), "jr-font": ("src/fonts/jr-font.jrf", "b91"), "jr-font-bold": ("src/fonts/jr-font-bold.jrf", "b91"),
    "jr-font-ss3": ("src/fonts/jr-font-ss3.jrf", "b91"), "jr-font-ss3-semibold": ("src/fonts/jr-font-ss3-semibold.jrf", "b91"),
    "circuit-wasm": ("rust/web/circuit.wasm", "b91"),
}
def sha(b: bytes) -> str: return hashlib.sha256(b).hexdigest()
def git(*a: str) -> str: return subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True).stdout.strip()

def main() -> int:
    ap = argparse.ArgumentParser(); ap.add_argument("--lean", required=True); ap.add_argument("--out"); ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    raw = Path(a.lean).read_bytes(); html = raw.decode("utf-8")
    commit = git("rev-parse", "HEAD"); dirty = bool(git("status", "--porcelain", "--", "src", "rust/web", "rust/lang/src"))
    blocks, problems, seen = [], [], {}
    for i, m in enumerate(SCRIPT_RE.finditer(html)):
        attrs = dict(ATTR_RE.findall(m.group(1))); body = m.group(2)
        key = attrs.get("data-exp7-shared") or attrs.get("id") or ("script-%d" % i)
        seen[key] = seen.get(key, 0) + 1
        if seen[key] > 1: key = "%s#%d" % (key, seen[key])
        b = body.encode("utf-8")
        row = {"block": key, "type": attrs.get("type", "text/javascript"), "bytes": len(b), "sha256": sha(b)}
        if key in BUILT_HERE:
            rel, kind = BUILT_HERE[key]; f = (ROOT / rel).read_bytes()
            if kind == "b91":
                data = b91.decode(body); row["decoded_bytes"] = len(data); row["decoded_sha256"] = sha(data); same = data == f
            else:
                same = (body[1:] if body.startswith("\n") else body).encode("utf-8") == f  # as tools/pack.py writes it
            row["upstream"] = {"repo": "MatthewGRodriguez/exp7-jrender", "path": rel, "commit": commit, "dirty": dirty, "file_sha256": sha(f), "same": same}
            if not same: problems.append("%s differs from exp7-jrender %s" % (key, rel))
        elif key.startswith("art-") or key.startswith("screens-") or key == "builtin-apps":
            row["upstream"] = {"repo": "MatthewGRodriguez/exp7-platform", "path": "exp7-platform/exp7-platform-lean.html", "generated_from": "exp7-budget-studies / exp7-app-data (generator not in exp7-jrender)", "same": None}
        else:
            row["upstream"] = {"repo": "MatthewGRodriguez/exp7-platform", "path": "exp7-platform/exp7-platform-lean.html", "authored_in_lean": True, "same": None}
        blocks.append(row)
    by = {r["block"]: r for r in blocks}
    # size labels the lean carries
    labels = {}
    m = re.search(r"window\.JR_WASM_BYTES=(\d+);window\.JR_FONT_BYTES=(\d+);window\.JR_FONT_BOLD_BYTES=(\d+);", html)
    if not m: problems.append("jr-asset-sizes not found")
    else:
        for name, val, blk in (("JR_WASM_BYTES", m.group(1), "jr-wasm"), ("JR_FONT_BYTES", m.group(2), "jr-font"), ("JR_FONT_BOLD_BYTES", m.group(3), "jr-font-bold")):
            want = by[blk]["decoded_bytes"]; labels[name] = {"label": int(val), "embedded": want, "ok": int(val) == want}
            if int(val) != want: problems.append("%s=%s but %s is %d bytes" % (name, val, blk, want))
    at = html.find('data-exp7-shared="jrender"')
    h = re.search(r"wasm (\d+) B, sha256 ([0-9a-f]{64})", html[at:at + 2000]) if at >= 0 else None
    if not h: problems.append("the jrender header comment names no wasm size and sha256")
    else:
        ok = int(h.group(1)) == by["jr-wasm"]["decoded_bytes"] and h.group(2) == by["jr-wasm"]["decoded_sha256"]
        labels["jrender header"] = {"label": "%s B, %s" % (h.group(1), h.group(2)[:12]), "embedded": "%d B, %s" % (by["jr-wasm"]["decoded_bytes"], by["jr-wasm"]["decoded_sha256"][:12]), "ok": ok}
        if not ok: problems.append("the jrender header comment says wasm %s B %s, embedded is %d B %s" % (h.group(1), h.group(2)[:12], by["jr-wasm"]["decoded_bytes"], by["jr-wasm"]["decoded_sha256"][:12]))
    # 1.8.201: the paused apps' packages and Budget's scripts and data are in exp7-paused-apps.json beside the lean, which the lean
    # names by its SHA-256 (PAUSED_FILE) and each package by its own; listed here with their sizes and hashes, checked against those
    paused = None
    pm = re.search(r'const PAUSED_FILE=Object\.freeze\(\{[^}]*path:"([^"]+)",sha256:"([0-9a-f]{64})",apppkg:"([0-9a-f]{64})",budgetpkg:"([0-9a-f]{64})"\}\);', html)
    if pm:
        pf = Path(a.lean).resolve().parent / Path(pm.group(1)).name
        if not pf.exists(): problems.append("the lean names %s but it is not beside the lean" % pm.group(1))
        else:
            praw = pf.read_bytes(); pj = json.loads(praw.decode("utf-8"))
            paused = {"path": pm.group(1), "bytes": len(praw), "sha256": sha(praw), "named_sha256": pm.group(2), "same": sha(praw) == pm.group(2), "packages": [], "blocks": []}
            if sha(praw) != pm.group(2): problems.append("%s is not the one the lean names (sha256 %s, named %s)" % (pm.group(1), sha(praw)[:12], pm.group(2)[:12]))
            for k, want in (("apppkg", pm.group(3)), ("budgetpkg", pm.group(4))):
                e = pj.get("packages", {}).get(k); got = sha(base64.b64decode(e["b64"])) if e else None
                paused["packages"].append({"block": k, "bytes": len(e["b64"].encode("utf-8")) if e else 0, "decoded_sha256": got, "named_sha256": want, "same": got == want})
                if got != want: problems.append("%s in %s is not the one the lean names" % (k, pm.group(1)))
            for b in pj.get("blocks", []):
                bb = b["code"].encode("utf-8"); ok = sha(bb) == b.get("sha256")
                paused["blocks"].append({"block": b["name"], "after": b.get("after"), "bytes": len(bb), "sha256": sha(bb), "same": ok})
                if not ok: problems.append("paused block %s does not match its sha256" % b["name"])
                if b["name"] in by: problems.append("paused block %s is also in the lean" % b["name"])
    ver = re.search(r'SHELL_VERSION="([0-9.]+)"', html)
    out = {"format": "exp7-build-manifest/1", "lean": {"version": ver.group(1) if ver else None, "bytes": len(raw), "sha256": sha(raw)},
           "exp7_jrender_commit": commit, "exp7_jrender_dirty": dirty, "labels": labels, "blocks": blocks, **({"paused": paused} if paused else {}), "problems": problems}
    if a.out: Path(a.out).write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    if paused: print("paused file %s: %d B, %s; %d packages, %d blocks" % (paused["path"], paused["bytes"], "the one the lean names" if paused["same"] else "NOT the one the lean names", len(paused["packages"]), len(paused["blocks"])))
    print("%d blocks; %d built in exp7-jrender (%d the same as their file); labels: %s" % (len(blocks), sum(1 for r in blocks if r["block"] in BUILT_HERE), sum(1 for r in blocks if r["upstream"].get("same") is True), ", ".join("%s %s" % (k, "ok" if v["ok"] else "WRONG") for k, v in labels.items())))
    for p in problems: print("problem: " + p)
    return 1 if (a.check and problems) else 0

if __name__ == "__main__":
    sys.exit(main())
