# Checks for Matthew: viewer zoom with levels of detail baked ahead of time (platform 1.8.190) [USER-HW] [OPEN]

The change was built and measured on the box in headless Chrome with a software GPU (SwiftShader) [MEAS], with CDP touch and synthetic Safari gesture events [MOCK]. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad. The software GPU draws every frame on the CPU, so the box frame times do not say how it feels on a real GPU.

Open the Christmas party floor plan viewer (the one with zoom:true) in each of: Safari on the Mac, Safari on the iPhone, and the Shortcuts web view. Wait a second after the plan first appears (the levels are prepared just after the first draw).

1. Pinch in slowly from 100% to the maximum: the plan should be sharp on every frame while your fingers move, not blurry and then sharp after you let go. Tell me if it looks soft or blurry at any point during the pinch.
2. Let go in the middle of a pinch: nothing should change or redraw a moment later. There should be no pause, flash or jump after release.
3. Pinch in and out, and watch the edges of walls and text as the zoom passes 2x and 4x: there should be no visible pop or jump in detail. Tell me if you see one.
4. Zoomed in, drag with one finger: it should follow the finger smoothly and stay sharp. On the box's software GPU drags were slower than in 1.8.189; if a drag stutters on your device, tell me which device.
5. Plain two finger scroll on the Mac trackpad pans when zoomed; it should stay sharp while it moves.
6. Buttons plus and minus, keys + - 0, and double tap: the camera moves calmly over a moment (unless Reduce Motion is on), sharp all the way.
7. Go back to 100% with the percentage button: the plan should look exactly as it did before any zoom.
8. Zoom to 8x and look at thin lines and small text: crisp.
9. Rotate the phone or resize the window while zoomed: the plan should stay sharp and in the same place (as a fraction of the plan), and zooming should keep working.
10. The first zoom right after opening: if the levels are not ready yet (a very fast first pinch), the old behaviour applies until they are. Tell me if the first pinch looks different from later ones.
11. If zoom ever fails the page says "Zoom could not draw this view. Showing the whole plan." and records it; tell me if you see that.
