<script lang="ts">
import {
	type BgmPublicManifest,
	categoryCountFromManifest,
	formatPublicLoaderCacheTime,
	getManifestCacheTimestamp,
	loadCategoryColdStartPublic,
	loadFullCategoryByKeyPublic,
	loadManifest,
	statusFilterCountsFromManifest,
} from "@anime/bangumi/client/public-loader";
import { onMount } from "svelte";
import GridSkeleton from "@/components/common/GridSkeleton.svelte";
import TabNav from "@/components/common/TabNav.svelte";
import I18nKey from "@/i18n/i18nKey";
import { i18nClient } from "@/i18n/translation-client";
import type { UserSubjectCollection } from "@/types/bangumi";
import type { NsfwMode } from "@/types/nsfw";
import { filterBangumiNsfw, isBangumiNsfw } from "@/utils/nsfw-utils";
import BangumiSection from "./BangumiSection.svelte";

interface Props {
	tabs?: Array<{ id: string; name: string; count: number }>;
	initialActiveTab?: string;
	bangumiData?: Record<string, UserSubjectCollection[]>;
	subjectBaseUrl?: string;
	fetchConfig?: {
		username: string;
		apiUrl: string;
		categories: Record<string, boolean>;
		categoryOrder: string[];
		pagination: { limit: number; delay: number; maxTotal: number };
		nsfw?: NsfwMode;
		usePublicLayer?: boolean;
	};
	nsfw?: NsfwMode;
}

const {
	tabs: staticTabs,
	initialActiveTab,
	bangumiData: staticData,
	subjectBaseUrl,
	fetchConfig,
	nsfw,
}: Props = $props();

const nsfwMode = $derived(nsfw ?? fetchConfig?.nsfw ?? "off");

const isDynamic = $derived(!!fetchConfig);

let activeTab = $state("");
let fetchLoading = $state(false);
const loading = $derived(isDynamic && fetchLoading);
let pageError = $state(false);

$effect(() => {
	if (initialActiveTab) {
		activeTab = initialActiveTab;
	}
	if (fetchConfig) {
		fetchLoading = true;
		pageError = false;
	}
});
let errorTitle = $state("");
let errorDesc = $state("");
let updateTimestamp = $state("");
let categoryErrors = $state<Record<string, string>>({});

let dynamicTabs = $state<Array<{ id: string; name: string; count: number }>>(
	[],
);
let dynamicData = $state<Record<string, UserSubjectCollection[]>>({});
let partialCategories = $state<Record<string, boolean>>({});
let publicManifest = $state<BgmPublicManifest | null>(null);
const categoryFullLoads = new Map<string, Promise<void>>();

const tabs = $derived(
	(staticTabs || dynamicTabs).filter((tab) => tab.count > 0),
);
const bangumiData = $derived(staticData || dynamicData);
let emptyCollection = $state(false);

const categoryMap: Record<string, { name: string; subjectType: number }> = {
	book: { name: i18nClient(I18nKey.bangumiCategoryBook), subjectType: 1 },
	anime: { name: i18nClient(I18nKey.bangumiCategoryAnime), subjectType: 2 },
	music: { name: i18nClient(I18nKey.bangumiCategoryMusic), subjectType: 3 },
	game: { name: i18nClient(I18nKey.bangumiCategoryGame), subjectType: 4 },
	real: { name: i18nClient(I18nKey.bangumiCategoryReal), subjectType: 6 },
};

async function ensureCategoryFull(catKey: string) {
	if (!fetchConfig?.usePublicLayer || !partialCategories[catKey]) return;
	const inFlight = categoryFullLoads.get(catKey);
	if (inFlight) return inFlight;
	const loadPromise = (async () => {
		try {
			const full = await loadFullCategoryByKeyPublic(
				fetchConfig.apiUrl,
				catKey,
				nsfwMode,
			);
			dynamicData = { ...dynamicData, [catKey]: full };
			partialCategories = { ...partialCategories, [catKey]: false };
		} catch (err) {
			categoryErrors = {
				...categoryErrors,
				[catKey]: err instanceof Error ? err.message : String(err),
			};
		} finally {
			categoryFullLoads.delete(catKey);
		}
	})();
	categoryFullLoads.set(catKey, loadPromise);
	return loadPromise;
}

