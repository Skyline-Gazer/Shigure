export interface DevLockData {
	pid: number;
	port: number;
}

export interface DevLockFileSnapshot {
	raw: string;
	data: DevLockData | null;
}

export type DevLockInspection =
	| { state: "missing" }
	| { state: "invalid"; raw: string }
	| { state: "live" | "dead"; pid: number; port: number; raw: string };

export type DevLockRecoveryResult =
	| { state: "missing" }
	| { state: "invalid"; raw: string }
	| { state: "live"; pid: number; port: number }
	| { state: "recovered"; pid: number; port: number }
	| { state: "changed" };

export function isProcessAlive(pid: number): boolean;
export function liveProcessCwd(pid: number): string | null;
export function liveProcessCli(pid: number): string | null;
export function liveLockRefusal(
	lockPath: string,
	pid: number,
	port: number,
): string;
export function parseDevLock(raw: string): DevLockData | null;
export function readDevLockFile(lockPath: string): DevLockFileSnapshot | null;
export function inspectDevLock(lockPath: string): DevLockInspection;
export function recoverDeadDevLock(lockPath: string): DevLockRecoveryResult;
export function ensureDevLockAvailable(lockPath: string):
	| { state: "missing" }
	| { state: "recovered"; pid: number; port: number };
export function cleanupOwnedDevLock(lockPath: string, pid: number): boolean;
