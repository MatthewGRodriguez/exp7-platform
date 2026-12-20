# Checks for Matthew: launchers read releases from ue6-main (platform 1.8.198) [USER-HW] [OPEN]

The launchers now get releases from the fork's `ue6-main` branch, since `main` is gone. Checked in Chrome on your Mac: the new launcher found the release on `ue6-main`, and the old one could not [MEAS]. Signing in and opening the platform through the launcher, and Safari and the iPhone, are yours to check.

1. Replace each launcher you use (the Exp7 launcher, and the Budget or demo one if you keep them) with the 1.8.198 file, wherever you open it from.
2. Open it and sign in as usual: it should say it is getting the platform and open it, showing version 1.8.198 once this release is merged.
3. Do the same on the iPhone.
4. Tell me if any launcher says "Platform unavailable", and what follows it.

The public viewer (`launcher/exp7-viewer.html`) was missed here and still read the platform from `main`. It reads `ue6-main` from 1.8.199 (`docs/distribution-viewer.md`, "The platform's release: `ue6-main`"): replace your saved viewer file with the 1.8.199 one too, and check it opens the Christmas party view.
