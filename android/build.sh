#!/usr/bin/env bash
# Build APK không cần Gradle. Dùng: SDK=<thư mục có jdk, bt, pf> bash build.sh [file apk đầu ra]
set -e
cd "$(dirname "$0")"
export JAVA_HOME=$(ls -d "$SDK"/jdk/*/ | head -1); JAVA_HOME=${JAVA_HOME%/}; export PATH="$(cygpath -u "$JAVA_HOME" 2>/dev/null || echo "$JAVA_HOME")/bin:$PATH"
BT=$(ls -d "$SDK"/bt/*/ | head -1); JAR=$(ls "$SDK"/pf/*/android.jar); OUT=${1:-../QuanLyNo.apk}
T=$(mktemp -d); T=$(cd "$T" && (pwd -W 2>/dev/null || pwd)); mkdir -p "$T/c" "$T/d"
if [ ! -f khoa.jks ]; then
  head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > khoa.pass
  keytool -genkeypair -keystore khoa.jks -storepass:file khoa.pass -alias app -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Quan ly no"
fi
"$BT/aapt2" compile --dir res -o "$T/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -o "$T/a.apk" "$T/res.zip"
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options -cp "$JAR" -d "$T/c" src/vn/quanlyno/*.java
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output "$T/d" "$T"/c/vn/quanlyno/*.class
jar uf "$T/a.apk" -C "$T/d" classes.dex
"$BT/zipalign" -f 4 "$T/a.apk" "$T/b.apk"
java -jar "$BT/lib/apksigner.jar" sign --ks khoa.jks --ks-pass file:khoa.pass --out "$OUT" "$T/b.apk"
java -jar "$BT/lib/apksigner.jar" verify --verbose "$OUT" | head -4
rm -rf "$T" "$OUT.idsig"
