import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, unlinkSync, watch } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, join } from "node:path";

import { relSitePath, syncPreparedSite } from "./standalone-site.mjs";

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

const { output, hasThemeYaml } = syncPreparedSite(siteRoot);
const devLockPath = join(output, ".astro", "dev.json");

/** Match Astro lockfile's Astro CLI detection (published entry / package-manager shims). */
const ASTRO_COMMAND_PATTERN =
	/(?:^|[\\/\s"'])(?:astro[\\/]bin[\\/]astro\.mjs|\.bin[\\/]astro(?:\.cmd)?)(?=$|[\s"'])/i;

if (!existsSync(join(output, "node_modules"))) {
	execFileSync("pnpm", ["install", "--frozen-lockfile"], {
		cwd: output,
		stdio: "inherit",
	});
}

let devChild = null;
let shuttingDown = false;
let devReady = false;
let syncTimer = null;
let compileTimer = null;
let restartTimer = null;
let clearDevPromise = null;
/** Port bound by this dev-site session (from env or Astro dev lock). */
let sessionPort = envPort;
/** Serialized prepare / compile / restart work. */
let lifecycle = Promise.resolve();
/** Accumulated overlay paths for debounced watchers. */
const pendingSyncOnlyPaths = new Set();
const pendingCompilePaths = new Set();
const pendingRestartPaths = new Set();

function resolveAstroCli() {
	const require = createRequire(join(output, "package.json"));
	const pkgPath = require.resolve("astro/package.json");
	return join(dirname(pkgPath), "bin", "astro.mjs");
}

function readPreparedDevLock() {
	if (!existsSync(devLockPath)) return null;
	try {
		const data = JSON.parse(readFileSync(devLockPath, "utf8"));
		if (typeof data.pid !== "number" || typeof data.port !== "number") {
			return null;
		}
		return data;
	} catch {
		return null;
	}
}

function isProcessAlive(pid) {
	if (pid === process.pid) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch (err) {
		return err?.code === "EPERM";
	}
}

function isAstroProcess(pid) {
	if (process.platform === "win32") return false;
	try {
		const cmdline =
			process.platform === "linux"
				? readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ")
				: execFileSync("ps", ["-p", String(pid), "-o", "command="], {
						encoding: "utf8",
					});
		return ASTRO_COMMAND_PATTERN.test(cmdline);
	} catch {
		return false;
	}
}

async function stopOwnedDevProcess(pid) {
	try {
		process.kill(pid, "SIGTERM");
	} catch (err) {
		if (err?.code === "EPERM") {
			throw new Error(
				`Cannot stop the dev server (pid ${pid}): permission denied`,
			);
		}
		return;
	}
	const deadline = Date.now() + 5000;
	while (Date.now() < deadline) {
		if (!isProcessAlive(pid)) break;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	if (isProcessAlive(pid)) {
		try {
			process.kill(pid, "SIGKILL");
		} catch {
			// already exited
		}
		await new Promise((resolve) => setTimeout(resolve, 300));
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
	await Promise.race([
		once(child, "exit"),
		new Promise((resolve) => setTimeout(resolve, ms)),
	]);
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
		await new Promise((resolve) => setTimeout(resolve, 200));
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

async function waitForDevLock(child, timeoutMs = 120_000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		if (child.exitCode !== null || child.signalCode !== null) {
			throw new Error("Astro exited before the dev server was ready");
		}
		if (existsSync(devLockPath)) {
			try {
				const data = JSON.parse(readFileSync(devLockPath, "utf8"));
				if (
					typeof data.pid === "number" &&
					typeof data.port === "number" &&
					data.pid === child.pid &&
					isProcessAlive(data.pid)
				) {
					return data.port;
				}
			} catch {
				// stale or partial write
			}
		}
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error("Timed out waiting for Astro dev lock");
}

async function stopStaleOwnedDevServer() {
	const data = readPreparedDevLock();
	if (!data) return;
	if (!isProcessAlive(data.pid)) return;
	if (!isAstroProcess(data.pid)) return;
	await stopOwnedDevProcess(data.pid);
	if (!isProcessAlive(data.pid)) {
		try {
			unlinkSync(devLockPath);
		} catch {
			// lock already removed by the process
		}
	}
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
		killProcessTree(child, "SIGINT");
		await waitForChildExit(child, 5000);
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child, "SIGTERM");
			await waitForChildExit(child, 5000);
		}
		if (child.exitCode === null && child.signalCode === null) {
			killProcessTree(child, "SIGKILL");
			await waitForChildExit(child, 2000);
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
	await stopStaleOwnedDevServer();
	if (sessionPort != null && !(await portFree(sessionPort))) {
		throw new Error(
			`Port ${sessionPort} is in use and cannot be used for this dev session`,
		);
	}
	if (hasThemeYaml) {
		compileTheme();
	}
	const astroCli = resolveAstroCli();
	const child = spawn(process.execPath, [astroCli, ...astroDevArgs()], {
		cwd: output,
		stdio: "inherit",
		shell: false,
		detached: process.platform !== "win32",
		env: { ...process.env, ASTRO_DEV_BACKGROUND: "0" },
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
	try {
		const boundPort = await waitForDevLock(child);
		if (envPort == null) {
			sessionPort = boundPort;
		} else if (boundPort !== envPort) {
			console.warn(`Astro bound port ${boundPort}, expected PORT=${envPort}`);
		}
		devReady = true;
	} catch (error) {
		await clearDevChild();
		throw error;
	}
}

function enqueueLifecycle(fn) {
	lifecycle = lifecycle.then(fn).catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		if (!devReady && !shuttingDown) {
			process.exit(1);
		}
	});
	return lifecycle;
}

function restartAlreadyScheduled() {
	return compileTimer != null || restartTimer != null;
}

function mergeSyncOnlyIntoRestartTargets() {
	if (!pendingSyncOnlyPaths.size) return;
	for (const rel of pendingSyncOnlyPaths) {
		if (compileTimer != null) pendingCompilePaths.add(rel);
		if (restartTimer != null) pendingRestartPaths.add(rel);
	}
	pendingSyncOnlyPaths.clear();
	clearTimeout(syncTimer);
	syncTimer = null;
}

function runIncrementalSync(paths) {
	syncPreparedSite(siteRoot, { overlayPaths: [...paths] });
}

function scheduleSyncOnly(rel) {
	pendingSyncOnlyPaths.add(rel);
	if (restartAlreadyScheduled()) {
		mergeSyncOnlyIntoRestartTargets();
		return;
	}
	clearTimeout(syncTimer);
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

function scheduleCompileTheme(rel) {
	pendingCompilePaths.add(rel);
	for (const path of pendingSyncOnlyPaths) pendingCompilePaths.add(path);
	pendingSyncOnlyPaths.clear();
	clearTimeout(syncTimer);
	syncTimer = null;
	clearTimeout(compileTimer);
	compileTimer = setTimeout(() => {
		const paths = [...pendingCompilePaths];
		pendingCompilePaths.clear();
		compileTimer = null;
		enqueueLifecycle(async () => {
			runIncrementalSync(paths);
			await startDev();
		});
	}, 200);
}

function scheduleRestart(rel) {
	pendingRestartPaths.add(rel);
	for (const path of pendingSyncOnlyPaths) pendingRestartPaths.add(path);
	pendingSyncOnlyPaths.clear();
	clearTimeout(syncTimer);
	syncTimer = null;
	clearTimeout(restartTimer);
	restartTimer = setTimeout(() => {
		const paths = [...pendingRestartPaths];
		pendingRestartPaths.clear();
		restartTimer = null;
		enqueueLifecycle(async () => {
			runIncrementalSync(paths);
			await startDev();
		});
	}, 250);
}

function onSiteChange(watchedRoot, filename) {
	const rel = relSitePath(siteRoot, watchedRoot, filename);
	if (!rel) return;
	if (rel === "config/theme.yaml") {
		scheduleCompileTheme(rel);
		return;
	}
	if (rel.startsWith("config/") || rel.startsWith("data/")) {
		scheduleRestart(rel);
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
	const watcher = watch(wrangler, () => scheduleRestart("wrangler.jsonc"));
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

void enqueueLifecycle(() => startDev());
