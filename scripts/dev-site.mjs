import { spawn, execFileSync } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { once } from "node:events";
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
let clearDevPromise = null;

function killProcessTree(child, signal = "SIGTERM") {
	if (!child?.pid) return;
	if (process.platform === "win32") {
		spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
			stdio: "ignore",
			shell: false,
		});
		return;
	}
	try {
		process.kill(-child.pid, signal);
	} catch {
		try {
			child.kill(signal);
		} catch {
			// already exited
		}
	}
}

async function waitForChildExit(child, ms) {
	await Promise.race([
		once(child, "exit"),
		new Promise((resolve) => setTimeout(resolve, ms)),
	]);
}

async function clearDevChild() {
	if (!devChild) return;
	if (clearDevPromise) {
		await clearDevPromise;
		return;
	}
	clearDevPromise = (async () => {
		const child = devChild;
		devChild = null;
		child.removeAllListeners();
		killProcessTree(child, "SIGTERM");
		await waitForChildExit(child, 5000);
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child, "SIGKILL");
			await waitForChildExit(child, 2000);
		}
	})().finally(() => {
		clearDevPromise = null;
	});
	await clearDevPromise;
}

async function startDev() {
	if (shuttingDown) return;
	await clearDevChild();
	const child = spawn("pnpm", ["dev"], {
		cwd: output,
		stdio: "inherit",
		shell: false,
		detached: process.platform !== "win32",
	});
	devChild = child;
	child.on("exit", (code, signal) => {
		if (devChild === child) {
			devChild = null;
		}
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
		void (async () => {
			try {
				runCompileTheme();
				await startDev();
			} catch (error) {
				console.error(error instanceof Error ? error.message : error);
			}
		})();
	}, 150);
}

function scheduleRestart() {
	clearTimeout(restartTimer);
	restartTimer = setTimeout(() => {
		void (async () => {
			runSync();
			await startDev();
		})();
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
	void clearDevChild().finally(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

void startDev();
