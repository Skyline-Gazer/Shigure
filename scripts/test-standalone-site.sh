#!/usr/bin/env bash
set -euo pipefail
theme=$(pwd)
site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
mkdir -p "$site"/{config,data,content/posts,content/spec,public}
printf '%s\n' 'groups:' '  standalone: 5c28a7f8-02cc-4bd9-a0d1-dac783829002' > "$site/data/article-stable-ids.yaml"
echo '# About this garden' > "$site/content/spec/about.md"
echo '# Friends' > "$site/content/spec/friends.md"
sed -e 's/^title: .*/title: Independent Garden/' \
	-e 's/^  bangumi: false$/  bangumi: true/' \
	exampleSite/config/site.yaml > "$site/config/site.yaml"
cp exampleSite/config/profile.yaml "$site/config/"
printf '%s\n' '---' 'title: Standalone Article' 'published: 2025-01-01' 'slug: standalone' '---' 'Standalone body' > "$site/content/posts/standalone.md"
echo independent > "$site/public/site-test.txt"
# Temporary fixture overrides on top of exampleSite's standalone theme config.
awk '
	/^site:$/ {
		print
		print "  bangumi: { userId: \"123456\" }"
		next
	}
	/^comments:$/ {
		print
		print "  disqus: { shortname: garden-example }"
		next
	}
	{ print }
' exampleSite/config/theme.yaml |
	sed -e 's/hue: 200/hue: 215/' \
		-e 's/postsPerPage: 10/postsPerPage: 8/' \
		-e 's#/banner.svg#/garden.svg#g' \
		-e 's/title: My Garden/title: GardenHome/' \
		> "$site/config/theme.yaml"
echo '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>' > "$site/public/garden.svg"
node scripts/prepare-site.mjs "$site"
node scripts/prepare-site.mjs "$site"
echo stale > "$site/public/stale.txt"
node scripts/prepare-site.mjs "$site"
test -e "$site/.shigure/public/stale.txt"
rm -f "$site/public/stale.txt"
node scripts/prepare-site.mjs "$site"
test ! -e "$site/.shigure/public/stale.txt"
cd "$site/.shigure"
test ! -e content/posts/markdown-extended.md
test ! -e wrangler.jsonc
test ! -e wrangler.preview.jsonc
pnpm install --frozen-lockfile
cp config/theme.yaml valid.yaml
echo 'site: { bangumi: { userID: bad } }' > config/theme.yaml
if node scripts/compile-theme.mjs > error.log 2>&1; then exit 1; fi
grep -q userID error.log || { cat error.log; exit 1; }
mv valid.yaml config/theme.yaml
BANGUMI_USER_ID=123456 SITE_URL=https://garden.example pnpm build
pnpm exec tsx -e '
import { commentConfig, displaySettingsConfig, siteConfig } from "./src/config";
import assert from "node:assert/strict";
assert.equal(commentConfig.disqus.shortname, "garden-example");
assert.equal(commentConfig.type, "none");
assert.equal(displaySettingsConfig.layoutSwitchable, false);
assert.equal(siteConfig.pagination.postsPerPage, 8);
'
grep -q '123456' src/constants/anime-gateway-manifest.json
grep -q GardenHome dist/index.html
node --input-type=commonjs -e '
const c = require("./src/constants/browser-config.json");
const assert = require("node:assert/strict");
assert.equal(c.siteConfig.themeColor.hue,215);
assert.equal(c.siteConfig.themeColor.defaultMode,"system");
assert.equal(c.backgroundWallpaper.src.desktop,"/garden.svg");
assert.equal(c.backgroundWallpaper.credit.enable,false);
'
grep -q 'Independent Garden' dist/index.html
grep -q 'Standalone body' dist/posts/standalone/index.html
grep -q 'garden.example/posts/standalone' dist/posts/standalone/index.html
test ! -e dist/posts/firefly/index.html
cmp ../data/article-stable-ids.yaml data/article-stable-ids.yaml
cmp ../public/site-test.txt dist/site-test.txt
cmp ../content/posts/standalone.md content/posts/standalone.md
cd "$site"
node "$theme/scripts/clean-site.mjs" .
test ! -d .shigure
node "$theme/scripts/prepare-site.mjs" .
test -d .shigure
cd "$theme"
# Theme checkout may carry other in-flight edits; functional checks above are the gate.
