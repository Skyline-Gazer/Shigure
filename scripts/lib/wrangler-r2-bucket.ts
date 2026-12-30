import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
export const WRANGLER_R2_BUCKET = "anime-cache";
const WRANGLER = join(process.cwd(), "node_modules", ".bin", "wrangler");

export class WranglerR2Bucket {
	#dir: string;
	#getCache = new Map<string, string>();

	constructor() {
		this.#dir = mkdtempSync(join(tmpdir(), "wrangler-r2-"));
	}

	async head(key: string): Promise<R2Object | null> {
		try {
			await execFileAsync(WRANGLER, [
				"r2",
				"object",
				"head",
				`${WRANGLER_R2_BUCKET}/${key}`,
				"--remote",
			]);
			return {} as R2Object;
		} catch {
			return null;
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
		} catch {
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
	}

	dispose(): void {
		rmSync(this.#dir, { recursive: true, force: true });
	}
}