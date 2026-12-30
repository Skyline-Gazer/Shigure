import {
	ensureShigureInstall,
	getSiteRoot,
	prepareSite,
	runPnpmInPrepared,
} from "./lib.mjs";

const siteRoot = getSiteRoot();
prepareSite(siteRoot);
ensureShigureInstall(siteRoot);
runPnpmInPrepared(siteRoot, "agw:sync");