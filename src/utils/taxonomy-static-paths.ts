import type { GetStaticPathsResult } from "astro";
import { siteConfig } from "@/config";
import { otherLanguages } from "@/i18n/ui";
import type { TaxonomyKind } from "@/types/taxonomy";
import { effectiveUiLocale } from "@/utils/post-translation-identity";
import { termDisplayName } from "@/utils/taxonomy-registry";
import {
	getPostsForCategorySlug,
	getPostsForTagSlug,
	getTaxonomyRegistry,
} from "@/utils/taxonomy-service";

function defaultUiLocale(): string {
	return effectiveUiLocale("", siteConfig.lang);
}

async function postsForTerm(
	kind: TaxonomyKind,
	slug: string,
	uiLocale: string,
) {
	if (kind === "category") {
		return getPostsForCategorySlug(slug, { uiLocale });
	}
	return getPostsForTagSlug(slug, { uiLocale });
}

export async function buildTaxonomyTermPaginatedPaths(
	kind: TaxonomyKind,
	paginate: NonNullable<import("astro").GetStaticPathsOptions["paginate"]>,
	options?: { localeParam?: boolean },
): Promise<GetStaticPathsResult> {
	const registry = await getTaxonomyRegistry();
	const terms = registry.listTerms(kind);
	const pageSize = siteConfig.pagination.postsPerPage;
	const paths: GetStaticPathsResult = [];
	const localeParam = options?.localeParam ?? false;
	const uiLocales = localeParam
		? otherLanguages(siteConfig.lang)
		: [defaultUiLocale()];

	for (const uiLocale of uiLocales) {
		for (const term of terms) {
			const posts = await postsForTerm(kind, term.slug, uiLocale);
			if (posts.length === 0) continue;
			const title = termDisplayName(term, uiLocale, siteConfig.lang);
			const chunk = paginate(posts, {
				params: localeParam
					? { locale: uiLocale, slug: term.slug }
					: { slug: term.slug },
				pageSize,
				props: {
					kind,
					termId: term.id,
					termSlug: term.slug,
					termTitle: title,
					uiLocale,
				},
			});
			if (Array.isArray(chunk)) paths.push(...chunk);
		}
	}
	return paths;
}
