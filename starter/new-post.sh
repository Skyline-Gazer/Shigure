#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if [ $# -lt 1 ]; then
	echo "Usage: ./new-post.sh <slug-or-title>" >&2
	exit 1
fi
node "$ROOT/themes/shigure/scripts/prepare-site.mjs" "$ROOT"
if [ ! -d "$ROOT/.shigure/node_modules" ]; then
	if [ -n "${PNPM_STORE_DIR:-}" ]; then
		(cd "$ROOT/.shigure" && pnpm install --frozen-lockfile --store-dir "$PNPM_STORE_DIR")
	else
		(cd "$ROOT/.shigure" && pnpm install --frozen-lockfile)
	fi
fi
export SHIGURE_SITE_ROOT="$ROOT"
exec node "$ROOT/.shigure/scripts/new-post.js" "$@"