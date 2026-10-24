#!/bin/bash
# Creates Alfred.app (default: on the Desktop). Run via: npm run desktop-app
# Re-run it after moving the project folder: the app remembers where Alfred lives.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/../.." && pwd)"
DEST="${1:-$HOME/Desktop}/Alfred.app"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Put the launcher's path into the AppleScript, escaped for an AppleScript string.
LAUNCHER="$DIR/scripts/desktop/alfred-launch.sh"
AS_PATH="${LAUNCHER//\\/\\\\}"
AS_PATH="${AS_PATH//\"/\\\"}"
TEMPLATE="$(cat "$DIR/scripts/desktop/Alfred.applescript")"
printf '%s\n' "${TEMPLATE//LAUNCHER_PATH/$AS_PATH}" > "$TMP/Alfred.applescript"

rm -rf "$DEST"
osacompile -s -o "$DEST" "$TMP/Alfred.applescript"

mkdir "$TMP/Alfred.iconset"
for s in 16 32 128 256 512; do
  sips -z "$s" "$s" "$DIR/scripts/desktop/alfred-icon.png" --out "$TMP/Alfred.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$DIR/scripts/desktop/alfred-icon.png" --out "$TMP/Alfred.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/Alfred.iconset" -o "$DEST/Contents/Resources/applet.icns"
chmod +x "$LAUNCHER"
codesign --force --deep -s - "$DEST" >/dev/null 2>&1 || true
touch "$DEST"
echo "Created $DEST"