async function handleTabChange(tabId: string) {
	activeTab = tabId;
	if (!fetchConfig?.usePublicLayer) return;
	if (!categoryMap[tabId]) return;
	if (partialCategories[tabId]) {
		await ensureCategoryFull(tabId);
		return;
	}
	if (dynamicData[tabId]?.length) return;
	try {
		const full = await loadFullCategoryByKeyPublic(
			fetchConfig.apiUrl,
			tabId,
			nsfwMode,
		);
		dynamicData = { ...dynamicData, [tabId]: full };
		const tab = dynamicTabs.find((t) => t.id === tabId);
		if (tab) {
			tab.count =
				publicManifest && fetchConfig.usePublicLayer
					? categoryCountFromManifest(publicManifest, tabId, nsfwMode)
					: full.length;
		}
	} catch (err) {
		categoryErrors = {
			...categoryErrors,
			[tabId]: err instanceof Error ? err.message : String(err),
		};
	}
}

async function fetchCategory(
	apiUrl: string,
	username: string,
	subjectType: number,
	pagination: { limit: number; delay: number; maxTotal: number },
): Promise<UserSubjectCollection[]> {
	const { limit, delay, maxTotal } = pagination;
	let offset = 0;
	const allItems: UserSubjectCollection[] = [];

	let knownTotal: number | null = null;

	while (true) {
		if (maxTotal > 0 && allItems.length >= maxTotal) break;
		if (knownTotal !== null && offset >= knownTotal) break;

		const url = `${apiUrl}/v0/users/${username}/collections?subject_type=${subjectType}&limit=${limit}&offset=${offset}`;
		let resp: Response | null = null;
		for (let attempt = 0; attempt < 4; attempt++) {
			resp = await fetch(url, { headers: { Accept: "application/json" } });
			if (resp.ok || resp.status < 500) break;
			await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
		}
		if (!resp) {
			throw new Error("HTTP (no response)");
		}
		if (!resp.ok) {
			const body = await resp.text().catch(() => "");
			throw new Error(
				`HTTP ${resp.status}${body ? `: ${body.slice(0, 120)}` : ""}`,
			);
		}
		const data = await resp.json();
		if (data.error) {
			throw new Error(String(data.error));
		}
		if (typeof data.total === "number") {
			knownTotal = data.total;
		}
		const batch: UserSubjectCollection[] = data.data || [];
		if (batch.length > 0) {
			allItems.push(...batch);
			offset += limit;
			if (batch.length < limit) break;
			if (knownTotal !== null && allItems.length >= knownTotal) break;
			await new Promise((r) => setTimeout(r, delay));
		} else {
			break;
		}
	}
	return allItems;
}

function orderedCategoryKeys(
	categories: Record<string, boolean>,
	categoryOrder: string[],
): string[] {
	const enabled: string[] = [];
	for (const [k, v] of Object.entries(categories)) {
		if (v) enabled.push(k);
	}
	enabled.sort((a, b) => {
		const ai = categoryOrder.indexOf(a);
		const bi = categoryOrder.indexOf(b);
		if (ai === -1 && bi === -1) return 0;
		if (ai === -1) return 1;
		if (bi === -1) return -1;
		return ai - bi;
	});
	return enabled;
}

