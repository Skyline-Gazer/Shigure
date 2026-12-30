import type { CollectionEntry } from "astro:content";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import {
	getPublishedPostEntriesForRouting,
	postPermalinkSlug,
} from "@/utils/content-utils";
import {
	getPostsForLlmsExport,
	listUiLocalesForLlms,
} from "@/utils/llms-export";
import { postMarkdownUrlPath } from "@/utils/post-markdown-url";

export type PostMarkdownPathItem = {
	params: { slug: string; locale?: string };
	props: { post: CollectionEntry<"posts">; uiLocale?: string };
};

export async function enumerateDefaultLocaleMarkdownPaths(): Promise<
	PostMarkdownPathItem[]
> {
	const posts = await getPostsForLlmsExport();
	return posts.map((post) => ({
		params: { slug: postPermalinkSlug(post) },
		props: { post },
	}));
}

export async function enumerateLocalizedMarkdownPaths(): Promise<
	PostMarkdownPathItem[]
> {
	const standard = standardUiLanguageKey();
	const locales = listUiLocalesForLlms().filter((l) => l !== standard);
	const items: PostMarkdownPathItem[] = [];
	for (const locale of locales) {
		const posts = await getPostsForLlmsExport(locale);
		for (const post of posts) {
			items.push({
				params: { slug: postPermalinkSlug(post), locale },
				props: { post, uiLocale: locale },
			});
		}
	}
	return items;
}

/** Ensure routing graph includes every published post (draft guard). */
export async function getPublishedPostEntriesForMarkdown(): Promise<
	CollectionEntry<"posts">[]
> {
	return getPublishedPostEntriesForRouting();
}
