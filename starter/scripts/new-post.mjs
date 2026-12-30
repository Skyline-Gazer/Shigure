import { join } from "node:path";

import {
	ensureShigureInstall,
	getSiteRoot,
	preparedDir,
	prepareSite,
	runNodeScript,
} from "./lib.mjs";

const forwarded = process.argv.slice(2);
if (forwarded.length < 1) {
	console.error("Usage: pnpm new-post <slug-or-title>");
	process.exit(1);
}

const siteRoot = getSiteRoot();

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

const newPostScript = join(preparedDir(siteRoot), "scripts", "new-post.js");
runNodeScript(newPostScript, forwarded, {
	cwd: siteRoot,
	env: { ...process.env, SHIGURE_SITE_ROOT: siteRoot },
});