async function loadDynamicData() {
	if (!fetchConfig) return;
	const { username, apiUrl, categories, categoryOrder, pagination } =
		fetchConfig;

	const keys = orderedCategoryKeys(categories, categoryOrder);
	const animeFirstKeys = keys.includes("anime")
		? ["anime", ...keys.filter((k) => k !== "anime")]
		: keys;

	const newTabs: Array<{ id: string; name: string; count: number }> = [];
	const newData: Record<string, UserSubjectCollection[]> = {};
	const errors: Record<string, string> = {};

	async function loadCategory(catKey: string, bootstrapOnly = false) {
		const info = categoryMap[catKey];
		if (!info) return { catKey, skipped: true as const };
		if (fetchConfig.usePublicLayer) {
			if (bootstrapOnly) {
				const filtered = await loadCategoryColdStartPublic(
					apiUrl,
					catKey,
					nsfwMode,
					manifest ? { manifest } : undefined,
				);
				return {
					catKey,
					name: info.name,
					filtered,
					bootstrapOnly: true,
				};
			}
			const filtered = await loadFullCategoryByKeyPublic(
				apiUrl,
				catKey,
				nsfwMode,
			);
			return { catKey, name: info.name, filtered };
		}
		const data = await fetchCategory(
			apiUrl,
			username,
			info.subjectType,
			pagination,
		);
		const filtered = filterBangumiNsfw(data, nsfwMode);
		return { catKey, name: info.name, filtered };
	}

	function applyPublicTabCounts(
		manifest: Awaited<ReturnType<typeof loadManifest>>,
		keys: string[],
	) {
		for (const catKey of keys) {
			const info = categoryMap[catKey];
			if (!info) continue;
			const count = categoryCountFromManifest(manifest, catKey, nsfwMode);
			if (count <= 0) continue;
			const existing = newTabs.find((t) => t.id === catKey);
			if (existing) {
				existing.count = count;
			} else {
				newTabs.push({ id: catKey, name: info.name, count });
			}
		}
	}

	function mergeResult(
		result: PromiseSettledResult<Awaited<ReturnType<typeof loadCategory>>>,
	) {
		if (result.status === "rejected") {
			return;
		}
		const value = result.value;
		if ("skipped" in value) return;
		newData[value.catKey] = value.filtered;
		const existing = newTabs.find((t) => t.id === value.catKey);
		const manifestCount =
			fetchConfig.usePublicLayer && manifest
				? categoryCountFromManifest(manifest, value.catKey, nsfwMode)
				: value.filtered.length;
		if (manifestCount <= 0) return;
		if (existing) {
			if (!fetchConfig.usePublicLayer) {
				existing.count = value.filtered.length;
			}
		} else {
			newTabs.push({
				id: value.catKey,
				name: value.name,
				count: manifestCount,
			});
		}
	}

	let manifest: Awaited<ReturnType<typeof loadManifest>> | null = null;
	if (fetchConfig.usePublicLayer) {
		try {
			manifest = await loadManifest(apiUrl);
			publicManifest = manifest;
			applyPublicTabCounts(manifest, keys);
			dynamicTabs = [...newTabs];
		} catch (err) {
			console.error("[Bangumi] Failed to load manifest:", err);
		}
	}

	const hasManifestTabs = Boolean(fetchConfig.usePublicLayer && manifest);
	const primaryKey = hasManifestTabs
		? (newTabs.find((t) => t.id === "anime")?.id ?? newTabs[0]?.id)
		: animeFirstKeys[0];
	if (primaryKey) {
		try {
			const primary = await loadCategory(
				primaryKey,
				fetchConfig.usePublicLayer === true,
			);
			mergeResult({ status: "fulfilled", value: primary });
			if (!("skipped" in primary) && hasManifestTabs && newTabs.length > 0) {
				dynamicTabs = [...newTabs];
				dynamicData = { ...newData };
				if (
					fetchConfig.usePublicLayer &&
					"bootstrapOnly" in primary &&
					primary.bootstrapOnly
				) {
					partialCategories = {
						...partialCategories,
						[primaryKey]: true,
					};
				}
				activeTab = primaryKey;
				fetchLoading = false;
			}
		} catch (err) {
			errors[primaryKey] = err instanceof Error ? err.message : String(err);
			console.error(`[Bangumi] Failed to fetch ${primaryKey}:`, err);
		}
	}

	const restKeys = fetchConfig.usePublicLayer
		? []
		: animeFirstKeys.filter((k) => k !== primaryKey);
	const results = await Promise.allSettled(
		restKeys.map((k) => loadCategory(k)),
	);

	for (let i = 0; i < results.length; i++) {
		const result = results[i];
		if (!result) continue;
		if (result.status === "rejected") {
			const catKey = restKeys[i] ?? "unknown";
			errors[catKey] =
				result.reason instanceof Error
					? result.reason.message
					: String(result.reason);
			console.error(`[Bangumi] Failed to fetch ${catKey}:`, result.reason);
			continue;
		}
		mergeResult(result);
	}

	categoryErrors = errors;

	if (newTabs.length === 0) {
		fetchLoading = false;
		const hasErrors = Object.keys(errors).length > 0;
		if (hasErrors) {
			pageError = true;
			emptyCollection = false;
			errorTitle = i18nClient(I18nKey.bangumiFetchError);
			errorDesc = i18nClient(I18nKey.bangumiFetchErrorDesc);
		} else {
			pageError = false;
			emptyCollection = true;
		}
		return;
	}

	emptyCollection = false;
	dynamicTabs = newTabs;
	dynamicData = newData;
	const preferAnime = newTabs.find((t) => t.id === "anime");
	activeTab = preferAnime?.id ?? newTabs[0]?.id ?? activeTab;
	fetchLoading = false;

	const cachedAt = getManifestCacheTimestamp(apiUrl);
	updateTimestamp = cachedAt
		? formatPublicLoaderCacheTime(cachedAt)
		: formatPublicLoaderCacheTime(Date.now());
}

