"""Stage 00 draw: the UI parts as layered geometry (scripted stand-in for the Affinity drawing).
Writes out/parts.json (geometry source of truth for perspective, Blender, Moho) and out/parts.svg (one SVG layer per part).
Units: CSS px on a 640x420 panel, y down. z = height above the page, thickness = extrude, bevel/fillet in px."""
import json, os
OUT = os.path.join(os.path.dirname(__file__), "..", "out"); os.makedirs(OUT, exist_ok=True)
def rr(x, y, w, h, r):
    k = .5523 * r
    return ("M%g %g L%g %g C%g %g %g %g %g %g L%g %g C%g %g %g %g %g %g L%g %g C%g %g %g %g %g %g L%g %g C%g %g %g %g %g %gZ" %
        (x + r, y, x + w - r, y, x + w - r + k, y, x + w, y + r - k, x + w, y + r, x + w, y + h - r, x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h,
         x + r, y + h, x + r - k, y + h, x, y + h - r + k, x, y + h - r, x, y + r, x, y + r - k, x + r - k, y, x + r, y))
# name: rect, radius (fillet), thickness, bevel, z (bottom), material, role
P = [
 ("panel",   (10, 10, 620, 400), 14, 1.5, .8, 0.0, "panel",  "outer"),
 ("header",  (10, 10, 620, 44), 14, 1.0, .5, 1.5, "header", "outer"),
 ("belt",    (10, 54, 620, 6), 0, .6, .2, 1.5, "belt",   "outer"),
 ("card1",   (30, 76, 280, 130), 10, 2.0, 1.0, 3.4, "glass", "inner"),
 ("card2",   (330, 76, 280, 130), 10, 2.0, 1.0, 3.4, "glass", "inner"),
 ("btn1",    (30, 226, 110, 34), 7, 2.5, 1.2, 3.4, "button", "inner"),
 ("btn2",    (150, 226, 110, 34), 7, 2.5, 1.2, 3.4, "button", "inner"),
 ("ag1",     (30, 280, 580, 36), 7, 2.0, .9, 3.4, "agenda_green", "inner"),
 ("ag2",     (30, 322, 580, 36), 7, 2.0, .9, 3.4, "agenda_green", "inner"),
 ("ag3",     (30, 364, 580, 30), 7, 2.0, .9, 3.4, "agenda_blue", "inner"),
]
parts = [dict(name=n, x=r[0], y=r[1], w=r[2], h=r[3], r=rad, thick=t, bevel=b, z=z, mat=m, role=role, d=rr(*r, rad) if rad else "M%g %gH%gV%gH%gZ" % (r[0], r[1], r[0] + r[2], r[1] + r[3], r[0]))
         for n, r, rad, t, b, z, m, role in P]
SUBJECTS = {"button": "btn1", "card": "card1", "agenda": "ag2"}   # the parts that take state poses
COL = {"panel": "#24282c", "header": "#2c3136", "belt": "#d9c58d", "glass": "#9a9ea4", "button": "#3a4046", "agenda_green": "#1f4a2c", "agenda_blue": "#2d4a8f"}
json.dump({"W": 640, "H": 420, "parts": parts, "subjects": SUBJECTS, "colors": COL}, open(os.path.join(OUT, "parts.json"), "w"), indent=1)
svg = ["<svg xmlns='http://www.w3.org/2000/svg' xmlns:inkscape='http://www.inkscape.org/namespaces/inkscape' width='640' height='420' viewBox='0 0 640 420'>"]
for p in parts:
    svg.append("<g id='%s' inkscape:label='%s' inkscape:groupmode='layer'><path fill='%s' d='%s'/></g>" % (p["name"], p["name"], COL[p["mat"]], p["d"]))
svg.append("</svg>"); open(os.path.join(OUT, "parts.svg"), "w").write("\n".join(svg))
print("draw: %d parts -> out/parts.json, out/parts.svg" % len(parts))
