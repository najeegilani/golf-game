# Making a new version

1. `npm ci && node tools/build.mjs` packs the game into `dist/`.
2. `APP_CODE=6 APP_NAME=2.1.0 bash android/build.sh dist out/unsigned.apk`. `APP_CODE` must go up every time.
3. `KEY_DIR=/path/to/signing bash android/sign.sh out/unsigned.apk downloads/LongShadowGolf.apk`
4. `downloads/LongShadowGolf.apk` is over GitHub's 100 MB limit for plain files, so it is kept with Git LFS: run `git lfs install` before committing it. Push finished builds only; free LFS downloads are limited each month.
5. Push to `v2` first. GitHub plays the app on four Android emulators and leaves pictures on the branches `test-update`, `test-hole`, `test-medium` and `test-low`. Move `main` when they are right.

The signing key is not in this repo. Android refuses an update signed with any other key, so do not lose it. Never change `HOST` in `MainActivity.java`: saves live under that address.

Commits are authored by Najee (`205471496+najeegilani@users.noreply.github.com`) with Claude as co-author.
