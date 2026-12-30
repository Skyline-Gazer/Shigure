import { describe, expect, it } from "vitest";
import {
	assertMissingTranslationExportPolicy,
	assertNoCrossLocaleFakeTranslation,
	countExportPostRefs,
	pagefindIndexesMarkdownMirrorPath,
	sitemapIndexesMarkdownMirrors,
} from "./export-acceptance-checks";

describe("export-acceptance-checks", () => {
	it("counts export-post refs without silent cap", () => {
		const body = Array.from({ length: 22 }, (_, i) => `export-post-${i}`).join(
			"\n",
		);
		expect(countExportPostRefs(body)).toBe(22);
	});

	it("detects sitemap .md mirror URLs", () => {
		expect(
			sitemapIndexesMarkdownMirrors("<loc>https://x/posts/foo.md</loc>"),
		).toBe(true);
		expect(
			sitemapIndexesMarkdownMirrors("<loc>https://x/posts/foo/</loc>"),
		).toBe(false);
	});

	it("detects pagefind indexing markdown mirrors", () => {
		expect(
			pagefindIndexesMarkdownMirrorPath('{"url":"/posts/export-post-01.md"}'),
		).toBe(true);
	});

	it("enforces missing-translation llms policy", () => {
		expect(() =>
			assertMissingTranslationExportPolicy({
				defaultLlms: "- [ZH only export group]",
				enLlms: "- [other]",
				zhOnlyTitle: "ZH only export group",
			}),
		).not.toThrow();
		expect(() =>
			assertMissingTranslationExportPolicy({
				defaultLlms: "- [other]",
				enLlms: "- [other]",
				zhOnlyTitle: "ZH only export group",
			}),
		).toThrow(/default llms/);
		expect(() =>
			assertMissingTranslationExportPolicy({
				defaultLlms: "- [ZH only export group]",
				enLlms: "- [ZH only export group]",
				zhOnlyTitle: "ZH only export group",
			}),
		).toThrow(/en llms/);
	});

	it("rejects cross-locale fake translations in EN exports", () => {
		expect(() =>
			assertNoCrossLocaleFakeTranslation({
				enLlms: "- [Export rich features (EN)]",
				enRichMd: "# Rich EN only body\n",
			}),
		).not.toThrow();
		expect(() =>
			assertNoCrossLocaleFakeTranslation({
				enLlms: "- [Export rich features]",
				enRichMd: "# Rich EN only body\n",
			}),
		).toThrow(/en llms/);
	});
});
