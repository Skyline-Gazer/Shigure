/**
 * One-off: publish public/bgm/{userId}/ from existing R2 snapshots (no upstream sync).
 * Requires `wrangler` auth and anime-cache bucket access.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	publishBgmPublicCategory,
} from "../modules/anime/server/publish/bgm-public";
import {
	bgmActivePointerKey,
	readActiveSnapshot,
} from "../modules/anime/server/r2-store";
import type { UserSubjectCollection } from "../src/types/bangumi";
import animeGatewayManifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};

const BUCKET = "anime-cache";

class WranglerR2Bucket {
	#dir: string;

	constructor() {
		this.#dir = mkdtempSync(join(tmpdir(), "bgm-public-bootstrap-"));
	}

	head(key: string): Promise<R2Object | null> {
		try {
			execFileSync(
				"npx",
				["wrangler", "r2", "object", "head", `${BUCKET}/${key}`, "--remote"],
				{ stdio: "pipe" },
			);
			return Promise.resolve({} as R2Object);
		} catch {
			return Promise.resolve(null);
		}
	}

	async get(key: string): Promise<R2ObjectBody | null> {
		const out = join(this.#dir, `get-${key.replace(/[/\\]/g, "_")}.json`);
		try {
			execFileSync(
				"npx",
				[
					"wrangler",
					"r2",
					"object",
					"get",
					`${BUCKET}/${key}`,
					"--remote",
					"--file",
					out,
				],
				{ stdio: "pipe" },
			);
			const text = readFileSync(out, "utf8");
			return {
				text: async () => text,
				json: async () => JSON.parse(text) as unknown,
			} as R2ObjectBody;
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
		execFileSync(
			"npx",
			[
				"wrangler",
				"r2",
				"object",
				"put",
				`${BUCKET}/${key}`,
				"--remote",
				"--file",
				out,
				"--content-type",
				"application/json; charset=utf-8",
			],
			{ stdio: "inherit" },
		);
	}

	dispose(): void {
		rmSync(this.#dir, { recursive: true, force: true });
	}
}

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("[bootstrap] Bangumi not configured in manifest.");
		process.exit(1);
	}
	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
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
				`[bootstrap] subject_${subjectType} items=${snap.data.length} wroteChunks=${result.wroteChunks} reusedChunks=${result.reusedChunks} wroteIndex=${result.wroteIndexes} wroteManifest=${result.wroteManifest}`,
			);
		}
		console.log(
			`[bootstrap] done chunks=${totalChunks} indexes=${totalIndexes} manifestWrites=${manifestWrites}`,
		);
	} finally {
		(bucket as unknown as WranglerR2Bucket).dispose();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});