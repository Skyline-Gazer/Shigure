import { join } from "node:path";

import {
	ensureShigureInstall,
	preparedDir,
	prepareSite,
	resolveSiteRoot,
	runNodeScript,
} from "./lib.mjs";

const forwarded = process.argv.slice(2).filter((a) => !a.startsWith("--site="));
const siteArg = process.argv.find((a) => a.startsWith("--site="))?.slice(7);
if (forwarded.length < 1) {
	console.error("Usage: pnpm new-post <slug-or-title>");
	process.exit(1);
}

const siteRoot = resolveSiteRoot(siteArg);

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

const newPostScript = join(preparedDir(siteRoot), "scripts", "new-post.js");
runNodeScript(newPostScript, forwarded, {
	cwd: siteRoot,
	env: { ...process.env, SHIGURE_SITE_ROOT: siteRoot },
});