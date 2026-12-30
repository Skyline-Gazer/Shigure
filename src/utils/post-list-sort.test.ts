import type { CollectionEntry } from "astro:content";
import { describe, expect, it } from "vitest";
import { comparePostsForList, postListSortTime } from "./post-list-sort";

function post(
	partial: Partial<CollectionEntry<"posts">["data"]> & { id?: string },
): CollectionEntry<"posts"> {
	return {
		id: partial.id ?? "a.md",
		collection: "posts",
		data: {
			title: partial.title ?? "t",
			published: partial.published ?? new Date("2024-01-01"),
			draft: false,
			description: "",
			image: "",
			tags: [],
			category: "",
			lang: "",
			pinned: partial.pinned ?? false,
			author: "",
			sourceLink: "",
			licenseName: "",
			licenseUrl: "",
			comment: true,
			series: "",
			prevTitle: "",
			prevSlug: "",
			nextTitle: "",
			nextSlug: "",
			aliases: [],
			attachments: [],
			updated: partial.updated,
		},
	} as CollectionEntry<"posts">;
}

describe("post-list-sort", () => {
	it("uses updated ?? published for updated mode", () => {
		const a = post({
			published: new Date("2024-01-01"),
			updated: new Date("2024-06-01"),
		});
		expect(postListSortTime(a, "updated")).toBe(
			new Date("2024-06-01").getTime(),
		);
	});

	it("orders by published desc by default", () => {
		const older = post({ published: new Date("2024-01-01"), id: "1.md" });
		const newer = post({ published: new Date("2024-02-01"), id: "2.md" });
		expect(comparePostsForList(older, newer, "published")).toBeGreaterThan(0);
	});
});
