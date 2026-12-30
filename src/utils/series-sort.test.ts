import { describe, expect, it, vi } from "vitest";
import Key from "@/i18n/i18nKey";
import { i18n } from "@/i18n/translation";
import * as ui from "@/i18n/ui";
import { getPostPermalinkSlug } from "@/utils/content-permalink";
import type { PostForList } from "@/utils/content-utils";
import { getPostUrlBySlug } from "@/utils/url-utils";
import {
	buildSeriesNavModel,
	seriesNeighbors,
	sortPostsBySeriesOrder,
} from "./series-sort";

function post(
	id: string,
	seriesOrder: number | undefined,
	published: string,
	title: string,
	series = "demo",
): PostForList {
	return {
		id,
		data: {
			title,
			published: new Date(published),
			seriesOrder,
			series,
		} as PostForList["data"],
	};
}

describe("series-sort", () => {
	it("orders by seriesOrder ascending with unset last", () => {
		const posts = [
			post("c", 2, "2024-01-03", "C"),
			post("a", 0, "2024-01-01", "A"),
			post("b", 1, "2024-01-02", "B"),
			post("u", undefined, "2024-01-04", "U"),
		];
		posts.sort(sortPostsBySeriesOrder);
		expect(posts.map((p) => p.id)).toEqual(["a", "b", "c", "u"]);
	});

	it("treats seriesOrder 0 as set", () => {
		const a = post("a", 0, "2024-01-02", "A");
		const b = post("b", undefined, "2024-01-01", "B");
		expect(sortPostsBySeriesOrder(a, b)).toBeLessThan(0);
	});

	it("builds SeriesNav toc position and prev/next neighbors", () => {
		const all = [
			post("p1", 1, "2024-01-01", "Part 1"),
			post("p2", 2, "2024-01-02", "Part 2"),
			post("p3", 3, "2024-01-03", "Part 3"),
			post("other", 1, "2024-01-01", "Other series", "other-series"),
		];
		const model = buildSeriesNavModel(all, all[1]!);
		expect(model?.seriesName).toBe("demo");
		expect(model?.currentIndex).toBe(1);
		expect(model?.posts.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
		const neighbors = seriesNeighbors(model!.posts, model!.currentIndex);
		expect(neighbors.prev?.id).toBe("p1");
		expect(neighbors.next?.id).toBe("p3");
		expect(
			getPostUrlBySlug(
				getPostPermalinkSlug(neighbors.prev!.id, neighbors.prev!.data.slug),
			),
		).toBe("/posts/p1/");
		expect(
			getPostUrlBySlug(
				getPostPermalinkSlug(neighbors.next!.id, neighbors.next!.data.slug),
			),
		).toBe("/posts/p3/");
	});

	it("renders English series UI labels when ui language is en", () => {
		vi.spyOn(ui, "uiLanguage").mockReturnValue("en");
		expect(i18n(Key.seriesPartOf)).toBe("Part of series");
		expect(i18n(Key.seriesPart).replace("{n}", "2")).toBe("Part 2");
		expect(i18n(Key.seriesThisArticle)).toBe("This article");
		vi.restoreAllMocks();
	});
});
