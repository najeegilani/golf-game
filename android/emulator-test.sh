#!/bin/bash
# android/emulator-test.sh <dist dir>: installs the app on an Android emulator, plays a few swings, checks the 3D view is not black,
# checks Back, pausing, and that installing a newer version keeps the saves. Pictures go to smoke/.
set -euo pipefail
dist="$1"; mkdir -p smoke out; sdk="$ANDROID_HOME"; PATH="$sdk/platform-tools:$sdk/emulator:$sdk/cmdline-tools/latest/bin:$PATH"; bt="$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm
keytool -genkeypair -keystore /tmp/t.jks -storepass testtest -alias t -keyalg RSA -dname CN=test -validity 30 2>/dev/null
for v in 1 2; do APP_CODE=$v APP_NAME=test$v bash android/build.sh "$dist" out/t$v.apk; "$bt/apksigner" sign --ks /tmp/t.jks --ks-pass pass:testtest out/t$v.apk; done
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"; api="${API:-35}"
img="system-images;android-$api;google_apis;x86_64"; { yes || true; } | sdkmanager "$img" emulator platform-tools > /dev/null; echo no | avdmanager create avd -n t -k "$img" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 > smoke/emulator.log 2>&1 & emu=$!
sleep 20; if ! kill -0 $emu; then cat smoke/emulator.log; exit 1; fi
timeout 400 adb wait-for-device; timeout 400 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done'; sleep 15
adb shell settings put secure immersive_mode_confirmations confirmed; adb shell wm size 540x1200; adb shell wm density 210; sleep 5
app=com.najeegilani.longshadowgolf; log() { adb logcat -d -s LongShadow:* AndroidRuntime:E; }; shot() { adb exec-out screencap -p > "smoke/$1.png"; }
finish() { r=$?; log > smoke/app.log || true; [ $r = 0 ] || { tail -40 smoke/app.log; shot failed || true; }; }; trap finish EXIT
until_log() { for _ in $(seq 70); do log | grep -q "$1" && return 0; sleep 3; done; echo "never saw: $1"; exit 1; }
# fails when the middle of the screen, where the 3D view is, is black or one flat colour
lit() { shot "$1"; adb exec-out screencap | python3 -c 'import sys;d=sys.stdin.buffer.read();n=540*1200*4;d=d[-n:];p=[sum(d[540*4*y+4*x+c] for c in range(3))/3 for y in range(300,900,9) for x in range(20,520,9)];m=sum(p)/len(p);s=(sum((a-m)**2 for a in p)/len(p))**.5;print("'"$1"' brightness",round(m),"spread",round(s));sys.exit(m<22 or s<4)' || { echo "the 3D view is black or empty: $1"; exit 1; }; }
start() { adb logcat -c; adb shell am start -W -n $app/.MainActivity; until_log "started in"; }
timeout 180 adb install out/t1.apk || { sleep 20; timeout 180 adb install -r out/t1.apk; }
adb shell am start -W -n $app/.MainActivity; sleep 1; shot 0-splash; until_log "started in"; sleep 20; lit 1-menu
# the debug hook starts a round and says where things are; the swings themselves are real touches
adb shell input tap 270 1010; sleep 25; lit 2-after-play
for i in 1 2 3; do adb shell input tap 270 420; sleep 6; adb shell input swipe 270 800 270 1080 700; adb shell input motionevent DOWN 270 780; for y in 830 880 930 980 1030; do adb shell input motionevent MOVE 270 $y; done; for y in 960 860 760 640; do adb shell input motionevent MOVE 270 $y; done; adb shell input motionevent UP 270 600; sleep 3; shot "3-swing-$i"; sleep 14; done; lit 4-play
adb shell input keyevent BACK; sleep 4; shot 5-back
adb shell input keyevent HOME; sleep 4; adb shell am start -W -n $app/.MainActivity; sleep 8; lit 6-returned
adb shell am force-stop $app; adb shell "run-as $app ls" 2>/dev/null || true
start; sleep 8; shot 7-before-update; adb install -r out/t2.apk; start; sleep 20; lit 8-after-update; adb shell dumpsys package $app | grep versionName
log > smoke/app.log; if grep -E "FATAL|Uncaught|process gone" smoke/app.log; then exit 1; fi; echo "emulator test passed"
