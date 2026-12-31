import {
	ensureShigureInstall,
	prepareSite,
	resolveSiteRoot,
	runPnpmInPrepared,
} from "./lib.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);
runPnpmInPrepared(siteRoot, "preview");