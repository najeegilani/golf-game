#!/bin/bash
# android/build.sh <game dir> <out.apk>: builds the aligned, unsigned app without Gradle. APP_CODE and APP_NAME set the version. TEST_BUILD=1 lets the emulator test look inside the page.
# With the Android SDK (ANDROID_HOME) it uses the SDK's tools. Without it: ANDROID_JAR (classes), ANDROID_RES (framework resources), and aapt2, dalvik-exchange and zipalign on the PATH.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; game="$(realpath "$1")"; mkdir -p "$(dirname "$2")"; out="$(realpath -m "$2")"
w="$(mktemp -d)"; trap 'rm -rf "$w"' EXIT
cp -r "$here"/{java,res,AndroidManifest.xml} "$w"; mkdir -p "$w"/{assets,classes,dex}; cp -r "$game" "$w/assets/game"; cd "$w"
if [ -n "${ANDROID_JAR:-}" ]; then jar="$ANDROID_JAR"; fw="${ANDROID_RES:-$jar}"; aapt2=aapt2; za=zipalign
else bt="$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | grep -v rc | sort -V | tail -1)"; jar="$ANDROID_HOME/platforms/android-36/android.jar"; fw="$jar"; aapt2="$bt/aapt2"; za="$bt/zipalign"; fi
"$aapt2" compile --dir res -o res.zip
[ -z "${TEST_BUILD:-}" ] || sed -i 's/android:appCategory="game"/android:appCategory="game" android:debuggable="true"/' AndroidManifest.xml
# big art and sound files are already compressed: stored as they are, the app reads them straight from the APK without unpacking
raw=(); for e in ktx2 glb ogg m4a mp3 webp png jpg woff2 bin wasm; do raw+=(-0 "$e"); done
"$aapt2" link -o app.zip "${raw[@]}" -I "$fw" --manifest AndroidManifest.xml -A assets --min-sdk-version 26 --target-sdk-version 36 --version-code "${APP_CODE:-1}" --version-name "${APP_NAME:-1.0.0}" --java gen res.zip
javac -nowarn --release 8 -Xlint:-options -cp "$jar" -d classes $(find java gen -name '*.java')
if [ -n "${ANDROID_JAR:-}" ]; then dalvik-exchange --dex --min-sdk-version=26 --output=dex/classes.dex classes
else "$bt/d8" --release --min-api 26 --lib "$jar" --output dex $(find classes -name '*.class'); fi
(cd dex && zip -q ../app.zip classes.dex)
"$za" -f -p 4 app.zip "$out"; ls -la "$out"
