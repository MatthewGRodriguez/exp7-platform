#!/usr/bin/env python3
"""Fail if the JRender JS host exists in two copies that have drifted apart.

src/jrender.js is the host extracted from the shipped lean HTML (what pack.py writes back).
rust/web/jrender.classic.js is the same host kept beside the Rust runtime. Each file starts with
its own header comment; everything from the first "(function (root) {" line on must be identical.
rust/web/jrender-images.js must be byte-identical to src/jrender-images.js.

usage: python3 tools/check_host_sync.py   (exit 0 = in sync, 1 = drift, with the first differing line)
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
START = "(function (root) {"


def body(path: Path) -> list[str]:
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    for i, line in enumerate(lines):
        if line.startswith(START):
            return lines[i:]
    raise SystemExit(f"{path}: no line starting with {START!r}")


def main() -> int:
    ok = True
    a, b = ROOT / "src/jrender.js", ROOT / "rust/web/jrender.classic.js"
    x, y = body(a), body(b)
    if x != y:
        ok = False
        n = next((i for i, (p, q) in enumerate(zip(x, y)) if p != q), min(len(x), len(y)))
        print(f"DRIFT {a.relative_to(ROOT)} vs {b.relative_to(ROOT)}: first difference {n + 1} lines after {START!r}")
        print("  src : " + (x[n].rstrip()[:160] if n < len(x) else "<end of file>"))
        print("  rust: " + (y[n].rstrip()[:160] if n < len(y) else "<end of file>"))
    else:
        print(f"ok   jrender host: {len(x)} lines identical after the header")
    c, d = ROOT / "src/jrender-images.js", ROOT / "rust/web/jrender-images.js"
    if c.read_bytes() != d.read_bytes():
        ok = False
        print(f"DRIFT {c.relative_to(ROOT)} vs {d.relative_to(ROOT)}: not byte-identical")
    else:
        print("ok   jrender-images.js byte-identical")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
