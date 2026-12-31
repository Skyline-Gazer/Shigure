import {
	ensureShigureInstall,
	prepareSite,
	resolveSiteRoot,
	runPnpmInPrepared,
} from "./lib.mjs";

const scriptName = process.argv[2];
if (!scriptName) {
	console.error("Usage: node scripts/site/run-prepared-script.mjs <pnpm-script>");
	process.exit(1);
}

const siteRoot = resolveSiteRoot(process.argv[3]);
prepareSite(siteRoot);
ensureShigureInstall(siteRoot);
runPnpmInPrepared(siteRoot, scriptName);