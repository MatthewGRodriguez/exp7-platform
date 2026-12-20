# Checks for Matthew: pages an app's buttons show or hide (platform 1.8.195) [USER-HW] [OPEN]

An app's own data now picks which layers show while it runs, so overlapping layers become pages. Checked on your Mac in Chrome with a made-up two-page app [MEAS]. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad, and no real agent has written pages yet.

1. In the composer, make a view with two layers in the same place (two pages), and save it as an app.
2. Edit the app and brief your agent: two pages, a button on each that goes to the other.
3. Try it: only the first page shows. Press the button: the second page shows instead, and the first is gone. Press its button to go back.
4. Approve, open the app from Apps on the Mac and on the iPhone, and switch pages. Close and open it again: it opens on the page you left it on.
5. Try a copy of a group as one of the pages: the whole group shows or hides with its page.
6. Tell me if any page ever shows on top of another, or a button stops switching.
