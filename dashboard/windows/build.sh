#!/bin/bash
# DayFlow für Windows bauen → dashboard/windows/dist/DayFlow-Setup.exe (läuft unter Linux und macOS, braucht Node 22).
# Unter Windows selbst genügt: npm ci && npm run dist
set -euo pipefail
cd "$(dirname "$0")"

[ -d node_modules/electron-builder ] || npm ci
rm -rf dist

# electron-builder startet unter Linux Wine, nur um den Uninstaller aus dem Installer zu holen.
# Das kann es auch selbst (so macht es das auf dem Mac): Dieser kleine Ersatz ruft genau diese Funktion auf.
SHIM="$(mktemp -d)"
trap 'rm -rf "$SHIM"' EXIT
cat > "$SHIM/wine" <<JS
#!/usr/bin/env node
const { UninstallerReader } = require('$PWD/node_modules/app-builder-lib/out/targets/nsis/nsisUtil.js');
const installer = process.argv[2];
UninstallerReader.exec(installer, installer.replace(/exe$/, '__uninstaller.exe')).catch(e => { console.error(e); process.exit(1); });
JS
chmod +x "$SHIM/wine"
PATH="$SHIM:$PATH" npx electron-builder --win nsis --x64 "$@"
echo "✓ Fertig: $PWD/dist/DayFlow-Setup.exe"
