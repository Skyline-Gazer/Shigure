import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import {
	ensureShigureInstall,
	isThemeRepoExampleSite,
	preparedDir,
	prepareSite,
	resolveSiteRoot,
	runPnpmInPrepared,
	THEME_REPO_BUILD_SITE_URL,
	getThemeRoot,
} from "./lib.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);
const themeExample = isThemeRepoExampleSite(siteRoot);

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

const buildEnv = {};
if (!process.env.SITE_URL) {
	if (!themeExample) {
		console.error(
			"Set SITE_URL to your production URL, e.g. SITE_URL=https://example.com pnpm build",
		);
		process.exit(1);
	}
	buildEnv.SITE_URL = THEME_REPO_BUILD_SITE_URL;
}

runPnpmInPrepared(siteRoot, "build", buildEnv);

if (themeExample) {
	const preparedDist = join(preparedDir(siteRoot), "dist");
	const rootDist = join(getThemeRoot(), "dist");
	if (!existsSync(join(preparedDist, "index.html"))) {
		console.error("Expected build output at exampleSite/.shigure/dist/");
		process.exit(1);
	}
	rmSync(rootDist, { recursive: true, force: true });
	cpSync(preparedDist, rootDist, { recursive: true });
}