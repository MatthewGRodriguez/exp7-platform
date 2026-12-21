# Exp7 clothing iron look (brief bmx12pebvyg): a printed-UI-tile iron in the Exp7 palette.
# Soleplate: light steel (#DCDCE3) satin. Shell: accent (#7D74A8) satin enamel. Handle: ink (#24232B) soft-touch grip.
# SteamButton: mint (#BFE8D6) gloss cap. Dial: warm white (#FDFDFE) matte. Steam puffs: lavender (#ECEAF3), very rough, no sheen.
# Runs inside the fixed wrapper: `parts` maps part names to their imported objects, MM is one millimetre in scene units;
# the wrapper keeps its one key light and adds nothing else. No lights, no emission, no camera changes here.
import bpy

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def finish(name, hexcol, roughness, coat, grain, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    r, g, bl = srgb(hexcol)
    b.inputs["Base Color"].default_value = (r, g, bl, 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    for key in ("Coat Weight", "Clearcoat"):
        if key in b.inputs:
            b.inputs[key].default_value = coat
            break
    # a faint print grain: fine noise moves the roughness a little, so flat tops are not mirror-even
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 700.0
    tex.inputs["Detail"].default_value = 1.0
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.inputs["To Min"].default_value = max(0.0, roughness - grain)
    rng.inputs["To Max"].default_value = min(1.0, roughness + grain)
    nt.links.new(tex.outputs["Fac"], rng.inputs["Value"])
    nt.links.new(rng.outputs["Result"], b.inputs["Roughness"])
    return m

looks = {
    "Soleplate": finish("steel-light", "#DCDCE3", 0.28, 0.1, 0.03, 0.0),
    "Shell": finish("accent-enamel", "#7D74A8", 0.34, 0.35, 0.03),
    "Handle": finish("ink-grip", "#24232B", 0.42, 0.1, 0.04),
    "SteamButton": finish("mint-gloss", "#BFE8D6", 0.22, 0.4, 0.02),
    "Dial": finish("dial-white", "#FDFDFE", 0.45, 0.0, 0.04),
    "Puff1": finish("steam-lavender", "#ECEAF3", 0.85, 0.0, 0.05),
    "Puff2": finish("steam-lavender-b", "#ECEAF3", 0.85, 0.0, 0.05),
    "Puff3": finish("steam-lavender-c", "#ECEAF3", 0.85, 0.0, 0.05),
}
for name, mat in looks.items():
    obj = parts[name]
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bev = obj.modifiers.new("edge bevel", "BEVEL")
    bev.width = (0.9 if name in ("Shell", "Handle", "Soleplate") else 0.5) * MM
    bev.segments = 3
    bev.limit_method = 'ANGLE'
    if not name.startswith("Puff"):
        wn = obj.modifiers.new("weighted normals", "WEIGHTED_NORMAL")
        wn.keep_sharp = True
    else:
        obj.modifiers.new("smooth", "SUBSURF").levels = 1
