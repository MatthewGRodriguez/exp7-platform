#!/usr/bin/env python3
"""Offline QA for the phone resilience month calendar study."""
import datetime, io, json, re, xml.etree.ElementTree as ET
import calendar
import cairosvg
from PIL import Image

OUT = "/workspace/budget-phone-resilience-calendar-20261111"
svg = open(f"{OUT}/budget-phone-resilience-calendar.svg").read()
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
    if t["group"] in ("calendar",):
        x, y, w, h = pages["calendar"]
        # Day numerals sit in full-bleed cells (page edge is the cell edge),
        # so allow a 2 pt inset rather than the 20 pt text column.
        if t["x0"] < x + 2 or t["x1"] > x + w - 2 or t["y0"] < y or t["y1"] > y + h:
            oob.append(("calendar-page", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    elif t["group"] == "header":
        if t["x0"] < 8 or t["x1"] > W - 8:
            oob.append(("header", t["text"], t["x0"], t["x1"]))
res["text_out_of_bounds"] = oob
if oob:
    fails.append("bounds")

ov = []
# Date numerals "1"-"9" appear twice (in-month and trailing December). They
# must not occupy the same box; same-digit pairs in different weeks are fine.
for i in range(len(T)):
    for j in range(i + 1, len(T)):
        a, b = T[i], T[j]
        if a["x0"] < b["x1"] and b["x0"] < a["x1"] and a["y0"] < b["y1"] and b["y0"] < a["y1"]:
            ov.append((a["text"], b["text"], a["group"], b["group"], a["x0"], a["y0"], b["x0"], b["y0"]))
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

# Explicit numeral-on-tint checks for the three fills
ink = lum(hexrgb("#24232B"))
ink3 = lum(hexrgb("#5C5B66"))
tints = m["sample"]["tints"]
tint_contrast = {}
for name, hexv in tints.items():
    bl = lum(hexrgb(hexv))
    tint_contrast[name] = {
        "ink": round((max(ink, bl) + 0.05) / (min(ink, bl) + 0.05), 2),
        "ink3": round((max(ink3, bl) + 0.05) / (min(ink3, bl) + 0.05), 2),
    }
res["tint_contrast"] = tint_contrast
res["tint_contrast_ok"] = all(v["ink"] >= 4.5 and v["ink3"] >= 4.5 for v in tint_contrast.values())
if not res["tint_contrast_ok"]:
    fails.append("tint-contrast")

res["min_font_pt"] = min(t["size"] for t in T)
if res["min_font_pt"] < 13:
    fails.append("font-below-13")

CAPTION_OK_13 = {
    "Illustrative data - sample household, not real finances.",
    "Illustrative data - sample household, not real finances",
    "Colors are computed automatically. There is no what-if control.",
    "Illustrative sample assignment. Colors are computed automatically.",
    "There is no manual what-if control on this page.",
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

# In-month date numerals must be 17 pt
in_month_nums = []
for t in T:
    if t["group"] == "calendar" and t["text"].isdigit() and t["size"] == 17:
        in_month_nums.append(t)
res["in_month_numeral_count"] = len(in_month_nums)
res["in_month_numerals_are_17"] = len(in_month_nums) == 30
if not res["in_month_numerals_are_17"]:
    fails.append("numeral-size")

short = [h for h in m["hits"] if not h["meets_44"] or h["h"] < 44 or h["w"] < 44]
res["tap_targets_short"] = short
res["tap_target_count"] = len(m["hits"])
if short:
    fails.append("tap-targets")

res["phone_width_390"] = m["phone"]["w"] == 390
res["page_is_844"] = m["phone"]["page_h"] == 844
res["no_fold_because_fits"] = m["has_fold"] is False and m["content_bottom_local"] + 24 <= 844
res["cell_w"] = m["cell"]["w"]
res["cell_h"] = m["cell"]["h"]
res["cell_at_least_44"] = m["cell"]["w"] >= 44 and m["cell"]["h"] >= 44
if not (res["phone_width_390"] and res["page_is_844"] and res["no_fold_because_fits"] and res["cell_at_least_44"]):
    fails.append("phone-metrics")

# November 2026 weekday layout
first = datetime.date(2026, 11, 1)
today = datetime.date(2026, 11, 11)
selected = datetime.date(2026, 11, 20)
res["nov1_is_sunday"] = first.weekday() == 6
res["nov11_is_wednesday"] = today.strftime("%A") == "Wednesday"
res["nov20_is_friday"] = selected.strftime("%A") == "Friday"
cal = calendar.Calendar(firstweekday=6)
weeks = cal.monthdatescalendar(2026, 11)
res["five_weeks"] = len(weeks) == 5
res["grid_starts_nov1"] = weeks[0][0] == first
res["trailing_dec5"] = weeks[-1][-1] == datetime.date(2026, 12, 5)
s = m["sample"]
res["today_marked"] = s["today"] == "2026-11-11"
res["selected_is_nov20"] = s["selected"] == "2026-11-20" and s["selected_weekday"] == "Friday"
cells = {c["day"]: c for c in m["cells"]}
res["cell_count"] = len(cells)
res["yellow_days"] = s["yellow_days"]
res["red_days"] = s["red_days"]
res["levels_match"] = (
    all(cells[d]["level"] == "yellow" for d in s["yellow_days"])
    and all(cells[d]["level"] == "red" for d in s["red_days"])
    and all(cells[d]["level"] == "green" for d in s["green_days"])
)
res["today_cell"] = cells[11].get("today") is True
res["selected_cell"] = cells[20].get("selected") is True
if not (res["nov1_is_sunday"] and res["nov11_is_wednesday"] and res["nov20_is_friday"]
        and res["five_weeks"] and res["grid_starts_nov1"] and res["trailing_dec5"]
        and res["today_marked"] and res["selected_is_nov20"] and res["levels_match"]
        and res["today_cell"] and res["selected_cell"] and res["cell_count"] == 30):
    fails.append("calendar-layout")

res["has_back"] = any(t["text"] == "< Back" for t in T)
res["no_save"] = not any(t["text"] == "Save changes" for t in T)
res["has_month"] = any(t["text"] == "November 2026" for t in T)
res["has_prev_next"] = any(t["text"] == "Prev" for t in T) and any(t["text"] == "Next" for t in T)
res["has_weekdays"] = all(any(t["text"] == lab for t in T) for lab in ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"])
res["has_legend"] = any(t["text"] == "Legend" for t in T)
res["has_legend_titles"] = all(any(t["text"] == lab for t in T) for lab in ["Green", "Yellow", "Red"])
res["has_selected_readout"] = all(any(t["text"] == s for t in T) for s in [
    "Selected day", "Friday, November 20, 2026", "Car insurance due.", "One alternative available.",
])
res["has_illustrative"] = "Illustrative" in svg
res["has_no_what_if"] = "no manual what-if" in svg or "no what-if" in svg
res["has_automatic"] = "computed automatically" in svg
res["computed_automatically"] = s["computed_automatically"] and s["no_manual_what_if"]

# Out-of-month quieter numerals: Dec 1-5 as 15 pt
out_nums = [t for t in T if t["group"] == "calendar" and t["text"] in list("12345") and t["size"] == 15]
res["out_of_month_numeral_count"] = len(out_nums)
res["out_of_month_are_15"] = len(out_nums) == 5

forbidden = [
    "$65", "$90", "$115", "Hopper", "fare", "Fare", "hourly", "Hourly",
    "Monarch", "cash", "Cash", "Save changes", "What-if",
]
res["forbidden_chrome"] = [s for s in forbidden if s in svg]
if res["forbidden_chrome"]:
    fails.append("forbidden-chrome")

for k in ["xml_parses", "tint_contrast_ok", "phone_width_390", "page_is_844",
          "no_fold_because_fits", "cell_at_least_44", "nov1_is_sunday", "nov20_is_friday",
          "grid_starts_nov1", "levels_match", "today_cell", "selected_cell",
          "has_back", "no_save", "has_month", "has_prev_next", "has_weekdays",
          "has_legend", "has_legend_titles", "has_selected_readout",
          "has_illustrative", "has_no_what_if", "has_automatic",
          "computed_automatically", "out_of_month_are_15", "in_month_numerals_are_17"]:
    if not res[k]:
        fails.append(k)

res["FAILS"] = fails
open(f"{OUT}/qa-results.json", "w").write(json.dumps(res, indent=2))
printable = {k: res[k] for k in res if k not in ("tap_targets",)}
print(json.dumps(printable, indent=2))
print("FAILS", fails)
raise SystemExit(1 if fails else 0)
