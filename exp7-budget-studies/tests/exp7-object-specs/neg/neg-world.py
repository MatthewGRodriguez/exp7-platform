# NEGATIVE TEST (test bridge only): world lighting must be refused by the wrapper.
import bpy
w = bpy.context.scene.world
bg = [n for n in w.node_tree.nodes if n.type == 'BACKGROUND'][0]
bg.inputs["Color"].default_value = (0.3, 0.3, 0.3, 1.0)
bg.inputs["Strength"].default_value = 1.0
