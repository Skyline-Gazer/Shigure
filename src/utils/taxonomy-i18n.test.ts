import { describe, expect, it, vi } from "vitest";

vi.mock("@/config", () => ({
	siteConfig: {
		lang: "zh_CN",
		pagination: { postsPerPage: 2 },
		pages: {},
	},
}));

import {
	buildTaxonomyTermHreflangAlternates,
	resolveTaxonomyTermLanguageNavigation,
	resolveTermPageWithFallback,
} from "./taxonomy-i18n-seo";

describe("taxonomy i18n pagination fallback", () => {
	it("caps requested page to locale max page", () => {
		expect(resolveTermPageWithFallback(2, 1)).toBe(1);
		expect(resolveTermPageWithFallback(1, 3)).toBe(1);
		expect(resolveTermPageWithFallback(3, 3)).toBe(3);
	});

	it("emits hreflang only for locales with pages", () => {
		const alternates = buildTaxonomyTermHreflangAlternates(
			"category",
			"network",
			2,
			{ "zh-cn": 2, en: 1 },
			"https://example.com",
		);
		expect(alternates).toHaveLength(2);
		const en = alternates.find((a) => a.tag === "en");
		expect(en?.href).toBe("https://example.com/en/categories/network/");
	});

	it("falls back pagination when switching UI locale on term pages", () => {
		const nav = resolveTaxonomyTermLanguageNavigation(
			"en",
			"/ja/categories/demo/2/",
			{ en: 1, ja: 2 },
			"",
			"",
			"",
		);
		expect(nav).toEqual({ kind: "assign", href: "/en/categories/demo/" });
	});

	it("sends readers to taxonomy overview when locale has no posts", () => {
		const nav = resolveTaxonomyTermLanguageNavigation(
			"en",
			"/categories/demo/",
			{ "zh-cn": 1 },
			"",
			"",
			"",
		);
		expect(nav).toEqual({ kind: "assign", href: "/en/categories/" });
	});
});
