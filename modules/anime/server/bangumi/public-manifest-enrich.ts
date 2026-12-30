import type { UserSubjectCollection } from "@/types/bangumi";
import {
	type BgmPublicCategoryRef,
	type BgmPublicChunk,
	type BgmPublicIndex,
	type BgmPublicManifest,
	chunkObjectKey,
	indexObjectKey,
} from "../publish/bgm-public";
import { r2GetJson } from "../r2-store";

const enrichedByRevision = new Map<string, BgmPublicManifest>();

function isVisible(item: UserSubjectCollection): boolean {
	return item.subject?.nsfw === false;
}

function collectionStats(items: UserSubjectCollection[]): Record<string, number> {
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

async function visibleStatsForCategory(
	bucket: R2Bucket,
	userId: string,
	ref: BgmPublicCategoryRef,
	layerRoot: string,
): Promise<Record<string, number> | null> {
	if (ref.visibleStats) return ref.visibleStats;
	if (ref.visible === ref.total && ref.stats) {
		return ref.stats;
	}
	if (ref.visible === 0) {
		return { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
	}

	const index = await r2GetJson<BgmPublicIndex>(
		bucket,
		indexObjectKey(userId, ref.indexHash, layerRoot),
	);
	if (!index?.entries?.length) return null;

	const chunkHashes = [...new Set(index.entries.map((e) => e.ch).filter(Boolean))];
	const cardsById = new Map<number, UserSubjectCollection>();
	await Promise.all(
		chunkHashes.map(async (hash) => {
			const chunk = await r2GetJson<BgmPublicChunk>(
				bucket,
				chunkObjectKey(userId, hash, layerRoot),
			);
			if (!chunk?.cards) return;
			for (const card of Object.values(chunk.cards)) {
				cardsById.set(card.subject_id, card);
			}
		}),
	);

	const visibleItems: UserSubjectCollection[] = [];
	for (const entry of index.entries) {
		const card = cardsById.get(entry.id);
		if (card && isVisible(card)) visibleItems.push(card);
	}
	return collectionStats(visibleItems);
}

/** Inject `visibleStats` for clients when older manifests omit it (read-only R2). */
export async function enrichBgmPublicManifestVisibleStats(
	bucket: R2Bucket,
	userId: string,
	manifest: BgmPublicManifest,
	layerRoot: string,
): Promise<BgmPublicManifest> {
	const cached = enrichedByRevision.get(manifest.revision);
	if (cached) return cached;

	let needsWrite = false;
	const categories: Record<string, BgmPublicCategoryRef> = {
		...manifest.categories,
	};

	for (const [catKey, ref] of Object.entries(manifest.categories)) {
		if (!ref || ref.visibleStats) continue;
		const computed = await visibleStatsForCategory(
			bucket,
			userId,
			ref,
			layerRoot,
		);
		if (!computed) continue;
		categories[catKey] = { ...ref, visibleStats: computed };
		needsWrite = true;
	}

	if (!needsWrite) {
		enrichedByRevision.set(manifest.revision, manifest);
		return manifest;
	}

	const enriched: BgmPublicManifest = { ...manifest, categories };
	enrichedByRevision.set(manifest.revision, enriched);
	return enriched;
}