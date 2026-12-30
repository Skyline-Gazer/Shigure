import type { CollectionEntry } from "astro:content";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/root-yaml", () => ({
	loadRootYaml: (file: string) => {
		if (file.includes("comment-thread-legacy")) {
			return { groups: { hello: "/posts/hello-legacy" } };
		}
		return { groups: { hello: "11111111-2222-4333-8444-555555555555" } };
	},
}));

import { commentThreadPath } from "@/utils/comment-thread-id";

function mockPost(): CollectionEntry<"posts"> {
	return {
		id: "hello.en.md",
		collection: "posts",
		data: { translationKey: "hello" },
	} as CollectionEntry<"posts">;
}

describe("comment-thread-id", () => {
	it("prefers legacy comment path for historical threads", () => {
		expect(commentThreadPath(mockPost())).toBe("/posts/hello-legacy");
	});

	it("shares comment path across translations in the same group", () => {
		const en = mockPost();
		const zh = {
			...mockPost(),
			id: "hello.zh-CN.md",
		} as CollectionEntry<"posts">;
		expect(commentThreadPath(en)).toBe(commentThreadPath(zh));
	});

	it("falls back to encoded thread slug without legacy or stable row", () => {
		const bare = {
			id: "solo.md",
			collection: "posts",
			data: { translationKey: "solo/weird" },
		} as CollectionEntry<"posts">;
		expect(commentThreadPath(bare)).toBe("/posts/_thread/solo%2Fweird");
	});
});
