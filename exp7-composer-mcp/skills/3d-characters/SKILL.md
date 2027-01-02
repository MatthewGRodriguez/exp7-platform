---
name: 3d-characters
description: Optional craft notes when a box brief asks for a 3D person or character in an exp7 HTML/WebGL box. Load before building that box; skip for other briefs.
---

# Learning to make 3D characters

Optional reading for a box brief that asks for a 3D person. Advice to learn from, not a required procedure.

Unless the brief says otherwise, make a stylized adult, 6 to 7 heads tall, as a complete body. A bust is a closer camera crop of that same body.

Claims below are from small exp7 with/without and mesh tests (WebGL boxes under 1 MiB). They helped silhouette, continuity, proportion and visible idle; treat them as practical signals, not proof.

## What held up in exp7 boxes

1. **One continuous body beats stacked primitives, and sculpting every part first beat that in a blind pick.** Separate spheres and cylinders leave gaps at joints and look like toys. Start from a single smoothed mesh (for example Blender skin modifier, with clothes as continuous meshes too, not sleeve cylinders). Sculpt every part on a dense copy (torso, hands and fingers, clothing folds, eye sockets with thick lids, ears with helix, antihelix, tragus and lobe, hair as clumps with a part and a closed hairline), then shrinkwrap a lighter clean mesh onto each (about subsurf 2 over a subsurf 3 sculpt). Flatten strokes leave shelves on the torso; call bmesh normal_update() before flipping normals or irises render gray.
2. **Build coarse to fine, and ask for detail explicitly.** Rough full body and proportions first, then main forms, then fingers, face features and hair clumps. Keep the triangle count small enough for a box.
3. **Check front, about three-quarter, and side with a fixed camera.** A front view can look fine while the body is a thin slab. Review a bust crop too.
4. **Each pass, fix the two things that look most fake first.** Then re-render under the same cameras.
5. **When the brief gives a reference, grade overall likeness by eye every round.** A silhouette score can favour a smooth helmet while strand hair looks closer by eye.
6. **Make idle breathing visible at the box's size without lifting or turning the head.** Keep the breath to chest and shoulder scale only—no upward translation on the chest bone (that lifted the head about 23 px in one build and made the upper body bob). In the exported page, compare the head top between two idle frames; it should stay put while the chest moves.
7. **Judge the final look from the exported page, not only Blender.** Page lighting can render colours much darker than the Blender preview (a face became a dark mask; a green jacket near-black). Fix lighting or exposure in the page until colours and brightness read right there. The same rule covers idle and keys.
8. **Blender headless is a useful optional local tool** for a continuous mesh, armature and short idle, then a quantized GLB embedded in the box. Looking at outside work (repos, papers, videos, other tools) and learning from it is welcome. The limit is on the built box: it loads nothing from outside, and calls no online or paid service.

**Anime body proportions.** Keep the body slim with simple anime shapes. Do not broaden or deepen the whole torso, and do not treat real adult measurements as minimums—a broad, deep torso lost a blind test. Shape the profile locally: a slight forward chest, the lower back coming in a little, a gentle curve at the buttocks. Chest depth of about 0.65–0.80 head lengths worked.

Arms: upper arm and forearm about equal in length (a build at 1.34:1 lost). Angle the upper arms about 10–16 degrees from the body with a slight elbow bend, and keep the wrist in line with the forearm.

Hands: give each hand four separated fingers and a thumb, not a mitten. Make the middle finger the longest, the index and ring a little shorter, and the little finger about two thirds of the ring; taper each finger toward a rounded tip and set the knuckles on an arch. Start the thumb at its base near the wrist, set it forward of the palm and angled away from the index so it reads in silhouette. Leave a visible gap between neighboring fingers, and keep the glove from closing that gap. Rig 3 bones per finger and 3 for the thumb, and weight the body hand to them; give gloves the body weights from the nearest body surface. At rest, curl the fingers slightly, more toward the little finger. Check rest, an open wave, a point and a grip around a rod from the palm, the back and the side, at close range. Count intersections between fingers and between fingers and the palm, and measure added dents at the thumb base, palm and wrist in bent poses. Watch for cracks or torn surfaces at the wrist (clean up non-manifold edges after joining or reducing the mesh) and make a grip wrap around the held object rather than curling in front of it.

Legs: crotch near half the height, soft tapered thighs, a gentle calf curve. Keep feet compact—footwear about 0.75–0.90 head lengths long with soles that sit flat (realistically long feet at 1.1 head lengths lost).

Settle the head before fitting facial details, and fit features to the head rather than reshaping it. Use ratios as checks to catch unintended changes, not as targets; do not resize a good silhouette just to hit a number.

