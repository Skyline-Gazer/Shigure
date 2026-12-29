import type { CollectionEntry } from "astro:content";
import { describe, expect, it, vi } from "vitest";
import { commentProviderExternalUrls } from "@/utils/comment-provider-urls";
import { commentThreadPath } from "@/utils/comment-thread-id";

vi.mock("@/utils/root-yaml", () => ({
	loadRootYaml: (file: string) => {
		if (file.includes("comment-thread-legacy")) {
			return {
				groups: {
					"firefly": "/posts/firefly/",
					"export-rich": "/posts/rich-legacy/",
				},
			};
		}
		if (file.includes("article-stable-ids")) {
			return {
				groups: {
					"group-a": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
					"group-b": "bbbbbbbb-cccc-dddd-eeee-ffffffffffff",
				},
			};
		}
		return { groups: {} };
	},
}));

function post(
	id: string,
	translationKey?: string,
): CollectionEntry<"posts"> {
	return {
		id,
		collection: "posts",
		data: { translationKey },
	} as CollectionEntry<"posts">;
}

describe("comment integration (isolated)", () => {
	it("legacy path wins over stable UUID for known groups", () => {
		expect(commentThreadPath(post("firefly/index.md", "firefly"))).toBe(
			"/posts/firefly/",
		);
		expect(commentThreadPath(post("firefly/index.en.md", "firefly"))).toBe(
			"/posts/firefly/",
		);
	});

	it("isolates different translation groups", () => {
		const a = commentThreadPath(post("a.md", "group-a"));
		const b = commentThreadPath(post("b.md", "group-b"));
		expect(a).not.toBe(b);
		expect(a).toBe("/posts/_thread/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
	});

	it("guestbook uses slug path for spec collection", () => {
		const spec = {
			id: "guestbook.md",
			collection: "spec",
			data: {},
		} as CollectionEntry<"spec">;
		expect(commentThreadPath(spec)).toBe("/guestbook");
	});

	it("comments off yields zero provider URLs (all five providers silent)", () => {
		expect(commentProviderExternalUrls({ type: "none" })).toEqual([]);
	});
});