# Checks for Matthew: Buttons that pass values (platform 1.8.197) [USER-HW] [OPEN]

An app's Buttons can now send what was typed into a form, and say which row they were pressed on. Checked on your Mac in Chrome with a made-up list app [MEAS]. Nothing here has run in Safari, the Siri Shortcuts web view, or on an iPhone or iPad, and no real agent has written a form yet.

1. In the composer, save a view as an app, Edit it and brief your agent: a list with a name and an amount to type in, an Add button, and a Remove button on each row.
2. Try it: type a name and an amount, then press Add. The row shows. Add a second one.
3. Press Remove on the first row: only that row goes.
4. Type something that is not a number into the amount and press Add: nothing is added, and a line under the parts says why.
5. Approve, open the app on the Mac and on the iPhone, and add and remove there too.
6. Tell me if a Remove ever takes out the wrong row, or Add keeps what was typed after it is added.
