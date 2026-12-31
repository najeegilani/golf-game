#!/bin/bash
# android/emulator-test.sh <dist dir>: installs the app on an Android emulator, plays a few swings, checks the 3D view is not black,
# checks Back, pausing, and that installing a newer version keeps the saves. Pictures go to smoke/.
set -euo pipefail
dist="$1"; [ "$(swapon --show --noheadings | grep -c golfswap)" = 1 ] || { sudo rm -rf /usr/share/dotnet /opt/ghc /usr/local/.ghcup /opt/hostedtoolcache/CodeQL /usr/share/swift /usr/local/lib/android/sdk/ndk; sudo fallocate -l 6G /mnt/golfswap && sudo chmod 600 /mnt/golfswap && sudo mkswap /mnt/golfswap > /dev/null && sudo swapon /mnt/golfswap; } || true; free -m; nproc; df -h / /mnt; rm -f smoke/emulator-died; mkdir -p smoke out; sdk="$ANDROID_HOME"; PATH="$sdk/platform-tools:$sdk/emulator:$sdk/cmdline-tools/latest/bin:$PATH"; bt="$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm
keytool -genkeypair -keystore /tmp/t.jks -storepass testtest -alias t -keyalg RSA -dname CN=test -validity 30 2>/dev/null
for v in 1 2; do TEST_BUILD=1 APP_CODE=$v APP_NAME=test$v bash android/build.sh "$dist" out/t$v.apk; "$bt/apksigner" sign --ks /tmp/t.jks --ks-pass pass:testtest out/t$v.apk; done
# the real 1.0.1, to try the update on the save of someone who has it
git fetch -q --depth 1 origin b005f0783f92025beb32ebdeaf24efe322270004; rm -rf /tmp/v101; mkdir -p /tmp/v101; git archive b005f0783f92025beb32ebdeaf24efe322270004 | tar x -C /tmp/v101; ln -s "$PWD/node_modules" /tmp/v101/node_modules; (cd /tmp/v101 && node tools/build.mjs && TEST_BUILD=1 APP_CODE=1 APP_NAME=1.0.1 bash android/build.sh dist "$OLDPWD/out/old.apk"); "$bt/apksigner" sign --ks /tmp/t.jks --ks-pass pass:testtest out/old.apk
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"; api="${API:-35}"
img="system-images;android-$api;google_apis;x86_64"; { yes || true; } | sdkmanager "$img" emulator platform-tools > /dev/null; echo no | avdmanager create avd -n t -k "$img" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu ${GPU:-lavapipe} -memory 4096 > smoke/emulator.log 2>&1 & emu=$!
sleep 20; if ! kill -0 $emu; then cat smoke/emulator.log; exit 1; fi
ulimit -c 0; # swiftshader_indirect crashes on this game's textures, lavapipe does not; the drawing happens in this machine's memory: keep a record of it, and stop at once if the emulator itself dies
(while kill -0 $emu 2>/dev/null; do echo "$(date +%T) $(free -m | awk 'NR==2{print "used",$3,"free",$7} NR==3{print "swap",$3}' | tr '\n' ' ') disk $(df -m --output=avail / | tail -1) emulator $(ps -o rss= -p $emu | awk '{print int($1/1024)}') MB"; sleep 5; done > smoke/host.log; touch smoke/emulator-died; tail -3 smoke/host.log; sudo dmesg | grep -i 'segfault\|oom\|trap' | tail -5; kill $$; sleep 1; pkill -x adb; pkill -f emulator-play.mjs; true) & watch=$!
timeout 400 adb wait-for-device; timeout 400 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done'; sleep 15
adb shell settings put secure immersive_mode_confirmations confirmed; adb shell wm size 540x1200; adb shell wm density 210; sleep 5
app=com.najeegilani.longshadowgolf; adb shell am set-debug-app --persistent $app || true; log() { adb logcat -d -s LongShadow:* AndroidRuntime:E; }; shot() { adb exec-out screencap -p > "smoke/$1.png"; }
finish() { r=$?; [ ! -f smoke/emulator-died ] || { echo 'the emulator itself died'; exit 1; }; kill $watch 2>/dev/null || true; log > smoke/app.log || true; [ $r = 0 ] || { tail -40 smoke/app.log; shot failed || true; }; }; trap finish EXIT; trap 'exit 1' TERM
until_log() { for _ in $(seq 70); do log | grep -q "$1" && return 0; sleep 3; done; echo "never saw: $1"; exit 1; }
# fails when the middle of the screen, where the 3D view is, is black or one flat colour
lit() { shot "$1"; adb exec-out screencap | python3 -c 'import sys;d=sys.stdin.buffer.read();n=540*1200*4;d=d[-n:];p=[sum(d[540*4*y+4*x+c] for c in range(3))/3 for y in range(300,900,9) for x in range(20,520,9)];m=sum(p)/len(p);s=(sum((a-m)**2 for a in p)/len(p))**.5;print("'"$1"' brightness",round(m),"spread",round(s));sys.exit(m<22 or s<4)' || { echo "the 3D view is black or empty: $1"; exit 1; }; }
start() { adb shell am set-debug-app --persistent $app || true; adb logcat -c; adb shell am start -W -n $app/.MainActivity; until_log "started in"; }
(while :; do adb logcat -v time -s LongShadow:* chromium:* AndroidRuntime:E libEGL:* 2>/dev/null; sleep 2; done >> smoke/stream.log) &
part="${PART:-all}"; has() { [ "$part" = all ] || [ "$part" = "$1" ]; }; put() { timeout 240 adb install "$1" || { sleep 20; timeout 240 adb install -r "$1"; }; }
if has update; then # the real 1.0.1 with a played round, then this version over it, then the locker
  put out/old.apk; start; sleep 8; [ -z "${PROBE:-}" ] || { node android/probe.mjs "$app"; exit 0; }; node android/emulator-play.mjs "$app" seed; adb shell am force-stop $app; adb install -r out/t2.apk; start; sleep 8; node android/emulator-play.mjs "$app" migrated; lit 0-from-1.0.1
  log > smoke/app-0.log; adb uninstall $app
