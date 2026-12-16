# Checks for Matthew: stored levels of detail (platform 1.8.192) [USER-HW] [OPEN]

The levels are now made once, with the view, and stored beside it in the repo; the viewer only loads them before the view is ready. Checked on your Mac in Chrome [MEAS]. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad.

Open the Christmas party floor plan viewer (the one with zoom:true) in each of: Safari on the Mac, Safari on the iPhone, and the Shortcuts web view.

1. Pinch in as soon as the plan appears: the first zoom should be as smooth and sharp as later ones, with no stall. Tell me if the first pinch differs from the second.
2. Pinch in slowly from 100% to the maximum: sharp on every frame, and no visible pop in detail as the zoom passes 2x and 4x.
3. Let go mid pinch: nothing redraws a moment later.
4. Zoomed in, drag with one finger, and pan with two fingers on the trackpad: smooth and sharp.
5. Buttons, keys + - 0 and double tap: the camera moves calmly, sharp all the way. Back at 100% the plan looks exactly as before any zoom.
6. Rotate the phone or resize the window while zoomed: the plan stays in the same place and zoom keeps working.
7. A view with no stored levels (any other view with zoom:true) shows normally, says "Zoom is not available for this view." and has no zoom. Tell me if a view you expect to zoom says that.
8. How long the plan takes to appear compared with before (it now waits for the levels it needs).
