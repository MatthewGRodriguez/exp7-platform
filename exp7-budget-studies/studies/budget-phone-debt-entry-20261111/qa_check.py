#!/usr/bin/env python3
"""Offline QA for the phone debt entry study."""
import datetime, io, json, re, xml.etree.ElementTree as ET
from decimal import Decimal, ROUND_HALF_UP, getcontext
import cairosvg
from PIL import Image

getcontext().prec = 28
OUT = "/workspace/budget-phone-debt-entry-20261111"
svg = open(f"{OUT}/budget-phone-debt-entry.svg").read()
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
    "Calculated payment is a study result, not a creditor quote.",
    "Amounts in USD.",
    "844 pt fold - content continues",
    "Calculation method to be confirmed",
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
    "Phone debt entry", "Add a debt", "Save changes", "< Back",
    "City Credit Union", "Used car", "8,400.00", "258.96",
    "6.99", "36", "30", "Calculated",
}
body_fail = []
for t in T:
    if t["text"] in BODY and t["size"] < 17:
        # "Add a debt" appears as a 15 pt state label on the desk and as a 22 pt title
        if t["text"] == "Add a debt" and t["group"] == "header" and t["size"] >= 15:
            continue
        body_fail.append((t["text"], t["size"], t["group"]))
res["body_below_17"] = body_fail
if body_fail:
    fails.append("body-type")

short = [h for h in m["hits"] if not h["meets_44"] or h["h"] < 44]
res["tap_targets"] = m["hits"]
res["tap_targets_short"] = short
res["tap_target_count"] = len(m["hits"])
if short:
    fails.append("tap-targets")

res["fold_at_844"] = m["phone"]["fold_local"] == 844
res["page_taller_than_phone"] = m["phone"]["page_h"] > 844
res["phone_width_390"] = m["phone"]["w"] == 390
if not (res["fold_at_844"] and res["page_taller_than_phone"] and res["phone_width_390"]):
    fails.append("phone-metrics")

# Arithmetic consistency
s = m["sample"]
asof = datetime.date.fromisoformat(s["asof_iso"])
first = datetime.date.fromisoformat(s["first_payment_iso"])
days = s["days_between"]
n = s["payments_remaining"]
pv = Decimal(s["balance_raw"])
apr = Decimal(s["apr"])
r = (apr * days) / Decimal(365)
factor = (Decimal(1) + r) ** n
p_exact = pv * r * factor / (factor - Decimal(1))
p_cents = p_exact.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
res["date_asof_is_wednesday"] = asof.strftime("%A") == "Wednesday" and asof == datetime.date(2026, 11, 11)
res["first_payment_is_asof_plus_interval"] = first == asof + datetime.timedelta(days=days)
follow_ok = True
for i, iso in enumerate(s["following_iso"], start=1):
    if datetime.date.fromisoformat(iso) != first + datetime.timedelta(days=days * i):
        follow_ok = False
res["following_dates_every_n_days"] = follow_ok
res["payment_matches_formula"] = Decimal(s["payment"].replace(",", "")) == p_cents
res["payment_string"] = s["payment"]
res["payment_exact"] = str(p_exact)
res["first_weekday_ok"] = first.strftime("%A") == "Friday"
if not (res["date_asof_is_wednesday"] and res["first_payment_is_asof_plus_interval"]
        and res["following_dates_every_n_days"] and res["payment_matches_formula"]
        and res["first_weekday_ok"]):
    fails.append("math")

res["has_back"] = any(t["text"] == "< Back" for t in T)
res["has_save"] = any(t["text"] == "Save changes" for t in T)
res["has_fold_label"] = any("844 pt fold" in t["text"] for t in T)
res["has_calculated_label"] = any(t["text"] == "Calculated" for t in T)
res["has_method_caption"] = any(t["text"] == "Calculation method to be confirmed" for t in T)
res["has_not_editable"] = any("not an editable field" in t["text"] for t in T)
res["has_illustrative"] = "Illustrative data" in svg
res["has_all_field_labels"] = all(
    any(t["text"] == lab and t["group"] == "editor" for t in T)
    for lab in [
        "Creditor", "Purpose", "Balance owed", "As-of date", "APR (%)",
        "Payments remaining", "Days between payments", "Payment amount",
        "First payment date",
    ]
)
# Calculated payment must not sit in a stroked input box: no rounded field rects
# on the editor besides the page itself. This study uses labeled rows only.
stroked_editor_rects = [
    o for o in json.load(open(f"{OUT}/designcraft-objects.json"))["objects"]
    if o.get("kind") == "rect" and o.get("layer") == "editor" and o.get("stroke")
]
res["editor_input_boxes"] = len(stroked_editor_rects)
res["no_input_boxes"] = len(stroked_editor_rects) == 0
# Right-aligned amount column for money values
money = [t for t in T if t["group"] == "editor" and t["text"] in ("8,400.00", "258.96")]
res["money_right_aligned"] = all(t["anchor"] == "end" for t in money) and len(money) == 2
res["money_column_x"] = [t["x1"] for t in money]
res["amount_column_aligned"] = bool(money) and all(abs(t["x1"] - m["amount_x"]) < 0.6 for t in money)

# Calculated rows are not listed as tap targets
hit_names = {h["name"] for h in m["hits"]}
res["calculated_not_tappable"] = "field-payment" not in hit_names and "field-first-payment" not in hit_names

# Forbidden CFPB chrome / unselected topics
forbidden = ["Closing", "Cash to Close", "Ficus", "Can this amount increase", "Net income", "GROSS", "contributions"]
res["forbidden_chrome"] = [s for s in forbidden if s in svg]
if res["forbidden_chrome"]:
    fails.append("forbidden-chrome")

for k in ["xml_parses", "date_asof_is_wednesday", "first_payment_is_asof_plus_interval",
          "following_dates_every_n_days", "payment_matches_formula", "first_weekday_ok",
          "has_back", "has_save", "has_fold_label", "has_calculated_label",
          "has_method_caption", "has_not_editable", "has_illustrative",
          "has_all_field_labels", "no_input_boxes", "amount_column_aligned",
          "calculated_not_tappable"]:
    if not res[k]:
        fails.append(k)

res["FAILS"] = fails
open(f"{OUT}/qa-results.json", "w").write(json.dumps(res, indent=2))
printable = {k: res[k] for k in res if k not in ("tap_targets",)}
print(json.dumps(printable, indent=2))
print("FAILS", fails)
raise SystemExit(1 if fails else 0)
