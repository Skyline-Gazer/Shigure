import type { CollectionEntry } from "astro:content";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/root-yaml", () => ({
	loadRootYaml: (file: string) => {
		if (file.includes("article-stable-ids")) {
			return { groups: { "hello.en": "uuid-stable-1" } };
		}
		if (file.includes("rss-guid-legacy")) {
			return { groups: { "legacy-group": "https://example.com/posts/old/" } };
		}
		return null;
	},
}));

import {
	resolveRssGuidForPost,
	translationGroupKeyForPost,
} from "@/utils/article-stable-id";

function mockPost(
	overrides: Partial<CollectionEntry<"posts">["data"]> & { id?: string } = {},
): CollectionEntry<"posts"> {
	return {
		id: overrides.id ?? "hello.en.md",
		collection: "posts",
		data: {
			title: "t",
			published: new Date("2020-01-01"),
			draft: false,
			description: "",
			image: "",
			tags: [],
			category: "",
			lang: "",
			pinned: false,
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
			...overrides,
		},
	} as CollectionEntry<"posts">;
}

describe("article-stable-id", () => {
	it("uses explicit rssGuid when set", () => {
		const post = mockPost({ rssGuid: "explicit-guid" });
		expect(resolveRssGuidForPost(post, "https://example.com")).toBe(
			"explicit-guid",
		);
	});

	it("prefers legacy permalink guid over stable uuid", () => {
		const post = mockPost({ id: "other.md", translationKey: "legacy-group" });
		expect(resolveRssGuidForPost(post, "https://example.com")).toBe(
			"https://example.com/posts/old/",
		);
	});

	it("uses stable store uuid when no legacy row exists", () => {
		const post = mockPost({ id: "hello.en.md", translationKey: "hello.en" });
		expect(translationGroupKeyForPost(post)).toBe("hello.en");
		expect(resolveRssGuidForPost(post, "https://example.com")).toBe(
			"uuid-stable-1",
		);
	});

	it("keeps translation group when file path or slug changes", () => {
		const renamed = mockPost({
			id: "renamed-dir/index.md",
			translationKey: "hello.en",
			slug: "new-public-slug",
		});
		expect(translationGroupKeyForPost(renamed)).toBe("hello.en");
		expect(resolveRssGuidForPost(renamed, "https://example.com")).toBe(
			"uuid-stable-1",
		);
	});
});
