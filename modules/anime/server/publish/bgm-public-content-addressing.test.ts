import type { UserSubjectCollection } from "@/types/bangumi";
import { describe, expect, it } from "vitest";
import { imageIdFromUrl } from "../image-core";
import { rewriteLazyCdnUrls } from "../images";
import {
	buildFirstPageVisible,
	buildPublicCategory,
	firstPageObjectKey,
} from "./bgm-public";
import { sha256Hex, stableStringify } from "./hash";

const LAIN =
	"https://lain.bgm.tv/pic/cover/m/aa/b3/447349_27teE.jpg";

function lainItem(id: number): UserSubjectCollection {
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

describe("bgm public content addressing", () => {
	it("firstpage URL hash matches stableStringify digest after publish rewrite", async () => {
		const rewritten = await rewriteLazyCdnUrls([lainItem(1)], "bgm");
		const fp = await buildFirstPageVisible(rewritten, 2);
		expect(fp).not.toBeNull();
		const body = fp!.body;
		const hashFromUrl = fp!.hash;
		const hashFromBody = await sha256Hex(stableStringify(body));
		expect(hashFromUrl).toBe(hashFromBody);
		expect(body.cards[0]?.subject?.images.medium).toMatch(/^\/agw\/cdn\/bgm\//);
		expect(JSON.stringify(body)).not.toContain("lain.bgm.tv");

		const key = firstPageObjectKey("u", hashFromUrl);
		expect(key).toContain(`${hashFromUrl}.json`);
	});

	it("chunk cards share rewritten URLs and chunk hash matches body", async () => {
		const items = await rewriteLazyCdnUrls(
			[lainItem(10), lainItem(11)],
			"bgm",
		);
		const { chunks } = await buildPublicCategory(items, 2);
		const id = await imageIdFromUrl(LAIN);
		const expected = `/agw/cdn/bgm/${id}`;
		for (const chunk of chunks.values()) {
			for (const card of Object.values(chunk.cards)) {
				expect(card.subject?.images.medium).toBe(expected);
			}
			const digest = await sha256Hex(stableStringify(chunk));
			expect([...chunks.keys()]).toContain(digest);
		}
	});
});