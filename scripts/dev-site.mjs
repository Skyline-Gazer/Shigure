import { spawn, execFileSync } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { join } from "node:path";

import { relSitePath, syncPreparedSite } from "./standalone-site.mjs";

const [siteRoot] = process.argv.slice(2);
if (!siteRoot || process.argv.length !== 3) {
	throw new Error("Usage: node scripts/dev-site.mjs <site-directory>");
}

const { output } = syncPreparedSite(siteRoot);

if (!existsSync(join(output, "node_modules"))) {
	execFileSync("pnpm", ["install", "--frozen-lockfile"], {
		cwd: output,
		stdio: "inherit",
	});
}

let devChild = null;
let shuttingDown = false;
let syncTimer = null;
let compileTimer = null;
let restartTimer = null;

function clearDevChild() {
	if (!devChild) return;
	devChild.removeAllListeners();
	devChild.kill("SIGTERM");
	devChild = null;
}

function startDev() {
	if (shuttingDown) return;
	clearDevChild();
	devChild = spawn("pnpm", ["dev"], {
		cwd: output,
		stdio: "inherit",
		shell: false,
	});
	devChild.on("exit", (code, signal) => {
		devChild = null;
		if (shuttingDown) return;
		if (signal === "SIGTERM" || signal === "SIGINT") return;
		process.exit(code ?? 1);
	});
}

function runSync() {
	syncPreparedSite(siteRoot);
}

function runCompileTheme() {
	runSync();
	execFileSync("node", ["scripts/compile-theme.mjs"], {
		cwd: output,
		stdio: "inherit",
	});
}

function scheduleSyncOnly() {
	clearTimeout(syncTimer);
	syncTimer = setTimeout(() => {
		runSync();
	}, 150);
}

function scheduleCompileTheme() {
	clearTimeout(compileTimer);
	compileTimer = setTimeout(() => {
		try {
			runCompileTheme();
			startDev();
		} catch (error) {
			console.error(error instanceof Error ? error.message : error);
		}
	}, 150);
}

function scheduleRestart() {
	clearTimeout(restartTimer);
	restartTimer = setTimeout(() => {
		runSync();
		startDev();
	}, 300);
}

function onSiteChange(watchedRoot, filename) {
	const rel = relSitePath(siteRoot, watchedRoot, filename);
	if (!rel) return;
	if (rel === "config/theme.yaml") {
		scheduleCompileTheme();
		return;
	}
	if (rel.startsWith("config/") || rel.startsWith("data/")) {
		scheduleRestart();
		return;
	}
	scheduleSyncOnly();
}

const watchers = [];
function watchDir(dirName) {
	const root = join(siteRoot, dirName);
	if (!existsSync(root)) return;
	const watcher = watch(root, { recursive: true }, (_event, filename) => {
		onSiteChange(root, filename);
	});
	watchers.push(watcher);
}

for (const name of ["config", "content", "data", "public"]) watchDir(name);

const wrangler = join(siteRoot, "wrangler.jsonc");
if (existsSync(wrangler)) {
	const watcher = watch(wrangler, () => scheduleRestart());
	watchers.push(watcher);
}

function shutdown() {
	if (shuttingDown) return;
	shuttingDown = true;
	clearTimeout(syncTimer);
	clearTimeout(compileTimer);
	clearTimeout(restartTimer);
	for (const watcher of watchers) watcher.close();
	clearDevChild();
	process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startDev();
