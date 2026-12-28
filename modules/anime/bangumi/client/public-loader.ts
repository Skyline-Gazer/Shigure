import type { UserSubjectCollection } from "@/types/bangumi";
import type { NsfwMode } from "@/types/nsfw";
import { filterBangumiNsfw } from "@/utils/nsfw-utils";

type BgmPublicCategoryRef = {
	indexHash: string;
	total: number;
	visible: number;
	firstPageHash?: string;
};

type BgmPublicManifest = {
	revision: string;
	categories: Record<string, BgmPublicCategoryRef>;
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

const manifestCache = new Map<string, { rev: string; data: BgmPublicManifest }>();
const indexCache = new Map<string, BgmPublicIndex>();
const chunkCache = new Map<string, BgmPublicChunk>();
const firstPageCache = new Map<string, BgmPublicFirstPage>();

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
	const resp = await fetch(url, {
		headers: { Accept: "application/json" },
		cache: "no-cache",
		signal,
	});
	if (!resp.ok) {
		const body = await resp.text().catch(() => "");
		throw new Error(`HTTP ${resp.status}${body ? `: ${body.slice(0, 120)}` : ""}`);
	}
	return resp.json() as Promise<T>;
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

export async function loadManifest(
	apiBase: string,
	signal?: AbortSignal,
): Promise<BgmPublicManifest> {
	const base = normalizeBase(apiBase);
	const url = `${base}/manifest.json`;
	const cached = manifestCache.get(base);
	const data = await fetchJson<BgmPublicManifest>(url, signal);
	if (cached?.rev === data.revision) {
		return cached.data;
	}
	manifestCache.set(base, { rev: data.revision, data });
	return data;
}

export async function loadBangumiFirstPagePublic(
	apiBase: string,
	firstPageHash: string,
	signal?: AbortSignal,
): Promise<UserSubjectCollection[]> {
	const base = normalizeBase(apiBase);
	const ck = `${base}:${firstPageHash}`;
	let page = firstPageCache.get(ck);
	if (!page) {
		page = await fetchJson<BgmPublicFirstPage>(
			`${base}/firstpages/${firstPageHash}.json`,
			signal,
		);
		firstPageCache.set(ck, page);
	}
	return page.cards;
}

/** Cold start for anime + hide: manifest (cached) + first page snapshot. */
export async function loadAnimeHideColdStartPublic(
	apiBase: string,
	signal?: AbortSignal,
): Promise<{ manifest: BgmPublicManifest; items: UserSubjectCollection[] }> {
	const manifest = await loadManifest(apiBase, signal);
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
	let index = indexCache.get(indexKey);
	if (!index) {
		index = await fetchJson<BgmPublicIndex>(
			`${base}/indexes/${ref.indexHash}.json`,
			options?.signal,
		);
		indexCache.set(indexKey, index);
	}

	const offset = options?.offset ?? 0;
	const limit = options?.limit ?? index.entries.length;
	const slice = index.entries.slice(offset, offset + limit);
	const chunkHashes = [...new Set(slice.map((e) => e.ch).filter(Boolean))];

	const cardsById = new Map<number, UserSubjectCollection>();
	await Promise.all(
		chunkHashes.map(async (hash) => {
			const ck = `${base}:${hash}`;
			let chunk = chunkCache.get(ck);
			if (!chunk) {
				chunk = await fetchJson<BgmPublicChunk>(
					`${base}/chunks/${hash}.json`,
					options?.signal,
				);
				chunkCache.set(ck, chunk);
			}
			for (const card of Object.values(chunk.cards)) {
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
	options?: { signal?: AbortSignal },
): Promise<UserSubjectCollection[]> {
	if (catKey === "anime" && nsfwMode === "hide") {
		try {
			const { items } = await loadAnimeHideColdStartPublic(
				apiBase,
				options?.signal,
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