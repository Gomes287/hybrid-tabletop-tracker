#!/bin/bash
# Builds dist/Mellon.app from the local Electron binary (manual Electron
# distribution: no electron-builder, which fails to install under Node 26).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist/Mellon.app"
SRC="$ROOT/node_modules/electron/dist/Electron.app"
[ -d "$SRC" ] || { echo "Electron not installed: run npm install"; exit 1; }
rm -rf "$OUT" && mkdir -p "$ROOT/dist"
ditto "$SRC" "$OUT"
RES="$OUT/Contents/Resources"
APPDIR="$RES/app"
rm -f "$RES/default_app.asar"
mkdir -p "$APPDIR"
for f in main.js preload.js; do ditto "$ROOT/app/$f" "$APPDIR/app/$f"; done
ditto "$ROOT/mellon" "$APPDIR/mellon" && rm -rf "$APPDIR/mellon/test"
for d in logical-viewport grid-footprint; do ditto "$ROOT/spikes/$d" "$APPDIR/spikes/$d"; done
ditto "$ROOT/node_modules/ws" "$APPDIR/node_modules/ws"
cat > "$APPDIR/package.json" <<JSON
{ "name": "mellon", "productName": "Mellon", "version": "$(node -p "require('$ROOT/package.json').version")", "main": "app/main.js" }
JSON
cp "$ROOT/app/build/icon.icns" "$RES/electron.icns"
PL="$OUT/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName Mellon" -c "Set :CFBundleDisplayName Mellon" \
  -c "Set :CFBundleIdentifier net.mellon.app" "$PL"
mv "$OUT/Contents/MacOS/Electron" "$OUT/Contents/MacOS/Mellon"
/usr/libexec/PlistBuddy -c "Set :CFBundleExecutable Mellon" "$PL"
# Ad-hoc signature so macOS accepts the modified bundle on this Mac.
codesign --force --deep --sign - "$OUT" 2>/dev/null
echo "Built $OUT"