Neck: keep the visible neck short. Measure from the bottom of the chin, where the jaw underside overhangs the neck, to where the neck widens into the trapezius and shoulders. About 0.25–0.35 head lengths looked right for slim anime builds; builds with a proper chin that measured 0.39–0.44 read as long. Shorten it by lowering the whole head (chin, jaw and face together) toward the shoulders and letting the shoulders and trapezius rise a little toward the neck, rather than by shrinking the head. Keep the neck slim but not thread-like, about 0.32–0.38 head lengths wide. Check the chin underside on the final mesh: there should be a clean forward step in the side profile under the chin. Use these as checks, not targets.

**Chest volume, profile and clothing drape.** Optional knowledge to learn from when the torso is a vertical cylinder or plank with a single-ring bump at mid-chest and no underbust transition. Blind A/B preferred shaping the local chest envelope over that failure. No required structure or files; it sets no style. Keep the Anime body proportions rule: shape the profile locally rather than broadening or deepening the whole torso.

Measure against head height H: mid-chest width about 0.85–0.95 H tapering to about 0.70–0.76 H at the waist; check the exact side profile depth (about 0.75–0.82 H for a moderate anime bust, 0.68–0.74 H for a flatter or athletic chest). The apex sits slightly below the armpit crease, roughly midway between the collarbone and the waist, inside the ribcage half-width. Teardrop side profile: slope down from below the collarbone into a rounded apex, tuck back at the underbust line, with a soft sternum valley and a gentle thoracic / lumbar back curve. Keep edge rings across the chest and underbust band at 1.5 cm spacing or less so the silhouette curves without a kink.

Arm raise: keep the lower and central chest on the chest bone; blend a small upperarm weight (about 0.06–0.12) onto the upper-outer pectoral so raising the arm stretches it toward the armpit. Drape: fitted tops follow the outer chest envelope and bridge across the sternum with a much shallower dip than the bare body, instead of vacuum-sealing into every crease; re-transfer garment weights from the nearest body face (same as Garment weights) and check for zero rest clips. On the test character (before → after): chest depth 0.673 H → 0.787 H, projection past the sternum 4.5 → 19.5 mm, chest / waist ratio 1.172 → 1.270, tank sternum dip 2.0 → 5.1 mm, rest clips 1 → 0; the forward pose gained two sub-millimetre micro-clips.

**Faces.** Sculpting first beat building from a few smooth forms in a blind pick: shape brow, cheekbones, nose bridge and tip, lips and a tapered jaw on a dense subdivided head (Blender Python grab, inflate, crease and smooth strokes work headless), then shrinkwrap a clean quad mesh onto it. Keep that mesh dense enough (about 192×128 on a head) or eye openings go jagged, apply the shrinkwrap and check it actually moved the mesh, and skip a baked normal map if it streaks. Measure before fixing (head width ratio, jaw taper, nose depth past the forehead). Add hair last as its own layer and confirm with and without hair that the face didn't change. Aim for appeal (clear big shapes, a friendly expression), not a pixel match to the reference—chasing the reference made faces stern or uncanny. For stylized eyes, carve them inward like a shallow bowl, put a flat circular iris/pupil disc sized to the opening (an oval disc stretches into wedges), and keep lids in front so they hold at 3/4 and side. A soft shadow under the nose helps it read from the front; check the side, where simple noses can vanish. Faces are still the hardest part.

**Anime look.** When a brief asks for anime, keep the sculpt-first body and get the look from shading and drawn features, not from the mesh. This beat a build that already had plain cel shading and outlines in a blind pick (Jan 2027):
- One light just for the character, about 30-45 degrees to one side of the camera and 30-40 degrees up. Shade in two bands with a step about a pixel wide (smoothstep over fwidth), and give each material its own chosen shadow color, hue-shifted (warm for skin), instead of darkening toward gray.
- Inverted-hull outlines that reuse the same mesh buffers, tinted a darker version of each surface color, thinner on the face, and switched off for eyes, lashes and brows.
- Face: simplify the face normals so the sculpted nose, sockets and lips cast no small shadows, and use one clean face-shadow shape that follows the light. Draw the nose as a small mark and the mouth as a short line in the face shader. Build the eyes in layers (white, iris with a vertical gradient, pupil, two highlights) with lashes and brows as flat shapes. (Both that shader mark/line face and the projected 2D face below are possible; the projected face tested better in a blind 3-way pick.)
- Check on the first render: eyes rendering solid black, the outline shell blowing up into huge shapes, and bangs covering the eyes all happened in testing.

**Anime faces: a projected 2D face often reads better than sculpted features.** In a blind 3-way test this beat both the guide alone and a build with sculpted nose, mouth and ears.

