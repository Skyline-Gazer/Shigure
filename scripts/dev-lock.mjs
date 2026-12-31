import { readFileSync, readlinkSync, unlinkSync } from "node:fs";

export function isProcessAlive(pid) {
	if (!Number.isInteger(pid) || pid <= 0) return false;
	if (pid === process.pid) return true;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error?.code === "EPERM";
	}
}

/** Linux-only diagnostic evidence; never signals or kills the process. */
export function liveProcessCwd(pid) {
	if (process.platform !== "linux") return null;
	try {
		return readlinkSync(`/proc/${pid}/cwd`);
	} catch {
		return null;
	}
}

/** Report only a recognized Astro CLI entrypoint, never arbitrary arguments. */
export function liveProcessCli(pid) {
	if (process.platform !== "linux") return null;
	try {
		const argv1 = readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0")[1];
		if (!argv1) return null;
		const base = argv1.split(/[\\/]/).pop();
		return base === "astro.mjs" ? "astro.mjs" : null;
	} catch {
		return null;
	}
}

export function liveLockRefusal(lockPath, pid, port) {
	const evidence = [];
	const cwd = liveProcessCwd(pid);
	if (cwd) evidence.push(`cwd: ${cwd}`);
	const cli = liveProcessCli(pid);
	if (cli) evidence.push(`cli: ${cli}`);
	const suffix = evidence.length ? ` (${evidence.join(", ")})` : "";
	return `Refusing to start dev server: ${lockPath} is held by live pid ${pid} on port ${port}${suffix}`;
}

export function parseDevLock(raw) {
	try {
		const data = JSON.parse(raw);
		if (!data || typeof data !== "object") return null;
		const { pid, port } = data;
		if (
			!Number.isInteger(pid) ||
			pid <= 0 ||
			!Number.isInteger(port) ||
			port <= 0 ||
			port > 65535
		) {
			return null;
		}
		return { pid, port };
	} catch {
		return null;
	}
}

/** Snapshot the lock file; `data` is null when the file is invalid or partial. */
export function readDevLockFile(lockPath) {
	let raw;
	try {
		raw = readFileSync(lockPath, "utf8");
	} catch (error) {
		if (error?.code === "ENOENT") return null;
		throw error;
	}
	return { raw, data: parseDevLock(raw) };
}

export function inspectDevLock(lockPath) {
	const snapshot = readDevLockFile(lockPath);
	if (!snapshot) return { state: "missing" };
	if (!snapshot.data) return { state: "invalid", raw: snapshot.raw };
	const { pid, port } = snapshot.data;
	return {
		state: isProcessAlive(pid) ? "live" : "dead",
		pid,
		port,
		raw: snapshot.raw,
	};
}

/**
 * Remove a stale lock only after confirming its owner is dead and that the
 * file was not replaced between the first read and the unlink. Live, invalid,
 * or concurrently changed locks are left untouched.
 */
export function recoverDeadDevLock(lockPath) {
	for (let attempt = 0; attempt < 5; attempt++) {
		const snapshot = readDevLockFile(lockPath);
		if (!snapshot) return { state: "missing" };
		if (!snapshot.data) return { state: "invalid", raw: snapshot.raw };
		const { pid, port } = snapshot.data;
		if (isProcessAlive(pid)) return { state: "live", pid, port };

		const confirm = readDevLockFile(lockPath);
		if (!confirm) return { state: "missing" };
		if (confirm.raw !== snapshot.raw) continue;
		if (!confirm.data) return { state: "invalid", raw: confirm.raw };
		if (isProcessAlive(confirm.data.pid)) {
			return {
				state: "live",
				pid: confirm.data.pid,
				port: confirm.data.port,
			};
		}
		try {
			unlinkSync(lockPath);
		} catch (error) {
			if (error?.code === "ENOENT") return { state: "missing" };
			throw error;
		}
		return { state: "recovered", pid, port };
	}
	return { state: "changed" };
}

/** Refuse any live or ambiguous lock; recover only a confirmed dead lock. */
export function ensureDevLockAvailable(lockPath) {
	const result = recoverDeadDevLock(lockPath);
	if (result.state === "live") {
		throw new Error(liveLockRefusal(lockPath, result.pid, result.port));
	}
	if (result.state === "invalid") {
		throw new Error(
			`Refusing to start dev server: ${lockPath} contains an invalid or partial lock`,
		);
	}
	if (result.state === "changed") {
		throw new Error(
			`Refusing to start dev server: ${lockPath} changed while checking for a stale lock`,
		);
	}
	return result;
}

/**
 * Remove dev.json only when it still belongs to the given instance and that
 * instance is confirmed dead. Never touches another or still-live lock.
 */
export function cleanupOwnedDevLock(lockPath, pid) {
	if (!Number.isInteger(pid) || pid <= 0) return false;
	const snapshot = readDevLockFile(lockPath);
	if (!snapshot?.data || snapshot.data.pid !== pid) return false;
	if (isProcessAlive(pid)) return false;

	const confirm = readDevLockFile(lockPath);
	if (!confirm?.data || confirm.raw !== snapshot.raw) return false;
	if (confirm.data.pid !== pid || isProcessAlive(pid)) return false;
	try {
		unlinkSync(lockPath);
		return true;
	} catch (error) {
		if (error?.code === "ENOENT") return false;
		throw error;
	}
}
