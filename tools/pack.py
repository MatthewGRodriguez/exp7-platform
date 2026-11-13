#!/usr/bin/env python3
"""Re-embed src/ into a copy of exp7-platform-lean.html.

Replaces only the live JRender blocks (jrender, jrender-images, jr-wasm,
and the four JRF fonts). Derived WGSL files are not written back as
separate tags: core WGSL lives in the wasm, image WGSL lives in the JS array.

If src/ is an unmodified extract of the same HTML, the output is
byte-identical to the input.

usage:
  python3 tools/pack.py --html-in lean.html --src src --html-out packed.html
  python3 tools/pack.py --html-in lean.html --src src --html-out packed.html --verify-identical
"""
from __future__ import annotations

import argparse
import hashlib
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))
import b91  # noqa: E402
import extract as extract_mod  # noqa: E402

SCRIPT_RE = extract_mod.SCRIPT_RE


def replace_body(html: str, script: dict, new_body: str) -> str:
    return html[: script["body_start"]] + new_body + html[script["body_end"] :]


def pack(html_in: bytes, src: Path) -> bytes:
    text = html_in.decode("utf-8")
    scripts = extract_mod.parse_scripts(text)

    # Replace from the end of the file so earlier offsets stay valid.
    jobs = []

    for shared, rel in extract_mod.JS_OUT.items():
        s = extract_mod.find_script(scripts, shared=shared)
        data = (src / rel).read_bytes().decode("utf-8")
        # Live HTML has a newline immediately after the open tag.
        body = data if data.startswith("\n") else "\n" + data
        jobs.append((s["body_start"], s, body, rel))

    for sid, rel, fmt in extract_mod.BINARIES:
        s = extract_mod.find_script(scripts, sid=sid)
        raw = (src / rel).read_bytes()
        compact = b91.encode(raw)
        if fmt == "unwrapped":
            body = compact
        elif fmt == "wrap120":
            body = b91.wrap120(compact)
        else:
            raise SystemExit(f"unknown format {fmt}")
        jobs.append((s["body_start"], s, body, rel))

    jobs.sort(key=lambda j: j[0], reverse=True)
    for _start, s, body, rel in jobs:
        text = replace_body(text, s, body)

    out = text.encode("utf-8")
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--html-in", type=Path, required=True)
    ap.add_argument("--src", type=Path, required=True)
    ap.add_argument("--html-out", type=Path, required=True)
    ap.add_argument(
        "--verify-identical",
        action="store_true",
        help="require the packed HTML to be byte-identical to --html-in",
    )
    args = ap.parse_args()

    original = args.html_in.read_bytes()
    packed = pack(original, args.src)
    args.html_out.write_bytes(packed)
    print(
        f"wrote {args.html_out} ({len(packed)} bytes, sha256 {hashlib.sha256(packed).hexdigest()})"
    )
    if args.verify_identical:
        if packed != original:
            # find first difference for a useful error
            n = min(len(packed), len(original))
            i = next((i for i in range(n) if packed[i] != original[i]), n)
            raise SystemExit(
                f"packed HTML is not byte-identical to input "
                f"(first diff at offset {i}, in={len(original)} out={len(packed)})"
            )
        print("pack verify: byte-identical to input HTML")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
