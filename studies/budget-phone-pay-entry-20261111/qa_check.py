#!/usr/bin/env python3
"""Offline QA for the phone pay entry study."""
import io, json, re, xml.etree.ElementTree as ET
from decimal import Decimal, ROUND_HALF_UP, getcontext
import cairosvg
from PIL import Image

getcontext().prec = 28
OUT = "/workspace/budget-phone-pay-entry-20261111"
svg = open(f"{OUT}/budget-phone-pay-entry.svg").read()
m = json.load(open(f"{OUT}/metrics.json"))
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

res["layers"] = re.findall(r'<g id="([^"]+)" inkscape:groupmode="layer"', svg)
res["element_counts"] = {t: len(re.findall(f"<{t}[ >]", svg)) for t in ["text", "rect", "line", "circle", "path", "g"]}

W, H = m["canvas"]["w"], m["canvas"]["h"]
T = m["texts"]
pages = m["pages"]
oob = []
for t in T:
    if t["x0"] < 0 or t["x1"] > W or t["y0"] < 0 or t["y1"] > H:
        oob.append(("canvas", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    if t["group"] in ("editor",):
        x, y, w, h = pages["editor"]
        if t["x0"] < x + 8 or t["x1"] > x + w - 8 or t["y0"] < y or t["y1"] > y + h:
            oob.append(("editor-page", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    elif t["group"] == "annotations":
        x, y, w, h = pages["editor"]
        if t["x0"] < x + 8 or t["x1"] > x + w - 8:
            oob.append(("fold-label-x", t["text"], t["x0"], t["x1"]))
    elif t["group"] == "header":
        if t["x0"] < 8 or t["x1"] > W - 8:
            oob.append(("header", t["text"], t["x0"], t["x1"]))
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

notext = re.sub(r"<text[^>]*>.*?</text>", "", svg)
png = cairosvg.svg2png(bytestring=notext.encode(), output_width=W, output_height=H)
im = Image.open(io.BytesIO(png)).convert("RGB")
px = im.load()

def lum(rgb):
    def ch(c):
        c = c / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

worst = (99, None)
contr = []
for t in T:
    fl = lum(hexrgb(t["fill"]))
    lo = 99
    x0, x1 = max(0, int(t["x0"])), min(W - 1, int(t["x1"]))
    y0, y1 = max(0, int(t["y0"])), min(H - 1, int(t["y1"]))
    if x1 < x0 or y1 < y0:
        lo = 0
    else:
        for x in range(x0, x1 + 1, 1):
            for y in range(y0, y1 + 1, 1):
                bl = lum(px[x, y])
                hi, lw = max(fl, bl), min(fl, bl)
                lo = min(lo, (hi + 0.05) / (lw + 0.05))
    contr.append(lo)
    if lo < worst[0]:
        worst = (lo, t["text"], t["fill"], t["group"])
res["contrast_min"] = round(worst[0], 2)
res["contrast_min_text"] = worst[1:]
res["contrast_below_4_5"] = [T[i]["text"] for i, c in enumerate(contr) if c < 4.5]
if res["contrast_below_4_5"]:
    fails.append("contrast")

res["min_font_pt"] = min(t["size"] for t in T)
if res["min_font_pt"] < 13:
    fails.append("font-below-13")

CAPTION_OK_13 = {
    "Illustrative data - sample household, not real finances.",
    "Illustrative data - sample household, not real finances",
    "Take-home is calculated from the fields above.",
    "Amounts in USD.",
    "844 pt fold - content continues",
    "Illustrative sample. Arithmetic is exact for these fields.",
}
too_small = []
for t in T:
    if t["size"] < 13:
        too_small.append(("below-13", t["text"], t["size"], t["group"]))
    elif t["size"] == 13:
        if t["text"] not in CAPTION_OK_13:
            too_small.append(("unexpected-13", t["text"], t["size"], t["group"]))
    elif t["size"] < 15:
        too_small.append(("below-15-and-not-caption", t["text"], t["size"], t["group"]))
res["type_size_issues"] = too_small
if too_small:
    fails.append("type-size")

BODY = {
    "Phone pay entry", "Add pay", "Save changes", "< Back",
    "Riverside Clinic", "2,800.00", "2,239.00", "336.00", "85.00", "140.00",
    "Federal tax", "Health insurance", "401k", "Calculated", "Take-home pay",
    "Every 14 days", "+ Add deduction", "Does not repeat", "Specific dates each month",
}
body_fail = []
for t in T:
    if t["text"] in BODY and t["size"] < 17:
        if t["text"] == "Add pay" and t["group"] == "header" and t["size"] >= 15:
            continue
        # Calculated group restates deduction names at 15 pt secondary
        if t["text"] in ("Federal tax", "Health insurance", "401k") and t["size"] >= 15 and t["group"] == "editor":
            # editor has both 17 (input) and 15 (calculated) - allow 15
            continue
        body_fail.append((t["text"], t["size"], t["group"]))
res["body_below_17"] = body_fail
if body_fail:
    fails.append("body-type")

short = [h for h in m["hits"] if not h["meets_44"] or h["h"] < 44 or h["w"] < 44]
res["tap_targets_short"] = short
res["tap_target_count"] = len(m["hits"])
if short:
    fails.append("tap-targets")

res["fold_at_844"] = m["phone"]["fold_local"] == 844
res["page_taller_than_phone"] = m["phone"]["page_h"] > 844
res["phone_width_390"] = m["phone"]["w"] == 390
res["add_above_fold"] = m["add_bottom_local"] <= 844 - 12
if not (res["fold_at_844"] and res["page_taller_than_phone"] and res["phone_width_390"] and res["add_above_fold"]):
    fails.append("phone-metrics")

# Arithmetic
s = m["sample"]
gross = Decimal(s["gross_raw"])
total = Decimal("0.00")
rows_ok = True
expected = {
    "Federal tax": (Decimal("12"), "percent", Decimal("336.00")),
    "Health insurance": (Decimal("85.00"), "fixed", Decimal("85.00")),
    "401k": (Decimal("5"), "percent", Decimal("140.00")),
}
for d in s["deductions"]:
    if d["mode"] == "percent":
        amt = (gross * Decimal(d["entered"].rstrip("%")) / Decimal(100)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    else:
        amt = Decimal(d["amount_raw"]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if amt != Decimal(d["amount_raw"]):
        rows_ok = False
    name = d["name"]
    if name in expected:
        rate, mode, want = expected[name]
        if d["mode"] != mode or Decimal(d["amount_raw"]) != want:
            rows_ok = False
    total += Decimal(d["amount_raw"])
take = gross - total
res["deduction_rows_match"] = rows_ok
res["total_deductions"] = str(total)
res["takehome_matches"] = take == Decimal(s["takehome_raw"]) == Decimal("2239.00")
res["gross_is_2800"] = gross == Decimal("2800.00")
res["formula"] = s["formula"]
if not (res["deduction_rows_match"] and res["takehome_matches"] and res["gross_is_2800"]):
    fails.append("math")

res["has_back"] = any(t["text"] == "< Back" for t in T)
res["has_save"] = any(t["text"] == "Save changes" for t in T)
res["has_fold_label"] = any("844 pt fold" in t["text"] for t in T)
res["has_calculated_label"] = any(t["text"] == "Calculated" for t in T)
res["has_takehome"] = any(t["text"] == "Take-home pay" for t in T)
res["has_add"] = any(t["text"] == "+ Add deduction" for t in T)
res["has_illustrative"] = "Illustrative data" in svg
res["has_repeat_options"] = all(any(t["text"] == lab for t in T) for lab in [
    "Does not repeat", "Specific dates each month", "Every 14 days",
])
res["has_all_field_labels"] = all(
    any(t["text"] == lab and t["group"] == "editor" for t in T)
    for lab in ["Payee", "Pay date", "Repeat", "Gross pay", "Deductions", "Calculated", "Take-home pay"]
)
res["has_toggles"] = all(any(t["text"] == lab for t in T) for lab in ["Percent", "Fixed"])
# Three rows x two labels
res["toggle_label_count"] = sum(1 for t in T if t["text"] in ("Percent", "Fixed"))
res["three_toggle_pairs"] = res["toggle_label_count"] == 6

# Toggles share one x (compact segments, not cards)
toggle_hits = [h for h in m["hits"] if h["name"].startswith("toggle-deduction-") and h["name"].endswith("-percent")]
res["toggles_share_x"] = len({round(h["x"], 2) for h in toggle_hits}) == 1 and len(toggle_hits) == 3
res["toggle_size_ok"] = all(h["w"] >= 44 and h["h"] >= 44 for h in m["hits"] if h["name"].startswith("toggle-"))

# Right-aligned amount column
money = [t for t in T if t["group"] == "editor" and t["text"] in (
    "2,800.00", "2,239.00", "336.00", "85.00", "140.00", "12%", "5%"
)]
# 85.00 appears twice (entered fixed + resolved)
res["money_right_aligned"] = all(t["anchor"] == "end" for t in money) and len(money) >= 7
res["amount_column_aligned"] = bool(money) and all(abs(t["x1"] - m["amount_x"]) < 0.6 for t in money)

hit_names = {h["name"] for h in m["hits"]}
res["calculated_not_tappable"] = not any(n.startswith("field-calculated") or n.startswith("field-takehome") or n.startswith("field-resolved") for n in hit_names)

# Forbidden chrome / unselected topics
forbidden = [
    "hourly", "Hourly", "hours", "Hours", "cash", "Cash", "assets", "Assets",
    "Monarch", "teal", "What-if", "what-if", "Closing", "Ficus",
]
# "hours" might match nothing; "Take-home" is allowed
res["forbidden_chrome"] = [s for s in forbidden if s in svg]
if res["forbidden_chrome"]:
    fails.append("forbidden-chrome")

for k in ["xml_parses", "fold_at_844", "page_taller_than_phone", "phone_width_390",
          "add_above_fold", "deduction_rows_match", "takehome_matches", "gross_is_2800",
          "has_back", "has_save", "has_fold_label", "has_calculated_label", "has_takehome",
          "has_add", "has_illustrative", "has_repeat_options", "has_all_field_labels",
          "has_toggles", "three_toggle_pairs", "toggles_share_x", "toggle_size_ok",
          "amount_column_aligned", "calculated_not_tappable"]:
    if not res[k]:
        fails.append(k)

res["FAILS"] = fails
open(f"{OUT}/qa-results.json", "w").write(json.dumps(res, indent=2))
printable = {k: res[k] for k in res if k not in ("tap_targets",)}
print(json.dumps(printable, indent=2))
print("FAILS", fails)
raise SystemExit(1 if fails else 0)
