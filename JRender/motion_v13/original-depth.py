"""PX2 stage 10a: depth model for 3D-sided parallax (box). Writes out/px2/depth.json.
Camera: the pipeline's 85 mm pinhole at matched framing (out/persp_check.json, D = distance to the pivot plane).
A view shift v in [-1,1]^2 moves the camera sideways by S px (params.px2.camera_shift_px) with the lens shifted so the
pivot plane stays registered (a pure camera translation, no rotation). A point at height h above the page then lands
  d(h) = -S*v * E*(h - hp) / (D - E*(h - hp))          (px, relative to the pivot plane)
E is the depth exaggeration. hp (pivot = zero-parallax plane) sits midway between the lowest and highest text-bearing
front face, and E is the largest value that keeps every text-bearing front face within params.px2.text_max_px.
Side face of a part with front height hf and thickness t shows as a strip of width |d(hf - t) - d(hf)| on the side
the camera moved toward (the face whose normal points at the camera)."""
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); O = os.path.join(R, "out", "px2"); os.makedirs(O, exist_ok=True)
P = json.load(open(os.path.join(R, "params.json"))); X = P["px2"]; G = json.load(open(os.path.join(R, "out", "parts.json")))
D = json.load(open(os.path.join(R, "out", "persp_check.json")))["frustum"][str(P["frustum"]["focal_mm"])]["D_px"]
S = X["camera_shift_px"]; TM = X["text_max_px"]
parts = {p["name"]: p for p in G["parts"]}
# depth classes: web selector family -> drawn part it takes its height and thickness from
CL = X["classes"]
for c in CL.values():
    p = parts[c["part"]]; c["front_h"] = p["z"] + p["thick"]; c["thick"] = p["thick"]
text = [c["front_h"] for c in CL.values() if c["text"]]
hp = (min(text) + max(text)) / 2
def d(h, E): return S * E * (h - hp) / (D - E * (h - hp))
lo, hi = 1.0, 200.0
for _ in range(80):
    E = (lo + hi) / 2; m = max(abs(d(h, E)) for h in text); lo, hi = (E, hi) if m < TM else (lo, E)
E = round(lo, 2)
out = {"D_px": D, "S_px": S, "E": E, "pivot_h": hp, "text_max_px": TM, "classes": {}}
for k, c in CL.items():
    f = d(c["front_h"], E); b = d(c["front_h"] - c["thick"], E)
    out["classes"][k] = dict(c, front_px=round(-f, 4), back_px=round(-b, 4), side_px=round(abs(f - b), 4))
# web factors per unit view (px): front translate (absolute, before nesting), ring translate relative to the front
for k, c in out["classes"].items():
    c["web_front"] = c["front_px"]; c["web_ring"] = round(c["back_px"] - c["front_px"], 4)
amb = X["ambient"]["amp"]; out["max_view"] = 1 + amb
for c in out["classes"].values(): c["ring_max_px"] = round(abs(c["web_ring"]) * out["max_view"], 3)
out["old_inner_offset_px"] = round(abs(P["parallax"]["layer_depth_px"]["inner"]) * S / D, 3)
out["_note"] = "fronts follow pointer/scroll only (text stays put during the ambient loop); rings (back faces) follow pointer+scroll+ambient"
json.dump(out, open(os.path.join(O, "depth.json"), "w"), indent=1)
print(json.dumps({k: (v if not isinstance(v, dict) else {q: {z: w for z, w in c.items() if z in ("front_h", "thick", "front_px", "side_px", "ring_max_px")} for q, c in v.items()}) for k, v in out.items()}, indent=1))
