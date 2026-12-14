# Checks for Matthew: viewer zoom (platform 1.8.188) [USER-HW] [OPEN]

Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad. The box tested headless Chrome (`[MEAS]`), CDP touch and synthetic Safari gesture events (`[MOCK]`); a WebKit engine on the box has no WebGPU, so it can only load the page.

Open the Christmas party floor plan viewer (the one with `zoom:true`) in each of: Safari on the Mac, Safari on the iPhone, and the Shortcuts web view.

1. Buttons: plus zooms in about 1.6 times at the centre, minus out, the middle button (it shows the percentage) goes back to 100%. They sit at the bottom right and clear the home bar on a phone.
2. Pinch on the phone or iPad: the plan follows your fingers, then sharpens a moment after you let go (walls and text crisp, not blurry). The page itself must not zoom (no browser page zoom, no jump of the whole page).
3. Mac trackpad: pinch zooms at the pointer; cmd or ctrl + two finger scroll zooms; plain two finger scroll pans when zoomed.
4. Drag with one finger or the mouse pans when zoomed; double tap or double click zooms to 250% at that point, again goes back.
5. Keys on the Mac: plus, minus, 0, and the arrows.
6. At 100% the plan looks exactly as it did before.
7. Edit the pack in exp7-app-data (a wall colour, say), then reload while zoomed: Safari keeps the zoom and place (the tab's session). In the Shortcuts web view the zoom is not kept across a reload (no storage there); that is expected.
8. If a zoomed draw ever fails the page says "Zoom could not draw this view. Showing the whole plan." and records it; tell me if you see that.
