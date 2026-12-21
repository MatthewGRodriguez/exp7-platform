#!/usr/bin/env python3
"""Offline QA for the phone schedule + full-page editor study."""
import datetime, io, json, re, xml.etree.ElementTree as ET
import cairosvg
from PIL import Image

OUT = "/workspace/budget-phone-schedule-editor-20261111"
svg = open(f"{OUT}/budget-phone-schedule-editor.svg").read()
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
cols = m["cols"]
pages = m["pages"]
oob = []
for t in T:
    if t["x0"] < 0 or t["x1"] > W or t["y0"] < 0 or t["y1"] > H:
        oob.append(("canvas", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    if t["group"] == "schedule":
        x, y, w, h = pages["schedule"]
        if t["x0"] < x + 8 or t["x1"] > x + w - 8 or t["y0"] < y or t["y1"] > y + h:
            oob.append(("schedule-page", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    elif t["group"] == "editor":
        x, y, w, h = pages["editor"]
        if t["x0"] < x + 8 or t["x1"] > x + w - 8 or t["y0"] < y or t["y1"] > y + h:
            oob.append(("editor-page", t["text"], t["x0"], t["x1"], t["y0"], t["y1"]))
    elif t["group"] == "annotations":
        x, y, w, h = pages["editor"]
        if t["x0"] < x + 8 or t["x1"] > x + w - 8:
            oob.append(("fold-label-x", t["text"], t["x0"], t["x1"]))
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

# contrast vs worst background pixel with text hidden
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
    "Wider screens use the existing side-by-side study.",
    "A short day context, not the full Home view.",
    "Amounts in USD. Sample values are illustrative.",
    "844 pt fold - content continues",
}
body_needed = {
    "Take an Uber", "18.40", "Save changes", "< Today",
    "Does not repeat", "Specific dates each month", "Every 14 days",
    "This time only", "This and future", "8:00 AM",
    "Wednesday, November 11, 2026",  # field value is 17; the schedule date line may be 15
    "Item", "Timing", "Repeat", "Amount", "Scope of this edit",
    "Every", "days", "14",
}
# Schedule date line and quiet repeat are secondary (>=15). Group titles and
# field values / options / item name / amounts / back / save are body (>=17).
secondary_ok_15 = {
    "Wednesday, November 11, 2026",  # allowed as the schedule header date and as field labels' sibling
    "Every 14 days",  # quiet row label is 15; the editor radio is 17
    "7 AM", "8 AM", "9 AM", "10 AM", "11 AM", "12 PM", "1 PM",
    "Two states of one item, not a wide layout.",
    "State 1. Today's schedule", "State 2. Full-page editor",
    "Name", "Date", "Time", "Amount (USD)", "Illustrative sample",
    "This saves the scheduled entry.",
    "It is not an actual-outcome record.",
    "Past occurrences stay as they are.",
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

# Body checks: selected item, amount, radios, save, back, group heads, interval
body_fail = []
for t in T:
    if t["text"] in {
        "Take an Uber", "18.40", "Save changes", "< Today",
        "Does not repeat", "Specific dates each month",
        "This time only", "This and future", "8:00 AM",
        "Item", "Timing", "Repeat", "Amount", "Scope of this edit",
        "Every", "days", "14", "Edit scheduled item", "Today's schedule",
        "Phone schedule and full-page editor",
    } and t["size"] < 17:
        body_fail.append((t["text"], t["size"], t["group"]))
# The quiet schedule repeat label may also be the string "Every 14 days" at 15
# in the schedule group, which is secondary; the editor radio must be 17.
for t in T:
    if t["text"] == "Every 14 days" and t["group"] == "editor" and t["size"] < 17:
        body_fail.append((t["text"], t["size"], t["group"]))
res["body_below_17"] = body_fail
if body_fail:
    fails.append("body-type")

# tap targets
short = [h for h in m["hits"] if not h["meets_44"] or h["h"] < 44]
res["tap_targets"] = m["hits"]
res["tap_targets_short"] = short
if short:
    fails.append("tap-targets")

# layout facts
res["phone_logical"] = m["phone"]
res["fold_at_844"] = m["phone"]["fold_local"] == 844
res["editor_taller_than_phone"] = m["phone"]["editor_page_h"] > 844
res["schedule_page_844"] = m["pages"]["schedule"][3] == 844
res["phone_width_390"] = m["phone"]["w"] == 390
if not (res["fold_at_844"] and res["editor_taller_than_phone"] and res["schedule_page_844"] and res["phone_width_390"]):
    fails.append("phone-metrics")

res["date_is_wednesday"] = datetime.date(2026, 11, 11).strftime("%A") == "Wednesday"
res["sample_item_ok"] = m["sample"]["item"] == "Take an Uber" and m["sample"]["amount"] == "18.40"
res["repeat_wording_ok"] = m["sample"]["repeat"] == "Every 14 days" and m["sample"]["interval_days"] == 14
res["illustrative_label_present"] = "Illustrative data" in svg and "Illustrative sample" in svg

sched_amts = [t for t in T if t["group"] == "schedule" and t["text"] == "18.40"]
res["schedule_amount_count"] = len(sched_amts)
res["schedule_amount_x"] = sched_amts[0]["x1"] if sched_amts else None
res["amount_column_aligned"] = bool(sched_amts) and abs(sched_amts[0]["x1"] - m["amount_x"]) < 0.6
res["editor_has_same_amount"] = any(t["group"] == "editor" and t["text"] == "18.40" for t in T)
res["editor_has_same_item"] = any(t["group"] == "editor" and t["text"] == "Take an Uber" for t in T)
res["has_back_today"] = any(t["text"] == "< Today" for t in T)
res["has_save"] = any(t["text"] == "Save changes" for t in T)
res["has_fold_label"] = any("844 pt fold" in t["text"] for t in T)
res["has_wide_note"] = any("Wider screens use the existing" in t["text"] for t in T)

for k in ["xml_parses", "date_is_wednesday", "sample_item_ok", "repeat_wording_ok",
          "illustrative_label_present", "amount_column_aligned", "editor_has_same_amount",
          "editor_has_same_item", "has_back_today", "has_save", "has_fold_label",
          "has_wide_note"]:
    if not res[k]:
        fails.append(k)

res["FAILS"] = fails
open(f"{OUT}/qa-results.json", "w").write(json.dumps(res, indent=2))
print(json.dumps({k: res[k] for k in res if k not in ("tap_targets",)}, indent=2))
print("FAILS", fails)
raise SystemExit(1 if fails else 0)
