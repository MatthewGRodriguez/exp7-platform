# Lever (test) look, made-up: satin back plate with bevelled edges and two screws, a polished lavender metal lever.
# Runs inside the fixed wrapper: `parts` maps part names to their imported objects; the wrapper keeps the one key light.
import bpy

def material(name, rgb, roughness, metallic, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    for key in ("Coat Weight", "Clearcoat"):
        if key in b.inputs:
            b.inputs[key].default_value = coat
            break
    return m

plate, lever = parts["Plate"], parts["Lever"]
satin = material("plate-satin", (0.62, 0.80, 0.71), 0.42, 0.15)
metal = material("lever-polished", (0.58, 0.50, 0.86), 0.22, 0.9, coat=0.4)
steel = material("screw-steel", (0.55, 0.55, 0.6), 0.3, 1.0)
plate.data.materials.clear(); plate.data.materials.append(satin)
lever.data.materials.clear(); lever.data.materials.append(metal)

bev = plate.modifiers.new("edge bevel", "BEVEL")
bev.width = 0.8 * MM; bev.segments = 3; bev.limit_method = 'ANGLE'
bev2 = lever.modifiers.new("edge bevel", "BEVEL")
bev2.width = 0.5 * MM; bev2.segments = 2; bev2.limit_method = 'ANGLE'

for z in (18.0, 122.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=3.0 * MM, location=(0.0, -10.0 * MM, z * MM), segments=24, ring_count=12)
    s = bpy.context.object
    s.name = "screw-%d" % int(z)
    s.scale = (1.0, 0.45, 1.0)
    s.data.materials.append(steel)
    s.parent = plate
    s.matrix_parent_inverse = plate.matrix_world.inverted()
