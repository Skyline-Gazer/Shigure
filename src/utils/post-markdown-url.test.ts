import { describe, expect, it } from "vitest";
import {
	isPostMarkdownMirrorPath,
	postMarkdownUrlPath,
} from "@/utils/post-markdown-url";

describe("post-markdown-url", () => {
	it("builds default locale mirror path", () => {
		expect(postMarkdownUrlPath("cloudflare")).toMatch(
			/\/posts\/cloudflare\.md$/,
		);
	});

	it("builds localized mirror path", () => {
		expect(postMarkdownUrlPath("cloudflare", "en")).toMatch(
			/\/en\/posts\/cloudflare\.md$/,
		);
	});

	it("detects markdown mirror URLs for sitemap", () => {
		expect(isPostMarkdownMirrorPath("/posts/foo.md")).toBe(true);
		expect(isPostMarkdownMirrorPath("/en/posts/foo/bar.md")).toBe(true);
		expect(isPostMarkdownMirrorPath("/posts/foo/")).toBe(false);
	});
});