Keep the 3D head smooth—no modelled eyes or mouth—but give it a strong silhouette: skull mass, a cheek turn, a chin, and a jaw underside that separates chin from neck. The nose is a drawn mark plus a small profile wedge (below), not a sculpted feature that reads from the front.

Confirm any head sculpt actually reaches the final mesh. A sculpt left on a copy that never transfers is a common bug and leaves an egg head with no chin and a neck that looks too long.

Draw eyes, brows, nose and mouth as crisp 2D shapes in the face fragment shader (anti-aliased signed-distance shapes) in a 2D face space. Map front-hemisphere points with a blend of head-local X and cylindrical azimuth around the face contour so features wrap the cheeks naturally.

Adapt to view angle from the camera's yaw and pitch relative to the head: the far eye narrows and vanishes toward profile, the near eye narrows to a side-view shape, the drawn nose stays short (see below), and placement corrects when seen from above or below.

An optional slight flatten of the face toward the camera reduces close-up perspective distortion.

Because the features sit on the face surface, bangs and hair cover them through normal depth and there is no eye clipping.

Eyes: design the head first and size the eyes to fit it, about one eye width apart. Never widen or flatten the head to hit eye numbers. The iris is slightly taller than wide with a dark rim, a lid shadow under the upper lash, a lash that tapers from the inner corner outward, and highlights on the same side in both eyes.

Nose on a projected face: keep the front nose a small drawn mark, a dot or short dash with a faint shadow beside it. In three-quarter view, keep the drawn nose short, a small angled hook or curve at the tip rather than a long line down the bridge. Toward profile, fade the drawn nose out gradually (gone by about 75°) and let the head outline show the nose. A drawn mark cannot change the outline, so give the smooth head a small nose in the profile outline: a narrow, low wedge on the midline at the drawn nose's height, rising from near eye level to a tip that reaches about the forehead line, then falling back to the face above the mouth. The face grid must be dense enough to hold the tip. Keep the simplified face normals so the wedge casts no shadow from the front. Check front, three-quarter and profile: the front stays a small mark, and the profile outline shows a small nose. Keep the nose at the same height in every view.

Nose and mouth placement: measure heights as a fraction of the distance from the eye centre down to the bottom of the chin. On stylized anime faces, guides put the nose about 0.40–0.50 of the way down and the mouth about 0.66–0.72, with the mouth a little above halfway between the nose and the chin. Younger or cuter faces can sit a little lower. A nose at about 0.27 and a mouth at about 0.51 sit high, crowded just under the eyes, and leave a long empty chin. If a profile nose wedge is used, move the whole wedge with the drawn nose so the outline bump stays at the drawn nose's height, and check in profile that the bump still reads (the lower face recedes, so the wedge may need to be a little deeper). Keep the mouth clearly above the chin. Use these as checks, not targets.

Ears: if the brief leaves ears visible or partly visible, make each ear a simplified shell rather than a plain tube or oval: wider at the top, tapering to the lobe, with a raised rim and one shallow hollow so toon shading gives one dark inner shape, and keep its outline. Place the top near brow height and the bottom near the base of the nose (recheck this after moving the nose), lean the ear about 15° backward in profile, put its centre slightly behind the middle of the head depth, sink the root into the side of the head, and let it stick out only a little past the widest part of the head. Keep the hair as designed, but check that hair does not cut through the parts of the ear that show, and judge the ears in profile and three-quarter views, with and without hair, since long side hair can hide them from the front and back.

Learned from rotejin's Chiwa-chan 3D production record (https://x.com/rotejin/status/2133590854665445515).

**Clothes without clipping.** Keep the sculpted body whole under the clothes: deleting skin that clothes hide left floating hands, a head with no neck and missing arm parts. Build each garment as a shell copied from the body: keep the faces the garment covers, push them out along the normals (about 13 mm for a coat, 6 mm for trousers, 4.5 mm for gloves, 11 mm for boots), push any point still closer than about 0.8 of that offset back outside the body, then give it a few millimetres of outward thickness. Fit outer layers over the layer beneath the same way (boots over trousers). Cover the shoulders fully and cut only a neck hole, because separately built collars next to cut-out necklines let skin show through. This beat both deleting the hidden skin and voxel-remeshing everything into one fused surface in blind picks (Jan 2027). After decimating, check that every mesh still has its armature modifier, or parts stop following the rig and the eyes slide into the hair. What still clips is usually a garment placed without regard for how it's worn, such as a scarf, so think through how each piece wraps and overlaps before modeling it.

Garments should copy the body's deformation: bone weights from the body (below), and any body shape key (breathing, chest size) copied onto every garment. Otherwise idle breathing pushes the body through still clothes. If the page cannot play shape keys, breathe by scaling a chest bone whose children (neck, head) do not inherit the scale, so the head stays still.

