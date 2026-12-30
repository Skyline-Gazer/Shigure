import { join } from "node:path";

import { getSiteRoot, prepareSite, runGit } from "./lib.mjs";
import {
	fetchLatestStableReleaseTag,
	parseExplicitTarget,
	readPinCommit,
} from "./theme-version.mjs";

const siteRoot = getSiteRoot();
const themeDir = join(siteRoot, "themes", "shigure");

const explicit = parseExplicitTarget(process.argv.slice(2));

runGit(themeDir, ["fetch", "origin", "--tags"]);

let target = explicit;
if (!target) {
	target = await fetchLatestStableReleaseTag();
	if (!target) {
		console.error(
			"No stable GitHub Release found. Pin manually or upgrade explicitly:\n" +
				`  pnpm upgrade-theme -- ${readPinCommit(siteRoot)}\n` +
				"  pnpm upgrade-theme -- v1.0.0   (when a Release exists)",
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