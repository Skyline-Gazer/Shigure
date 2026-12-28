import type { UserSubjectCollection } from "@/types/bangumi";
import { describe, expect, it } from "vitest";
import { buildPublicCategory, BGM_CHUNK_SLOTS } from "./bgm-public";
import { sha256Hex, stableStringify } from "./hash";

function sampleItem(id: number): UserSubjectCollection {
	return {
		subject_id: id,
		subject_type: 2,
		type: 2,
		rate: 8,
		tags: [],
		ep_status: 0,
		vol_status: 0,
		updated_at: "2026-01-01T00:00:00+08:00",
		private: false,
		subject: {
			id,
			type: 2,
			name: `n${id}`,
			name_cn: `c${id}`,
			short_summary: "",
			date: "2020-01-01",
			images: {
				medium: `/agw/cdn/bgm/${id}`,
				small: "",
				large: "",
				common: "",
				grid: "",
			},
			volumes: 0,
			eps: 12,
			collection_total: 1,
			score: 7,
			rank: 0,
			tags: [],
			nsfw: false,
		},
	};
}

describe("buildPublicCategory", () => {
	it("reuses chunk hashes when only order changes at head", async () => {
		const base = Array.from({ length: 12 }, (_, i) => sampleItem(100 + i));
		const a = await buildPublicCategory(base, 2);
		const withHead = [sampleItem(999), ...base];
		const b = await buildPublicCategory(withHead, 2);

		const aHashes = new Set(a.chunks.keys());
		let overlap = 0;
		for (const h of b.chunks.keys()) {
			if (aHashes.has(h)) overlap += 1;
		}
		expect(overlap).toBeGreaterThan(0);
		expect(a.chunks.size).toBeLessThanOrEqual(BGM_CHUNK_SLOTS);
	});

	it("stableStringify is deterministic", async () => {
		const a = await sha256Hex(stableStringify({ b: 1, a: 2 }));
		const b = await sha256Hex(stableStringify({ a: 2, b: 1 }));
		expect(a).toBe(b);
	});
});