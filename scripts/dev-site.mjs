import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, watch } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, join } from "node:path";

import {
	cleanupOwnedDevLock,
	ensureDevLockAvailable,
	isProcessAlive,
	liveLockRefusal,
	readDevLockFile,
	recoverDeadDevLock,
} from "./dev-lock.mjs";
import {
	relSitePath,
	resolveSitePaths,
	syncPreparedSite,
} from "./standalone-site.mjs";

const [siteRoot] = process.argv.slice(2);
if (!siteRoot || process.argv.length !== 3) {
	throw new Error("Usage: node scripts/dev-site.mjs <site-directory>");
}

const envPort =
	process.env.PORT && process.env.PORT.trim() !== ""
		? Number(process.env.PORT)
		: null;
if (envPort != null && (!Number.isInteger(envPort) || envPort <= 0)) {
	throw new Error("PORT must be a positive integer");
}

const { output } = resolveSitePaths(siteRoot);
const devLockPath = join(output, ".astro", "dev.json");

// Refuse live/ambiguous locks and recover dead ones before touching .shigure.
ensureDevLockAvailable(devLockPath);
let { hasThemeYaml } = syncPreparedSite(siteRoot);

if (!existsSync(join(output, "node_modules"))) {
	execFileSync("pnpm", ["install", "--frozen-lockfile"], {
		cwd: output,
		stdio: "inherit",
	});
}

let devChild = null;
let shuttingDown = false;
let syncTimer = null;
let reloadTimer = null;
let reloadNeedsCompile = false;
let clearDevPromise = null;
/** Port bound by this dev-site session (from env or Astro dev lock). */
let sessionPort = envPort;
/** Serialized prepare / compile / restart work. */
let lifecycle = Promise.resolve();
/** Accumulated overlay paths for debounced watchers. */
const pendingSyncOnlyPaths = new Set();
const pendingReloadPaths = new Set();

function delay(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveAstroCli() {
	const require = createRequire(join(output, "package.json"));
	const pkgPath = require.resolve("astro/package.json");
	return join(dirname(pkgPath), "bin", "astro.mjs");
}

async function stopOwnedChildProcess(child, initialSignal = "SIGINT") {
	if (!child?.pid) return;
	const signals =
		initialSignal === "SIGTERM"
			? ["SIGTERM", "SIGKILL"]
			: ["SIGINT", "SIGTERM", "SIGKILL"];
	const timeouts =
		initialSignal === "SIGTERM" ? [5000, 2000] : [5000, 5000, 2000];
	for (let i = 0; i < signals.length; i++) {
		if (child.exitCode !== null || child.signalCode !== null) break;
		killProcessTree(child, signals[i]);
		await waitForChildExit(child, timeouts[i]);
	}
}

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
	if (child.exitCode !== null || child.signalCode !== null) return;
	await Promise.race([once(child, "exit"), delay(ms)]);
}

function portFree(port, host = "127.0.0.1") {
	return new Promise((resolve) => {
		const server = net.createServer();
		server.once("error", () => resolve(false));
		server.once("listening", () => {
			server.close();
			resolve(true);
		});
		server.listen(port, host);
	});
}

async function waitForPortFree(port, timeoutMs = 20_000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		if (await portFree(port)) return;
		await delay(200);
	}
	throw new Error(`Port ${port} is still in use after stopping the dev server`);
}

function astroDevArgs() {
	const args = ["dev"];
	const port = envPort ?? sessionPort;
	if (port != null) {
		args.push("--port", String(port));
	}
	return args;
}

async function waitForDevLock(child, getSpawnError, timeoutMs = 120_000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		const spawnError = getSpawnError?.();
		if (spawnError) throw spawnError;
		if (child.exitCode !== null || child.signalCode !== null) {
			throw new Error("Astro exited before the dev server was ready");
		}
		const snapshot = readDevLockFile(devLockPath);
		if (snapshot?.data) {
			const { pid, port } = snapshot.data;
			if (pid === child.pid) {
				if (isProcessAlive(pid)) return port;
			} else if (isProcessAlive(pid)) {
				throw new Error(liveLockRefusal(devLockPath, pid, port));
			} else {
				const recovered = recoverDeadDevLock(devLockPath);
				if (recovered.state === "live") {
					throw new Error(
						liveLockRefusal(
							devLockPath,
							recovered.pid,
							recovered.port,
						),
					);
				}
			}
		}
		await delay(100);
	}
	throw new Error("Timed out waiting for Astro dev lock");
}

function cleanupLockForChild(pid) {
	try {
		cleanupOwnedDevLock(devLockPath, pid);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
	}
}

async function clearDevChild(initialSignal = "SIGINT") {
	if (clearDevPromise) {
		await clearDevPromise;
		if (!devChild) return;
	}
	if (!devChild) return;
	clearDevPromise = (async () => {
		const child = devChild;
		devChild = null;
		child.removeAllListeners();
		const pid = child.pid;
		if (pid) {
			await stopOwnedChildProcess(child, initialSignal);
			cleanupLockForChild(pid);
		}
		if (sessionPort != null) {
			await waitForPortFree(sessionPort);
		}
	})().finally(() => {
		clearDevPromise = null;
	});
	await clearDevPromise;
}

function compileTheme() {
	execFileSync("node", ["scripts/compile-theme.mjs"], {
		cwd: output,
		stdio: "inherit",
	});
}

