import { describe, expect, it } from "vitest";
import type { UserSubjectCollection } from "@/types/bangumi";
import {
	filterBangumiNsfw,
	isBangumiNsfw,
	isMalNsfw,
} from "./nsfw-utils";

function bgmItem(nsfw: boolean | null | undefined): UserSubjectCollection {
	return {
		subject_id: 1,
		subject_type: 2,
		rate: 0,
		type: 2,
		tags: [],
		ep_status: 0,
		vol_status: 0,
		updated_at: "",
		private: false,
		subject: {
			id: 1,
			type: 2,
			name: "x",
			name_cn: "",
			short_summary: "",
			images: {
				large: "",
				common: "",
				medium: "",
				small: "",
				grid: "",
			},
			volumes: 0,
			eps: 0,
			collection_total: 0,
			score: 0,
			rank: 0,
			tags: [],
			nsfw,
		},
	};
}

describe("isBangumiNsfw", () => {
	it("is true only for official nsfw true", () => {
		expect(isBangumiNsfw(bgmItem(true))).toBe(true);
		expect(isBangumiNsfw(bgmItem(false))).toBe(false);
		expect(isBangumiNsfw(bgmItem(null))).toBe(false);
		expect(isBangumiNsfw(bgmItem(undefined))).toBe(false);
	});
});

describe("filterBangumiNsfw", () => {
	it("hide mode keeps only nsfw false", () => {
		const items = [bgmItem(true), bgmItem(false), bgmItem(null)];
		expect(filterBangumiNsfw(items, "hide")).toHaveLength(1);
		expect(filterBangumiNsfw(items, "hide")[0]?.subject?.nsfw).toBe(false);
	});

	it("off and blur do not filter list", () => {
		const items = [bgmItem(true), bgmItem(null)];
		expect(filterBangumiNsfw(items, "off")).toHaveLength(2);
		expect(filterBangumiNsfw(items, "blur")).toHaveLength(2);
	});
});

describe("isMalNsfw", () => {
	it("matches genre keywords", () => {
		expect(
			isMalNsfw({
				node: {
					id: 1,
					title: "t",
					main_picture: { medium: "", large: "" },
					genres: [{ id: 1, name: "Hentai" }],
				},
			}),
		).toBe(true);
	});
});