import type { CollectionEntry } from "astro:content";

export function comparePostsForList(
	a: Pick<CollectionEntry<"posts">, "data" | "id">,
	b: Pick<CollectionEntry<"posts">, "data" | "id">,
): number {
	if (a.data.pinned && !b.data.pinned) return -1;
	if (!a.data.pinned && b.data.pinned) return 1;
	const ta = a.data.published.getTime();
	const tb = b.data.published.getTime();
	if (ta !== tb) return tb - ta;
	return a.data.title.localeCompare(b.data.title) || a.id.localeCompare(b.id);
}
