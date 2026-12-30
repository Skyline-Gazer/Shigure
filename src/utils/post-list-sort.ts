import type { CollectionEntry } from "astro:content";
import { siteConfig } from "@/config";

export type PostListSortMode = "published" | "updated";

export function getConfiguredListSortMode(): PostListSortMode {
	const raw = siteConfig.post.listSort;
	return raw === "updated" ? "updated" : "published";
}

export function postListSortTime(
	post: Pick<CollectionEntry<"posts">, "data">,
	mode: PostListSortMode,
): number {
	const base =
		mode === "updated"
			? (post.data.updated ?? post.data.published)
			: post.data.published;
	return base.getTime();
}

export function comparePostsForList(
	a: Pick<CollectionEntry<"posts">, "data" | "id">,
	b: Pick<CollectionEntry<"posts">, "data" | "id">,
	mode: PostListSortMode,
): number {
	if (a.data.pinned && !b.data.pinned) return -1;
	if (!a.data.pinned && b.data.pinned) return 1;
	const ta = postListSortTime(a, mode);
	const tb = postListSortTime(b, mode);
	if (ta !== tb) return tb - ta;
	return a.data.title.localeCompare(b.data.title) || a.id.localeCompare(b.id);
}
