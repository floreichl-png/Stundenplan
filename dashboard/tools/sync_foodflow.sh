#!/bin/bash
# FoodFlow-Dateien nach einer Änderung an FoodFlow in DayFlow übernehmen.
#   bash dashboard/tools/sync_foodflow.sh ["<Ordner mit index.html, app.js …>"]
# Standard: der FoodFlow-Ordner in iCloud Drive. Danach Tests laufen lassen und neu installieren.
set -euo pipefail
SRC="${1:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/FoodFlow/app}"
DEST="$(cd "$(dirname "$0")/../web/foodflow" && pwd)"
for f in index.html style.css core.js scan.js discover.js rezepte.js app.js; do
  [ -f "$SRC/$f" ] || { echo "Fehlt: $SRC/$f" >&2; exit 1; }
  install -m 644 "$SRC/$f" "$DEST/$f"
done
echo "✓ FoodFlow übernommen nach $DEST"
echo "Neue Prüfsummen für den Test „FoodFlow liegt unverändert bei“ in dashboard/tests/run.cjs:"
( cd "$DEST" && shasum -a 256 index.html style.css core.js scan.js discover.js rezepte.js app.js )
echo "Danach: node dashboard/tests/run.cjs  und  bash dashboard/macos/install.sh"
