#!/bin/bash
# DayFlow bauen → dashboard/macos/build/DayFlow.app
# Braucht nur die Xcode Command Line Tools (einmalig: xcode-select --install). Kein Xcode, kein Konto.
#   ARCHS="arm64 x86_64" ./build.sh   baut eine Universal-App (Apple Silicon + Intel)
set -euo pipefail
cd "$(dirname "$0")"
HERE="$(pwd)"
OUT="${OUT:-$HERE/build}"
APP="$OUT/DayFlow.app"
ARCHS="${ARCHS:-$(uname -m)}"
MIN_MACOS="12.0"

if ! xcrun --find swiftc >/dev/null 2>&1; then
  echo "Der Swift-Compiler fehlt. Bitte einmal im Terminal ausführen:  xcode-select --install" >&2
  exit 1
fi
SDK="$(xcrun --sdk macosx --show-sdk-path)"

echo "→ Baue DayFlow für: $ARCHS"
rm -rf "$APP" "$OUT/obj"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$OUT/obj"
BINS=()
for ARCH in $ARCHS; do
  xcrun swiftc -O -swift-version 5 -parse-as-library -module-name DayFlow \
    -sdk "$SDK" -target "$ARCH-apple-macos$MIN_MACOS" \
    -o "$OUT/obj/DayFlow-$ARCH" Sources/*.swift
  BINS+=("$OUT/obj/DayFlow-$ARCH")
done
if [ "${#BINS[@]}" -gt 1 ]; then
  lipo -create "${BINS[@]}" -output "$APP/Contents/MacOS/DayFlow"
else
  cp "${BINS[0]}" "$APP/Contents/MacOS/DayFlow"
fi

cp Info.plist "$APP/Contents/Info.plist"
cp AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
rsync -a --delete --exclude '.DS_Store' ../web/ "$APP/Contents/Resources/web/"
chmod -R u+w "$APP/Contents/Resources/web"
if BUILD=$(git -C "$HERE" rev-list --count HEAD 2>/dev/null); then
  /usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD" "$APP/Contents/Info.plist" >/dev/null 2>&1 || true
fi

# Ad-hoc signieren (nötig auf Apple Silicon; lokal gebaute Apps brauchen keine Apple-Signatur)
codesign --force --deep --sign - "$APP"
rm -rf "$OUT/obj"
echo "✓ Fertig: $APP"
