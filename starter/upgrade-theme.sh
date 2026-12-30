#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT/themes/shigure"
git fetch origin
git checkout dev
git pull --ff-only origin dev
cd "$ROOT"
node "$ROOT/themes/shigure/scripts/prepare-site.mjs" "$ROOT"
echo "Theme updated. Restart ./dev.sh or run ./build.sh with SITE_URL set."