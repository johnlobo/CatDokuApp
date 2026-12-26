#!/usr/bin/env bash
# Compila y firma el APK: android/build.sh  ->  public/catdoku.apk
# La clave está fuera del repo, en ~/.catdoku. Sin ella no se puede actualizar
# la app instalada: hay que guardar una copia.
set -euo pipefail
cd "$(dirname "$0")"
# Al subirlo hay que subir también LATEST en src/android.ts: así avisa la app instalada
VERSION_CODE=2
VERSION_NAME=1.0
KEYS="$HOME/.catdoku"
mkdir -p out "$KEYS" && chmod 700 "$KEYS"
cp ../public/maskable-icon-512x512.png res/drawable-nodpi/icon_image.png
if [ ! -f "$KEYS/catdokuapp.pass" ]; then (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' >"$KEYS/catdokuapp.pass"); fi
docker build -q -t catdoku-android . >/dev/null
docker run --rm -i --network none --user "$(id -u):$(id -g)" -v "$PWD:/app" -v "$KEYS:/keys" -w /app \
  -e CODE=$VERSION_CODE -e NAME=$VERSION_NAME catdoku-android bash -euo pipefail <<'IN'
T=$(mktemp -d); JAR=$ANDROID_HOME/platforms/android-34/android.jar
if [ ! -f /keys/catdokuapp.jks ]; then
  keytool -genkeypair -keystore /keys/catdokuapp.jks -storetype pkcs12 -storepass:file /keys/catdokuapp.pass \
    -alias catdoku -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=CatDoku" 2>/dev/null
  chmod 600 /keys/catdokuapp.jks
fi
aapt2 compile --dir res -o $T/res.zip
aapt2 link -I $JAR --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 \
  --version-code $CODE --version-name $NAME --java $T/gen -o $T/app.apk $T/res.zip
mkdir $T/classes
javac -encoding UTF-8 -Xlint:-options --release 11 -cp $JAR -d $T/classes $(find src $T/gen -name '*.java')
d8 --release --min-api 26 --lib $JAR --output $T $(find $T/classes -name '*.class')
(cd $T && zip -q app.apk classes.dex)
zipalign -f 4 $T/app.apk $T/aligned.apk
apksigner sign --ks /keys/catdokuapp.jks --ks-pass file:/keys/catdokuapp.pass --out out/catdoku.apk $T/aligned.apk
rm -f out/catdoku.apk.idsig
apksigner verify --print-certs out/catdoku.apk | grep SHA-256
aapt2 dump badging out/catdoku.apk | grep -E '^package|Sdk|label:|permission'
IN
cp out/catdoku.apk ../public/catdoku.apk
ls -la ../public/catdoku.apk
