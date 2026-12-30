import { siteConfig } from "@/config";
import { otherLanguages } from "@/i18n/ui";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import type { TaxonomyKind } from "@/types/taxonomy";
import { termMaxPageCount } from "@/utils/taxonomy-i18n-seo";
import {
	getPostsForCategorySlug,
	getPostsForTagSlug,
} from "@/utils/taxonomy-service";

export {
	buildTaxonomyTermHreflangAlternates,
	type HreflangAlternate,
} from "@/utils/taxonomy-i18n-seo";

export async function buildTaxonomyTermLocaleMaxPages(
	kind: TaxonomyKind,
	termSlug: string,
): Promise<Record<string, number>> {
	const pageSize = siteConfig.pagination.postsPerPage;
	const standard = standardUiLanguageKey();
	const localeKeys = [standard, ...otherLanguages(siteConfig.lang)];
	const out: Record<string, number> = {};
	for (const key of localeKeys) {
		const uiLocale = key === standard ? "" : key;
		const posts =
			kind === "category"
				? await getPostsForCategorySlug(termSlug, { uiLocale })
				: await getPostsForTagSlug(termSlug, { uiLocale });
		const max = termMaxPageCount(posts.length, pageSize);
		if (max > 0) out[key] = max;
	}
	return out;
}
