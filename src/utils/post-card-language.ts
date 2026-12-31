import type { SiteConfig } from "@/types/siteConfig";
import { groupTranslations } from "@/utils/article-translations";
import { getPostPermalinkSlug } from "@/utils/content-permalink";
import {
	contentLocalesMatch,
	effectiveUiLocale,
	getPostContentLocale,
} from "@/utils/post-translation-identity";
import { getPostUrlBySlug } from "@/utils/url-utils";

export type PostCardLanguageEntry = {
	id: string;
	data: {
		lang?: string;
		translationKey?: string;
		draft?: boolean;
		slug?: string;
	};
};

export type PostCardLanguageTranslation = {
	id: string;
	locale: string;
	slug: string;
};

export type PostCardLanguageIndex = {
	translationsById: Map<string, PostCardLanguageTranslation[]>;
};

export type PostCardLanguageMenuItem = {
	locale: string;
	href: string;
};

export type PostCardLanguage =
	| { kind: "hidden" }
	| { kind: "plain"; locale: string }
	| {
			kind: "menu";
			current: string;
			items: PostCardLanguageMenuItem[];
	  };

type ResolvePostCardLanguageParams = {
	current: PostCardLanguageEntry;
	index: PostCardLanguageIndex;
	uiLocale: string;
	defaultLang: SiteConfig["lang"];
	currentHref: string;
};

function toHrefLang(locale: string): string {
	return new Intl.Locale(locale.replaceAll("_", "-")).baseName;
}

/** Builds a UI-independent translation index once for a page render. */
export function buildPostCardLanguageIndex(
	posts: PostCardLanguageEntry[],
	defaultLang: SiteConfig["lang"],
): PostCardLanguageIndex {
	const published = posts.filter((post) => post.data.draft !== true);
	const byId = new Map(published.map((post) => [post.id, post]));
	const groups = groupTranslations(published, defaultLang);
	const translationsById = new Map<string, PostCardLanguageTranslation[]>();

	for (const [id, links] of groups) {
		const translations: PostCardLanguageTranslation[] = [];
		for (const link of links) {
			const post = byId.get(link.id);
			if (!post) continue;
			const slug = getPostPermalinkSlug(post.id, post.data.slug);
			if (!slug.trim()) continue;
			translations.push({ id: link.id, locale: link.locale, slug });
		}
		if (translations.length >= 2) translationsById.set(id, translations);
	}

	return { translationsById };
}

/** Resolves card language display from the prebuilt index without scanning posts. */
export function resolvePostCardLanguage({
	current,
	index,
	uiLocale,
	defaultLang,
	currentHref,
}: ResolvePostCardLanguageParams): PostCardLanguage {
	const currentLocale = getPostContentLocale(
		current.id,
		current.data.lang,
		defaultLang,
	);
	const ui = effectiveUiLocale(uiLocale, defaultLang);
	const translations = index.translationsById.get(current.id) ?? [];
	const seenHrefs = new Set<string>();
	const currentHrefValue = currentHref.trim().length > 0 ? currentHref : "";
	if (currentHrefValue) seenHrefs.add(currentHrefValue);

	const items: Array<{ id: string; locale: string; href: string }> = [];
	for (const { id, locale, slug } of translations) {
		const href = id === current.id ? currentHrefValue : getPostUrlBySlug(slug);
		if (!href.trim()) continue;
		if (id !== current.id) {
			if (seenHrefs.has(href)) continue;
			seenHrefs.add(href);
		}
		items.push({ id, locale, href });
	}

	if (items.length < 2) {
		return contentLocalesMatch(currentLocale, ui)
			? { kind: "hidden" }
			: { kind: "plain", locale: toHrefLang(currentLocale) };
	}

	const currentItem = items.find(({ id }) => id === current.id);
	return {
		kind: "menu",
		current: currentItem?.locale ?? toHrefLang(currentLocale),
		items: items.map(({ locale, href }) => ({ locale, href })),
	};
}
