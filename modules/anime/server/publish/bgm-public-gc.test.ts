import { describe, expect, it } from "vitest";
import { META_PREFIX } from "../r2-store";
import {
	type BgmPublicManifest,
	chunkObjectKey,
	indexObjectKey,
	manifestKey,
	publicPrefix,
} from "./bgm-public";
import { isLegacyPadStartHexBugHash } from "./bgm-public-ref";
import { BGM_PUBLIC_GC_GRACE_MS, runBgmPublicGc } from "./bgm-public-gc";

const PADSTART_BUG_HASH =
	"9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2bhb822cd15d6c15b0f0hah8";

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
		expect(data[invalid]?.deleted).toBeFalsy();
	});

	it("never deletes unknown-format orphans even after grace and purges stale state", async () => {
		const prefix = publicPrefix(USER);
		const invalid = `${prefix}chunks/${HASH_BAD}.json`;
		const shortHex = `${prefix}chunks/abc.json`;
		const nested = `${prefix}chunks/nested/${HASH_B}.json`;
		const wrongExt = `${prefix}chunks/${HASH_B}.bin`;
		const orphan = `${prefix}chunks/${HASH_B}.json`;
		const indexKey = indexObjectKey(USER, HASH_A);
		const protectedChunk = chunkObjectKey(USER, HASH_A);
		const gcStateKey = `${META_PREFIX}bgm/users/${encodeURIComponent(USER)}/public_gc_state.json`;
		const staleSeen = "2019-01-01T00:00:00Z";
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
			[shortHex]: { body: "{}" },
			[nested]: { body: "{}" },
			[wrongExt]: { body: "{}" },
			[gcStateKey]: {
				body: JSON.stringify({
					candidates: {
						[invalid]: staleSeen,
						[shortHex]: staleSeen,
						[nested]: staleSeen,
						[wrongExt]: staleSeen,
						[orphan]: "not-an-iso-timestamp",
					},
				}),
			},
		});

		const afterGrace =
			Date.parse("2026-01-01T00:00:00Z") + BGM_PUBLIC_GC_GRACE_MS + 1000;
		const result = await runBgmPublicGc(
			bucket,
			USER,
			{ BGM_PUBLIC_GC_DRY_RUN: "0" },
			afterGrace,
		);
		expect(result.ok).toBe(true);
		expect(data[invalid]?.deleted).toBeFalsy();
		expect(data[shortHex]?.deleted).toBeFalsy();
		expect(data[nested]?.deleted).toBeFalsy();
		expect(data[wrongExt]?.deleted).toBeFalsy();
		expect(result.reported.some((r) => r.startsWith("skip_shape:"))).toBe(true);
		expect(result.reported.some((r) => r.startsWith("purge_state:"))).toBe(
			true,
		);

		const stateRaw = data[gcStateKey]?.body;
		expect(stateRaw).toBeTruthy();
		const state = JSON.parse(stateRaw!) as {
			candidates: Record<string, string>;
		};
		expect(state.candidates[invalid]).toBeUndefined();
		expect(state.candidates[shortHex]).toBeUndefined();
		expect(state.candidates[nested]).toBeUndefined();
		expect(state.candidates[wrongExt]).toBeUndefined();
		expect(orphan in state.candidates).toBe(true);
	});

	it("may delete padStart(2,hex) bug hashes after grace but never short hex", async () => {
		expect(isLegacyPadStartHexBugHash(PADSTART_BUG_HASH)).toBe(true);
		const prefix = publicPrefix(USER);
		const bugOrphan = `${prefix}chunks/${PADSTART_BUG_HASH}.json`;
		const shortHex = `${prefix}chunks/abc.json`;
		const indexKey = indexObjectKey(USER, HASH_A);
		const protectedChunk = chunkObjectKey(USER, HASH_A);
		const gcStateKey = `${META_PREFIX}bgm/users/${encodeURIComponent(USER)}/public_gc_state.json`;
		const seen = "2019-01-01T00:00:00Z";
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
			[bugOrphan]: { body: "{}" },
			[shortHex]: { body: "{}" },
			[gcStateKey]: {
				body: JSON.stringify({
					candidates: { [bugOrphan]: seen, [shortHex]: seen },
				}),
			},
		});
		const afterGrace =
			Date.parse("2026-01-01T00:00:00Z") + BGM_PUBLIC_GC_GRACE_MS + 1000;
		const result = await runBgmPublicGc(
			bucket,
			USER,
			{ BGM_PUBLIC_GC_DRY_RUN: "0" },
			afterGrace,
		);
		expect(result.ok).toBe(true);
		expect(data[bugOrphan]?.deleted).toBe(true);
		expect(data[shortHex]?.deleted).toBeFalsy();
	});
});
