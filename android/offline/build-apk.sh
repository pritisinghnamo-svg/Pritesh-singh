#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
SDK=${ANDROID_SDK_ROOT:-/usr/lib/android-sdk}
PLATFORM="$SDK/platforms/android-23"
TOOLS="$SDK/build-tools/debian"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

test -f "$ROOT/dist/index.html" || {
  echo "Build the web app first with npm run build." >&2
  exit 1
}
test -f "$PLATFORM/android.jar" || {
  echo "Android API 23 platform is required at $PLATFORM." >&2
  exit 1
}

mkdir -p "$WORK/assets/public" "$ROOT/build" "$HOME/.android"
mkdir -p "$WORK/assets/public/assets"
cp "$ROOT/dist/index.html" "$WORK/assets/public/index.html"
cp "$ROOT/dist/assets/"*.css "$WORK/assets/public/assets/"
cp "$ROOT/dist/assets/"*.svg "$WORK/assets/public/assets/"
cp "$ROOT/dist/assets/"*.webmanifest "$WORK/assets/public/assets/"
npx --prefix "$ROOT" esbuild "$ROOT/game.js" \
  --bundle --format=iife --minify --legal-comments=none \
  --outfile="$WORK/assets/public/assets/game.js"
sed -E 's#<script type="module" crossorigin src="[^"]+"></script>#<script src="./assets/game.js"></script>#' \
  "$ROOT/dist/index.html" > "$WORK/assets/public/index.html"
smali assemble --api 23 "$ROOT/android/offline/smali" -o "$WORK/classes.dex"
aapt package -f \
  -M "$ROOT/android/offline/AndroidManifest.xml" \
  -I "$PLATFORM/android.jar" \
  -S "$ROOT/android/offline/res" \
  -A "$WORK/assets" \
  -F "$WORK/base.apk"
(cd "$WORK" && zip -q -u base.apk classes.dex)
zipalign -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"

KEYSTORE="$HOME/.android/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" -storepass android \
    -alias androiddebugkey -keypass android \
    -dname "CN=Android Debug,O=Android,C=US" \
    -keyalg RSA -keysize 2048 -validity 10000
fi

apksigner sign \
  --ks "$KEYSTORE" --ks-key-alias androiddebugkey \
  --ks-pass pass:android --key-pass pass:android \
  --out "$ROOT/build/Cricket25-debug.apk" "$WORK/aligned.apk"
apksigner verify --verbose "$ROOT/build/Cricket25-debug.apk"
aapt dump badging "$ROOT/build/Cricket25-debug.apk" | head -8
ls -lh "$ROOT/build/Cricket25-debug.apk"
