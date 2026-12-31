import { describe, expect, it } from "vitest";
import {
	type ArticleLanguageVersion,
	resolveArticleLanguageNotice,
} from "./article-language-notice";

describe("resolveArticleLanguageNotice", () => {
	const zhOriginal: ArticleLanguageVersion = {
		locale: "zh-CN",
		href: "/posts/guide/",
		isCurrent: true,
		isOriginal: true,
	};
	const enTranslation: ArticleLanguageVersion = {
		locale: "en",
		href: "/posts/guide-en/",
		isCurrent: false,
		isOriginal: false,
	};
	const jaTranslation: ArticleLanguageVersion = {
		locale: "ja",
		href: "/posts/guide-ja/",
		isCurrent: false,
		isOriginal: false,
	};

	it("hides notice when reading original matching UI and no other translations exist", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "zh-cn",
			defaultLang: "zh_CN",
			currentLocale: "zh-CN",
			originalLocale: "zh-CN",
			isTranslation: false,
			versions: [zhOriginal],
		});
		expect(state).toEqual({ kind: "hidden" });
	});

	it("offers translation switcher when reading original matching UI and translations exist", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "zh-cn",
			defaultLang: "zh_CN",
			currentLocale: "zh-CN",
			originalLocale: "zh-CN",
			isTranslation: false,
			versions: [zhOriginal, enTranslation, jaTranslation],
		});
		expect(state.kind).toBe("original_with_translations");
		if (state.kind === "original_with_translations") {
			expect(state.otherVersions.map((v) => v.locale)).toEqual(["en", "ja"]);
		}
	});

	it("indicates actual article language when UI differs and no matching translation exists", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "ja",
			defaultLang: "zh_CN",
			currentLocale: "zh-CN",
			originalLocale: "zh-CN",
			isTranslation: false,
			versions: [zhOriginal, enTranslation],
		});
		expect(state.kind).toBe("mismatch_no_translation");
		if (state.kind === "mismatch_no_translation") {
			expect(state.originalLocale).toBe("zh-CN");
			expect(state.otherVersions.map((v) => v.locale)).toEqual(["en"]);
		}
	});

	it("offers target translation CTA when UI differs and matching translation exists", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "en",
			defaultLang: "zh_CN",
			currentLocale: "zh-CN",
			originalLocale: "zh-CN",
			isTranslation: false,
			versions: [zhOriginal, enTranslation, jaTranslation],
		});
		expect(state.kind).toBe("mismatch_with_translation");
		if (state.kind === "mismatch_with_translation") {
			expect(state.uiMatchVersion.locale).toBe("en");
			expect(state.otherVersions.map((v) => v.locale)).toEqual(["ja"]);
		}
	});

	it("distinguishes current reading language from original when reading a translation", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "en",
			defaultLang: "zh_CN",
			currentLocale: "en",
			originalLocale: "zh-CN",
			isTranslation: true,
			versions: [
				{ ...zhOriginal, isCurrent: false },
				{ ...enTranslation, isCurrent: true },
				jaTranslation,
			],
		});
		expect(state.kind).toBe("reading_translation");
		if (state.kind === "reading_translation") {
			expect(state.currentLocale).toBe("en");
			expect(state.originalLocale).toBe("zh-CN");
			expect(state.originalVersion?.locale).toBe("zh-CN");
			expect(state.uiMatchVersion).toBeNull();
			expect(state.otherVersions.map((v) => v.locale)).toEqual(["ja"]);
		}
	});

	it("surfaces UI-matching translation alongside original when reading a third-language translation", () => {
		const state = resolveArticleLanguageNotice({
			uiLocale: "ja",
			defaultLang: "zh_CN",
			currentLocale: "en",
			originalLocale: "zh-CN",
			isTranslation: true,
			versions: [
				{ ...zhOriginal, isCurrent: false },
				{ ...enTranslation, isCurrent: true },
				jaTranslation,
			],
		});
		expect(state.kind).toBe("reading_translation");
		if (state.kind === "reading_translation") {
			expect(state.originalVersion?.locale).toBe("zh-CN");
			expect(state.uiMatchVersion?.locale).toBe("ja");
			expect(state.otherVersions).toEqual([]);
		}
	});
});
