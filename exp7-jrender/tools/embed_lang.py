#!/usr/bin/env python3
"""Embed the circuit language's WebAssembly (rust/web/circuit.wasm, built by rust/tools/build_lang.sh) into an
exp7-platform lean HTML, as the basE91 body of <script type="text/plain" id="circuit-wasm" ...>. Only that block's body
changes; the rest of the file is kept byte for byte.

usage: python3 tools/embed_lang.py LEAN.html [--wasm rust/web/circuit.wasm] [--check]
--check changes nothing and exits 1 when the embedded module differs from the wasm file."""
from __future__ import annotations

import argparse
import hashlib
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
import b91  # noqa: E402

OPEN = re.compile(r'<script type="text/plain" id="circuit-wasm" data-enc="b91" data-exp7-shared="circuit-wasm">')


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("lean", type=Path)
    ap.add_argument("--wasm", type=Path, default=TOOLS.parent / "rust/web/circuit.wasm")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    text = a.lean.read_text("utf-8")
    m = OPEN.search(text)
    if not m:
        raise SystemExit("the lean file has no circuit-wasm block")
    end = text.index("</script>", m.end())
    raw = a.wasm.read_bytes()
    have = b91.decode(text[m.end():end])
    print(f"wasm {a.wasm} sha256 {hashlib.sha256(raw).hexdigest()}; embedded sha256 {hashlib.sha256(have).hexdigest()}")
    if a.check:
        return 0 if have == raw else 1
    a.lean.write_text(text[: m.end()] + b91.encode(raw) + text[end:], "utf-8")
    print(f"embedded {len(raw)} bytes into {a.lean}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
