<script lang="ts">
import { onMount } from "svelte";
import Key from "@/i18n/i18nKey";
import { i18nClient as t } from "@/i18n/translation-client";
import type { MalListItem } from "@/types/mal";
import type { NsfwMode } from "@/types/nsfw";
import type { MalCategory } from "@/utils/mal-utils";
import MalGrid from "./MalGrid.svelte";

interface Props {
	endpoint: string;
	animeBaseUrl?: string;
	mangaBaseUrl?: string;
	nsfw?: NsfwMode;
}
const { endpoint, animeBaseUrl, mangaBaseUrl, nsfw }: Props = $props();
let categories = $state<MalCategory[]>([]);
let message = $state<Key | null>(null);
let controller: AbortController | undefined;

async function load() {
	message = null;
	controller = new AbortController();
	const { signal } = controller;
	try {
		const response = await fetch(endpoint, { signal });
		if (!response.ok) throw new Error(String(response.status));
		const data: {
			configured: boolean;
			fetchFailed: boolean;
			anime: MalListItem[];
			manga: MalListItem[];
		} = await response.json();
		if (!data.configured) {
			message = Key.malNotConfigured;
			return;
		}
		if (data.fetchFailed) {
			message = Key.malFetchError;
			return;
		}
		const kinds = ["anime", "manga"] as const;
		categories = kinds
			.filter((kind) => data[kind].length > 0)
			.map((id) => ({
				id,
				items: data[id],
				count: data[id].length,
				name: t(id === "anime" ? Key.malCategoryAnime : Key.malCategoryManga),
			}));
		if (!categories.length) message = Key.malEmpty;
	} catch {
		if (!signal.aborted) message = Key.malFetchError;
	}
}
onMount(() => {
	void load();
	return () => controller?.abort();
});
</script>

{#if message}
  <div class="text-center py-12" role="status">
    <p>{t(message)}</p>
    {#if message === Key.malFetchError}
      <button type="button" class="mt-3 text-(--primary)" onclick={load}>{t(Key.searchRetry)}</button>
    {/if}
  </div>
{:else if categories.length}
  <MalGrid {categories} initialActiveCategory={categories[0]?.id} {animeBaseUrl} {mangaBaseUrl} {nsfw} />
{:else}
  <div class="py-12 text-center" role="status" aria-busy="true">MAL…</div>
{/if}
