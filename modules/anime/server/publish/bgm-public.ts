import type { CollectionType, UserSubjectCollection } from "@/types/bangumi";
import { mergeBgmImageSourcesMap, previewImageSourcesKey, rewriteLazyCdnUrls } from "../images";
import { r2GetJson, r2PutJson } from "../r2-store";
import {
	BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT,
	BGM_PUBLIC_LAYER_DEFAULT_ROOT,
	publicPrefixFor,
} from "./bgm-public-layer";
import { sha256Hex, stableStringify } from "./hash";

export const BGM_PUBLIC_SCHEMA_VERSION = 1;
export const BGM_CHUNK_SLOTS = 6;
export const FIRST_PAGE_VISIBLE_LIMIT = 30;

const categoryKeyBySubjectType: Record<number, string> = {
	1: "book",
	2: "anime",
	3: "music",
	4: "game",
	6: "real",
};

export type BgmPublicIndexEntry = {
	id: number;
	o: number;
	t: CollectionType;
	ch: string;
};

export type BgmPublicIndex = {
	schemaVersion: typeof BGM_PUBLIC_SCHEMA_VERSION;
	subjectType: number;
	entries: BgmPublicIndexEntry[];
};

export type BgmPublicChunkCard = UserSubjectCollection;

export type BgmPublicChunk = {
	schemaVersion: typeof BGM_PUBLIC_SCHEMA_VERSION;
	cards: Record<string, BgmPublicChunkCard>;
};

export type BgmPublicFirstPage = {
	schemaVersion: typeof BGM_PUBLIC_SCHEMA_VERSION;
	subjectType: number;
	cards: BgmPublicChunkCard[];
};

export type BgmPublicCategoryRef = {
	subjectType: number;
	indexHash: string;
	total: number;
	visible: number;
	stats: Record<string, number>;
	/** Per-status counts for visible (non-NSFW) items when hide mode needs accurate tabs. */
	visibleStats?: Record<string, number>;
	/** Content hash of ordered visible-first cards (anime hide cold start). */
	firstPageHash?: string;
};

export type BgmPublicManifest = {
	schemaVersion: typeof BGM_PUBLIC_SCHEMA_VERSION;
	revision: string;
	userId: string;
	updatedAt: string;
	categories: Record<string, BgmPublicCategoryRef>;
	previousRevision?: string;
};

export function publicPrefix(
	userId: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return publicPrefixFor(userId, layerRoot);
}

export function manifestKey(
	userId: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return `${publicPrefix(userId, layerRoot)}manifest.json`;
}

export function manifestPrevKey(
	userId: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return `${publicPrefix(userId, layerRoot)}manifest.prev.json`;
}

export function indexObjectKey(
	userId: string,
	hash: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return `${publicPrefix(userId, layerRoot)}indexes/${hash}.json`;
}

export function chunkObjectKey(
	userId: string,
	hash: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return `${publicPrefix(userId, layerRoot)}chunks/${hash}.json`;
}

export function firstPageObjectKey(
	userId: string,
	hash: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	return `${publicPrefix(userId, layerRoot)}firstpages/${hash}.json`;
}

function chunkSlot(subjectId: number): number {
	return Math.abs(subjectId) % BGM_CHUNK_SLOTS;
}

function isVisible(item: UserSubjectCollection): boolean {
	return item.subject?.nsfw === false;
}

export function collectionStats(
	items: UserSubjectCollection[],
): Record<string, number> {
	const stats: Record<string, number> = {
		"1": 0,
		"2": 0,
		"3": 0,
		"4": 0,
		"5": 0,
	};
	for (const item of items) {
		const k = String(item.type);
		if (k in stats) stats[k] += 1;
	}
	return stats;
}

export type ComputedBgmPublicCategory = {
	catKey: string;
	publishItems: UserSubjectCollection[];
	categoryRef: BgmPublicCategoryRef;
	index: BgmPublicIndex;
	chunks: Map<string, BgmPublicChunk>;
	indexHash: string;
	firstPage: { body: BgmPublicFirstPage; hash: string } | null;
};

