import { type CollectionEntry, getCollection } from "astro:content";
import { siteConfig } from "@/config";
import {
	buildPostCardLanguageIndex,
	type PostCardLanguage,
	type PostCardLanguageIndex,
	resolvePostCardLanguage,
} from "@/utils/post-card-language";

type PostEntry = CollectionEntry<"posts">;

// Scoped to the Astro render locals so dev requests never reuse a stale index.
const indexByRender = new WeakMap<object, Promise<PostCardLanguageIndex>>();

async function loadCardLanguageIndex(): Promise<PostCardLanguageIndex> {
	const posts = await getCollection("posts", ({ data }) => data.draft !== true);
	return buildPostCardLanguageIndex(posts, siteConfig.lang);
}

function getCardLanguageIndex(
	cacheKey: object,
): Promise<PostCardLanguageIndex> {
	const cached = indexByRender.get(cacheKey);
	if (cached) return cached;
	const pending = loadCardLanguageIndex();
	indexByRender.set(cacheKey, pending);
	return pending;
}

export async function getPostCardLanguage(
	entry: Pick<PostEntry, "id" | "data">,
	options: {
		uiLocale: string;
		currentHref: string;
		cacheKey: object;
	},
): Promise<PostCardLanguage> {
	const index = await getCardLanguageIndex(options.cacheKey);
	return resolvePostCardLanguage({
		current: entry,
		index,
		uiLocale: options.uiLocale,
		defaultLang: siteConfig.lang,
		currentHref: options.currentHref,
	});
}
