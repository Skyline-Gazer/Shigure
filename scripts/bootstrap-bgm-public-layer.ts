/**
 * One-off: publish public/bgm/{userId}/ from existing R2 snapshots (no upstream sync).
 * Requires `wrangler` auth and anime-cache bucket access.
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { publishBgmPublicCategory } from "../modules/anime/server/publish/bgm-public";
import {
	bgmNsfwSubjectCacheKey,
	mergeBgmNsfwFromCache,
} from "../modules/anime/server/bangumi/nsfw";
import {
	bgmActivePointerKey,
	readActiveSnapshot,
} from "../modules/anime/server/r2-store";
import type { UserSubjectCollection } from "../src/types/bangumi";
import animeGatewayManifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};

const execFileAsync = promisify(execFile);
const BUCKET = "anime-cache";
const WRANGLER = join(process.cwd(), "node_modules", ".bin", "wrangler");

class WranglerR2Bucket {
	#dir: string;
	#getCache = new Map<string, string>();

	constructor() {
		this.#dir = mkdtempSync(join(tmpdir(), "bgm-public-bootstrap-"));
	}

	async head(key: string): Promise<R2Object | null> {
		try {
			await execFileAsync(WRANGLER, [
				"r2",
				"object",
				"head",
				`${BUCKET}/${key}`,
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
				`${BUCKET}/${key}`,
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
		const body = typeof value === "string" ? value : JSON.stringify(value);
		const out = join(this.#dir, `put-${Date.now()}.json`);
		writeFileSync(out, body);
		await execFileAsync(WRANGLER, [
			"r2",
			"object",
			"put",
			`${BUCKET}/${key}`,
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

async function prefetchNsfwEntries(
	bucket: WranglerR2Bucket,
	items: UserSubjectCollection[],
): Promise<void> {
	const ids = [...new Set(items.map((i) => i.subject_id))];
	const concurrency = 20;
	let cursor = 0;
	let done = 0;
	await Promise.all(
		Array.from({ length: concurrency }, async () => {
			while (cursor < ids.length) {
				const id = ids[cursor++]!;
				await bucket.get(bgmNsfwSubjectCacheKey(id));
				done += 1;
				if (done % 50 === 0) {
					console.log(`[bootstrap] nsfw prefetch ${done}/${ids.length}`);
				}
			}
		}),
	);
}

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("[bootstrap] Bangumi not configured in manifest.");
		process.exit(1);
	}
	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
	const wranglerBucket = bucket as unknown as WranglerR2Bucket;
	let totalChunks = 0;
	let totalIndexes = 0;
	let manifestWrites = 0;

	try {
		for (const subjectType of cfg.subjectTypes) {
			const pointerKey = bgmActivePointerKey(cfg.userId, subjectType);
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				pointerKey,
			);
			if (!snap?.data?.length) {
				console.log(
					`[bootstrap] skip subject_${subjectType} (no complete snapshot)`,
				);
				continue;
			}
			console.log(
				`[bootstrap] prefetch NSFW for subject_${subjectType} (${snap.data.length} items)…`,
			);
			await prefetchNsfwEntries(wranglerBucket, snap.data);
			await mergeBgmNsfwFromCache(bucket, snap.data);
			const falseCount = snap.data.filter(
				(x) => x.subject?.nsfw === false,
			).length;
			console.log(`[bootstrap] nsfw false count after merge: ${falseCount}`);
			const result = await publishBgmPublicCategory(
				bucket,
				cfg.userId,
				subjectType,
				snap.data,
			);
			totalChunks += result.wroteChunks;
			totalIndexes += result.wroteIndexes;
			if (result.wroteManifest) manifestWrites += 1;
			console.log(
				`[bootstrap] subject_${subjectType} wroteChunks=${result.wroteChunks} reusedChunks=${result.reusedChunks} wroteIndex=${result.wroteIndexes} wroteManifest=${result.wroteManifest}`,
			);
		}
		console.log(
			`[bootstrap] done chunks=${totalChunks} indexes=${totalIndexes} manifestWrites=${manifestWrites}`,
		);
	} finally {
		wranglerBucket.dispose();
	}
}

void main().catch((err) => {
	console.error(err);
	process.exit(1);
});