/** Shared with dry-run: rewrite, hashes, and manifest category ref (incl. stats / visibleStats). */
export async function computeBgmPublicCategory(
	items: UserSubjectCollection[],
	subjectType: number,
): Promise<ComputedBgmPublicCategory | null> {
	const catKey = categoryKeyBySubjectType[subjectType];
	if (!catKey) return null;

	const publishItems = await rewriteLazyCdnUrls(items, "bgm");
	const { index, chunks, indexHash } = await buildPublicCategory(
		publishItems,
		subjectType,
	);
	const visibleItems = publishItems.filter(isVisible);
	const firstPage =
		catKey === "anime"
			? await buildFirstPageVisible(publishItems, subjectType)
			: null;
	const categoryRef: BgmPublicCategoryRef = {
		subjectType,
		indexHash,
		total: publishItems.length,
		visible: visibleItems.length,
		stats: collectionStats(items),
		visibleStats: collectionStats(visibleItems),
		firstPageHash: firstPage?.hash,
	};

	return {
		catKey,
		publishItems,
		categoryRef,
		index,
		chunks,
		indexHash,
		firstPage,
	};
}

function slimCard(item: UserSubjectCollection): BgmPublicChunkCard {
	const sub = item.subject;
	return {
		subject_id: item.subject_id,
		subject_type: item.subject_type,
		type: item.type,
		rate: item.rate,
		tags: item.tags,
		ep_status: item.ep_status,
		vol_status: item.vol_status,
		updated_at: item.updated_at,
		private: item.private,
		comment: item.comment ?? null,
		subject: sub
			? {
					id: sub.id,
					type: sub.type,
					name: sub.name,
					name_cn: sub.name_cn,
					short_summary: sub.short_summary,
					date: sub.date,
					images: sub.images,
					volumes: sub.volumes,
					eps: sub.eps,
					collection_total: sub.collection_total,
					score: sub.score,
					rank: sub.rank,
					tags: sub.tags,
					nsfw: sub.nsfw,
				}
			: (sub as never),
	};
}

export async function buildPublicCategory(
	items: UserSubjectCollection[],
	subjectType: number,
): Promise<{
	index: BgmPublicIndex;
	chunks: Map<string, BgmPublicChunk>;
	indexHash: string;
}> {
	const slots: BgmPublicChunkCard[][] = Array.from(
		{ length: BGM_CHUNK_SLOTS },
		() => [],
	);
	for (const item of items) {
		slots[chunkSlot(item.subject_id)]!.push(slimCard(item));
	}

	const chunks = new Map<string, BgmPublicChunk>();
	const idToChunkHash = new Map<number, string>();

	for (const slotItems of slots) {
		if (slotItems.length === 0) continue;
		const cards: Record<string, BgmPublicChunkCard> = {};
		for (const card of slotItems) {
			cards[String(card.subject_id)] = card;
		}
		const chunkBody: BgmPublicChunk = {
			schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
			cards,
		};
		const hash = await sha256Hex(stableStringify(chunkBody));
		chunks.set(hash, chunkBody);
		for (const card of slotItems) {
			idToChunkHash.set(card.subject_id, hash);
		}
	}

	const entries: BgmPublicIndexEntry[] = items.map((item, o) => ({
		id: item.subject_id,
		o,
		t: item.type,
		ch: idToChunkHash.get(item.subject_id) ?? "",
	}));

	const index: BgmPublicIndex = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		subjectType,
		entries,
	};
	const indexHash = await sha256Hex(stableStringify(index));

	return { index, chunks, indexHash };
}

export async function buildFirstPageVisible(
	items: UserSubjectCollection[],
	subjectType: number,
): Promise<{ body: BgmPublicFirstPage; hash: string } | null> {
	const visible = items.filter(isVisible);
	if (visible.length === 0) return null;
	const cards = visible
		.slice(0, FIRST_PAGE_VISIBLE_LIMIT)
		.map((item) => slimCard(item));
	const body: BgmPublicFirstPage = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		subjectType,
		cards,
	};
	const hash = await sha256Hex(stableStringify(body));
	return { body, hash };
}

