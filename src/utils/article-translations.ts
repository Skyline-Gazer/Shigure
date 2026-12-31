import type { SiteConfig } from "@/types/siteConfig";
import {
	contentLocalesMatch,
	getPostContentLocale,
	getTranslationGroupKey,
	parseFilenameLocale,
	siteLangToContentLocale,
} from "@/utils/post-translation-identity";

type Post = {
	id: string;
	data: {
		lang?: string;
		translationKey?: string;
		draft?: boolean;
		published?: Date;
	};
};

export type ArticleTranslation = {
	id: string;
	locale: string;
	label: string;
	isOriginal: boolean;
};

/**
 * Deterministically picks the original (source) post in a translation group
 * using existing metadata only (no second content identity system):
 * 1. Post without a filename locale suffix (e.g. `hello.md` over `hello.en.md`)
 * 2. Post matching the site's default content language
 * 3. Earliest published post (or first by id)
 */
export function resolveOriginalPostId(
	entries: Array<{ id: string; locale: string; published?: Date }>,
	defaultLang: SiteConfig["lang"],
): string {
	if (entries.length === 0) return "";
	if (entries.length === 1) return entries[0].id;

	const unsuffixed = entries.filter(
		(entry) => parseFilenameLocale(entry.id).fileLocale === null,
	);
	if (unsuffixed.length === 1) return unsuffixed[0].id;

	const defaultLocale = siteLangToContentLocale(defaultLang);
	const defaultMatch = (unsuffixed.length > 0 ? unsuffixed : entries).find(
		(entry) => contentLocalesMatch(entry.locale, defaultLocale),
	);
	if (defaultMatch) return defaultMatch.id;

	const pool = unsuffixed.length > 0 ? unsuffixed : entries;
	return [...pool].sort((a, b) => {
		const ta = a.published?.getTime() ?? Number.POSITIVE_INFINITY;
		const tb = b.published?.getTime() ?? Number.POSITIVE_INFINITY;
		if (ta !== tb) return ta - tb;
		return a.id.localeCompare(b.id);
	})[0].id;
}

export function groupTranslations(
	posts: Post[],
	defaultLang: SiteConfig["lang"],
): Map<string, ArticleTranslation[]> {
	const groups = new Map<
		string,
		Map<string, { id: string; published?: Date }>
	>();
	for (const { id, data } of posts) {
		const key = getTranslationGroupKey(id, data.translationKey);
		if (data.draft) continue;
		const locale = getPostContentLocale(id, data.lang, defaultLang);
		const group =
			groups.get(key) ?? new Map<string, { id: string; published?: Date }>();
		if (group.has(locale)) {
			throw new Error(
				`Duplicate translation ${key} (${locale}): ${group.get(locale)?.id}, ${id}`,
			);
		}
		group.set(locale, { id, published: data.published });
		groups.set(key, group);
	}

	const byId = new Map<string, ArticleTranslation[]>();
	for (const group of groups.values()) {
		if (group.size < 2) continue;
		const entries = Array.from(group, ([locale, meta]) => ({
			id: meta.id,
			locale,
			published: meta.published,
		}));
		const originalId = resolveOriginalPostId(entries, defaultLang);
		const links = entries.map(({ id, locale }) => {
			const hrefLang = new Intl.Locale(locale.replaceAll("_", "-")).baseName;
			return {
				id,
				locale: hrefLang,
				label:
					new Intl.DisplayNames([hrefLang], { type: "language" }).of(
						hrefLang,
					) || locale,
				isOriginal: id === originalId,
			};
		});
		for (const { id } of entries) byId.set(id, links);
	}
	return byId;
}
