import { describe, expect, it } from "vitest";
import {
	type BgmPublicManifest,
	chunkObjectKey,
	firstPageObjectKey,
	indexObjectKey,
	manifestKey,
	manifestPrevKey,
	publicPrefix,
} from "./bgm-public";
import {
	classifyPublicObjectForGc,
	collectProtectedPublicKeys,
	hashFromPublicObjectPath,
	isLegacyUnpaddedContentHash,
	isValidPublicContentHash,
} from "./bgm-public-ref";

const USER = "821993";
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

function mockBucket(store: Record<string, string>): R2Bucket {
	return {
		get: async (key: string) => {
			const text = store[key];
			if (text === undefined) return null;
			return { text: async () => text } as R2ObjectBody;
		},
	} as R2Bucket;
}

describe("bgm-public-ref", () => {
	it("validates content hashes", () => {
		expect(isValidPublicContentHash(HASH_A)).toBe(true);
		expect(isValidPublicContentHash("not-hex")).toBe(false);
	});

	it("parses object paths", () => {
		const prefix = publicPrefix(USER);
		expect(
			hashFromPublicObjectPath(
				prefix,
				"chunks",
				`${prefix}chunks/${HASH_A}.json`,
			),
		).toBe(HASH_A);
		expect(
			hashFromPublicObjectPath(
				prefix,
				"chunks",
				`${prefix}chunks/invalid.json`,
			),
		).toBeNull();
		const legacy = "a".repeat(62);
		expect(isLegacyUnpaddedContentHash(legacy)).toBe(true);
		expect(
			classifyPublicObjectForGc(
				prefix,
				"chunks",
				`${prefix}chunks/${legacy}.json`,
			).kind,
		).toBe("legacy_unpadded");
		expect(
			classifyPublicObjectForGc(
				prefix,
				"chunks",
				`${prefix}chunks/nested/${HASH_A}.json`,
			).kind,
		).toBe("skip");
	});

	it("collects protected keys from manifests and index entries", async () => {
		const indexKey = indexObjectKey(USER, HASH_A);
		const manifest: BgmPublicManifest = {
			schemaVersion: 1,
			revision: HASH_B,
			userId: USER,
			updatedAt: "2026-01-01T00:00:00Z",
			categories: {
				anime: {
					subjectType: 2,
					indexHash: HASH_A,
					total: 1,
					visible: 1,
					stats: { "1": 0, "2": 1, "3": 0, "4": 0, "5": 0 },
					firstPageHash: HASH_B,
				},
			},
		};
		const store: Record<string, string> = {
			[indexKey]: JSON.stringify({
				schemaVersion: 1,
				subjectType: 2,
				entries: [{ id: 1, o: 0, t: 2, ch: HASH_B }],
			}),
		};
		const { keys, complete } = await collectProtectedPublicKeys(
			mockBucket(store),
			USER,
			[manifest],
		);
		expect(complete).toBe(true);
		expect(keys.has(manifestKey(USER))).toBe(true);
		expect(keys.has(manifestPrevKey(USER))).toBe(true);
		expect(keys.has(indexKey)).toBe(true);
		expect(keys.has(chunkObjectKey(USER, HASH_B))).toBe(true);
		expect(keys.has(firstPageObjectKey(USER, HASH_B))).toBe(true);
	});
});
