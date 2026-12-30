import { describe, expect, it } from "vitest";
import type { UserSubjectCollection } from "@/types/bangumi";
import {
	publishBgmPublicCategory,
	type BgmPublicManifest,
	manifestKey,
	manifestPrevKey,
} from "./bgm-public";
import { BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT } from "./bgm-public-layer";
import {
	countNewContentObjects,
	measureContentWrites,
	planBgmPublicCategory,
	simulateBgmPublicLayerPublish,
} from "./bgm-public-plan";

const LAIN = "https://lain.bgm.tv/pic/cover/m/aa/b3/447349_27teE.jpg";

function item(id: number): UserSubjectCollection {
	return {
		subject_id: id,
		subject_type: 2,
		type: 2,
		rate: 0,
		tags: [],
		ep_status: 0,
		vol_status: 0,
		updated_at: "2026-01-01T00:00:00+08:00",
		private: false,
		subject: {
			id,
			type: 2,
			name: "t",
			name_cn: "t",
			short_summary: "",
			date: "2020-01-01",
			images: {
				medium: LAIN,
				common: LAIN,
				small: "",
				large: "",
				grid: "",
			},
			volumes: 0,
			eps: 1,
			collection_total: 1,
			score: 0,
			rank: 0,
			tags: [],
			nsfw: false,
		},
	};
}

function mockBucket(): {
	bucket: R2Bucket;
	keys: Set<string>;
} {
	const keys = new Set<string>();
	const bucket = {
		head: async (key: string) => (keys.has(key) ? {} : null),
		get: async () => null,
		put: async (key: string) => {
			keys.add(key);
		},
	} as unknown as R2Bucket;
	return { bucket, keys };
}

describe("bgm public publish plan", () => {
	it("category ref includes non-zero stats and visibleStats", async () => {
		const plan = await planBgmPublicCategory(
			"u",
			2,
			[item(1), { ...item(2), type: 3 }],
			"public/bgm",
			undefined,
		);
		expect(plan?.categoryRef.stats["2"]).toBe(1);
		expect(plan?.categoryRef.stats["3"]).toBe(1);
		expect(plan?.categoryRef.visibleStats?.["2"]).toBe(1);
		expect(plan?.categoryRef.visibleStats?.["3"]).toBe(1);
		expect(plan?.categoryRef.visible).toBe(2);
	});

	it("second simulation pass has zero new content objects", async () => {
		const items = Array.from({ length: 5 }, (_, i) => item(10 + i));
		const existing = new Set<string>();
		const layer = BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT;
		const pass1 = await simulateBgmPublicLayerPublish(
			"u-plan",
			[2],
			async () => items,
			layer,
			null,
			existing,
		);
		const pass1New = countNewContentObjects(pass1.content);
		expect(pass1New).toBeGreaterThan(0);
		const afterPass1 = new Set([
			...existing,
			...pass1.content.newChunkKeys,
			...(pass1.content.newIndexKey ? [pass1.content.newIndexKey] : []),
			...(pass1.content.newFirstPageKey ? [pass1.content.newFirstPageKey] : []),
		]);
		const pass2 = await simulateBgmPublicLayerPublish(
			"u-plan",
			[2],
			async () => items,
			layer,
			{
				schemaVersion: 1,
				userId: "u-plan",
				updatedAt: "",
				categories: pass1.categories,
				revision: pass1.manifest.revision,
			},
			afterPass1,
		);
		expect(countNewContentObjects(pass2.content)).toBe(0);
		expect(pass2.manifest.unchanged).toBe(true);
	});

	it("planner chunk keys match publisher put keys on isolated fixture", async () => {
		const items = [item(99)];
		const layer = BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT;
		const { bucket, keys } = mockBucket();
		const plan = await planBgmPublicCategory(
			"u-fix",
			2,
			items,
			layer,
			undefined,
		);
		expect(plan).toBeTruthy();
		const predicted = measureContentWrites("u-fix", layer, plan!, keys);
		const predictedSet = new Set([
			...predicted.newChunkKeys,
			...(predicted.newIndexKey ? [predicted.newIndexKey] : []),
			...(predicted.newFirstPageKey ? [predicted.newFirstPageKey] : []),
		]);
		await publishBgmPublicCategory(bucket, "u-fix", 2, items, {
			layerRoot: layer,
		});
		const publishContentKeys = [...keys].filter(
			(k) =>
				k.includes("/chunks/") ||
				k.includes("/indexes/") ||
				k.includes("/firstpages/"),
		);
		expect(new Set(publishContentKeys)).toEqual(predictedSet);
	});

	it("single-item change only adds necessary chunk keys", async () => {
		const base = Array.from({ length: 4 }, (_, i) => item(200 + i));
		const layer = BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT;
		const existing = new Set<string>();
		const first = await simulateBgmPublicLayerPublish(
			"u-delta",
			[2],
			async () => base,
			layer,
			null,
			existing,
		);
		for (const k of [
			...first.content.newChunkKeys,
			...(first.content.newIndexKey ? [first.content.newIndexKey] : []),
			...(first.content.newFirstPageKey ? [first.content.newFirstPageKey] : []),
		]) {
			existing.add(k);
		}
		const changed = base.map((row, i) =>
			i === 0
				? {
						...row,
						subject: {
							...row.subject!,
							name_cn: "changed-title-only",
						},
					}
				: row,
		);
		const second = await simulateBgmPublicLayerPublish(
			"u-delta",
			[2],
			async () => changed,
			layer,
			{
				schemaVersion: 1,
				userId: "u-delta",
				updatedAt: "",
				categories: first.categories,
				revision: first.manifest.revision,
			},
			existing,
		);
		expect(second.content.newChunkKeys.length).toBeLessThanOrEqual(
			first.content.newChunkKeys.length,
		);
		expect(second.content.reusedChunkKeys.length).toBeGreaterThan(0);
	});

	it("manifest prev planned when manifest would change", async () => {
		const items = [item(1)];
		const layer = BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT;
		const prev: BgmPublicManifest = {
			schemaVersion: 1,
			userId: "u-mp",
			updatedAt: "2020-01-01T00:00:00Z",
			categories: {},
			revision: "old",
		};
		const sim = await simulateBgmPublicLayerPublish(
			"u-mp",
			[2],
			async () => items,
			layer,
			prev,
			new Set(),
		);
		expect(sim.manifest.wouldWriteManifest).toBe(true);
		expect(sim.manifest.wouldWriteManifestPrev).toBe(true);
		expect(sim.manifest.manifestPrevKey).toBe(manifestPrevKey("u-mp", layer));
		expect(sim.manifest.manifestKey).toBe(manifestKey("u-mp", layer));
	});
});