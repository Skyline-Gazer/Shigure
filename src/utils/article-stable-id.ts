import type { CollectionEntry } from "astro:content";
import { z } from "astro/zod";
import { siteConfig } from "@/config";
import { getPostPermalinkSlug } from "@/utils/content-permalink";
import { getTranslationGroupKey } from "@/utils/post-translation-identity";
import { loadRootYaml } from "@/utils/root-yaml";
import { getPostUrlBySlug } from "@/utils/url-utils";

export type ArticleStableIdStore = {
	groups: Record<string, string>;
};

export type ArticleLegacyGuidStore = {
	groups: Record<string, string>;
};

const stableIdsSchema: z.ZodType<ArticleStableIdStore> = z.object({
	groups: z.record(z.string(), z.string()).default({}),
});

const legacyGuidsSchema: z.ZodType<ArticleLegacyGuidStore> = z.object({
	groups: z.record(z.string(), z.string()).default({}),
});

export function loadArticleStableIds(): ArticleStableIdStore {
	return (
		loadRootYaml("data/article-stable-ids.yaml", stableIdsSchema) ?? {
			groups: {},
		}
	);
}

export function loadLegacyRssGuids(): ArticleLegacyGuidStore {
	return (
		loadRootYaml("data/rss-guid-legacy.yaml", legacyGuidsSchema) ?? {
			groups: {},
		}
	);
}

export function translationGroupKeyForPost(
	post: Pick<CollectionEntry<"posts">, "id" | "data">,
): string {
	return getTranslationGroupKey(post.id, post.data.translationKey);
}

/** Optional frontmatter override; never derived at build for new posts without store entry. */
export function readExplicitRssGuid(
	data: CollectionEntry<"posts">["data"] & { rssGuid?: string },
): string | undefined {
	const raw = (data as { rssGuid?: string }).rssGuid?.trim();
	return raw || undefined;
}

export function resolveRssGuidForPost(
	post: CollectionEntry<"posts">,
	baseUrl: string | URL,
): string {
	const explicit = readExplicitRssGuid(
		post.data as CollectionEntry<"posts">["data"] & { rssGuid?: string },
	);
	if (explicit) return explicit;

	const groupKey = translationGroupKeyForPost(post);
	const legacy = loadLegacyRssGuids().groups[groupKey];
	if (legacy) return legacy;

	const stable = loadArticleStableIds().groups[groupKey];
	if (stable) return stable;

	const slug = getPostPermalinkSlug(post.id, post.data.slug);
	const path = getPostUrlBySlug(slug);
	const site = typeof baseUrl === "string" ? new URL(baseUrl) : baseUrl;
	return new URL(path, site).href;
}

export function legacyPermalinkGuid(
	siteUrl: string,
	post: CollectionEntry<"posts">,
): string {
	const slug = getPostPermalinkSlug(post.id, post.data.slug);
	const path = getPostUrlBySlug(slug);
	return new URL(path, siteConfig.site_url || siteUrl).href;
}
