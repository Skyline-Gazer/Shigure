import type { CollectionEntry } from "astro:content";
import {
	loadArticleStableIds,
	translationGroupKeyForPost,
} from "@/utils/article-stable-id";
import { loadCommentThreadLegacy } from "@/utils/comment-thread-legacy";

/**
 * Shared comment thread for all translations of the same article group.
 */
export function commentThreadPath(
	post: CollectionEntry<"posts"> | CollectionEntry<"spec">,
): string {
	if (post.collection !== "posts") {
		const slug = post.id.replace(/\.mdx?$/, "");
		return `/${slug}`;
	}
	const groupKey = translationGroupKeyForPost(post);
	const legacyPath = loadCommentThreadLegacy()[groupKey];
	if (legacyPath) return legacyPath;
	const stable = loadArticleStableIds().groups[groupKey];
	if (stable) return `/posts/_thread/${stable}`;
	const safe = encodeURIComponent(groupKey);
	return `/posts/_thread/${safe}`;
}
