import type { UserSubjectCollection } from "@/types/bangumi";
import type { NsfwMode } from "@/types/nsfw";
import { formatCacheTimestamp } from "@/utils/client-json-cache";
import { fetchJsonWithOneRetry } from "@/utils/network-fetch";
import { filterBangumiNsfw } from "@/utils/nsfw-utils";

export type BgmPublicCategoryRef = {
	indexHash: string;
	total: number;
	visible: number;
	stats?: Record<string, number>;
	visibleStats?: Record<string, number>;
	firstPageHash?: string;
};

export type BgmPublicManifest = {
	revision: string;
	categories: Record<string, BgmPublicCategoryRef>;
};

export type BangumiStatusFilterCounts = {
	all: number;
	wish: number;
	collect: number;
	doing: number;
	on_hold: number;
	dropped: number;
	/** False when hide mode and manifest lacks visibleStats (only `all` is reliable). */
	statusBreakdownTrusted: boolean;
};

type BgmPublicIndex = {
	entries: Array<{ id: number; o: number; t: number; ch: string }>;
};

type BgmPublicChunk = {
	cards: Record<string, UserSubjectCollection>;
};

type BgmPublicFirstPage = {
	cards: UserSubjectCollection[];
};

const categoryKeyBySubjectType: Record<number, string> = {
	1: "book",
	2: "anime",
	3: "music",
	4: "game",
	6: "real",
};

const subjectTypeByCategoryKey: Record<string, number> = {
	book: 1,
	anime: 2,
	music: 3,
	game: 4,
	real: 6,
};

type TimedCache<T> = { data: T; fetchedAt: number };

const manifestCache = new Map<
	string,
	{ rev: string; data: BgmPublicManifest; fetchedAt: number }
>();
const indexCache = new Map<string, TimedCache<BgmPublicIndex>>();
const chunkCache = new Map<string, TimedCache<BgmPublicChunk>>();
const firstPageCache = new Map<string, TimedCache<BgmPublicFirstPage>>();

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
	return fetchJsonWithOneRetry<T>(url, {
		headers: { Accept: "application/json" },
		cache: "no-cache",
		signal,
	});
}

async function fetchJsonWithSessionStale<T>(
	url: string,
	cache: Map<string, TimedCache<T>>,
	cacheKey: string,
	signal?: AbortSignal,
): Promise<T> {
	const cached = cache.get(cacheKey);
	try {
		const data = await fetchJson<T>(url, signal);
		cache.set(cacheKey, { data, fetchedAt: Date.now() });
		return data;
	} catch (err) {
		if (cached) return cached.data;
		throw err;
	}
}

export function formatPublicLoaderCacheTime(fetchedAt: number): string {
	return formatCacheTimestamp(fetchedAt);
}

function normalizeBase(apiBase: string): string {
	return apiBase.replace(/\/$/, "");
}

export function categoryCountFromManifest(
	manifest: BgmPublicManifest,
	catKey: string,
	nsfwMode: NsfwMode,
): number {
	const ref = manifest.categories[catKey];
	if (!ref) return 0;
	return nsfwMode === "hide" ? ref.visible : ref.total;
}

function statsToFilterCounts(
	stats: Record<string, number>,
	all: number,
	statusBreakdownTrusted: boolean,
): BangumiStatusFilterCounts {
	return {
		all,
		wish: stats["1"] ?? 0,
		collect: stats["2"] ?? 0,
		doing: stats["3"] ?? 0,
		on_hold: stats["4"] ?? 0,
		dropped: stats["5"] ?? 0,
		statusBreakdownTrusted,
	};
}

/** Status filter counts for a category from manifest (full collection, not first page). */
export function statusFilterCountsFromManifest(
	manifest: BgmPublicManifest,
	catKey: string,
	nsfwMode: NsfwMode,
): BangumiStatusFilterCounts | null {
	const ref = manifest.categories[catKey];
	if (!ref) return null;
	const useVisible = nsfwMode === "hide";
	const all = useVisible ? ref.visible : ref.total;
	if (useVisible && ref.visibleStats) {
		return statsToFilterCounts(ref.visibleStats, all, true);
	}
	if (!useVisible && ref.stats) {
		return statsToFilterCounts(ref.stats, all, true);
	}
	if (useVisible && ref.stats) {
		const sum = Object.values(ref.stats).reduce((acc, n) => acc + n, 0);
		if (sum === all) {
			return statsToFilterCounts(ref.stats, all, true);
		}
		return {
			all,
			wish: 0,
			collect: 0,
			doing: 0,
			on_hold: 0,
			dropped: 0,
			statusBreakdownTrusted: false,
		};
	}
	if (ref.stats) {
		return statsToFilterCounts(ref.stats, all, true);
	}
	return null;
}

export async function loadManifest(
	apiBase: string,
	signal?: AbortSignal,
): Promise<BgmPublicManifest> {
	const base = normalizeBase(apiBase);
	const url = `${base}/manifest.json`;
	const cached = manifestCache.get(base);
	try {
		const data = await fetchJson<BgmPublicManifest>(url, signal);
		if (cached?.rev === data.revision) {
			return cached.data;
		}
		manifestCache.set(base, {
			rev: data.revision,
			data,
			fetchedAt: Date.now(),
		});
		return data;
	} catch (err) {
		if (cached) return cached.data;
		throw err;
	}
}

