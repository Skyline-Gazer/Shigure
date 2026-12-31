import type { CollectionEntry } from "astro:content";
import { describe, expect, it } from "vitest";
import { comparePostsForList } from "./post-order";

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

describe("post-order", () => {
	it("orders by published date descending regardless of updated timestamp", () => {
		const older = post({
			published: new Date("2024-01-01"),
			updated: new Date("2025-01-01"),
			id: "1.md",
		});
		const newer = post({ published: new Date("2024-02-01"), id: "2.md" });
		expect(comparePostsForList(older, newer)).toBeGreaterThan(0);
	});

	it("keeps pinned posts ahead of newer unpinned posts", () => {
		const pinnedOlder = post({
			published: new Date("2023-01-01"),
			pinned: true,
			id: "1.md",
		});
		const newer = post({
			published: new Date("2025-01-01"),
			pinned: false,
			id: "2.md",
		});
		expect(comparePostsForList(pinnedOlder, newer)).toBeLessThan(0);
	});
});
