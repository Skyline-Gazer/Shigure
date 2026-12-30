import { describe, expect, it } from "vitest";
import { getCanonicalUrl } from "./url-utils";

describe("getCanonicalUrl", () => {
	it("strips query parameters on home, pagination, archive, and search paths", () => {
		const cases = [
			"https://example.com/?ref=x",
			"https://example.com/2/?ref=x",
			"https://example.com/en/archive/?tag=demo",
			"https://example.com/ja/search/?q=test",
		];
		for (const href of cases) {
			const url = new URL(href);
			expect(getCanonicalUrl(url)).toBe(
				new URL(url.pathname, url.origin).toString(),
			);
		}
	});

	it("preserves query strings on content and non-UI routes", () => {
		const post = new URL("https://example.com/posts/demo/?utm=1");
		expect(getCanonicalUrl(post)).toBe(post.toString());
		const about = new URL("https://example.com/about/?x=1");
		expect(getCanonicalUrl(about)).toBe(about.toString());
	});

	it("strips query strings on taxonomy term pages", () => {
		const tag = new URL("https://example.com/tags/demo/?ref=x");
		expect(getCanonicalUrl(tag)).toBe("https://example.com/tags/demo/");
		const paged = new URL("https://example.com/categories/net/2/?utm=1");
		expect(getCanonicalUrl(paged)).toBe(
			"https://example.com/categories/net/2/",
		);
	});
});
