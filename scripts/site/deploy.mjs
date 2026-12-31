import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import {
	ensureShigureInstall,
	parseSiteScriptArgv,
	preparedDir,
	prepareSite,
	resolveSiteRoot,
	runPnpmInPrepared,
} from "./lib.mjs";

const { siteArg, rest: extraArgs } = parseSiteScriptArgv(process.argv.slice(2));
const siteRoot = resolveSiteRoot(siteArg);
const wranglerPath = join(siteRoot, "wrangler.jsonc");

if (!existsSync(wranglerPath)) {
	console.error(
		"Add wrangler.jsonc at the site root before deploy (see exampleSite/).",
	);
	process.exit(1);
}

if (!process.env.SITE_URL) {
	console.error("Set SITE_URL to the public Worker URL before deploy.");
	process.exit(1);
}

prepareSite(siteRoot);
ensureShigureInstall(siteRoot);

runPnpmInPrepared(siteRoot, "build", { CF_WORKERS: "1" });

const prepared = preparedDir(siteRoot);
const configInPrepared = join(prepared, "wrangler.jsonc");
if (!existsSync(configInPrepared)) {
	console.error("prepare-site did not copy wrangler.jsonc into .shigure");
	process.exit(1);
}

const result = spawnSync(
	"pnpm",
	["exec", "wrangler", "deploy", "-c", "wrangler.jsonc", ...extraArgs],
	{ cwd: prepared, stdio: "inherit", shell: false, env: process.env },
);
process.exit(result.status ?? 1);