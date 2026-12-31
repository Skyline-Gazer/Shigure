import { spawn } from "node:child_process";
import { once } from "node:events";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
	cleanupOwnedDevLock,
	ensureDevLockAvailable,
	inspectDevLock,
	isProcessAlive,
	recoverDeadDevLock,
} from "./dev-lock.mjs";

const dirs: string[] = [];
const children: ReturnType<typeof spawn>[] = [];

function makeLockPath() {
	const dir = mkdtempSync(join(tmpdir(), "ff-lock-"));
	dirs.push(dir);
	mkdirSync(join(dir, ".astro"), { recursive: true });
	return join(dir, ".astro", "dev.json");
}

function writeLock(lockPath: string, pid: number, port = 12345) {
	const raw = `${JSON.stringify({ pid, port })}\n`;
	writeFileSync(lockPath, raw, "utf8");
	return raw;
}

async function deadPid() {
	const child = spawn(process.execPath, ["-e", "process.exit(0)"], {
		stdio: "ignore",
	});
	await once(child, "exit");
	if (child.pid == null) throw new Error("missing pid");
	return child.pid;
}

async function livePid() {
	const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
		stdio: "ignore",
	});
	children.push(child);
	await once(child, "spawn");
	if (child.pid == null) throw new Error("missing pid");
	return child.pid;
}

afterEach(async () => {
	for (const child of children) {
		if (child.exitCode === null && child.signalCode === null) {
			child.kill("SIGKILL");
			await once(child, "exit");
		}
	}
	children.length = 0;
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
	dirs.length = 0;
});

describe("dev lock lifecycle", () => {
	it("recovers a dead lock after rereading it", async () => {
		const lockPath = makeLockPath();
		writeLock(lockPath, await deadPid());
		expect(inspectDevLock(lockPath).state).toBe("dead");

		const result = recoverDeadDevLock(lockPath);
		expect(result.state).toBe("recovered");
		expect(existsSync(lockPath)).toBe(false);
	});

	it("recovers dead locks before preparing while preserving live locks", async () => {
		const deadLock = makeLockPath();
		writeLock(deadLock, await deadPid());
		expect(ensureDevLockAvailable(deadLock).state).toBe("recovered");
		expect(existsSync(deadLock)).toBe(false);

		const liveLock = makeLockPath();
		const pid = await livePid();
		const raw = writeLock(liveLock, pid);
		expect(isProcessAlive(pid)).toBe(true);
		expect(() => ensureDevLockAvailable(liveLock)).toThrow(/Refusing.*live pid/);
		expect(readFileSync(liveLock, "utf8")).toBe(raw);
	});

	it("refuses foreign or reused live pids without killing them", async () => {
		const lockPath = makeLockPath();
		const pid = await livePid();
		writeLock(lockPath, pid);
		expect(() => recoverDeadDevLock(lockPath)).not.toThrow();
		expect(() => ensureDevLockAvailable(lockPath)).toThrow(/Refusing/);
		expect(isProcessAlive(pid)).toBe(true);
		expect(existsSync(lockPath)).toBe(true);
	});

	it("refuses invalid or partial locks without deleting them", () => {
		const lockPath = makeLockPath();
		writeFileSync(lockPath, '{"pid": 123', "utf8");
		expect(() => ensureDevLockAvailable(lockPath)).toThrow(
			/invalid or partial/,
		);
		expect(readFileSync(lockPath, "utf8")).toBe('{"pid": 123');
	});

	it("cleans up only the matching dead instance lock", async () => {
		const lockPath = makeLockPath();
		const dead = await deadPid();
		writeLock(lockPath, dead);
		expect(cleanupOwnedDevLock(lockPath, dead + 1)).toBe(false);
		expect(existsSync(lockPath)).toBe(true);
		expect(cleanupOwnedDevLock(lockPath, dead)).toBe(true);
		expect(existsSync(lockPath)).toBe(false);

		const liveLock = makeLockPath();
		writeLock(liveLock, process.pid);
		expect(cleanupOwnedDevLock(liveLock, process.pid)).toBe(false);
		expect(existsSync(liveLock)).toBe(true);
	});

	it("reports Linux cwd evidence for a live lock without killing it", async () => {
		if (process.platform !== "linux") return;
		const dir = realpathSync(mkdtempSync(join(tmpdir(), "ff-lock-cwd-")));
		dirs.push(dir);
		const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
			cwd: dir,
			stdio: "ignore",
		});
		children.push(child);
		await once(child, "spawn");
		if (child.pid == null) throw new Error("missing pid");
		const lockPath = makeLockPath();
		writeLock(lockPath, child.pid);

		let message = "";
		try {
			ensureDevLockAvailable(lockPath);
		} catch (error) {
			message = error instanceof Error ? error.message : String(error);
		}
		expect(message).toContain(`cwd: ${dir}`);
		expect(isProcessAlive(child.pid)).toBe(true);
		expect(existsSync(lockPath)).toBe(true);
	});
});
