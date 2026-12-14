# Checks for Matthew: smooth viewer zoom (platform 1.8.189) [USER-HW] [OPEN]

The lag was found and fixed on the box (headless Chrome with a software GPU), which cannot say how it feels on a phone GPU. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad. The box tested headless Chrome (`[MEAS]`), CDP touch and synthetic Safari gesture events (`[MOCK]`); a WebKit engine on the box has no WebGPU, so it can only load the page.

Open the Christmas party floor plan viewer (the one with `zoom:true`) in each of: Safari on the Mac, Safari on the iPhone, and the Shortcuts web view.

1. Buttons: plus zooms in about 1.6 times at the centre, minus out, the middle button (it shows the percentage) goes back to 100%. They sit at the bottom right and clear the home bar on a phone.
2. Pinch on the phone or iPad: the plan follows your fingers, then sharpens a moment after you let go (walls and text crisp, not blurry). The page itself must not zoom (no browser page zoom, no jump of the whole page).
3. Mac trackpad: pinch zooms at the pointer; cmd or ctrl + two finger scroll zooms; plain two finger scroll pans when zoomed.
4. Drag with one finger or the mouse pans when zoomed; double tap or double click zooms to 250% at that point, again goes back.
5. Keys on the Mac: plus, minus, 0, and the arrows.
6. At 100% the plan looks exactly as it did before.
7. Edit the pack in exp7-app-data (a wall colour, say), then reload while zoomed: Safari keeps the zoom and place (the tab's session). In the Shortcuts web view the zoom is not kept across a reload (no storage there); that is expected.
8. If a zoomed draw ever fails the page says "Zoom could not draw this view. Showing the whole plan." and records it; tell me if you see that.

Added for 1.8.189 (smooth zoom). Do these on the iPhone and in the Shortcuts web view first, then on the Mac:
9. Pinch in and out slowly, then fast, with no pause in the middle: the plan should follow your fingers on every frame with no stutter, and nothing should redraw until you lift. If it hitches while the fingers are still down, tell me which device.
10. Lift your fingers: the picture should sharpen in place with no flash, no jump and no moment where it looks scaled twice. A short pause on the first zoom to about 200% is expected (the screen holds about 210 filled shapes; this is the one step I could not make cheap: about 90 ms on the box, about 350 ms with its CPU slowed 4 times). If it freezes for more than half a second, tell me the zoom level.
11. Zoomed in, drag around with one finger for a good while: it should move smoothly and stay sharp. Every so often (after about 50 px of dragging) it redraws; you should not see it.
12. Zoom to the maximum (8x) and look at the thin lines and the text: crisp.
13. Trackpad pinch and ctrl or cmd + two finger scroll on the Mac: smooth, and nothing redraws until you stop.
14. Plus, minus and the percentage button animate calmly (unless Reduce Motion is on), and the picture is sharp a moment after the animation.