Garment weights: give each garment the body's weights by copying them from the nearest body surface (for example Blender weight transfer, nearest face interpolated), not by running automatic weights on the garment alone. Automatic weights on a separate garment can pick up bones that only pass nearby, such as the hands hanging beside the hips, and can fail completely on thin or multi-piece shells such as gloves. After weighting, limit each piece to the bones that should move it: trousers, belt and waistband to hips, spine and legs; gloves to hand and forearm; sleeve cuffs to the arm. Smooth the jacket and top weights a little if the shoulder seam creases. Check by posing extremes, arms overhead, arms forward, reaching across and a high knee: every garment piece should follow the right bones, with no trousers pulled up by the arms, no gloves left behind, and no piece left unweighted. Count garment vertices that enter the body in those poses.

Fix clipping on the garment (inner side, slack, offset), never by shrinking or deleting the body. Check layers from the inside out: body, inner layer, outer layer.

Give each arm 3 helper bones around the elbow that share the bend, plus 2–3 forearm bones that spread the wrist twist. Plain skinning pinched a 170-degree wrist twist to about 4% of the arm's thickness and clipped heavily at bent elbows; helper bones kept about 77% at the wrist and cut bent-arm clipping about 4–14 times. Raise the page's joint limit if needed.

Test bent and twisted poses (elbow 90° and 150°, wrist twisted 170°) and the breath loop on the evaluated mesh, and measure the arm's thinnest cross-section against rest with a plane slice.

**Example-based shoulder weights (volumetric ARAP fit).** Optional knowledge to learn from when automatic bone-heat weights leak upper-arm influence onto the torso and armpit, so raising the arm pinches the deltoid, collapses the armpit, or pushes clothing into the body. Blind A/B preferred this over the heat weights alone (source: gznnk_, https://x.com/gznnk_/status/2139266349931315213). No required structure, files, or tools; it sets no style.

Fill the upper body and arms with interior tetrahedra (Delaunay over surface verts plus interior points filtered by generalized winding number so nothing bridges the armpit air gap). Run volumetric as-rigid-as-possible (ARAP) for key arm poses (overhead ~170°, side 90°, forward 90°, across the body) with the torso core and distal arm pinned. Only in the shoulder / armpit / deltoid / upper chest / upper back band, least-squares fit non-negative, sum-to-1, sparse (≤4 bones per vertex) LBS weights to those targets with a surface Laplacian smoothness term, and blend into the original weights at the region boundary so the rest pose is unchanged. Free local tools: Blender Python plus numpy/scipy. Re-transfer garment weights from the nearest body face afterwards (same as Garment weights above).

Checks: max single-edge weight jump in the shoulder ≤ ~0.30 (weak smoothing made clips and self-intersections worse); inverted tets and body self-intersections should drop in forward / side / cross poses; garment clips should drop or stay flat; confirm with zoomed shoulder / armpit renders, because differences are invisible at full-body distance. At ~170° overhead without clavicle rotation, LBS still keeps some armpit crease. On the test character (base → solved): forward jacket clips 18 → 3, tank clips 6 → 0; body self-intersections forward 4 → 0 and across-body 10 → 0; inverted tets down 35–58% across poses; forward shoulder minimum thickness 6.0 → 9.2 mm. Overhead traded slightly more self-intersection (62 → 70) for fewer inverted tets and jacket clips.

## How to approach a box

1. Read the brief for age, build, pose or action, clothing, mood, and how large the character will appear. Turn vague words into visible features.
2. Confirm how exp7 HTML boxes display 3D: self-contained page, WebGL canvas declared in the markup (not created later), no module scripts, no outside loads, under 1 MiB (`docs/circuit-language.md`).
3. Block out the full body as one continuous surface. Correct height (6–7 heads from crown to chin, ignoring hair) and silhouette before detail.
4. Add clothing, hair and accessories as separate objects when you can, so they stay easy to change. Fitted clothing can follow the body surface with a little thickness.
5. Give the head close-up views; settle three-quarter volume before polishing eyes and hair.

## Common failures

- Stacked primitives; floating forearms or hands
- Acceptable front, thin fake side
- Idle too small to see; head bob from chest lift or turn; colours that only look right in Blender
- Cap-like hair; eyes as flat dots or bulging balls
- Long thin neck and narrow shoulders dominating the full-body mismatch (use the Neck check under Anime body proportions)

## Check before calling it done

From the exported page, render front, side, three-quarter and a bust crop. Confirm head count, side depth, and page colours/brightness. If it moves, check two idle frames: head top unchanged, chest/shoulders breathing visibly at the box's size. Say what you tested and what you could not.
