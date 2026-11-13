#!/usr/bin/env python3
"""Offline QA for a Budget phone journal study in this folder."""
import io, json, re, sys, xml.etree.ElementTree as ET
from pathlib import Path
import cairosvg
from PIL import Image

HERE = Path(__file__).resolve().parent
metrics = json.loads((HERE / "metrics.json").read_text())
stem = metrics["canvas"].get("stem") or metrics.get("output_stem")
if not stem:
    svgs = list(HERE.glob("budget-phone-*.svg"))
    stem = svgs[0].stem if svgs else None
svg_path = HERE / f"{stem}.svg"
svg = svg_path.read_text()
m = metrics
res = {}
fails = []

banned = ["<image", "<filter", "filter=", "foreignObject", "<mask", "<script", "onclick", "href=", "data:image", "<a "]
res["banned_constructs_found"] = [b for b in banned if b in svg]
if res["banned_constructs_found"]:
    fails.append("banned constructs")

res["non_ascii_chars"] = sorted({c for c in svg if ord(c) > 127})
if res["non_ascii_chars"]:
    fails.append("non-ascii")

try:
    ET.fromstring(svg)
    res["xml_parses"] = True
except ET.ParseError as e:
    res["xml_parses"] = False
    res["xml_error"] = str(e)
    fails.append("xml")

W, H = m["canvas"]["w"], m["canvas"]["h"]
T = m["texts"]
oob = []
pages = m.get("pages") or {}
for t in T:
    if t["x0"] < 0 or t["x1"] > W or t["y0"] < 0 or t["y1"] > H:
        oob.append(("canvas", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    if t["group"] in pages:
        x, y, w, h = pages[t["group"]]
        if t["x0"] < x + 4 or t["x1"] > x + w - 4 or t["y0"] < y - 1 or t["y1"] > y + h + 1:
            oob.append((t["group"], t["text"], t["x0"], t["x1"], t["y0"], t["y1"], x, y, w, h))
res["text_out_of_bounds"] = oob
if oob:
    fails.append("bounds")

ov = []
for i in range(len(T)):
    for j in range(i + 1, len(T)):
        a, b = T[i], T[j]
        if a["x0"] < b["x1"] and b["x0"] < a["x1"] and a["y0"] < b["y1"] and b["y0"] < a["y1"]:
            ov.append((a["text"], b["text"], a["group"], b["group"]))
res["text_overlaps"] = ov
if ov:
    fails.append("overlap")

small = [t for t in T if t["size"] < 13]
res["type_below_13"] = [{"text": t["text"], "size": t["size"]} for t in small]
if small:
    fails.append("type")

hits = m["hits"]
bad_hits = [h for h in hits if not h["meets_44"]]
res["hit_count"] = len(hits)
res["hits_below_44"] = bad_hits
if bad_hits:
    fails.append("targets")

def lum(rgb):
    def ch(c):
        c = c / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def contrast(fg, bg):
    L1, L2 = lum(fg), lum(bg)
    lighter, darker = max(L1, L2), min(L1, L2)
    return (lighter + 0.05) / (darker + 0.05)

notext = re.sub(r"<text[^>]*>.*?</text>", "", svg)
png = cairosvg.svg2png(bytestring=notext.encode(), output_width=W, output_height=H)
im = Image.open(io.BytesIO(png)).convert("RGB")
px = im.load()
worst = None
low = []
for t in T:
    x0 = max(0, int(t["x0"])); x1 = min(W, int(t["x1"]) + 1)
    y0 = max(0, int(t["y0"])); y1 = min(H, int(t["y1"]) + 1)
    fg = hexrgb(t["fill"])
    minc = 99
    worst_bg = (255, 255, 255)
    for yy in range(y0, y1):
        for xx in range(x0, x1):
            bg = px[xx, yy]
            c = contrast(fg, bg)
            if c < minc:
                minc = c
                worst_bg = bg
    rec = (round(minc, 2), t["text"], t["fill"], list(worst_bg), t["size"])
    if worst is None or minc < worst[0]:
        worst = rec
    if minc < 4.5:
        low.append(rec)
res["min_contrast"] = worst
res["contrast_below_4_5"] = low
if low:
    fails.append("contrast")

res["pass"] = not fails
res["fails"] = fails
(HERE / "qa-results.json").write_text(json.dumps(res, indent=2))
print(HERE.name, "PASS" if res["pass"] else "FAIL", res["fails"], "hits", res["hit_count"], "min contrast", worst)
sys.exit(0 if res["pass"] else 1)
