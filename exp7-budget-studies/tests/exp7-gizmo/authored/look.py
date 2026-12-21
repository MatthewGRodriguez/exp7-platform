# Exp7 composer gizmo look (brief bmwy1jyjnxx): the handle, pivot, rotate glyph and readout chip as small printed UI tiles:
# a warm white matte tile, an accent (#7D74A8) satin enamel frame, ink (#24232B) satin rings and arrows, all with tiny bevels.
# Runs inside the fixed wrapper: `parts` maps part names to their imported objects, MM is one millimetre in scene units;
# the wrapper keeps its one key light and adds nothing else. No lights, no emission, no camera changes here.
import bpy

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def finish(name, hexcol, roughness, coat, grain):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    r, g, bl = srgb(hexcol)
    b.inputs["Base Color"].default_value = (r, g, bl, 1.0)
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Roughness"].default_value = roughness
    for key in ("Coat Weight", "Clearcoat"):
        if key in b.inputs:
            b.inputs[key].default_value = coat
            break
    # a faint print grain: fine noise moves the roughness a little, so the flat tops are not mirror-even
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 900.0
    tex.inputs["Detail"].default_value = 1.0
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.inputs["To Min"].default_value = roughness - grain
    rng.inputs["To Max"].default_value = roughness + grain
    nt.links.new(tex.outputs["Fac"], rng.inputs["Value"])
    nt.links.new(rng.outputs["Result"], b.inputs["Roughness"])
    return m

looks = {
    "HandleFace": finish("tile-warm-white", "#FDFDFE", 0.55, 0.0, 0.04),
    "HandleEdge": finish("accent-enamel", "#7D74A8", 0.32, 0.35, 0.03),
    "Pivot": finish("ink-satin", "#24232B", 0.38, 0.2, 0.03),
    "RotateArc": finish("ink-satin-arrow", "#24232B", 0.38, 0.2, 0.03),
    "Chip": finish("chip-white", "#FFFFFF", 0.6, 0.0, 0.04),
}
for name, mat in looks.items():
    obj = parts[name]
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bev = obj.modifiers.new("edge bevel", "BEVEL")
    bev.width = 0.08 * MM
    bev.segments = 2
    bev.limit_method = 'ANGLE'
    wn = obj.modifiers.new("weighted normals", "WEIGHTED_NORMAL")
    wn.keep_sharp = True
