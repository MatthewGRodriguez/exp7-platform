# Door handle look (brief bmwxuthbqgz): brushed satin nickel lever and backplate, bevelled edges, two countersunk screws.
# Runs inside the fixed wrapper: `parts` maps part names to their imported objects; the wrapper keeps its one key light.
import bpy

def nickel(name, tint, roughness, metallic, aniso, coat):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (tint[0], tint[1], tint[2], 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    for key in ("Anisotropic",):
        if key in b.inputs:
            b.inputs[key].default_value = aniso
    for key in ("Coat Weight", "Clearcoat"):
        if key in b.inputs:
            b.inputs[key].default_value = coat
            break
    # fine brushing: a stretched noise nudges the roughness along the grain
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 420.0
    tex.inputs["Detail"].default_value = 2.0
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.0, 0.02)
    nt.links.new(coord.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = roughness - 0.06
    ramp.inputs["To Max"].default_value = roughness + 0.06
    nt.links.new(tex.outputs["Fac"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs["Result"], b.inputs["Roughness"])
    return m

plate, lever = parts["Plate"], parts["Lever"]
plate_m = nickel("plate-satin-nickel", (0.60, 0.60, 0.58), 0.36, 0.85, 0.5, 0.0)
lever_m = nickel("lever-satin-nickel", (0.66, 0.65, 0.62), 0.24, 0.9, 0.6, 0.2)
screw_m = nickel("screw-nickel", (0.45, 0.45, 0.44), 0.3, 0.9, 0.0, 0.0)
plate.data.materials.clear(); plate.data.materials.append(plate_m)
lever.data.materials.clear(); lever.data.materials.append(lever_m)

for obj, w, seg in ((plate, 0.6, 3), (lever, 0.4, 2)):
    bev = obj.modifiers.new("edge bevel", "BEVEL")
    bev.width = w * MM; bev.segments = seg; bev.limit_method = 'ANGLE'
    sm = obj.modifiers.new("weighted normals", "WEIGHTED_NORMAL")
    sm.keep_sharp = True

for z in (28.0, 186.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=3.6 * MM, location=(0.0, -8.0 * MM, z * MM), segments=32, ring_count=16)
    s = bpy.context.object
    s.name = "screw-%d" % int(z)
    s.scale = (1.0, 0.32, 1.0)
    bpy.ops.object.shade_smooth()
    s.data.materials.append(screw_m)
    s.parent = plate
    s.matrix_parent_inverse = plate.matrix_world.inverted()
