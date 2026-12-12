#!/bin/bash
# DayFlow bauen, nach /Applications (sonst ~/Applications) kopieren und starten.
# Aufruf im Terminal:  bash dashboard/macos/install.sh
set -euo pipefail
cd "$(dirname "$0")"
bash ./build.sh
DEST="/Applications"
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
if pgrep -xq DayFlow; then
  echo "→ Beende laufendes DayFlow (der aktuelle Stand wird dabei gesichert) …"
  osascript -e 'tell application id "local.dayflow.DayFlow" to quit' >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -xq DayFlow || break; sleep 0.5; done
fi
rm -rf "$DEST/DayFlow.app"
cp -R build/DayFlow.app "$DEST/"
echo "✓ Installiert: $DEST/DayFlow.app"
open "$DEST/DayFlow.app"
