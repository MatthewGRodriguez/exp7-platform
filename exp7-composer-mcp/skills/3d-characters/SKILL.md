---
name: 3d-characters
description: Optional craft notes when a box brief asks for a 3D person or character in an exp7 HTML/WebGL box. Load before building that box; skip for other briefs.
---

# Learning to make 3D characters

Optional reading for a box brief that asks for a 3D person. Follow AGENTS.md, including showing the owner new artwork or a new visual direction before building it. This is advice to learn from, not a required procedure.

Unless the brief says otherwise, make a stylized adult, 6 to 7 heads tall, as a complete body. A bust is a closer camera crop of that same body.

Evidence labels: **supported** means a controlled study elsewhere or a clear before-and-after in exp7; **reported** means a practitioner described it; **untested** means not shown to help. Exp7 A/B and mesh tests below are small (one builder, few pairs), so treat them as practical signals, not proof.

## What held up in exp7 boxes

These came from self-contained WebGL box pages (canvas in the markup, no outside loads, under 1 MiB):

1. **One continuous body beats stacked primitives.** Separate spheres and cylinders leave gaps at joints and look like toys. A Blender skin-modifier body, smoothed into one mesh, looked clearly better than the stacked-primitive arm: connected shoulders, shaped torso, hands with separate fingers, and a side view with real depth. (supported in exp7: mesh vs skill-arm comparison; the earlier with/without-skill A/B also favoured a connected silhouette, only slightly)
2. **Build coarse to fine, and ask for detail explicitly.** Rough full body and proportions first, then main forms, then smaller details such as fingers, face features and hair clumps. Asking for those details, and keeping the triangle count small enough for a box, mattered. (supported in exp7 mesh passes; matches an outside same-model prompt comparison)
3. **Check front, about three-quarter, and side with a fixed camera.** A front view can look fine while the body is a thin slab. Review a bust crop too. (supported; the skill A/B side view was still a thin slab until the mesh rebuild)
4. **Each pass, fix the two things that look most fake first.** Then re-render under the same cameras. (supported as the review habit used in the mesh test)
5. **Grade overall likeness by eye every round.** A silhouette score can favour a smooth helmet while strand hair looks closer by eye; it barely moves for eyes, mouth or strip hair. (one reference-scored rebuild; weak, kept because it changed which round was kept)
6. **Make idle breathing visible at the box's size, without the head turning.** The skill A/B breath was almost invisible (about 1% of body pixels). A later mesh idle was visible (about 29%), but much of that was head and hair motion. After removing head rotation, chest scale still carried the neck into the glTF; counter-moving the neck left the change on chest, shoulders and arms. Check the exported page, not only Blender keys. (supported as a check; the exact counter-move is one case)
7. **Blender headless is a useful optional local tool** for a continuous mesh, armature and short idle, then a quantized GLB embedded in the box page. Pointing the agent at that free local tool helped; do not wire outside repos, paid services or online APIs. (supported in the mesh test)

## Faces stayed weak

After five face-focused attempts (mesh face, lid/recess pass, reference-scored rounds, edge-loop all-quad head, and generator-as-clay lessons only), faces were still not appealing. Say that plainly: this skill does not solve faces.

What was tried and what it showed:

- Setting the eyeball into the head with lids covering the rim stopped a bulging “ball stuck on the face.” The result was calmer, still plain and a little heavy-lidded. (one rebuild)
- Smooth collar/neckline pieces hid jagged skin–shirt boundaries. (one rebuild)
- Hair as a scalp shell or short fringe still read partly as a cap; overlapping locks helped the fringe only. (seen across mesh and face passes)
- An all-quad edge-ring head did **not** make the face appealing, and front/three-quarter silhouette IoU was worse than the friendlier earlier face. Topology alone is not the fix. (supported as a negative result)
- Outside image-to-3D generators were tested only as a lesson source. They are outside services; do not depend on them. Faces there were still the weak spot.

## How to approach a box

1. Read the brief for age, build, pose or action, clothing, mood, and how large the character will appear. Turn vague words into visible features. (supported elsewhere)
2. Confirm how exp7 HTML boxes display 3D: self-contained page, WebGL canvas declared in the markup (not created later), no module scripts, no outside loads, under 1 MiB (`docs/circuit-language.md`). Don’t assume a result from another renderer will run the same here. (transfer of outside results into exp7 is otherwise untested)
3. Block out the full body as one continuous surface. Correct height (6–7 heads from crown to chin, ignoring hair) and silhouette before detail.
4. Add clothing, hair and accessories as separate objects when you can, so they stay easy to change. Fitted clothing can follow the body surface with a little thickness. (supported elsewhere; continuous body was the clearest exp7 difference)
5. Give the head close-up views; settle three-quarter volume before polishing eyes and hair. (supported elsewhere; exp7 faces still failed after that)

## Common failures seen in the tests

- Stacked primitives; forearms or hands floating. (supported; no-skill arm)
- Acceptable front, fake thin side. (supported; skill arm)
- Idle too small to see, or idle that turns/shifts the head instead of breathing. (seen in exp7)
- Cap-like hair; eyes as flat dots or bulging balls. (seen in exp7)
- Long thin neck and narrow shoulders dominating the full-body mismatch more than a slightly small head. (one rebuild; weak)

## Check before calling it done

Render front, side, three-quarter and a bust crop under the same lighting. Confirm head count and side depth. If it moves, check more than one moment from front and side, and that idle reads as breathing at the box's actual size. Say what you tested and what you could not; don’t call it finished if you never saw a render.

## Left out on purpose

Shading, material and heavy hair-physics advice did not help the first exp7 A/B pair and were dropped. Untested proportion landmarks, paid or online generators, and any new box structure or schema are out of scope here.
