#!/usr/bin/env python3
"""Shared journal-study helpers for the 11 Nov 2026 phone studies."""
from __future__ import annotations

import json
import math
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import ImageFont

PHONE_W, PHONE_H = 390, 844
FONT = "Source Sans Pro"
FDIR = Path("/usr/share/fonts/truetype/sand-box/custom/Source Sans Pro")
FFILE = {
    400: str(FDIR / "SourceSansPro-Regular.ttf"),
    600: str(FDIR / "SourceSansPro-Semibold.ttf"),
}

C = dict(
    desk="#F3F3F5",
    page="#FFFFFF",
    pageEdge="#D6D6DC",
    ink="#24232B",
    ink2="#4D4C57",
    ink3="#5C5B66",
    rule="#DCDCE3",
    ruleSoft="#ECECF1",
    divider="#E3E3EA",
    wash="#ECEAF3",
    accent="#7D74A8",
    mintFill="#DDF0E6",
    mintInk="#1E5640",
    yellowFill="#F3EFD8",
    redFill="#F3E6E8",
)

SWATCHES = [
    {"name": "Desk", "color": C["desk"]},
    {"name": "Page", "color": C["page"]},
    {"name": "PageEdge", "color": C["pageEdge"]},
    {"name": "Ink", "color": C["ink"]},
    {"name": "Ink2", "color": C["ink2"]},
    {"name": "Ink3", "color": C["ink3"]},
    {"name": "Rule", "color": C["rule"]},
    {"name": "RuleSoft", "color": C["ruleSoft"]},
    {"name": "Divider", "color": C["divider"]},
    {"name": "Wash", "color": C["wash"]},
    {"name": "Accent", "color": C["accent"]},
    {"name": "MintFill", "color": C["mintFill"]},
    {"name": "MintInk", "color": C["mintInk"]},
    {"name": "YellowFill", "color": C["yellowFill"]},
    {"name": "RedFill", "color": C["redFill"]},
]


def font(weight, size):
    return ImageFont.truetype(FFILE[weight], size)


def measure(s, size, weight=400):
    f = font(weight, size)
    w = f.getlength(s)
    asc, desc = f.getmetrics()
    return w, asc, desc


