#!/bin/bash
# Dois .plugin que não fazem nada, com o formato e a assinatura dos de verdade, para quando os efeitos de Mac não estão montados.
#   plugins-falsos.sh <pasta>
set -e
for n in PuppetPrime TextMotion; do
  d="$1/$n.plugin/Contents"; [ -d "$d" ] && continue
  mkdir -p "$d/MacOS" "$d/Resources"; echo 'int EffectMain(void) { return 0; }' > /tmp/e.c
  clang -arch arm64 -arch x86_64 -mmacosx-version-min=11.0 -bundle -o "$d/MacOS/$n" /tmp/e.c
  printf 'eFKTFXTC' > "$d/PkgInfo"; echo r > "$d/Resources/$n.rsrc"
  cat > "$d/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>$n</string><key>CFBundleIdentifier</key><string>com.threshold.efeito.falso.$n</string>
  <key>CFBundlePackageType</key><string>eFKT</string><key>CFBundleSignature</key><string>FXTC</string>
  <key>CFBundleShortVersionString</key><string>0.0.1</string><key>CFBundleVersion</key><string>0.0.1</string>
</dict></plist>
P
  codesign --force --sign - --timestamp=none "$1/$n.plugin"
  echo "efeito de mentira: $n"
done
