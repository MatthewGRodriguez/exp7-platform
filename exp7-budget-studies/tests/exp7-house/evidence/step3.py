import json,importlib.util
sp=importlib.util.spec_from_file_location('bc','/tmp/exp7-bridge-call.py'); bc=importlib.util.module_from_spec(sp); sp.loader.exec_module(bc)
b=bc.call('brief.get',{})['result']['brief']; assert b['id']=='bmx1ljk0kxo'
decision=("Stage 1, parameters, for your prompt on the Calendar layer (component budget): \"A 2d House\". "
"Your prompt is short, so I made these design choices; each one is yours to change. "
"(1) Look: a flat, cut-paper style house made of thin layers (wall, gable roof, chimney, door, two four-pane windows, lawn strip), drawn as flat colour with soft light, in the Exp7 palette (roof accent #7D74A8, door and lawn mint #BFE8D6, wall warm #E8D8C3, brick #B8806A, dark window frames). No textures. "
"(2) Camera: nearly front-on so it still reads as 2D, turned 16 degrees and raised 8 degrees (135 mm equivalent, framing 1.15), so the layers and the door swing show. A pure front view would make the door a thin sliver when it opens. "
"(3) Light: one area light, 0.25 m, azimuth -50, elevation 60, 0.5 m (the same as the iron), so the layers cast thin soft shadows onto each other. "
"(4) Interaction: hold the button to open the door (78 degrees, 380 ms out, 300 ms back); release closes it. Card: House, button Hold to open, result Closed / Opening... / Open / Closing... "
"(5) Quality: 512 samples, scale 2, 24 frames per motion, hover lift 2 mm; 54 poses in all. Nothing capped. "
"Parts (15 convex parts, no authored SolidCraft or look script needed): Lawn, Wall, Roof, Chimney, Doorway, Door (with Knob), two window frames with glass and two mullions each. Layer order front to back: door and window frames just proud of the wall, roof slab in front of the wall, chimney behind the roof. "
"What the stills show: references 1 to 4 are real web images with source and licence (all CC0 or public domain, Wikimedia Commons); the last still is a SCRATCH preview I rendered of exactly this spec (closed, half open, open), NOT pipeline output: stages 1 to 3 have not run. "
"Cost: no Blender job is multi-hour. One 512-sample render of this scene took about 9 s here, 54 poses with the face-id pass is about 10 to 15 minutes for stage 3; stages 1, 2, 4 and 5 are seconds. "
"Limit: without the authored path the ground shadow is the modelled per-part shadow (the iron's measured soft catcher shadow needs authored SolidCraft and a look script with its own gate). Approving this gate runs stage 1 only; stage 2 and later need their own fresh gates, none are opened.")
questions=["Is a slightly turned view (az -16, el 8) right, or do you want a pure front-on view (az 0)?",
 "Is the door that opens when you hold the button the interaction you want, or something else (windows light up, chimney smoke)?",
 "Keep the palette (purple roof, mint door and lawn, warm wall), or a different colour scheme?",
 "512 samples and 24 frames (about 10 to 15 minutes of Blender) as proposed, or fewer frames for a lighter run?",
 "Do you want the measured soft ground shadow (needs the authored path and a look script gate) instead of the modelled one?"]
refs=['house-openclipart-flat.png','house-chimney-pinhead-icon.png','cottage-front-elevation.jpg','silhouette-cutting-examples.jpg','house-preview-scratch.png']
o=bc.call('gate.open',{'stage':1,'decision':decision,'refs':refs,'questions':questions},timeout=60); print(json.dumps(o)[:700])
print(json.dumps(bc.call('gate.status',{'stage':1}))[:500])
