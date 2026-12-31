#!/bin/bash
# android/sign.sh <unsigned.apk> <out.apk>: signs with the release key. KEY_DIR holds release.p12 and password.txt, which are never part of this repo.
set -euo pipefail
as="$(command -v apksigner || ls -d "${ANDROID_HOME:-/none}"/build-tools/*/apksigner | sort -V | tail -1)"
"$as" sign --ks "$KEY_DIR/release.p12" --ks-type PKCS12 --ks-key-alias longshadow --ks-pass "file:$KEY_DIR/password.txt" --out "$2" "$1"; rm -f "$2.idsig"
"$as" verify --print-certs "$2" | grep SHA-256