function restoreTabFromHash() {
	if (!isDynamic) {
		const hash = window.location.hash.replace(/^#/, "");
		if (hash) {
			try {
				const decoded = decodeURIComponent(hash);
				if (tabs.some((t) => t.id === decoded)) {
					activeTab = decoded;
				}
			} catch {}
		}
	}
}

onMount(async () => {
	restoreTabFromHash();
	if (isDynamic) {
		await loadDynamicData();
	}
});
</script>

{#if isDynamic && loading}
  <GridSkeleton />
{:else if isDynamic && pageError}
  <div class="text-center py-16">
    <div class="inline-flex items-center justify-center w-16 h-16 bg-(--btn-regular-bg) rounded-full mb-6 border border-(--line-divider)">
      <span class="text-[2rem] text-red-500">⚠</span>
    </div>
    <h2 class="text-xl font-semibold text-black/80 dark:text-white/80 mb-3">{errorTitle}</h2>
    <p class="text-black/60 dark:text-white/60 mb-4 max-w-md mx-auto">{errorDesc}</p>
  </div>
{:else if isDynamic && emptyCollection}
  <div class="text-center py-16">
    <h2 class="text-xl font-semibold text-black/80 dark:text-white/80 mb-3">
      {i18nClient(I18nKey.bangumiEmpty)}
    </h2>
    <p class="text-black/60 dark:text-white/60 mb-4 max-w-md mx-auto">
      {i18nClient(I18nKey.bangumiEmptyReason)}
    </p>
  </div>
{:else if tabs.length > 0}
  {#if Object.keys(categoryErrors).length > 0}
    <p class="text-sm text-amber-600 dark:text-amber-400 mb-3 text-center">
      {i18nClient(I18nKey.bangumiFetchError)} ({Object.keys(categoryErrors).length})
    </p>
  {/if}

  {#if tabs.length > 1}
    <TabNav {tabs} {activeTab} onTabChange={handleTabChange} />
  {/if}

  {#each tabs as tab (tab.id)}
    <BangumiSection
      sectionId={tab.id}
      items={bangumiData[tab.id] || []}
      isActive={tab.id === activeTab}
      itemsPerPage={24}
      {subjectBaseUrl}
      nsfw={nsfwMode}
      partialData={!!partialCategories[tab.id]}
      manifestFilterCounts={
        partialCategories[tab.id] && publicManifest
          ? statusFilterCountsFromManifest(publicManifest, tab.id, nsfwMode)
          : null
      }
      onNeedFullData={() => ensureCategoryFull(tab.id)}
    />
  {/each}
{/if}