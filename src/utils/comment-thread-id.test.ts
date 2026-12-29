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
});