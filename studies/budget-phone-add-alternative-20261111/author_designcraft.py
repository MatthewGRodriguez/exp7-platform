#!/usr/bin/env python3
"""Author a Budget phone study in DesignCraft CLI (Mac).

Uses only documented commands. Writes native .designcraft, PNG, PDF, and a
reopen PNG into the given output directory. Does not touch other projects or
app preferences.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

CLI = "/Applications/DesignCraft.app/Contents/MacOS/designcraft-cli"

SWATCH_FOR = {
    "#F3F3F5": "Desk",
    "#FFFFFF": "Page",
    "#D6D6DC": "PageEdge",
    "#24232B": "Ink",
    "#4D4C57": "Ink2",
    "#5C5B66": "Ink3",
    "#DCDCE3": "Rule",
    "#ECECF1": "RuleSoft",
    "#E3E3EA": "Divider",
    "#ECEAF3": "Wash",
    "#7D74A8": "Accent",
    "#DDF0E6": "MintFill",
    "#1E5640": "MintInk",
    "#F3EFD8": "YellowFill",
    "#F3E6E8": "RedFill",
}


def run_cli(cmds, out_dir: Path, tag: str, infile=None, save=None, keep_going=True):
    script = out_dir / f"{tag}.json"
    script.write_text(json.dumps(cmds, indent=1))
    args = [CLI, "script", str(script)]
    if keep_going:
        args.append("--keep-going")
    if infile:
        args += ["--in", str(infile)]
    if save:
        args += ["--save", str(save)]
    proc = subprocess.run(args, capture_output=True, text=True)
    (out_dir / f"{tag}.stdout.json").write_text(proc.stdout)
    (out_dir / f"{tag}.stderr.txt").write_text(proc.stderr)
    if proc.returncode != 0:
        print("CLI failed", tag, proc.returncode, proc.stderr[-2000:], file=sys.stderr)
    try:
        data = json.loads(proc.stdout) if proc.stdout.strip() else {}
    except json.JSONDecodeError:
        data = {"raw": proc.stdout, "parse_error": True}
    data["_returncode"] = proc.returncode
    return data


def main():
    here = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    objects_path = Path(sys.argv[2] if len(sys.argv) > 2 else here / "designcraft-objects.json")
    spec = json.loads(objects_path.read_text())
    stem = spec.get("output_stem", "study")
    out = here / "native"
    out.mkdir(parents=True, exist_ok=True)
    native = out / f"{stem}.designcraft"

    ver = subprocess.check_output([CLI, "--version"], text=True).strip()
    (out / "versions.txt").write_text(ver + "\n")
    print("CLI", ver)

    layer_for = dict(zip(spec["layer_ids"], spec["layers"]))
    canvas = spec["canvas"]
    cmds = [{
        "command": "file.new",
        "params": {
            "width": canvas["w"],
            "height": canvas["h"],
            "pages": 1,
            "facingPages": False,
            "margins": 0,
            "intent": "web",
            "title": canvas["title"],
            "primaryTextFrame": False,
        },
    }]
    for sw in spec["swatches"]:
        cmds.append({"command": "swatch.create", "params": {"name": sw["name"], "color": sw["color"]}})
    for name in spec["layers"]:
        cmds.append({"command": "layer.new", "params": {"name": name}})
    cmds.append({"command": "document.inspect", "params": {}})
    setup = run_cli(cmds, out, "01-setup", save=native)
    inspect = setup["results"][-1]
    layers = {lyr.get("name"): lyr.get("id") for lyr in inspect.get("layers", [])}
    (out / "layer-map.json").write_text(json.dumps(layers, indent=2))
    print("layers", layers)

    create = []
    current_layer = None
    obj_meta = []
    for obj in spec["objects"]:
        lname = layer_for[obj["layer"]]
        lid = layers.get(lname)
        if lid is not None and lname != current_layer:
            create.append({"command": "layer.activate", "params": {"id": lid}})
            current_layer = lname
            obj_meta.append({"kind": "activate", "layer": lname})
        kind = obj["kind"]
        if kind == "rect":
            x0, y0, x1, y1 = obj["rect"]
            create.append({
                "command": "frame.create",
                "params": {"rect": [x0, y0, x1, y1], "shape": "rectangle", "content": "unassigned"},
            })
            fill = SWATCH_FOR.get(obj["fill"])
            after = []
            if fill:
                after.append({"command": "object.fill", "params": {"swatch": fill}})
            if obj.get("stroke"):
                after.append({"command": "object.stroke", "params": {
                    "swatch": SWATCH_FOR.get(obj["stroke"], "Rule"),
                    "weight": obj.get("sw") or 1,
                    "align": "center",
                }})
            else:
                after.append({"command": "object.stroke", "params": {"weight": 0}})
            if obj.get("rx"):
                after.append({"command": "object.cornerOptions", "params": {
                    "shape": "rounded", "size": obj["rx"],
                }})
            if lid is not None:
                after.append({"command": "object.setLayer", "params": {"layer": lid}})
            create.extend(after)
            obj_meta.append({"kind": "rect", "obj": obj, "follow": len(after)})
        elif kind == "line":
            create.append({"command": "line.create", "params": {"a": obj["a"], "b": obj["b"]}})
            create.append({"command": "object.stroke", "params": {
                "swatch": SWATCH_FOR.get(obj["color"], "Rule"),
                "weight": obj.get("weight") or 1,
                "align": "center",
                "cap": "butt",
            }})
            if lid is not None:
                create.append({"command": "object.setLayer", "params": {"layer": lid}})
                obj_meta.append({"kind": "line", "obj": obj, "follow": 2})
            else:
                obj_meta.append({"kind": "line", "obj": obj, "follow": 1})
        elif kind == "ellipse":
            x0, y0, x1, y1 = obj["rect"]
            create.append({
                "command": "frame.create",
                "params": {"rect": [x0, y0, x1, y1], "shape": "ellipse", "content": "unassigned"},
            })
            after = []
            # Open circles (green resilience marks) must stay unfilled so the
            # mint cell shows through. Default DesignCraft fill would close them.
            if obj.get("fill") in (None, "none", "[None]"):
                after.append({"command": "object.fill", "params": {"swatch": "[None]"}})
            else:
                fill = SWATCH_FOR.get(obj["fill"])
                if fill:
                    after.append({"command": "object.fill", "params": {"swatch": fill}})
            if obj.get("stroke"):
                after.append({"command": "object.stroke", "params": {
                    "swatch": SWATCH_FOR.get(obj["stroke"], "Ink3"),
                    "weight": obj.get("sw") or 1.25,
                }})
            else:
                after.append({"command": "object.stroke", "params": {"weight": 0}})
            if lid is not None:
                after.append({"command": "object.setLayer", "params": {"layer": lid}})
            create.extend(after)
            obj_meta.append({"kind": "ellipse", "obj": obj, "follow": len(after)})
        elif kind == "path":
            create.append({
                "command": "path.create",
                "params": {"anchors": obj["anchors"], "closed": obj.get("closed", True)},
            })
            after = []
            if obj.get("fill") in (None, "none", "[None]"):
                after.append({"command": "object.fill", "params": {"swatch": "[None]"}})
            else:
                fill = SWATCH_FOR.get(obj["fill"])
                if fill:
                    after.append({"command": "object.fill", "params": {"swatch": fill}})
            if obj.get("stroke"):
                after.append({"command": "object.stroke", "params": {
                    "swatch": SWATCH_FOR.get(obj["stroke"], "Accent"),
                    "weight": obj.get("sw") or 1.4,
                    "align": "center",
                    "join": "miter",
                }})
            else:
                after.append({"command": "object.stroke", "params": {"weight": 0}})
            if lid is not None:
                after.append({"command": "object.setLayer", "params": {"layer": lid}})
            create.extend(after)
            obj_meta.append({"kind": "path", "obj": obj, "follow": len(after)})
        elif kind == "text":

            x0, y0, x1, y1 = obj["rect"]
            pad = 2
            create.append({
                "command": "frame.create",
                "params": {
                    "rect": [x0 - pad, y0 - pad, x1 + pad, y1 + pad],
                    "shape": "rectangle",
                    "content": "text",
                    "text": obj["text"],
                },
            })
            after = [
                {"command": "object.stroke", "params": {"weight": 0}},
                {"command": "object.fill", "params": {"swatch": "[None]"}},
            ]
            if lid is not None:
                after.append({"command": "object.setLayer", "params": {"layer": lid}})
            create.extend(after)
            obj_meta.append({"kind": "text", "obj": obj, "follow": len(after)})
        else:
            raise SystemExit("unknown kind %s" % kind)

    create.append({"command": "document.inspect", "params": {}})
    created = run_cli(create, out, "02-create", infile=native, save=native)
    print("create completed", created.get("completed"), "return", created.get("_returncode"))

    results = created.get("results", [])
    text_frames = []
    ri = 0
    for meta in obj_meta:
        if meta["kind"] == "activate":
            ri += 1
            continue
        rec = results[ri] if ri < len(results) else {}
        ri += 1 + meta.get("follow", 0)
        if meta["kind"] == "text":
            text_frames.append({
                "id": rec.get("id"),
                "story": rec.get("story"),
                "obj": meta["obj"],
                "create_result": rec,
            })
    (out / "text-frames.json").write_text(json.dumps(text_frames, indent=2))
    print("text frames", len(text_frames))

    style = []
    warnings = []
    nf = spec["native_font"]
    for tf in text_frames:
        obj = tf["obj"]
        fid, sid = tf.get("id"), tf.get("story")
        if not fid or not sid:
            warnings.append({"error": "missing id", "text": obj["text"], "result": tf.get("create_result")})
            continue
        x0, y0, x1, y1 = obj["rect"]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        style.append({"command": "text.selectStory", "params": {"frame": fid, "point": [cx, cy]}})
        style.append({"command": "type.char", "params": {"attrs": {
            "fontFamily": nf["family"],
            "fontStyle": nf["semibold"] if obj["weight"] >= 600 else nf["regular"],
            "size": obj["size"],
            "fill": SWATCH_FOR.get(obj["fill"], "Ink"),
            "leading": {"kind": "points", "value": max(obj["size"] + 2, obj["size"] * 1.2)},
        }}})
        style.append({"command": "type.para", "params": {"attrs": {
            "align": obj["align"],
            "hyphenate": False,
        }}})
    style.append({"command": "font.list", "params": {}})
    styled = run_cli(style, out, "03-style", infile=native, save=native)
    print("style completed", styled.get("completed"), "return", styled.get("_returncode"))
    for r in styled.get("results", []):
        if isinstance(r, dict) and r.get("warnings"):
            warnings.append(r["warnings"])
    (out / "font-warnings.json").write_text(json.dumps({
        "warnings": warnings,
        "font_list": styled.get("results", [None])[-1],
    }, indent=2))

    exp1 = subprocess.run(
        [CLI, "run", "--in", str(native),
         "--export", str(out / f"{stem}-native.png"),
         "--export", str(out / f"{stem}-native.pdf")],
        capture_output=True, text=True,
    )
    (out / "04-export.log").write_text(exp1.stdout + "\n" + exp1.stderr)
    print("export", exp1.returncode, exp1.stdout.strip(), exp1.stderr.strip())

    exp2 = subprocess.run(
        [CLI, "run", "--in", str(native), "--scale", "2",
         "--export", str(out / f"{stem}-native@2x.png")],
        capture_output=True, text=True,
    )
    (out / "04b-export-2x.log").write_text(exp2.stdout + "\n" + exp2.stderr)
    print("export2x", exp2.returncode, exp2.stdout.strip(), exp2.stderr.strip())

    reopen = subprocess.run(
        [CLI, "run", "--in", str(native),
         "--export", str(out / f"{stem}-reopen.png")],
        capture_output=True, text=True,
    )
    (out / "05-reopen.log").write_text(reopen.stdout + "\n" + reopen.stderr)
    print("reopen", reopen.returncode, reopen.stdout.strip(), reopen.stderr.strip())
    print("DONE")


if __name__ == "__main__":
    main()