fi
if has hole; then # a new player: the menu, a whole hole by thumb, Back, leaving and coming back, a newer version over it
  put out/t1.apk; adb shell am start -W -n $app/.MainActivity; sleep 1; shot 0-splash; until_log "started in"; sleep 20; lit 1-menu; log > smoke/app-1.log
  timeout 1500 node android/emulator-play.mjs "$app"; lit 4-play
  adb shell input keyevent HOME; sleep 4; adb shell am start -W -n $app/.MainActivity; sleep 8; lit 6-returned
  adb shell dumpsys meminfo $app | grep -E "TOTAL PSS|Graphics:|Native Heap:" || true; log > smoke/app-2.log; adb shell am force-stop $app
  adb install -r out/t2.apk; start; sleep 10; node android/emulator-play.mjs "$app" saves; lit 8-after-update; adb shell dumpsys package $app | grep versionName; log > smoke/app-3.log; adb uninstall $app
fi
for t in medium low; do if has "$t"; then # every course: a picture, memory and real frames per second
  put out/t1.apk; start; sleep 8; node android/emulator-play.mjs "$app" courses $t; log > smoke/app-$t.log; adb uninstall $app
fi; done
log > smoke/app.log; # the game's own texture test at each start leaves about 8 of these
n=$(cat smoke/app*.log | grep 'GL ERROR' | sort -u | wc -l); echo "graphics errors in the log: $n"; [ "$n" -lt 60 ] || { echo 'textures were refused'; exit 1; }
if grep -hE "FATAL|Uncaught|process gone" smoke/app*.log; then exit 1; fi; echo "emulator test passed"
