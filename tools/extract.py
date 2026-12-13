#!/usr/bin/env python3
"""Extract the live JRender source from exp7-platform-lean.html.

The source of truth is the lean HTML that origin/main actually ships and
runs — not any sidecar tree, historical repo, or stale size label.

usage:
  python3 tools/extract.py --html path/to/exp7-platform-lean.html --out src
  python3 tools/extract.py --platform /path/to/exp7-platform --sha SHA --out src
  python3 tools/extract.py --html lean.html --out src --verify
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))
import b91  # noqa: E402

LEAN_PATH = "exp7-platform/exp7-platform-lean.html"
RELEASE_PATH = "exp7-platform/release.json"
SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)</script>", re.S | re.I)

# Renderer pieces that the live boot path actually loads. JRViews and the
# views host are consumers, not part of this extract.
JS_SHARED = ("jrender", "jrender-images")
BINARIES = (
    # shared/id, output relative to --out, html body format
    ("jr-wasm", "jrender.wasm", "unwrapped"),
    ("jr-font", "fonts/jr-font.jrf", "wrap120"),
    ("jr-font-bold", "fonts/jr-font-bold.jrf", "wrap120"),
    ("jr-font-ss3", "fonts/jr-font-ss3.jrf", "wrap120"),
    ("jr-font-ss3-semibold", "fonts/jr-font-ss3-semibold.jrf", "wrap120"),
)
JS_OUT = {
    "jrender": "jrender.js",
    "jrender-images": "jrender-images.js",
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def git_show(repo: Path, rev_path: str) -> bytes:
    return subprocess.check_output(["git", "-C", str(repo), "show", rev_path])


def git_rev_parse(repo: Path, ref: str) -> str:
    return subprocess.check_output(
        ["git", "-C", str(repo), "rev-parse", ref], text=True
    ).strip()


def parse_scripts(html: str) -> list[dict]:
    out = []
    for m in SCRIPT_RE.finditer(html):
        attrs = m.group(1)
        body = m.group(2)
        sid = re.search(r'\bid="([^"]*)"', attrs)
        shared = re.search(r'\bdata-exp7-shared="([^"]*)"', attrs)
        enc = re.search(r'\bdata-enc="([^"]*)"', attrs)
        typ = re.search(r'\btype="([^"]*)"', attrs)
        start = m.start()
        end = m.end()
        body_start = m.start(2)
        body_end = m.end(2)
        out.append(
            {
                "attrs": attrs,
                "open_tag": html[m.start() : m.start(2)],
                "body": body,
                "id": sid.group(1) if sid else None,
                "shared": shared.group(1) if shared else None,
                "enc": enc.group(1) if enc else None,
                "type": typ.group(1) if typ else None,
                "start": start,
                "end": end,
                "body_start": body_start,
                "body_end": body_end,
                "start_line": html.count("\n", 0, start) + 1,
                "end_line": html.count("\n", 0, end - 1) + 1,
                "body_start_line": html.count("\n", 0, body_start) + 1,
                "body_end_line": html.count("\n", 0, body_end - 1 if body_end else body_start) + 1,
            }
        )
    return out


def find_script(scripts, *, shared=None, sid=None) -> dict:
    hits = [
        s
        for s in scripts
        if (shared is None or s["shared"] == shared) and (sid is None or s["id"] == sid)
    ]
    if len(hits) != 1:
        raise SystemExit(f"expected exactly one script shared={shared!r} id={sid!r}, got {len(hits)}")
    return hits[0]


def js_file_bytes(body: str) -> bytes:
    """Store the script body without the newline that follows the open tag."""
    if body.startswith("\n"):
        body = body[1:]
    return body.encode("utf-8")


def extract_images_wgsl(images_js: str) -> str:
    """Rebuild the exact string passed to createShaderModule in jrender-images.js."""
    m = re.search(r"var code = \[(.*?)]\.join\('\\n'\)", images_js, re.S)
    if not m:
        raise SystemExit("could not find var code = [...].join('\\n') in jrender-images.js")
    parts = re.findall(r"'((?:\\'|[^'])*)'", m.group(1))
    if len(parts) < 10:
        raise SystemExit(f"expected image shader string array, found {len(parts)} strings")
    decoded = [p.replace("\\'", "'").replace("\\n", "\n").replace("\\\\", "\\") for p in parts]
    return "\n".join(decoded)


def boot_evidence(html: str) -> dict:
    return {
        "embedded_jr_wasm_calls": len(re.findall(r"embedded\('jr-wasm'\)", html)),
        "embedded_jr_font_calls": len(re.findall(r"embedded\('jr-font'\)", html)),
        "embedded_jr_font_bold_calls": len(re.findall(r"embedded\('jr-font-bold'\)", html)),
        "embedded_jr_font_ss3_calls": len(re.findall(r"embedded\('jr-font-ss3'\)", html)),
        "embedded_jr_font_ss3_semibold_calls": len(
            re.findall(r"embedded\('jr-font-ss3-semibold'\)", html)
        ),
        "jr_wasm_script_ids": html.count('id="jr-wasm"'),
        "jrender_shared_blocks": html.count('data-exp7-shared="jrender"'),
        "jrender_images_shared_blocks": html.count('data-exp7-shared="jrender-images"'),
        "createShaderModule_sites": [
            {
                "line": html.count("\n", 0, m.start()) + 1,
                "offset": m.start(),
                "context": html[max(0, m.start() - 80) : m.start() + 60].replace("\n", " "),
            }
            for m in re.finditer("createShaderModule", html)
        ],
        "jr_wasm_bytes_label": re.search(
            r"window\.JR_WASM_BYTES=(\d+)", html
        ).group(1)
        if re.search(r"window\.JR_WASM_BYTES=(\d+)", html)
        else None,
        "note": (
            "JRViews.core() is the only Core.create(embedded('jr-wasm')) site. "
            "That path also loads all four JRF fonts. GPUContext reads WGSL from "
            "wasm slot 6. JRender.Images builds a second host shader from an "
            "inline string array. The remaining createShaderModule is JFExp6GPU "
            "inside the jfactor block (ranking compute, not JRender) and is not extracted."
        ),
    }


def extract(html: bytes, out: Path, meta: dict) -> dict:
    if html.startswith(b"\xef\xbb\xbf"):
        raise SystemExit("lean HTML has a BOM; refusing to extract")
    text = html.decode("utf-8")
    scripts = parse_scripts(text)
    out.mkdir(parents=True, exist_ok=True)
    (out / "fonts").mkdir(exist_ok=True)
    (out / "shaders").mkdir(exist_ok=True)

    files = []

    def record(rel, data: bytes, **extra):
        path = out / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        rec = {"path": rel, "bytes": len(data), "sha256": sha256_bytes(data), **extra}
        files.append(rec)
        return rec

    for shared, rel in JS_OUT.items():
        s = find_script(scripts, shared=shared)
        data = js_file_bytes(s["body"])
        record(
            rel,
            data,
            kind="js",
            shared=shared,
            html_start_line=s["start_line"],
            html_end_line=s["end_line"],
            html_start_offset=s["start"],
            html_end_offset=s["end"],
            html_body_start_offset=s["body_start"],
            html_body_end_offset=s["body_end"],
            open_tag=s["open_tag"],
        )

    wasm_rec = None
    for sid, rel, fmt in BINARIES:
        s = find_script(scripts, sid=sid)
        if s.get("enc") != "b91":
            raise SystemExit(f"{sid} is not data-enc=b91")
        raw = b91.decode(s["body"])
        # Re-encode must match the compact payload in the HTML.
        compact = "".join(s["body"].split())
        if b91.encode(raw) != compact:
            raise SystemExit(f"{sid}: basE91 re-encode does not match the HTML payload")
        rec = record(
            rel,
            raw,
            kind="binary",
            id=sid,
            format=fmt,
            shared=s["shared"],
            b91_chars=len(compact),
            html_start_line=s["start_line"],
            html_end_line=s["end_line"],
            html_start_offset=s["start"],
            html_end_offset=s["end"],
            html_body_start_offset=s["body_start"],
            html_body_end_offset=s["body_end"],
            open_tag=s["open_tag"],
            magic=raw[:4].decode("latin1"),
        )
        if sid == "jr-wasm":
            wasm_rec = rec
            if raw[:4] != b"\x00asm":
                raise SystemExit("jr-wasm is not a Wasm binary")

    # Core WGSL from the live wasm, same path GPUContext uses.
    wgsl_path = out / "shaders/jrender.wgsl"
    info = subprocess.check_output(
        ["node", str(TOOLS / "extract-wgsl.mjs"), str(out / "jrender.wasm"), str(wgsl_path)],
        text=True,
    ).strip()
    wgsl = wgsl_path.read_bytes()
    files.append(
        {
            "path": "shaders/jrender.wgsl",
            "bytes": len(wgsl),
            "sha256": sha256_bytes(wgsl),
            "kind": "wgsl-from-wasm-slot-6",
            "extract_info": json.loads(info),
            "derived": True,
            "note": "Not a separate HTML block. GPUContext.createShaderModule decodes this from the wasm.",
        }
    )

    images_js = (out / "jrender-images.js").read_text(encoding="utf-8")
    img_wgsl = extract_images_wgsl(images_js).encode("utf-8")
    record(
        "shaders/jrender-images.wgsl",
        img_wgsl,
        kind="wgsl-from-images-js-array",
        derived=True,
        note="Not a separate HTML block. Rebuilt from the var code = [...] array in jrender-images.js.",
    )

    manifest = {
        "source": {
            "repo": "MatthewGRodriguez/exp7-platform",
            "file": LEAN_PATH,
            "sha": meta.get("sha"),
            "release_version": meta.get("version"),
            "release_sha256": meta.get("release_sha256"),
            "html_bytes": len(html),
            "html_sha256": sha256_bytes(html),
        },
        "boot": boot_evidence(text),
        "files": files,
        "not_extracted": [
            {
                "shared": "jrviews",
                "reason": "JRViews is the layout/views layer that boots JRender (Core.create, GPUContext, fonts). It is a consumer, not the renderer.",
            },
            {
                "shared": "jr-asset-sizes",
                "reason": "Only window.JR_WASM_BYTES / JR_FONT_* labels: the decoded sizes of jr-wasm, jr-font and jr-font-bold (since 1.8.181; tools/build_manifest.py --check compares them with the embedded bytes). Nothing loads by them.",
            },
            {
                "shared": "jfactor / JFExp6GPU",
                "reason": "A ranking compute shader (createShaderModule on a compute pipeline). Not JRender.",
            },
            {
                "id": "apppkg / budgetpkg",
                "reason": "Embedded app HTML packages. They do not contain jr-wasm or the jrender/jrender-images scripts.",
            },
        ],
    }
    prov = out.parent / "provenance" / "manifest.json"
    if out.name != "src":
        # When extracting to a temp dir, write manifest next to it unless provenance exists.
        prov = out / "manifest.json"
        # Prefer repo provenance when out is <repo>/src
    repo_prov = out.parent / "provenance" / "manifest.json"
    if (out.parent / "tools" / "extract.py").exists() or (out.parent / "README.md").exists():
        repo_prov.parent.mkdir(parents=True, exist_ok=True)
        repo_prov.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        manifest_path = repo_prov
    else:
        prov.parent.mkdir(parents=True, exist_ok=True)
        prov.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        manifest_path = prov
    print(f"wrote {len(files)} files under {out}")
    print(f"manifest {manifest_path}")
    print(f"html sha256 {manifest['source']['html_sha256']} ({len(html)} bytes)")
    if wasm_rec:
        print(f"wasm {wasm_rec['bytes']} sha256 {wasm_rec['sha256']}")
    return manifest


def same_bytes(a: Path, b: Path) -> None:
    if not a.is_file() or not b.is_file():
        raise SystemExit(f"missing file in verify: {a} or {b}")
    if a.read_bytes() != b.read_bytes():
        raise SystemExit(f"byte mismatch: {a} != {b}")


def verify_against(existing: Path, extracted: Path, files: list[dict]) -> None:
    for rec in files:
        same_bytes(existing / rec["path"], extracted / rec["path"])
    print(f"verify: {len(files)} files byte-identical under {existing}")


def load_meta_from_platform(platform: Path, sha: str) -> tuple[bytes, dict]:
    sha = git_rev_parse(platform, sha)
    html = git_show(platform, f"{sha}:{LEAN_PATH}")
    meta = {"sha": sha}
    try:
        release = json.loads(git_show(platform, f"{sha}:{RELEASE_PATH}"))
        meta["version"] = release.get("version")
        meta["release_sha256"] = release.get("sha256")
        if release.get("file") != LEAN_PATH:
            print(f"warning: release.json file is {release.get('file')!r}, expected {LEAN_PATH}", file=sys.stderr)
        expected = release.get("sha256")
        actual = sha256_bytes(html)
        if expected and expected != actual:
            raise SystemExit(
                f"lean HTML sha256 {actual} does not match release.json sha256 {expected} at {sha}"
            )
    except subprocess.CalledProcessError:
        pass
    return html, meta


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--html", type=Path, help="path to exp7-platform-lean.html")
    ap.add_argument("--platform", type=Path, help="exp7-platform git checkout")
    ap.add_argument("--sha", help="git SHA or ref in --platform (default: origin/main)")
    ap.add_argument("--out", type=Path, required=True, help="output directory (usually src/)")
    ap.add_argument(
        "--verify",
        action="store_true",
        help="extract to a temp directory and require byte-equality with --out",
    )
    args = ap.parse_args()

    if bool(args.html) == bool(args.platform):
        # allow --html alone or --platform alone (optionally with --sha)
        if not args.html and not args.platform:
            ap.error("provide --html or --platform")

    meta = {}
    if args.platform:
        sha = args.sha or "origin/main"
        html, meta = load_meta_from_platform(args.platform, sha)
        if args.html:
            disk = args.html.read_bytes()
            if disk != html:
                raise SystemExit("--html does not match git show {sha}:" + LEAN_PATH)
    else:
        html = args.html.read_bytes()
        meta = {"sha": args.sha, "note": "extracted from --html file, SHA not verified via git"}

    if args.verify:
        import tempfile
        import shutil

        tmp = Path(tempfile.mkdtemp(prefix="jrender-extract-"))
        try:
            manifest = extract(html, tmp, meta)
            verify_against(args.out, tmp, manifest["files"])
        finally:
            shutil.rmtree(tmp)
        return 0

    extract(html, args.out, meta)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