class Study:
    def __init__(self, layers):
        self.texts = []
        self.els = {k: [] for k in layers}
        self.dc_objects = []
        self.hits = []
        self.layers = layers

    def T(self, x, y, s, size=17, weight=400, fill=C["ink"], anchor="start", group=None):
        w, asc, desc = measure(s, size, weight)
        x0 = {"start": x, "middle": x - w / 2, "end": x - w}[anchor]
        self.texts.append(dict(
            text=s, x0=round(x0, 2), x1=round(x0 + w, 2),
            y0=round(y - asc * 0.78, 2), y1=round(y + desc * 0.6, 2),
            size=size, weight=weight, fill=fill, group=group, anchor=anchor,
            baseline=y, x=x,
        ))
        a = ' text-anchor="%s"' % anchor if anchor != "start" else ""
        wt = ' font-weight="%s"' % weight if weight != 400 else ""
        self.els[group].append(
            '<text x="%g" y="%g" font-size="%s"%s fill="%s"%s>%s</text>' % (
                x, y, size, wt, fill, a, escape(s)
            )
        )
        self.dc_objects.append({
            "kind": "text", "layer": group,
            "rect": [x0 - 2, y - asc * 0.85, x0 + w + 2, y + desc * 0.75],
            "text": s, "size": size, "weight": weight, "fill": fill,
            "align": {"start": "left", "middle": "center", "end": "right"}[anchor],
            "boxed": False,
        })
        return w

    def L(self, x1, y1, x2, y2, c, w=1, group=None):
        self.els[group].append(
            '<line x1="%g" y1="%g" x2="%g" y2="%g" stroke="%s" stroke-width="%s"/>' % (
                x1, y1, x2, y2, c, w
            )
        )
        self.dc_objects.append({
            "kind": "line", "layer": group,
            "a": [x1, y1], "b": [x2, y2], "color": c, "weight": w,
        })

    def R(self, x, y, w, h, fill, rx=0, stroke=None, sw=1, group=None):
        s = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
        r = ' rx="%s"' % rx if rx else ""
        self.els[group].append(
            '<rect x="%g" y="%g" width="%g" height="%g"%s fill="%s"%s/>' % (
                x, y, w, h, r, fill, s
            )
        )
        self.dc_objects.append({
            "kind": "rect", "layer": group,
            "rect": [x, y, x + w, y + h],
            "fill": fill, "stroke": stroke, "sw": sw, "rx": rx,
        })

    def circle(self, cx, cy, r, fill, stroke=None, sw=1.25, group=None):
        s = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
        fill_attr = "none" if not fill else fill
        self.els[group].append(
            '<circle cx="%g" cy="%g" r="%g" fill="%s"%s/>' % (cx, cy, r, fill_attr, s)
        )
        self.dc_objects.append({
            "kind": "ellipse", "layer": group,
            "rect": [cx - r, cy - r, cx + r, cy + r],
            "fill": fill, "stroke": stroke, "sw": sw if stroke else 0,
        })

    def hit(self, name, x, y, w, h, note=""):
        self.hits.append({
            "name": name, "x": round(x, 2), "y": round(y, 2),
            "w": round(w, 2), "h": round(h, 2),
            "meets_44": h >= 44 and w >= 44, "note": note,
        })

    def chevron(self, x, y, group, color=None, size=6):
        """Small downward V, drawn as two lines (graphics, not type)."""
        color = color or C["ink3"]
        self.L(x - size, y - size * 0.35, x, y + size * 0.45, color, 1.4, group=group)
        self.L(x, y + size * 0.45, x + size, y - size * 0.35, color, 1.4, group=group)

    def chevron_right(self, x, y, group, color=None, size=6):
        """Small right-pointing chevron, drawn as two lines (graphics, not type)."""
        color = color or C["ink3"]
        self.L(x - size * 0.35, y - size, x + size * 0.45, y, color, 1.4, group=group)
        self.L(x + size * 0.45, y, x - size * 0.35, y + size, color, 1.4, group=group)

    def fold_line(self, x0, y, x1, group="annotations"):
        dash, gap = 8, 6
        x = x0
        while x < x1:
            x2 = min(x + dash, x1)
            self.L(x, y, x2, y, C["accent"], 1, group=group)
            x = x2 + gap

    def checkbox(self, cx, cy, checked, group, size=14):
        r = size / 2
        if checked:
            self.R(cx - r, cy - r, size, size, C["accent"], rx=2, group=group)
            # Check mark as two lines in white-ish page ink? Use page color.
            self.L(cx - 4, cy + 0.5, cx - 1, cy + 4, C["page"], 1.6, group=group)
            self.L(cx - 1, cy + 4, cx + 5, cy - 3.5, C["page"], 1.6, group=group)
        else:
            self.R(cx - r, cy - r, size, size, C["page"], rx=2, stroke=C["ink3"], sw=1.25, group=group)

    def radio(self, cx, cy, selected, group, r=8):
        if selected:
            self.circle(cx, cy, r, C["accent"], group=group)
        else:
            self.circle(cx, cy, r, C["page"], stroke=C["ink3"], sw=1.25, group=group)

    def risk_mark(self, cx, cy, level, group):
        """Colorblind cue: open circle, one bar, two bars. Graphics, not type."""
        if level == "green":
            self.circle(cx, cy, 3.2, None, stroke=C["mintInk"], sw=1.1, group=group)
        elif level == "yellow":
            self.L(cx - 4, cy, cx + 4, cy, C["ink2"], 1.4, group=group)
        elif level == "red":
            self.L(cx - 4, cy - 1.6, cx + 4, cy - 1.6, C["ink2"], 1.4, group=group)
            self.L(cx - 4, cy + 1.6, cx + 4, cy + 1.6, C["ink2"], 1.4, group=group)


    def star(self, cx, cy, r, filled, group, color=None, sw=1.4):
        """Five-point star, graphics not type. Outline when unpressed; filled when preferred."""
        color = color or C["accent"]
        r_inner = r * 0.382
        pts = []
        for i in range(10):
            rr = r if i % 2 == 0 else r_inner
            a = -math.pi / 2 + i * math.pi / 5
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        pts_s = " ".join("%g,%g" % p for p in pts)
        if filled:
            self.els[group].append(
                '<polygon points="%s" fill="%s" stroke="%s" stroke-width="0.6" stroke-linejoin="miter"/>' % (
                    pts_s, color, color
                )
            )
        else:
            self.els[group].append(
                '<polygon points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="miter"/>' % (
                    pts_s, color, sw
                )
            )
        self.dc_objects.append({
            "kind": "path",
            "layer": group,
            "anchors": [{"p": [round(x, 2), round(y, 2)]} for x, y in pts],
            "closed": True,
            "fill": color if filled else None,
            "stroke": color,
            "sw": 0.6 if filled else sw,
        })

    def write(self, out: Path, stem: str, canvas_w, canvas_h, title, desc, layer_labels, extra_metrics, native_title):
        parts = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"',
            ' width="%s" height="%s" viewBox="0 0 %s %s" font-family="%s, sans-serif">' % (
                canvas_w, canvas_h, canvas_w, canvas_h, FONT
            ),
            "<title>%s</title>" % escape(title),
            "<desc>%s</desc>" % escape(desc),
        ]
        for lid, label in layer_labels:
            parts.append(
                '<g id="%s" inkscape:groupmode="layer" inkscape:label="%s">%s</g>' % (
                    lid, label, "".join(self.els[lid])
                )
            )
        parts.append("</svg>")
        svg = "\n".join(parts) + "\n"
        (out / f"{stem}.svg").write_text(svg)

        metrics = dict(
            canvas={"w": canvas_w, "h": canvas_h},
            phone={"w": PHONE_W, "h": PHONE_H, "fold_local": 844},
            hits=self.hits,
            texts=self.texts,
        )
        metrics.update(extra_metrics)
        (out / "metrics.json").write_text(json.dumps(metrics, indent=2))

        layer_ids = [lid for lid, _ in layer_labels]
        (out / "designcraft-objects.json").write_text(json.dumps({
            "canvas": {"w": canvas_w, "h": canvas_h, "title": native_title},
            "swatches": SWATCHES,
            "layers": [lab for _, lab in layer_labels],
            "layer_ids": layer_ids,
            "objects": self.dc_objects,
            "output_stem": stem,
            "native_font": {
                "family": "Source Sans 3",
                "regular": "Regular",
                "semibold": "Semibold",
            },
        }, indent=2))
        return svg


def desk_header(s: Study, side, titles):
    """titles: list of (text, size, weight, fill, y)."""
    for text, size, weight, fill, y in titles:
        s.T(side, y, text, size, weight, fill, group="header")


def page_frame(s: Study, x, y, w, h):
    s.R(x, y, w, h, C["page"], rx=4, stroke=C["pageEdge"], sw=1, group="page")
