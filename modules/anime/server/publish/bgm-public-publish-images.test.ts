import { describe, expect, it } from "vitest";
import type { UserSubjectCollection } from "@/types/bangumi";
import { imageIdFromUrl } from "../image-core";
import { bgmImageSourcesKey } from "../r2-store";
import { BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT } from "./bgm-public-layer";
import {
	buildFirstPageVisible,
	buildPublicCategory,
	publishBgmPublicCategory,
} from "./bgm-public";

const LAIN_MEDIUM = "https://lain.bgm.tv/pic/cover/m/aa/b3/447349_27teE.jpg";

function itemWithLainUrl(id: number): UserSubjectCollection {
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
				medium: LAIN_MEDIUM,
				common: LAIN_MEDIUM,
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

function mockPublishBucket(): {
	bucket: R2Bucket;
	keys: Set<string>;
	jsonByKey: Map<string, unknown>;
} {
	const keys = new Set<string>();
	const jsonByKey = new Map<string, unknown>();
	const bucket = {
		head: async (key: string) => (keys.has(key) ? {} : null),
		get: async (key: string) => {
			const raw = jsonByKey.get(key);
			if (raw === undefined) return null;
			return { text: async () => JSON.stringify(raw) };
		},
		put: async (key: string, value: string | ArrayBuffer) => {
			keys.add(key);
			if (typeof value === "string") {
				jsonByKey.set(key, JSON.parse(value));
			}
		},
	} as unknown as R2Bucket;
	return { bucket, keys, jsonByKey };
}

function findStoredImageMedium(
	jsonByKey: Map<string, unknown>,
	subjectId: number,
): string | undefined {
	for (const value of jsonByKey.values()) {
		const chunk = value as {
			cards?: Record<string, { subject?: { images: { medium: string } } }>;
		};
		if (chunk.cards && !Array.isArray(chunk.cards)) {
			const m = chunk.cards[String(subjectId)]?.subject?.images.medium;
			if (m) return m;
		}
		const fp = value as {
			cards?: { subject?: { images: { medium: string; common: string } } }[];
		};
		if (Array.isArray(fp.cards)) {
			for (const c of fp.cards) {
				if (c.subject?.images.medium) return c.subject.images.medium;
			}
		}
	}
	return undefined;
}

describe("bgm public publish image URLs", () => {
	it("rewrites lain URLs in stored chunks and first page", async () => {
		const items = [itemWithLainUrl(42)];
		const expectedId = await imageIdFromUrl(LAIN_MEDIUM);
		const expected = `/agw/cdn/bgm/${expectedId}`;

		const { chunks } = await buildPublicCategory(items, 2);
		const cardRaw = [...chunks.values()][0]!.cards["42"]!;
		expect(cardRaw.subject!.images.medium).toBe(LAIN_MEDIUM);

		const { bucket, jsonByKey } = mockPublishBucket();
		await publishBgmPublicCategory(bucket, "u-test", 2, items);

		expect(findStoredImageMedium(jsonByKey, 42)).toBe(expected);
		const fpMedium = [...jsonByKey.values()]
			.map(
				(v) => v as { cards?: { subject?: { images: { common: string } } }[] },
			)
			.find((v) => Array.isArray(v.cards))?.cards?.[0]?.subject?.images.common;
		expect(fpMedium).toBe(expected);
	});

	it("rewrite is idempotent for already-gateway URLs", async () => {
		const id = await imageIdFromUrl(LAIN_MEDIUM);
		const gateway = `/agw/cdn/bgm/${id}`;
		const items: UserSubjectCollection[] = [
			{
				...itemWithLainUrl(1),
				subject: {
					...itemWithLainUrl(1).subject!,
					images: {
						medium: gateway,
						common: gateway,
						small: "",
						large: "",
						grid: "",
					},
				},
			},
		];
		const { bucket, jsonByKey } = mockPublishBucket();
		const first = await publishBgmPublicCategory(bucket, "u", 2, items);
		const second = await publishBgmPublicCategory(bucket, "u", 2, items);
		expect(first.wroteManifest).toBe(true);
		expect(second.wroteManifest).toBe(false);
		for (const value of jsonByKey.values()) {
			const s = JSON.stringify(value);
			if (s.includes(gateway)) {
				expect(s).not.toContain("lain.bgm.tv");
			}
		}
	});

	it("first page and chunk cards share the same rewritten medium URL", async () => {
		const items = Array.from({ length: 3 }, (_, i) => itemWithLainUrl(100 + i));
		const expectedId = await imageIdFromUrl(LAIN_MEDIUM);
		const expected = `/agw/cdn/bgm/${expectedId}`;

		const { bucket, jsonByKey } = mockPublishBucket();
		await publishBgmPublicCategory(bucket, "u", 2, items);

		let chunkMedium: string | undefined;
		let firstMedium: string | undefined;
		for (const value of jsonByKey.values()) {
			const chunk = value as {
				cards?: Record<string, { subject?: { images: { medium: string } } }>;
			};
			if (chunk.cards && !Array.isArray(chunk.cards)) {
				const c = Object.values(chunk.cards)[0];
				chunkMedium = c?.subject?.images.medium;
			}
			const fp = value as {
				cards?: { subject?: { images: { medium: string } } }[];
			};
			if (Array.isArray(fp.cards) && fp.cards.length > 0) {
				firstMedium = fp.cards[0]?.subject?.images.medium;
			}
		}
		expect(chunkMedium).toBe(expected);
		expect(firstMedium).toBe(expected);
	});

	it("integration preview publish does not write shared image_sources map", async () => {
		const items = [itemWithLainUrl(7)];
		const { bucket, keys } = mockPublishBucket();
		await publishBgmPublicCategory(bucket, "u-prev", 2, items, {
			layerRoot: BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT,
		});
		expect(keys.has(bgmImageSourcesKey())).toBe(false);
	});

	it("buildFirstPageVisible follows rewritten items when passed pre-rewritten", async () => {
		const { rewriteLazyCdnUrls } = await import("../images");
		const rewritten = await rewriteLazyCdnUrls([itemWithLainUrl(9)], "bgm");
		const fp = await buildFirstPageVisible(rewritten, 2);
		const id = await imageIdFromUrl(LAIN_MEDIUM);
		expect(fp?.body.cards[0]?.subject?.images.medium).toBe(
			`/agw/cdn/bgm/${id}`,
		);
	});
});
