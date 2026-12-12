#!/bin/bash
# DayFlow entfernen. Deine Daten bleiben erhalten, außer du rufst es mit --daten auf.
set -euo pipefail
osascript -e 'tell application id "local.dayflow.DayFlow" to quit' >/dev/null 2>&1 || true
rm -rf "/Applications/DayFlow.app" "$HOME/Applications/DayFlow.app"
echo "✓ DayFlow entfernt."
if [ "${1:-}" = "--daten" ]; then
  rm -rf "$HOME/Library/Application Support/DayFlow" "$HOME/Library/WebKit/local.dayflow.DayFlow" "$HOME/Library/Caches/local.dayflow.DayFlow"
  echo "✓ Daten und Sicherungen gelöscht."
else
  echo "Sicherungen liegen weiter in: ~/Library/Application Support/DayFlow/Sicherungen"
fi
