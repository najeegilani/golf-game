# Making a new version

1. `npm ci && node tools/build.mjs` packs the game into `dist/`.
2. `APP_CODE=2 APP_NAME=1.1.0 bash android/build.sh dist out/unsigned.apk`. `APP_CODE` must go up every time.
3. `KEY_DIR=/path/to/signing bash android/sign.sh out/unsigned.apk downloads/LongShadowGolf.apk`
4. Push to `main`. GitHub plays the app on an Android emulator and leaves pictures on the `test-results` branch.

The signing key is not in this repo. Android refuses an update signed with any other key, so do not lose it. Never change `HOST` in `MainActivity.java`: saves live under that address.

Commits are authored by Najee (`205471496+najeegilani@users.noreply.github.com`) with Claude as co-author.
