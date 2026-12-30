#!/usr/bin/env bash
set -euo pipefail
theme=$(pwd)
site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
mkdir -p "$site"/{config,content/posts,content/spec,public}
echo '# About this garden' > "$site/content/spec/about.md"
echo '# Friends' > "$site/content/spec/friends.md"
sed 's/^title: .*/title: Independent Garden/' config/site.yaml > "$site/config/site.yaml"
cp config/profile.yaml "$site/config/"
printf '%s\n' '---' 'title: Standalone Article' 'published: 2025-01-01' 'slug: standalone' '---' 'Standalone body' > "$site/content/posts/standalone.md"
echo independent > "$site/public/site-test.txt"
node scripts/prepare-site.mjs "$site"
cd "$site/.shigure"
test ! -e content/posts/firefly.md
test ! -e wrangler.jsonc
test ! -e wrangler.preview.jsonc
pnpm install --frozen-lockfile
SITE_URL=https://garden.example pnpm build
grep -q 'Independent Garden' dist/index.html
grep -q 'Standalone body' dist/posts/standalone/index.html
grep -q 'garden.example/posts/standalone' dist/posts/standalone/index.html
test ! -e dist/posts/firefly/index.html
cmp ../public/site-test.txt dist/site-test.txt
cmp ../content/posts/standalone.md content/posts/standalone.md
cd "$theme"
git diff --exit-code
