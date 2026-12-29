import type { CollectionEntry } from "astro:content";
import { describe, expect, it } from "vitest";
import { resolveAttachmentAbsolutePath } from "./post-attachment-delivery";

function post(id: string): CollectionEntry<"posts"> {
	return {
		id,
		collection: "posts",
		data: { slug: undefined },
	} as CollectionEntry<"posts">;
}

describe("post-attachment-delivery", () => {
	it("rejects path traversal outside bundle", () => {
		const root = "/tmp/content";
		const abs = resolveAttachmentAbsolutePath(
			post("bundle/index.md"),
			{ name: "x", path: "../../../etc/passwd" },
			root,
		);
		expect(abs).toBeNull();
	});
});