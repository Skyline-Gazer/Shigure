import { execFile, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
export const WRANGLER_R2_BUCKET = "anime-cache";
const WRANGLER = join(process.cwd(), "node_modules", ".bin", "wrangler");

export type WranglerObjectErrorKind =
	| "not_found"
	| "auth"
	| "network"
	| "cli"
	| "unknown";

export class WranglerR2Error extends Error {
	constructor(
		message: string,
		readonly kind: WranglerObjectErrorKind,
		readonly stderr: string,
	) {
		super(message);
		this.name = "WranglerR2Error";
	}
}

function classify(
	stderr: string,
	code: number | null,
): WranglerObjectErrorKind {
	const s = stderr.toLowerCase();
	if (
		s.includes("not found") ||
		s.includes("404") ||
		s.includes("does not exist")
	) {
		return "not_found";
	}
	if (
		s.includes("not authorized") ||
		s.includes("authentication") ||
		s.includes("unauthorized") ||
		s.includes("10000")
	) {
		return "auth";
	}
	if (s.includes("unknown command") || s.includes("invalid")) {
		return "cli";
	}
	if (code === 1 && s.includes("fetch failed")) {
		return "network";
	}
	return code === 0 ? "unknown" : "unknown";
}

/** Wrangler 4.166 has get/put/delete only — probe existence without downloading full objects. */
export async function wranglerR2ObjectExists(key: string): Promise<boolean> {
	return new Promise((resolve, reject) => {
		const objectPath = `${WRANGLER_R2_BUCKET}/${key}`;
		const child = spawn(
			WRANGLER,
			["r2", "object", "get", objectPath, "--remote", "--pipe"],
			{ stdio: ["ignore", "pipe", "pipe"] },
		);
		let stderr = "";
		let resolved = false;
		const finish = (exists: boolean, err?: WranglerR2Error) => {
			if (resolved) return;
			resolved = true;
			try {
				child.kill();
			} catch {
				/* ignore */
			}
			if (err) reject(err);
			else resolve(exists);
		};
		child.stderr.on("data", (chunk: Buffer) => {
			stderr += chunk.toString();
		});
		child.stdout.once("data", () => finish(true));
		child.on("error", (e) => {
			finish(false, new WranglerR2Error(e.message, "network", stderr));
		});
		child.on("close", (code) => {
			if (resolved) return;
			const kind = classify(stderr, code);
			if (kind === "not_found") finish(false);
			else if (code === 0) finish(true);
			else if (kind === "auth" || kind === "network" || kind === "cli") {
				finish(
					false,
					new WranglerR2Error(
						`wrangler r2 object get failed for ${key}: ${stderr || code}`,
						kind,
						stderr,
					),
				);
			} else {
				finish(false);
			}
		});
	});
}

export class WranglerR2Bucket {
	#dir: string;
	#getCache = new Map<string, string>();
	#putKeys: string[] = [];

	constructor() {
		this.#dir = mkdtempSync(join(tmpdir(), "wrangler-r2-"));
	}

	get putLog(): readonly string[] {
		return this.#putKeys;
	}

	resetPutLog(): void {
		this.#putKeys = [];
	}

	async head(key: string): Promise<R2Object | null> {
		try {
			const exists = await wranglerR2ObjectExists(key);
			return exists ? ({} as R2Object) : null;
		} catch (err) {
			if (err instanceof WranglerR2Error && err.kind !== "not_found") {
				throw err;
			}
			throw err;
		}
	}

	async get(key: string): Promise<R2ObjectBody | null> {
		const cached = this.#getCache.get(key);
		if (cached !== undefined) {
			return {
				text: async () => cached,
				json: async () => JSON.parse(cached) as unknown,
			} as unknown as R2ObjectBody;
		}
		const out = join(this.#dir, `get-${key.replace(/[/\\]/g, "_")}.json`);
		try {
			await execFileAsync(WRANGLER, [
				"r2",
				"object",
				"get",
				`${WRANGLER_R2_BUCKET}/${key}`,
				"--remote",
				"--file",
				out,
			]);
			const text = readFileSync(out, "utf8");
			this.#getCache.set(key, text);
			return {
				text: async () => text,
				json: async () => JSON.parse(text) as unknown,
			} as unknown as R2ObjectBody;
		} catch (e: unknown) {
			const stderr =
				e && typeof e === "object" && "stderr" in e
					? String((e as { stderr: unknown }).stderr)
					: "";
			const kind = classify(stderr, 1);
			if (kind === "not_found") return null;
			if (kind === "auth" || kind === "network" || kind === "cli") {
				throw new WranglerR2Error(
					`wrangler r2 object get failed: ${stderr}`,
					kind,
					stderr,
				);
			}
			return null;
		}
	}

	async put(
		key: string,
		value: string | ArrayBuffer | ArrayBufferView,
		_options?: R2PutOptions,
	): Promise<void> {
		const body =
			typeof value === "string"
				? value
				: value instanceof ArrayBuffer
					? new TextDecoder().decode(value)
					: new TextDecoder().decode(value);
		const out = join(this.#dir, `put-${Date.now()}.json`);
		writeFileSync(out, body);
		await execFileAsync(WRANGLER, [
			"r2",
			"object",
			"put",
			`${WRANGLER_R2_BUCKET}/${key}`,
			"--remote",
			"--file",
			out,
			"--content-type",
			"application/json; charset=utf-8",
		]);
		this.#putKeys.push(key);
	}

	dispose(): void {
		rmSync(this.#dir, { recursive: true, force: true });
	}
}
