import { getSiteRoot, ensureShigureInstall, prepareSite, runPnpmInPrepared } from "./lib.mjs";

const siteRoot = getSiteRoot();

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

if (!process.env.SITE_URL) {
	console.error(
		"Set SITE_URL to your production URL, e.g. SITE_URL=https://example.com pnpm build",
	);
	process.exit(1);
}

runPnpmInPrepared(siteRoot, "build");