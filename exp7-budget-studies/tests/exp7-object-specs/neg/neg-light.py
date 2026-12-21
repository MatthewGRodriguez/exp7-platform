# NEGATIVE TEST (test bridge only): a second light must be refused by the wrapper.
import bpy
ld = bpy.data.lights.new("fill", 'POINT'); ld.energy = 50
o = bpy.data.objects.new("fill", ld); bpy.context.scene.collection.objects.link(o)
