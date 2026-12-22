#!/usr/bin/env bash
# Build Voice Chat (WebRTC) tanpa Gradle: aapt2 -> javac -> d8 -> zipalign -> apksigner.
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK:-$HOME/workspace/tools/android-sdk}"
BT="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
export JAVA_HOME="${JAVA_HOME:-$HOME/workspace/tools/jdk17}"
export PATH="$JAVA_HOME/bin:$PATH"
DEPS="$APP_DIR/deps"; BUILD="$APP_DIR/build-manual"
OUT_APK="${1:-$APP_DIR/VoiceChat-v2.0.2-arm64-v8a.apk}"
VERSION_CODE=20002; VERSION_NAME=2.0.2

rm -rf "$BUILD"; mkdir -p "$BUILD/res" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/webrtc"
(cd "$BUILD/webrtc" && jar xf "$DEPS/webrtc-android-137.7151.05.aar")
JARS=("$BUILD/webrtc/classes.jar" "$DEPS/okhttp-4.12.0.jar" "$DEPS/okio-jvm-3.6.0.jar" "$DEPS/kotlin-stdlib-1.8.21.jar")

sed 's/<manifest /<manifest package="id.hozinking.voicechat" /' \
  "$APP_DIR/app/src/main/AndroidManifest.xml" > "$BUILD/AndroidManifest.xml"
"$BT/aapt2" compile --dir "$APP_DIR/app/src/main/res" -o "$BUILD/res/app.zip"
"$BT/aapt2" link -o "$BUILD/base.apk" -I "$ANDROID_JAR" \
  --manifest "$BUILD/AndroidManifest.xml" --java "$BUILD/gen" \
  --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$BUILD/res/app.zip"

CP="$ANDROID_JAR"; for j in "${JARS[@]}"; do CP="$CP:$j"; done
find "$APP_DIR/app/src/main/java" "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
javac -encoding UTF-8 -source 17 -target 17 -cp "$CP" -d "$BUILD/classes" @"$BUILD/sources.txt"
jar cf "$BUILD/app.jar" -C "$BUILD/classes" .
R8_JAR="$SDK/cmdline-tools/latest/lib/r8.jar"
if [ -f "$R8_JAR" ]; then
  "$JAVA_HOME/bin/java" -cp "$R8_JAR" com.android.tools.r8.R8 --release --min-api 26 \
    --lib "$ANDROID_JAR" --pg-conf "$APP_DIR/keep-rules.pro" \
    --output "$BUILD/dex" "$BUILD/app.jar" "${JARS[@]}"
else
  "$BT/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output "$BUILD/dex" \
    "$BUILD/app.jar" "${JARS[@]}"
fi

cp "$BUILD/base.apk" "$BUILD/unsigned.apk"
(cd "$BUILD/dex" && zip -q -9 "$BUILD/unsigned.apk" classes*.dex)
# Hanya arm64-v8a, sesuai syarat Kas.
mkdir -p "$BUILD/lib/arm64-v8a"
cp "$BUILD/webrtc/jni/arm64-v8a/libjingle_peerconnection_so.so" "$BUILD/lib/arm64-v8a/"
# Native lib dipres (deflate-9), diekstrak saat instal: APK jauh lebih kecil.
(cd "$BUILD" && zip -q -9 "$BUILD/unsigned.apk" lib/arm64-v8a/libjingle_peerconnection_so.so)
"$BT/zipalign" -f -p 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

KEYSTORE="$APP_DIR/.secret/voicechat.keystore"
mkdir -p "$APP_DIR/.secret"; chmod 700 "$APP_DIR/.secret"
if [ ! -f "$KEYSTORE" ]; then
  PASS=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')
  printf '%s' "$PASS" > "$APP_DIR/.secret/keystore-pass.txt"; chmod 600 "$APP_DIR/.secret/keystore-pass.txt"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$PASS" -keypass "$PASS" \
    -alias voicechat -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Voice Chat,O=Hozin King,C=ID" >/dev/null 2>&1
  chmod 600 "$KEYSTORE"
fi
PASS=$(cat "$APP_DIR/.secret/keystore-pass.txt")
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
  --out "$OUT_APK" "$BUILD/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT_APK" | head -5
"$BT/aapt2" dump badging "$OUT_APK" | head -5
unzip -l "$OUT_APK" | grep -E 'lib/|classes' || true
ls -la "$OUT_APK"; sha256sum "$OUT_APK"