async function startDev() {
	if (shuttingDown) return;
	await clearDevChild();
	ensureDevLockAvailable(devLockPath);
	if (sessionPort != null && !(await portFree(sessionPort))) {
		throw new Error(
			`Port ${sessionPort} is in use and cannot be used for this dev session`,
		);
	}
	if (hasThemeYaml) {
		compileTheme();
	}
	ensureDevLockAvailable(devLockPath);
	if (shuttingDown) return;

	const astroCli = resolveAstroCli();
	let spawnError = null;
	let started = false;
	const child = spawn(process.execPath, [astroCli, ...astroDevArgs()], {
		cwd: output,
		stdio: "inherit",
		shell: false,
		detached: process.platform !== "win32",
		env: { ...process.env, ASTRO_DEV_BACKGROUND: "0" },
	});
	devChild = child;
	child.on("error", (error) => {
		spawnError = error;
	});
	child.on("exit", (code, signal) => {
		if (devChild === child) devChild = null;
		cleanupLockForChild(child.pid);
		if (shuttingDown) return;
		if (!started) return;
		const exitCode =
			code ?? (signal === "SIGINT" || signal === "SIGTERM" ? 0 : 1);
		finalizeExit(exitCode);
	});
	try {
		const boundPort = await waitForDevLock(
			child,
			() => spawnError,
		);
		started = true;
		if (shuttingDown) {
			await clearDevChild("SIGTERM");
			return;
		}
		if (envPort == null) {
			sessionPort = boundPort;
		} else if (boundPort !== envPort) {
			console.warn(`Astro bound port ${boundPort}, expected PORT=${envPort}`);
		}
	} catch (error) {
		await clearDevChild();
		throw error;
	}
}

function enqueueLifecycle(fn) {
	lifecycle = lifecycle.then(fn).catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		if (!shuttingDown) {
			finalizeExit(1);
		}
	});
	return lifecycle;
}

function cancelSyncTimer() {
	if (syncTimer != null) {
		clearTimeout(syncTimer);
		syncTimer = null;
	}
}

function moveSyncOnlyIntoReload() {
	for (const rel of pendingSyncOnlyPaths) pendingReloadPaths.add(rel);
	pendingSyncOnlyPaths.clear();
	cancelSyncTimer();
}

function runIncrementalSync(paths) {
	const result = syncPreparedSite(siteRoot, { overlayPaths: [...paths] });
	if (typeof result.hasThemeYaml === "boolean") {
		hasThemeYaml = result.hasThemeYaml;
	}
}

function scheduleSyncOnly(rel) {
	pendingSyncOnlyPaths.add(rel);
	if (reloadTimer != null) {
		moveSyncOnlyIntoReload();
		return;
	}
	cancelSyncTimer();
	syncTimer = setTimeout(() => {
		const paths = [...pendingSyncOnlyPaths];
		pendingSyncOnlyPaths.clear();
		syncTimer = null;
		if (!paths.length) return;
		enqueueLifecycle(async () => {
			runIncrementalSync(paths);
		});
	}, 200);
}

function scheduleReload(rel, needsCompile) {
	pendingReloadPaths.add(rel);
	moveSyncOnlyIntoReload();
	reloadNeedsCompile = reloadNeedsCompile || needsCompile;
	if (reloadTimer != null) clearTimeout(reloadTimer);
	reloadTimer = setTimeout(() => {
		const paths = [...pendingReloadPaths];
		pendingReloadPaths.clear();
		reloadNeedsCompile = false;
		reloadTimer = null;
		if (!paths.length) return;
		enqueueLifecycle(async () => {
			runIncrementalSync(paths);
			await startDev();
		});
	}, reloadNeedsCompile ? 200 : 250);
}

function onSiteChange(watchedRoot, filename) {
	const rel = relSitePath(siteRoot, watchedRoot, filename);
	if (!rel) return;
	if (rel === "config/theme.yaml") {
		scheduleReload(rel, true);
		return;
	}
	if (rel.startsWith("config/") || rel.startsWith("data/")) {
		scheduleReload(rel, false);
		return;
	}
	scheduleSyncOnly(rel);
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
	const watcher = watch(wrangler, () => scheduleReload("wrangler.jsonc", false));
	watchers.push(watcher);
}

function cleanupResources() {
	if (syncTimer != null) clearTimeout(syncTimer);
	if (reloadTimer != null) clearTimeout(reloadTimer);
	syncTimer = null;
	reloadTimer = null;
	while (watchers.length > 0) {
		const watcher = watchers.pop();
		try {
			watcher?.close();
		} catch {
			// already closed
		}
	}
}

function finalizeExit(code) {
	cleanupResources();
	process.exit(code);
}

function shutdown(signal = "SIGINT", exitCode = 0) {
	if (shuttingDown) return;
	shuttingDown = true;
	cleanupResources();
	void clearDevChild(signal === "SIGTERM" ? "SIGTERM" : "SIGINT")
		.catch((error) => {
			console.error(error instanceof Error ? error.message : error);
		})
		.finally(() => process.exit(exitCode));
}

process.on("SIGINT", () => shutdown("SIGINT", 0));
process.on("SIGTERM", () => shutdown("SIGTERM", 0));

void enqueueLifecycle(() => startDev());