export type PublishBgmPublicResult = {
	wroteManifest: boolean;
	wroteIndexes: number;
	wroteChunks: number;
	reusedChunks: number;
	reusedIndex: boolean;
	wroteFirstPages: number;
	reusedFirstPage: boolean;
};

export type PublishBgmPublicOptions = {
	layerRoot?: string;
};

export async function publishBgmPublicCategory(
	bucket: R2Bucket,
	userId: string,
	subjectType: number,
	items: UserSubjectCollection[],
	options?: PublishBgmPublicOptions,
): Promise<PublishBgmPublicResult> {
	const layerRoot = options?.layerRoot ?? BGM_PUBLIC_LAYER_DEFAULT_ROOT;
	// Integration preview must not write shared production meta (image_sources, etc.).
	await mergeBgmImageSourcesMap(bucket, items,
		layerRoot === BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT ? previewImageSourcesKey : undefined,
	);
	const computed = await computeBgmPublicCategory(items, subjectType);
	if (!computed) {
		return {
			wroteManifest: false,
			wroteIndexes: 0,
			wroteChunks: 0,
			reusedChunks: 0,
			reusedIndex: false,
			wroteFirstPages: 0,
			reusedFirstPage: false,
		};
	}
	const {
		catKey,
		categoryRef,
		index,
		chunks,
		indexHash,
		firstPage,
	} = computed;

	const prevManifest = await r2GetJson<BgmPublicManifest>(
		bucket,
		manifestKey(userId, layerRoot),
	);
	const nextCategories = { ...(prevManifest?.categories ?? {}) };
	const prevRef = nextCategories[catKey];
	const indexUnchanged = prevRef?.indexHash === indexHash;

	let wroteChunks = 0;
	let reusedChunks = 0;
	for (const [hash, chunk] of chunks) {
		const key = chunkObjectKey(userId, hash, layerRoot);
		const existing = await bucket.head(key);
		if (existing) {
			reusedChunks += 1;
			continue;
		}
		await r2PutJson(bucket, key, chunk);
		wroteChunks += 1;
	}

	let wroteIndexes = 0;
	if (!indexUnchanged) {
		await r2PutJson(bucket, indexObjectKey(userId, indexHash, layerRoot), index);
		wroteIndexes = 1;
	}

	let wroteFirstPages = 0;
	let reusedFirstPage = false;
	if (firstPage) {
		const fpKey = firstPageObjectKey(userId, firstPage.hash, layerRoot);
		const prevFp = prevRef?.firstPageHash;
		const fpUnchanged = prevFp === firstPage.hash;
		if (fpUnchanged) {
			reusedFirstPage = true;
		} else {
			const head = await bucket.head(fpKey);
			if (head) {
				reusedFirstPage = true;
			} else {
				await r2PutJson(bucket, fpKey, firstPage.body);
				wroteFirstPages = 1;
			}
		}
	}

	nextCategories[catKey] = categoryRef;

	const revisionPayload = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		userId,
		categories: nextCategories,
	};
	const revision = await sha256Hex(stableStringify(revisionPayload));
	const manifestUnchanged = prevManifest?.revision === revision;

	const nextManifest: BgmPublicManifest = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		userId,
		updatedAt: manifestUnchanged
			? (prevManifest?.updatedAt ?? new Date().toISOString())
			: new Date().toISOString(),
		categories: nextCategories,
		previousRevision: manifestUnchanged
			? prevManifest?.previousRevision
			: prevManifest?.revision,
		revision,
	};
	if (manifestUnchanged) {
		return {
			wroteManifest: false,
			wroteIndexes,
			wroteChunks,
			reusedChunks,
			reusedIndex: indexUnchanged,
			wroteFirstPages,
			reusedFirstPage,
		};
	}

	if (prevManifest) {
		await r2PutJson(bucket, manifestPrevKey(userId, layerRoot), prevManifest);
	}
	await r2PutJson(bucket, manifestKey(userId, layerRoot), nextManifest);

	return {
		wroteManifest: true,
		wroteIndexes,
		wroteChunks,
		reusedChunks,
		reusedIndex: indexUnchanged,
		wroteFirstPages,
		reusedFirstPage,
	};
}