import { getCollection, type CollectionEntry } from "astro:content";
import type { SiteConfig } from "@/types/siteConfig";
import type { TaxonomyKind, TaxonomyTerm } from "@/types/taxonomy";
import { siteConfig } from "@/config";
import { uiLanguage } from "@/i18n/ui";
import {
	effectiveUiLocale,
	getPostContentLocale,
} from "@/utils/post-translation-identity";
import type { GetSortedPostsOptions, PostForList } from "@/utils/content-utils";
import { getSortedPosts, getSortedPostsList } from "@/utils/content-utils";
import {
	buildTaxonomyRegistry,
	postsWithContentLocales,
	termDisplayName,
	UNCATEGORIZED_CATEGORY_ID,
	type TaxonomyRegistry,
} from "@/utils/taxonomy-registry";
import { loadTaxonomyVocab } from "@/utils/taxonomy-vocab";
import { url } from "@/utils/url-utils";
import { UNCATEGORIZED_CATEGORY_SLUG } from "@/utils/taxonomy-registry";
import { getTaxonomyTermPath } from "@/utils/taxonomy-url";

let registryPromise: Promise<TaxonomyRegistry> | null = null;

async function loadAllPostsForTaxonomy(): Promise<
	CollectionEntry<"posts">[]
> {
	return getCollection("posts", ({ data }: { data: CollectionEntry<"posts">["data"] }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
}

export async function getTaxonomyRegistry(): Promise<TaxonomyRegistry> {
	if (!registryPromise) {
		registryPromise = (async () => {
			const posts = await loadAllPostsForTaxonomy();
			const rows = postsWithContentLocales(posts, (post) =>
				getPostContentLocale(post.id, post.data.lang, siteConfig.lang),
			);
			return buildTaxonomyRegistry(rows, loadTaxonomyVocab());
		})();
	}
	return registryPromise;
}

export function resetTaxonomyRegistryForTests(): void {
	registryPromise = null;
}

function activeUiLocale(override?: string): string {
	if (override) return effectiveUiLocale(override, siteConfig.lang);
	return effectiveUiLocale(uiLanguage(), siteConfig.lang);
}

function postRowFromList(
	post: PostForList,
	defaultLang: SiteConfig["lang"],
): { id: string; data: PostForList["data"]; contentLocale: string } {
	return {
		id: post.id,
		data: post.data,
		contentLocale: getPostContentLocale(
			post.id,
			post.data.lang,
			defaultLang,
		),
	};
}

export type TaxonomyListItem = {
	id: string;
	slug: string;
	name: string;
	count: number;
	url: string;
};

export function getTaxonomyTermUrl(
	kind: TaxonomyKind,
	slug: string,
	page = 1,
): string {
	return url(getTaxonomyTermPath(kind, slug, page));
}

export async function getCategoryListItems(
	options?: GetSortedPostsOptions,
): Promise<TaxonomyListItem[]> {
	const registry = await getTaxonomyRegistry();
	const posts = await getSortedPostsList(options);
	const uiLocale = activeUiLocale(options?.uiLocale);
	const counts = new Map<string, number>();
	for (const post of posts) {
		const row = postRowFromList(post, siteConfig.lang);
		const term = registry.resolvePostCategory(row);
		counts.set(term.id, (counts.get(term.id) ?? 0) + 1);
	}

	const items: TaxonomyListItem[] = [];
	for (const [id, count] of counts) {
		const term = registry.getTerm(id);
		if (!term || term.kind !== "category") continue;
		items.push({
			id: term.id,
			slug: term.slug,
			name: termDisplayName(term, uiLocale, siteConfig.lang),
			count,
			url: getTaxonomyTermUrl("category", term.slug),
		});
	}
	return items.sort(
		(a, b) =>
			b.count - a.count ||
			a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
	);
}

export async function getTagListItems(
	options?: GetSortedPostsOptions,
): Promise<TaxonomyListItem[]> {
	const registry = await getTaxonomyRegistry();
	const posts = await getSortedPostsList(options);
	const uiLocale = activeUiLocale(options?.uiLocale);
	const counts = new Map<string, number>();
	for (const post of posts) {
		const row = postRowFromList(post, siteConfig.lang);
		for (const term of registry.resolvePostTags(row)) {
			counts.set(term.id, (counts.get(term.id) ?? 0) + 1);
		}
	}

	const items: TaxonomyListItem[] = [];
	for (const [id, count] of counts) {
		const term = registry.getTerm(id);
		if (!term || term.kind !== "tag") continue;
		items.push({
			id: term.id,
			slug: term.slug,
			name: termDisplayName(term, uiLocale, siteConfig.lang),
			count,
			url: getTaxonomyTermUrl("tag", term.slug),
		});
	}
	return items.sort((a, b) =>
		a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
	);
}

export async function getPostsForCategorySlug(
	slug: string,
	options?: GetSortedPostsOptions,
): Promise<CollectionEntry<"posts">[]> {
	const registry = await getTaxonomyRegistry();
	const term = registry.getBySlug("category", slug);
	if (!term) return [];
	const posts = await getSortedPosts(options);
	return posts.filter((post) => {
		const row = postRowFromList(
			{ id: post.id, data: post.data },
			siteConfig.lang,
		);
		const cat = registry.resolvePostCategory(row);
		return cat.id === term.id;
	});
}

export async function getPostsForTagSlug(
	slug: string,
	options?: GetSortedPostsOptions,
): Promise<CollectionEntry<"posts">[]> {
	const registry = await getTaxonomyRegistry();
	const term = registry.getBySlug("tag", slug);
	if (!term) return [];
	const posts = await getSortedPosts(options);
	return posts.filter((post) => {
		const row = postRowFromList(
			{ id: post.id, data: post.data },
			siteConfig.lang,
		);
		return registry
			.resolvePostTags(row)
			.some((tag) => tag.id === term.id);
	});
}

export async function resolvePostCategoryForUi(
	post: Pick<PostForList, "id" | "data">,
	uiLocale?: string,
): Promise<{ term: TaxonomyTerm; displayName: string; url: string }> {
	const registry = await getTaxonomyRegistry();
	const row = postRowFromList(
		{ id: post.id, data: post.data },
		siteConfig.lang,
	);
	const term = registry.resolvePostCategory(row);
	const locale = activeUiLocale(uiLocale);
	return {
		term,
		displayName: termDisplayName(term, locale, siteConfig.lang),
		url: getTaxonomyTermUrl("category", term.slug),
	};
}

export async function resolvePostTagsForUi(
	post: Pick<PostForList, "id" | "data">,
	uiLocale?: string,
): Promise<Array<{ term: TaxonomyTerm; displayName: string; url: string }>> {
	const registry = await getTaxonomyRegistry();
	const row = postRowFromList(
		{ id: post.id, data: post.data },
		siteConfig.lang,
	);
	const locale = activeUiLocale(uiLocale);
	return registry.resolvePostTags(row).map((term) => ({
		term,
		displayName: termDisplayName(term, locale, siteConfig.lang),
		url: getTaxonomyTermUrl("tag", term.slug),
	}));
}

export type LegacyArchiveRedirectMap = {
	categories: Record<string, string>;
	tags: Record<string, string>;
	uncategorized: string;
};

export async function buildLegacyArchiveRedirectMap(): Promise<LegacyArchiveRedirectMap> {
	const registry = await getTaxonomyRegistry();
	const categories: Record<string, string> = {};
	const tags: Record<string, string> = {};
	for (const term of registry.listTerms("category")) {
		if (term.id === UNCATEGORIZED_CATEGORY_ID) continue;
		const path = getTaxonomyTermPath("category", term.slug);
		for (const label of Object.values(term.names)) {
			categories[label] = path;
		}
		for (const key of term.lookupKeys) {
			const label = key.split("\0").pop();
			if (label && !label.startsWith("__")) categories[label] = path;
		}
	}
	for (const term of registry.listTerms("tag")) {
		const path = getTaxonomyTermPath("tag", term.slug);
		for (const label of Object.values(term.names)) {
			tags[label] = path;
		}
		for (const key of term.lookupKeys) {
			const label = key.split("\0").pop();
			if (label) tags[label] = path;
		}
	}
	const uncategorized = getTaxonomyTermPath(
		"category",
		UNCATEGORIZED_CATEGORY_SLUG,
	);
	return { categories, tags, uncategorized };
}