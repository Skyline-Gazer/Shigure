import { existsSync } from "node:fs";
import { join } from "node:path";

import { prepareSite, resolveSiteRoot, runGit } from "./lib.mjs";
import { fetchLatestStableReleaseTag, parseExplicitTarget } from "./theme-version.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);
const themeDir = join(siteRoot, "themes", "shigure");

if (!existsSync(join(themeDir, "scripts", "prepare-site.mjs"))) {
	console.error(
		"upgrade-theme requires themes/shigure as a git submodule in a standalone site repo.",
	);
	process.exit(1);
}

const explicit = parseExplicitTarget(process.argv.slice(3));

runGit(themeDir, ["fetch", "origin", "--tags"]);

let target = explicit;
if (!target) {
	target = await fetchLatestStableReleaseTag();
	if (!target) {
		console.error(
			"No stable GitHub Release found. Specify a tag or commit SHA, e.g.:\n" +
				"  pnpm upgrade-theme -- v1.0.0\n" +
				"  pnpm upgrade-theme -- 6f6eec0a4436cfe926bb03b2cd53149ffca56114",
		);
		process.exit(1);
	}
	console.log(`Latest stable Release: ${target}`);
}

runGit(themeDir, ["checkout", target]);
prepareSite(siteRoot);
console.log(
	`Theme checked out at ${target}. Commit the submodule pointer in your site repo, then rebuild.`,
);