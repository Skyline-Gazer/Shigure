import { describe, expect, it } from "vitest";
import { resolveLocalizedUiHref } from "./client-i18n-patch";

describe("resolveLocalizedUiHref", () => {
	it("prefixes internal UI routes for non-default locales", () => {
		expect(resolveLocalizedUiHref("/archive/", "ja", "zh_CN")).toBe(
			"/ja/archive/",
		);
		expect(resolveLocalizedUiHref("/", "en", "zh_CN")).toBe("/en/");
		expect(resolveLocalizedUiHref("/friends/", "zh-tw", "zh_CN")).toBe(
			"/zh-tw/friends/",
		);
	});

	it("removes locale prefix when switching back to default locale", () => {
		expect(resolveLocalizedUiHref("/ja/archive/", "zh-cn", "zh_CN")).toBe(
			"/archive/",
		);
		expect(resolveLocalizedUiHref("/en/", "zh_CN", "zh_CN")).toBe("/");
	});

	it("preserves external URLs and hashes", () => {
		expect(
			resolveLocalizedUiHref("https://example.com/foo", "ja", "zh_CN"),
		).toBe("https://example.com/foo");
		expect(resolveLocalizedUiHref("#section", "ja", "zh_CN")).toBe("#section");
	});
});
