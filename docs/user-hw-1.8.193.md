# Checks for Matthew: layers that hide or show (platform 1.8.193) [USER-HW] [OPEN]

Hiding a layer is now saved in the view, so a hidden layer stays hidden in the composer, in an app made from the view and in the public viewer. Checked on your Mac in Chrome [MEAS]. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad.

1. In the composer on the Mac in Safari, press the eye on a layer: it disappears from the stage, its row says it's hidden, and it stays hidden after a reload.
2. Press the eye again: the layer is back, in the same place and depth.
3. Hide a copy of a group: none of the group draws there. Show it again and the whole group is back.
4. Open an app made from that view on the iPhone: the hidden layer is not there and the rest of the view is unchanged.
5. A view opened in the public viewer with a hidden layer: the layer is left out. Zoom needs levels made by the composer after the hide; a view whose levels were made before says "Zoom is not available for this view."
6. Tell me if any layer you didn't hide is missing anywhere.
