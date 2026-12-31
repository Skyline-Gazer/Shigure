import { languageKey } from "@/i18n/ui-locale-core";

export type ArticleLanguageVersion = {
	locale: string;
	href: string;
	isCurrent: boolean;
	isOriginal: boolean;
};

export type ArticleLanguageNoticeInput = {
	uiLocale: string;
	defaultLang: string;
	currentLocale: string;
	originalLocale: string;
	isTranslation: boolean;
	versions: ArticleLanguageVersion[];
};

export type ArticleLanguageNoticeState =
	| { kind: "hidden" }
	| {
			kind: "original_with_translations";
			currentLocale: string;
			originalLocale: string;
			otherVersions: ArticleLanguageVersion[];
	  }
	| {
			kind: "mismatch_no_translation";
			currentLocale: string;
			originalLocale: string;
			otherVersions: ArticleLanguageVersion[];
	  }
	| {
			kind: "mismatch_with_translation";
			currentLocale: string;
			originalLocale: string;
			uiMatchVersion: ArticleLanguageVersion;
			otherVersions: ArticleLanguageVersion[];
	  }
	| {
			kind: "reading_translation";
			currentLocale: string;
			originalLocale: string;
			originalVersion: ArticleLanguageVersion | null;
			uiMatchVersion: ArticleLanguageVersion | null;
			otherVersions: ArticleLanguageVersion[];
	  };

function localesMatch(a: string, b: string): boolean {
	if (!a.trim() || !b.trim()) return false;
	return (
		languageKey(a.replaceAll("_", "-")) === languageKey(b.replaceAll("_", "-"))
	);
}

function resolveEffectiveUi(uiLocale: string, defaultLang: string): string {
	const raw = uiLocale.trim() || defaultLang.trim() || "en";
	return languageKey(raw.replaceAll("_", "-"));
}

/**
 * Resolves the Chrome-style article language & translation notice state.
 * Distinguishes original language, current reading language, and available translations.
 */
export function resolveArticleLanguageNotice(
	input: ArticleLanguageNoticeInput,
): ArticleLanguageNoticeState {
	const ui = resolveEffectiveUi(input.uiLocale, input.defaultLang);
	const currentLocale = input.currentLocale;
	const originalLocale = input.originalLocale || currentLocale;
	const otherVersions = input.versions.filter(
		(version) => !version.isCurrent && Boolean(version.href.trim()),
	);

	if (input.isTranslation) {
		const originalVersion =
			otherVersions.find((version) => version.isOriginal) ?? null;
		const uiMatchVersion =
			!localesMatch(currentLocale, ui) &&
			(!originalVersion || !localesMatch(originalVersion.locale, ui))
				? (otherVersions.find(
						(version) =>
							version !== originalVersion && localesMatch(version.locale, ui),
					) ?? null)
				: null;
		const remaining = otherVersions.filter(
			(version) => version !== originalVersion && version !== uiMatchVersion,
		);
		return {
			kind: "reading_translation",
			currentLocale,
			originalLocale,
			originalVersion,
			uiMatchVersion,
			otherVersions: remaining,
		};
	}

	if (localesMatch(currentLocale, ui)) {
		if (otherVersions.length === 0) {
			return { kind: "hidden" };
		}
		return {
			kind: "original_with_translations",
			currentLocale,
			originalLocale,
			otherVersions,
		};
	}

	const uiMatchVersion =
		otherVersions.find((version) => localesMatch(version.locale, ui)) ?? null;
	if (uiMatchVersion) {
		return {
			kind: "mismatch_with_translation",
			currentLocale,
			originalLocale,
			uiMatchVersion,
			otherVersions: otherVersions.filter(
				(version) => version !== uiMatchVersion,
			),
		};
	}

	return {
		kind: "mismatch_no_translation",
		currentLocale,
		originalLocale,
		otherVersions,
	};
}
