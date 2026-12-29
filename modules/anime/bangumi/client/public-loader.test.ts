import { describe, expect, it } from "vitest";
import {
	statusFilterCountsFromManifest,
	type BgmPublicManifest,
} from "./public-loader";

const baseManifest: BgmPublicManifest = {
	revision: "rev",
	categories: {
		anime: {
			indexHash: "idx",
			total: 600,
			visible: 553,
			firstPageHash: "fp",
			stats: { "1": 200, "2": 263, "3": 56, "4": 21, "5": 50 },
			visibleStats: { "1": 163, "2": 263, "3": 56, "4": 21, "5": 50 },
		},
	},
};

describe("statusFilterCountsFromManifest", () => {
	it("uses visibleStats when nsfw hide", () => {
		const c = statusFilterCountsFromManifest(baseManifest, "anime", "hide");
		expect(c).toMatchObject({
			all: 553,
			wish: 163,
			collect: 263,
			doing: 56,
			on_hold: 21,
			dropped: 50,
			statusBreakdownTrusted: true,
		});
	});

	it("uses stats and total when nsfw off", () => {
		const c = statusFilterCountsFromManifest(baseManifest, "anime", "off");
		expect(c?.all).toBe(600);
		expect(c?.collect).toBe(263);
	});

	it("falls back to visible-only all when hide and no visibleStats", () => {
		const m: BgmPublicManifest = {
			revision: "r",
			categories: {
				anime: {
					indexHash: "i",
					total: 600,
					visible: 553,
					stats: { "1": 1, "2": 2, "3": 3, "4": 4, "5": 5 },
				},
			},
		};
		const c = statusFilterCountsFromManifest(m, "anime", "hide");
		expect(c?.all).toBe(553);
		expect(c?.statusBreakdownTrusted).toBe(false);
	});
});