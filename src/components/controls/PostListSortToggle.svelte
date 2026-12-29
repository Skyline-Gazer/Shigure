<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18nClient } from "@i18n/translation-client";
import { onMount } from "svelte";
import type { PostListSortMode } from "@/utils/post-list-sort";
import {
	archivePageHref,
	homePageHref,
	POST_LIST_SORT_STORAGE_KEY,
} from "@/utils/post-list-sort-client";
import { syncPostListSortFromStorage } from "@/utils/post-list-sort-sync";

export let currentMode: PostListSortMode = "published";
export let localePrefix = "";
export let pageNumber = 1;
export let context: "home" | "archive" = "home";

let mode: PostListSortMode = currentMode;

onMount(() => {
	syncPostListSortFromStorage();
	mode = currentMode;
});

function setMode(next: PostListSortMode) {
	if (next === mode) return;
	mode = next;
	try {
		localStorage.setItem(POST_LIST_SORT_STORAGE_KEY, next);
	} catch {
		/* ignore */
	}
	const href =
		context === "archive"
			? archivePageHref(next, localePrefix || undefined)
			: homePageHref(next, pageNumber, localePrefix || undefined);
	window.location.assign(href);
}
</script>

<div
	class="post-list-sort flex shrink-0 rounded-lg border border-(--line-divider) overflow-hidden text-xs"
	role="group"
	aria-label={i18nClient(I18nKey.postList)}
>
	<button
		type="button"
		class="px-2.5 py-1.5 transition-colors whitespace-nowrap"
		class:bg-(--enter-btn-bg)={mode === "published"}
		class:font-semibold={mode === "published"}
		aria-pressed={mode === "published"}
		on:click={() => setMode("published")}
	>
		{i18nClient(I18nKey.postListSortPublished)}
	</button>
	<button
		type="button"
		class="px-2.5 py-1.5 transition-colors whitespace-nowrap border-l border-(--line-divider)"
		class:bg-(--enter-btn-bg)={mode === "updated"}
		class:font-semibold={mode === "updated"}
		aria-pressed={mode === "updated"}
		on:click={() => setMode("updated")}
	>
		{i18nClient(I18nKey.postListSortUpdated)}
	</button>
</div>