export function getManifestCacheTimestamp(apiBase: string): number | null {
	const base = normalizeBase(apiBase);
	return manifestCache.get(base)?.fetchedAt ?? null;
}

export async function loadBangumiFirstPagePublic(
	apiBase: string,
	firstPageHash: string,
	signal?: AbortSignal,
): Promise<UserSubjectCollection[]> {
	const base = normalizeBase(apiBase);
	const ck = `${base}:${firstPageHash}`;
	const data = await fetchJsonWithSessionStale<BgmPublicFirstPage>(
		`${base}/firstpages/${firstPageHash}.json`,
		firstPageCache,
		ck,
		signal,
	);
	return data.cards;
}

/** Cold start for anime + hide: manifest (cached) + first page snapshot. */
export async function loadAnimeHideColdStartPublic(
	apiBase: string,
	signal?: AbortSignal,
	manifestOverride?: BgmPublicManifest,
): Promise<{ manifest: BgmPublicManifest; items: UserSubjectCollection[] }> {
	const manifest = manifestOverride ?? (await loadManifest(apiBase, signal));
	const ref = manifest.categories.anime;
	if (!ref?.firstPageHash) {
		throw new Error("FIRST_PAGE_UNAVAILABLE");
	}
	const items = await loadBangumiFirstPagePublic(
		apiBase,
		ref.firstPageHash,
		signal,
	);
	return { manifest, items };
}

export async function loadBangumiCategoryPublic(
	apiBase: string,
	subjectType: number,
	nsfwMode: NsfwMode,
	options?: { offset?: number; limit?: number; signal?: AbortSignal },
): Promise<UserSubjectCollection[]> {
	const manifest = await loadManifest(apiBase, options?.signal);
	const catKey = categoryKeyBySubjectType[subjectType];
	if (!catKey) return [];
	const ref = manifest.categories[catKey];
	if (!ref || ref.total === 0) return [];

	const base = normalizeBase(apiBase);
	const indexKey = `${base}:${ref.indexHash}`;
	const indexData = await fetchJsonWithSessionStale<BgmPublicIndex>(
		`${base}/indexes/${ref.indexHash}.json`,
		indexCache,
		indexKey,
		options?.signal,
	);

	const offset = options?.offset ?? 0;
	const limit = options?.limit ?? indexData.entries.length;
	const slice = indexData.entries.slice(offset, offset + limit);
	const chunkHashes = [...new Set(slice.map((e) => e.ch).filter(Boolean))];

	const cardsById = new Map<number, UserSubjectCollection>();
	await Promise.all(
		chunkHashes.map(async (hash) => {
			const ck = `${base}:${hash}`;
			const chunkData = await fetchJsonWithSessionStale<BgmPublicChunk>(
				`${base}/chunks/${hash}.json`,
				chunkCache,
				ck,
				options?.signal,
			);
			for (const card of Object.values(chunkData.cards)) {
				cardsById.set(card.subject_id, card);
			}
		}),
	);

	const ordered: UserSubjectCollection[] = [];
	for (const entry of slice) {
		const card = cardsById.get(entry.id);
		if (card) ordered.push(card);
	}
	return filterBangumiNsfw(ordered, nsfwMode);
}

export async function loadCategoryColdStartPublic(
	apiBase: string,
	catKey: string,
	nsfwMode: NsfwMode,
	options?: { signal?: AbortSignal; manifest?: BgmPublicManifest },
): Promise<UserSubjectCollection[]> {
	if (catKey === "anime" && nsfwMode === "hide") {
		try {
			const { items } = await loadAnimeHideColdStartPublic(
				apiBase,
				options?.signal,
				options?.manifest,
			);
			return items;
		} catch (err) {
			if (
				!(err instanceof Error && err.message === "FIRST_PAGE_UNAVAILABLE")
			) {
				throw err;
			}
		}
	}
	const subjectType = subjectTypeByCategoryKey[catKey];
	if (subjectType === undefined) return [];
	return loadBangumiCategoryPublic(apiBase, subjectType, nsfwMode, {
		offset: 0,
		limit: 72,
		signal: options?.signal,
	});
}

export async function loadFullCategoryPublic(
	apiBase: string,
	subjectType: number,
	nsfwMode: NsfwMode,
	signal?: AbortSignal,
): Promise<UserSubjectCollection[]> {
	const manifest = await loadManifest(apiBase, signal);
	const catKey = categoryKeyBySubjectType[subjectType];
	const ref = catKey ? manifest.categories[catKey] : undefined;
	if (!ref) return [];
	const pageSize = 120;
	const all: UserSubjectCollection[] = [];
	for (let offset = 0; offset < ref.total; offset += pageSize) {
		const batch = await loadBangumiCategoryPublic(
			apiBase,
			subjectType,
			"off",
			{ offset, limit: pageSize, signal },
		);
		all.push(...batch);
	}
	return filterBangumiNsfw(all, nsfwMode);
}

export async function loadFullCategoryByKeyPublic(
	apiBase: string,
	catKey: string,
	nsfwMode: NsfwMode,
	signal?: AbortSignal,
): Promise<UserSubjectCollection[]> {
	const subjectType = subjectTypeByCategoryKey[catKey];
	if (subjectType === undefined) return [];
	return loadFullCategoryPublic(apiBase, subjectType, nsfwMode, signal);
}

export function clearPublicLoaderSessionCache(): void {
	manifestCache.clear();
	indexCache.clear();
	chunkCache.clear();
	firstPageCache.clear();
}