import {
	ensureShigureInstall,
	prepareSite,
	resolveSiteRoot,
	runPnpmInPrepared,
} from "./lib.mjs";

const siteRoot = resolveSiteRoot(process.argv[2]);

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

if (!process.env.SITE_URL) {
	console.error(
		"Set SITE_URL to your production URL, e.g. SITE_URL=https://example.com pnpm build",
	);
	process.exit(1);
}

runPnpmInPrepared(siteRoot, "build");