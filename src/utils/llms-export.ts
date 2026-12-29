import type { CollectionEntry } from "astro:content";
import { siteConfig } from "@/config";
import { languages } from "@/i18n/ui";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import { getPublishedPostEntriesForRouting } from "@/utils/content-utils";
import {
	filterPostsForDefaultContentLanguage,
	resolvePostsForUiLocale,
} from "@/utils/locale-content-resolver";
import { languageKey } from "@/i18n/ui";
import { effectiveUiLocale } from "@/utils/post-translation-identity";

function sortPosts(a: CollectionEntry<"posts">, b: CollectionEntry<"posts">) {
	if (a.data.pinned && !b.data.pinned) return -1;
	if (!a.data.pinned && b.data.pinned) return 1;
	return (
		new Date(b.data.published).getTime() - new Date(a.data.published).getTime()
	);
}

/** Posts eligible for LLM export for a UI locale (no drafts, no Scheme-C fallback). */
export async function getPostsForLlmsExport(
	uiLocale?: string,
): Promise<CollectionEntry<"posts">[]> {
	const raw = await getPublishedPostEntriesForRouting();
	const now = Date.now();
	const published = raw.filter(
		(p) => !p.data.draft && p.data.published.getTime() <= now,
	);

	const standard = standardUiLanguageKey();
	const locale = uiLocale
		? effectiveUiLocale(uiLocale, siteConfig.lang)
		: standard;

	if (locale === standard) {
		return filterPostsForDefaultContentLanguage(
			published,
			siteConfig.lang,
		).sort(sortPosts);
	}

	const resolved = resolvePostsForUiLocale(published, locale, siteConfig.lang);
	return resolved
		.filter((r) => !r.isContentFallback)
		.map((r) => r.post)
		.sort(sortPosts);
}

export function llmsLocalePrefix(uiLocale?: string): string {
	const standard = standardUiLanguageKey();
	const locale = uiLocale
		? effectiveUiLocale(uiLocale, siteConfig.lang)
		: standard;
	if (locale === standard) return "";
	return `/${languageKey(locale)}`;
}

export function llmsIndexPath(uiLocale?: string): string {
	const prefix = llmsLocalePrefix(uiLocale);
	return prefix ? `${prefix}/llms.txt` : "/llms.txt";
}

export function llmsFullPath(uiLocale?: string): string {
	const prefix = llmsLocalePrefix(uiLocale);
	return prefix ? `${prefix}/llms-full.txt` : "/llms-full.txt";
}

export function listUiLocalesForLlms(): string[] {
	return Object.keys(languages);
}