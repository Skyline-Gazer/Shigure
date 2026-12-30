<script lang="ts">
import type { BangumiStatusFilterCounts } from "@anime/bangumi/client/public-loader";
import ClientPagination from "@/components/common/ClientPagination.svelte";
import FilterControls from "@/components/common/FilterControls.svelte";
import I18nKey from "@/i18n/i18nKey";
import { i18nClient } from "@/i18n/translation-client";
import type { UserSubjectCollection } from "@/types/bangumi";
import type { NsfwMode } from "@/types/nsfw";
import { filterBangumiNsfw, isBangumiNsfw } from "@/utils/nsfw-utils";
import Card from "./Card.svelte";

interface Props {
	sectionId: string;
	items: UserSubjectCollection[];
	isActive: boolean;
	itemsPerPage?: number;
	subjectBaseUrl?: string;
	nsfw?: NsfwMode; // NSFW 处理："off" | "blur" | "hide"
	onNeedFullData?: () => void | Promise<void>;
	partialData?: boolean;
	manifestFilterCounts?: BangumiStatusFilterCounts | null;
}

const {
	sectionId,
	items,
	isActive,
	itemsPerPage = 24,
	subjectBaseUrl,
	nsfw = "off",
	onNeedFullData,
	partialData = false,
	manifestFilterCounts = null,
}: Props = $props();

const STATUS_MAP: Record<number, string> = {
	1: "wish",
	2: "collect",
	3: "doing",
	4: "on_hold",
	5: "dropped",
};

const isGame = $derived(sectionId === "game");
const isBook = $derived(sectionId === "book");
const isMusic = $derived(sectionId === "music");

function getFilterLabel(type: "collect" | "doing" | "wish"): string {
	if (isGame) {
		switch (type) {
			case "collect":
				return i18nClient(I18nKey.bangumiFilterGamePlayed);
			case "doing":
				return i18nClient(I18nKey.bangumiFilterGamePlaying);
			case "wish":
				return i18nClient(I18nKey.bangumiFilterGameWish);
		}
	}
	if (isBook) {
		switch (type) {
			case "collect":
				return i18nClient(I18nKey.bangumiFilterBookRead);
			case "doing":
				return i18nClient(I18nKey.bangumiFilterBookReading);
			case "wish":
				return i18nClient(I18nKey.bangumiFilterBookWish);
		}
	}
	if (isMusic) {
		switch (type) {
			case "collect":
				return i18nClient(I18nKey.bangumiFilterMusicListened);
			case "doing":
				return i18nClient(I18nKey.bangumiFilterMusicListening);
			case "wish":
				return i18nClient(I18nKey.bangumiFilterMusicWish);
		}
	}
	switch (type) {
		case "collect":
			return i18nClient(I18nKey.bangumiFilterWatched);
		case "doing":
			return i18nClient(I18nKey.bangumiFilterWatching);
		case "wish":
			return i18nClient(I18nKey.bangumiFilterWish);
	}
}

// NSFW 拦截：mode === "hide" 时过滤掉命中条目
const safeItems = $derived(filterBangumiNsfw(items, nsfw));

const statusCounts = $derived(() => {
	const counts: Record<string, number> = {};
	for (const item of safeItems) {
		const status =
			STATUS_MAP[item.type as keyof typeof STATUS_MAP] || "unknown";
		counts[status] = (counts[status] || 0) + 1;
	}
	return counts;
});

const filters = $derived(() => {
	const useManifest =
		partialData &&
		manifestFilterCounts &&
		(manifestFilterCounts.statusBreakdownTrusted ||
			manifestFilterCounts.all > 0);
	const counts = statusCounts();
	const allCount = useManifest ? manifestFilterCounts!.all : safeItems.length;
	const statusCount = (
		key: keyof typeof counts,
		manifestKey: keyof BangumiStatusFilterCounts,
	) => {
		if (useManifest && manifestFilterCounts!.statusBreakdownTrusted) {
			const v = manifestFilterCounts![manifestKey];
			return typeof v === "number" ? v : 0;
		}
		return counts[key] || 0;
	};
	return [
		{
			value: "all",
			label: i18nClient(I18nKey.bangumiFilterAll),
			count: allCount,
		},
		{
			value: "collect",
			label: getFilterLabel("collect"),
			count: statusCount("collect", "collect"),
		},
		{
			value: "doing",
			label: getFilterLabel("doing"),
			count: statusCount("doing", "doing"),
		},
		{
			value: "wish",
			label: getFilterLabel("wish"),
			count: statusCount("wish", "wish"),
		},
		{
			value: "on_hold",
			label: i18nClient(I18nKey.bangumiFilterOnHold),
			count: statusCount("on_hold", "on_hold"),
		},
		{
			value: "dropped",
			label: i18nClient(I18nKey.bangumiFilterDropped),
			count: statusCount("dropped", "dropped"),
		},
	].filter((f) => f.value === "all" || f.count > 0);
});

let activeFilter = $state("all");
let currentPage = $state(1);

const filteredItems = $derived(
	activeFilter === "all"
		? safeItems
		: safeItems.filter(
				(item) =>
					(STATUS_MAP[item.type as keyof typeof STATUS_MAP] || "unknown") ===
					activeFilter,
			),
);

const totalPages = $derived(
	Math.max(1, Math.ceil(filteredItems.length / itemsPerPage)),
);

const pagedItems = $derived(
	filteredItems.slice(
		(currentPage - 1) * itemsPerPage,
		currentPage * itemsPerPage,
	),
);

function handleFilterChange(filter: string) {
	activeFilter = filter;
	currentPage = 1;
	if (partialData && filter !== "all") {
		void onNeedFullData?.();
	}
}

function goToPage(page: number) {
	if (page >= 1 && page <= totalPages) {
		currentPage = page;
		if (partialData && page > 1) {
			void onNeedFullData?.();
		}
	}
}
</script>

<div class="media-section" class:hidden={!isActive} data-section={sectionId}>
  {#if safeItems.length > 0}
    <FilterControls
      filters={filters()}
      activeFilter={activeFilter}
      onFilterChange={handleFilterChange}
    />

    <div class="media-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {#each pagedItems as item (item.subject_id)}
        <div
          class="media-item"
          data-item-section={sectionId}
          data-item-status={STATUS_MAP[item.type as keyof typeof STATUS_MAP] || "unknown"}
        >
          <Card item={item} loadImage={isActive} {subjectBaseUrl} {nsfw} />
        </div>
      {/each}
    </div>

    <ClientPagination
      totalItems={filteredItems.length}
      itemsPerPage={itemsPerPage}
      currentPage={currentPage}
      onPageChange={goToPage}
    />
  {:else}
    <div class="text-center py-12">
      <h3 class="text-xl font-medium text-gray-600 dark:text-gray-400 mb-2">{i18nClient(I18nKey.bangumiNoData)}</h3>
      <p class="text-gray-500 dark:text-gray-500">{i18nClient(I18nKey.bangumiNoDataDescription)}</p>
    </div>
  {/if}
</div>

