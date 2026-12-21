#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$ROOT/android/app/src/main/assets/public"
mkdir -p "$DEST"
# Copy the complete static application while excluding source control, CI and native build output.
rsync -a --delete \
  --exclude='/.git/' \
  --exclude='/.github/' \
  --exclude='/android/' \
  --exclude='/node_modules/' \
  --exclude='/scripts/' \
  --exclude='/README.md' \
  "$ROOT/" "$DEST/"
test -s "$DEST/index.html"
test -s "$DEST/service-worker.js"
test -s "$DEST/manifest.webmanifest"
echo "Stelloria offline web assets packaged in: $DEST"
