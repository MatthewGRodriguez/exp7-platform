# Scratch Blender preview of the house spec (NOT a pipeline run, not the look script): the pipeline's own params (camera, one area light,
# poses, materials) and each part's mesh, rendered with Cycles. usage: blender -b -P preview-blender.py -- <dir> <samples> <pose,pose,...>
import bpy, bmesh, json, sys, os, time
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index("--") + 1:]
D, SAMPLES, POSES = argv[0], int(argv[1]), argv[2].split(",")
P = json.load(open(os.path.join(D, "params.json"))); PT = json.load(open(os.path.join(D, "parts.json")))["parts"]
MM = 0.001
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
objs = {}
for p in PT:
    me = bpy.data.meshes.new(p["name"]); bm = bmesh.new()
    vs = [bm.verts.new(Vector(v) * MM) for v in p["V"]]
    for f in p["F"]: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(p["name"], me); sc.collection.objects.link(ob); objs[p["name"]] = ob
    m = bpy.data.materials.new(p["name"]); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    mat = p["material"]; b.inputs["Base Color"].default_value = (*mat["linear"], 1.0); b.inputs["Roughness"].default_value = mat["roughness"]
    for k in ("Specular IOR Level", "Specular"):
        if k in b.inputs: b.inputs[k].default_value = mat.get("specular", 0.5); break
    me.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0)); ground = bpy.context.object
gm = bpy.data.materials.new("ground"); gm.use_nodes = True; gb = gm.node_tree.nodes["Principled BSDF"]
gb.inputs["Base Color"].default_value = (*P["colorsLinear"]["ground"], 1.0); gb.inputs["Roughness"].default_value = 1.0; ground.data.materials.append(gm)
world = bpy.data.worlds.new("none"); world.color = (0, 0, 0); sc.world = world
if world.node_tree:
    for n in world.node_tree.nodes:
        if n.type == 'BACKGROUND': n.inputs[1].default_value = 0.0
L = P["light"]; ld = bpy.data.lights.new("key", 'AREA'); ld.shape = 'SQUARE'; ld.size = L["sizeM"]; ld.energy = L["powerW"]
lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo); lo.location = Vector(L["posMm"]) * MM
lo.rotation_euler = (Vector(L["target"]) * MM - lo.location).to_track_quat('-Z', 'Y').to_euler()
C = P["camera"]; cd = bpy.data.cameras.new("cam"); cd.lens = C["focalMm"]; cd.sensor_width = C["sensorMm"]; cd.sensor_fit = 'HORIZONTAL'
cd.clip_start = C["nearMm"] * MM * 0.5; cd.clip_end = C["farMm"] * MM * 2
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
r_, u_, f_, p_ = Vector(C["right"]), Vector(C["up"]), Vector(C["fwd"]), Vector(C["posMm"]) * MM
cam.matrix_world = Matrix(((r_.x, u_.x, -f_.x, p_.x), (r_.y, u_.y, -f_.y, p_.y), (r_.z, u_.z, -f_.z, p_.z), (0, 0, 0, 1)))
R = P["render"]; sc.render.engine = 'CYCLES'; sc.render.resolution_x = R["w"] * R["scale"] // 2 if False else R["w"]; sc.render.resolution_y = R["h"]
sc.render.resolution_percentage = 100; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'
except Exception as e: print("no metal", e)
sc.render.image_settings.file_format = 'PNG'
poses = {p["name"]: p for p in P["poses"]}
for name in POSES:
    pose = poses[name]; t0 = time.time()
    for pn, ob in objs.items():
        M = Matrix(pose["matrices"][pn]); T = Matrix.Translation(Vector(pose["t"]) * MM)
        # the pose matrix is in mm; scale its translation to metres
        M2 = Matrix(M); M2.translation = M.translation * MM
        ob.matrix_world = T @ M2
    ground.hide_render = bool(pose.get("hidden"))
    sc.render.filepath = os.path.join(D, "preview-" + name + ".png"); bpy.ops.render.render(write_still=True)
    print("rendered", name, round(time.time() - t0, 1), "s", flush=True)
