#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
node "$ROOT/themes/shigure/scripts/prepare-site.mjs" "$ROOT"
cd "$ROOT/.shigure"
if [ ! -d node_modules ]; then
	pnpm install --frozen-lockfile
fi
: "${SITE_URL:?Set SITE_URL to your production URL, e.g. https://example.com}"
pnpm build