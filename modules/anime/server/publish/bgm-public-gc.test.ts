import { describe, expect, it } from "vitest";
import {
	type BgmPublicManifest,
	chunkObjectKey,
	indexObjectKey,
	manifestKey,
	publicPrefix,
} from "./bgm-public";
import { BGM_PUBLIC_GC_GRACE_MS, runBgmPublicGc } from "./bgm-public-gc";

const USER = "u1";
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const HASH_BAD = "badhashwithletterh00000000000000000000000000000000000000000";

type Stored = { body: string; deleted?: boolean };

function createStore(initial: Record<string, Stored>) {
	const data = { ...initial };
	const bucket = {
		async get(key: string) {
			if (data[key]?.deleted) return null;
			const hit = data[key];
			if (!hit) return null;
			return { text: async () => hit.body } as R2ObjectBody;
		},
		async head(key: string) {
			return data[key] && !data[key].deleted ? {} : null;
		},
		async put(key: string, body: string) {
			data[key] = { body: typeof body === "string" ? body : String(body) };
			return {} as R2Object;
		},
		async delete(key: string) {
			if (data[key]) data[key].deleted = true;
		},
		async list(opts: { prefix: string }) {
			const objects = Object.keys(data)
				.filter((k) => k.startsWith(opts.prefix) && !data[k]?.deleted)
				.map((key) => ({ key }));
			return { objects, truncated: false };
		},
	} as unknown as R2Bucket;
	return { bucket, data };
}

function manifestForUser(): BgmPublicManifest {
	return {
		schemaVersion: 1,
		revision: HASH_A,
		userId: USER,
		updatedAt: "2026-01-01T00:00:00Z",
		categories: {
			anime: {
				subjectType: 2,
				indexHash: HASH_A,
				total: 1,
				visible: 1,
				stats: { "1": 0, "2": 1, "3": 0, "4": 0, "5": 0 },
			},
		},
	};
}

describe("runBgmPublicGc", () => {
	it("dry-run does not delete protected or grace objects", async () => {
		const prefix = publicPrefix(USER);
		const orphan = `${prefix}chunks/${HASH_B}.json`;
		const invalid = `${prefix}chunks/${HASH_BAD}.json`;
		const protectedChunk = chunkObjectKey(USER, HASH_A);
		const indexKey = indexObjectKey(USER, HASH_A);
		const { bucket, data } = createStore({
			[manifestKey(USER)]: { body: JSON.stringify(manifestForUser()) },
			[indexKey]: {
				body: JSON.stringify({
					schemaVersion: 1,
					subjectType: 2,
					entries: [{ id: 1, o: 0, t: 2, ch: HASH_A }],
				}),
			},
			[protectedChunk]: {
				body: JSON.stringify({ schemaVersion: 1, cards: {} }),
			},
			[orphan]: { body: "{}" },
			[invalid]: { body: "{}" },
		});

		const now = Date.parse("2026-01-01T00:00:00Z");
		const result = await runBgmPublicGc(
			bucket,
			USER,
			{ BGM_PUBLIC_GC_DRY_RUN: "1" },
			now,
		);
		expect(result.ok).toBe(true);
		expect(result.deleted).toBe(0);
		expect(data[protectedChunk]?.deleted).toBeFalsy();
		expect(data[orphan]?.deleted).toBeFalsy();

		const afterGrace = await runBgmPublicGc(
			bucket,
			USER,
			{ BGM_PUBLIC_GC_DRY_RUN: "0" },
			now + BGM_PUBLIC_GC_GRACE_MS + 1000,
		);
		expect(afterGrace.deleted).toBeGreaterThan(0);
		expect(data[orphan]?.deleted).toBe(true);
		expect(data[protectedChunk]?.deleted).toBeFalsy();
	});
});
