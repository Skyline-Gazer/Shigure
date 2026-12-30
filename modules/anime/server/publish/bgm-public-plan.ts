import type { UserSubjectCollection } from "@/types/bangumi";
import {
	type BgmPublicCategoryRef,
	type BgmPublicManifest,
	BGM_PUBLIC_SCHEMA_VERSION,
	chunkObjectKey,
	computeBgmPublicCategory,
	firstPageObjectKey,
	indexObjectKey,
	manifestKey,
	manifestPrevKey,
} from "./bgm-public";
import { sha256Hex, stableStringify } from "./hash";

export type BgmPublicCategoryPlan = {
	catKey: string;
	subjectType: number;
	categoryRef: BgmPublicCategoryRef;
	chunks: Awaited<ReturnType<typeof computeBgmPublicCategory>> extends infer T
		? T extends { chunks: infer C }
			? C
			: never
		: never;
	indexHash: string;
	firstPage: Awaited<ReturnType<typeof computeBgmPublicCategory>> extends infer T
		? T extends { firstPage: infer F }
			? F
			: never
		: never;
	indexUnchanged: boolean;
	firstPageUnchanged: boolean;
};

export async function planBgmPublicCategory(
	userId: string,
	subjectType: number,
	items: UserSubjectCollection[],
	layerRoot: string,
	prevCategoryRef: BgmPublicCategoryRef | undefined,
): Promise<BgmPublicCategoryPlan | null> {
	void userId;
	void layerRoot;
	const computed = await computeBgmPublicCategory(items, subjectType);
	if (!computed) return null;
	const { catKey, categoryRef, chunks, indexHash, firstPage } = computed;
	return {
		catKey,
		subjectType,
		categoryRef,
		chunks,
		indexHash,
		firstPage,
		indexUnchanged: prevCategoryRef?.indexHash === indexHash,
		firstPageUnchanged: prevCategoryRef?.firstPageHash === firstPage?.hash,
	};
}

export type MeasuredContentWrites = {
	newChunkKeys: string[];
	reusedChunkKeys: string[];
	newIndexKey: string | null;
	reusedIndex: boolean;
	newFirstPageKey: string | null;
	reusedFirstPage: boolean;
};

export function measureContentWrites(
	userId: string,
	layerRoot: string,
	plan: BgmPublicCategoryPlan,
	existingKeys: ReadonlySet<string>,
): MeasuredContentWrites {
	const newChunkKeys: string[] = [];
	const reusedChunkKeys: string[] = [];
	for (const [hash] of plan.chunks) {
		const key = chunkObjectKey(userId, hash, layerRoot);
		if (existingKeys.has(key)) reusedChunkKeys.push(key);
		else newChunkKeys.push(key);
	}

	let newIndexKey: string | null = null;
	const reusedIndex = plan.indexUnchanged;
	if (!plan.indexUnchanged) {
		newIndexKey = indexObjectKey(userId, plan.indexHash, layerRoot);
	}

	let newFirstPageKey: string | null = null;
	let reusedFirstPage = false;
	if (plan.firstPage) {
		const fpKey = firstPageObjectKey(userId, plan.firstPage.hash, layerRoot);
		if (plan.firstPageUnchanged) {
			reusedFirstPage = true;
		} else if (existingKeys.has(fpKey)) {
			reusedFirstPage = true;
		} else {
			newFirstPageKey = fpKey;
		}
	}

	return {
		newChunkKeys,
		reusedChunkKeys,
		newIndexKey,
		reusedIndex,
		newFirstPageKey,
		reusedFirstPage,
	};
}

export async function buildManifestRevision(
	userId: string,
	prevManifest: BgmPublicManifest | null,
	categories: Record<string, BgmPublicCategoryRef>,
): Promise<{
	revision: string;
	unchanged: boolean;
	nextManifest: BgmPublicManifest;
}> {
	const revisionPayload = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		userId,
		categories,
	};
	const revision = await sha256Hex(stableStringify(revisionPayload));
	const unchanged = prevManifest?.revision === revision;
	const nextManifest: BgmPublicManifest = {
		schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
		userId,
		updatedAt: unchanged
			? (prevManifest?.updatedAt ?? new Date().toISOString())
			: new Date().toISOString(),
		categories,
		previousRevision: unchanged
			? prevManifest?.previousRevision
			: prevManifest?.revision,
		revision,
	};
	return { revision, unchanged, nextManifest };
}

export type MeasuredManifestWrites = {
	wouldWriteManifest: boolean;
	wouldWriteManifestPrev: boolean;
	manifestKey: string;
	manifestPrevKey: string;
};

export function measureManifestWrites(
	userId: string,
	layerRoot: string,
	prevManifest: BgmPublicManifest | null,
	manifestUnchanged: boolean,
): MeasuredManifestWrites {
	return {
		wouldWriteManifest: !manifestUnchanged,
		wouldWriteManifestPrev: !manifestUnchanged && prevManifest !== null,
		manifestKey: manifestKey(userId, layerRoot),
		manifestPrevKey: manifestPrevKey(userId, layerRoot),
	};
}

export type BgmPublicLayerSimulation = {
	categories: Record<string, BgmPublicCategoryRef>;
	content: MeasuredContentWrites;
	perCategory: Array<{
		subjectType: number;
		catKey: string;
		writes: MeasuredContentWrites;
	}>;
	manifest: MeasuredManifestWrites & {
		revision: string;
		unchanged: boolean;
		prevRevision: string | null;
	};
};

export async function simulateBgmPublicLayerPublish(
	userId: string,
	subjectTypes: number[],
	loadItems: (subjectType: number) => Promise<UserSubjectCollection[] | null>,
	layerRoot: string,
	prevManifest: BgmPublicManifest | null,
	existingKeys: ReadonlySet<string>,
): Promise<BgmPublicLayerSimulation> {
	const nextCategories: Record<string, BgmPublicCategoryRef> = {
		...(prevManifest?.categories ?? {}),
	};
	const perCategory: BgmPublicLayerSimulation["perCategory"] = [];
	const mergedContent: MeasuredContentWrites = {
		newChunkKeys: [],
		reusedChunkKeys: [],
		newIndexKey: null,
		reusedIndex: true,
		newFirstPageKey: null,
		reusedFirstPage: true,
	};

	for (const subjectType of subjectTypes) {
		const items = await loadItems(subjectType);
		if (!items?.length) continue;
		const catKey = {
			1: "book",
			2: "anime",
			3: "music",
			4: "game",
			6: "real",
		}[subjectType];
		const prevRef = catKey ? nextCategories[catKey] : undefined;
		const plan = await planBgmPublicCategory(
			userId,
			subjectType,
			items,
			layerRoot,
			prevRef,
		);
		if (!plan) continue;
		const writes = measureContentWrites(userId, layerRoot, plan, existingKeys);
		perCategory.push({
			subjectType,
			catKey: plan.catKey,
			writes,
		});
		mergedContent.newChunkKeys.push(...writes.newChunkKeys);
		mergedContent.reusedChunkKeys.push(...writes.reusedChunkKeys);
		if (writes.newIndexKey) mergedContent.newIndexKey = writes.newIndexKey;
		if (!writes.reusedIndex) mergedContent.reusedIndex = false;
		if (writes.newFirstPageKey) {
			mergedContent.newFirstPageKey = writes.newFirstPageKey;
		}
		if (!writes.reusedFirstPage) mergedContent.reusedFirstPage = false;
		nextCategories[plan.catKey] = plan.categoryRef;
	}

	const { revision, unchanged } = await buildManifestRevision(
		userId,
		prevManifest,
		nextCategories,
	);
	const manifest = {
		...measureManifestWrites(userId, layerRoot, prevManifest, unchanged),
		revision,
		unchanged,
		prevRevision: prevManifest?.revision ?? null,
	};

	return {
		categories: nextCategories,
		content: mergedContent,
		perCategory,
		manifest,
	};
}

export function countNewContentObjects(writes: MeasuredContentWrites): number {
	let n = writes.newChunkKeys.length;
	if (writes.newIndexKey) n += 1;
	if (writes.newFirstPageKey) n += 1;
	return n;
}

export function imageIndexKeyForId(imageId: string): string {
	return `meta/bgm/images/${imageId}.json`;
}

export type ImageListMeasurement = {
	method: "measured_list_api";
	uniqueRewrittenImageIds: number;
	listedMetaImageIndexKeys: number;
	listedImageEntityKeys: number;
	imageIndexExistsCount: number;
	imageEntityExistsCount: number;
	imageEntityOnlyMissingIndexCount: number;
	imageMissingBothCount: number;
	imageIndexOnlyMissingEntityCount: number;
	imageMissingIndexCount: number;
	scopeNote: string;
	sample?: {
		sampleSize: number;
		populationSize: number;
		indexHitRate: number;
		entityHitRate: number;
		sampleIds: string[];
	};
};

export function measureImageIdsAgainstListedKeys(
	imageIds: ReadonlySet<string>,
	listedKeys: ReadonlySet<string>,
	options?: { sampleSize?: number },
): ImageListMeasurement {
	const ids = [...imageIds];
	const sampleSize = options?.sampleSize;
	const useSample =
		sampleSize !== undefined && sampleSize > 0 && sampleSize < ids.length;
	const probeIds = useSample ? ids.slice(0, sampleSize) : ids;

	let indexExists = 0;
	let entityExists = 0;
	let indexOnlyNoEntity = 0;
	let missingIndex = 0;
	let entityOnly = 0;

	const BGM_ENTITY_PREFIX = "bgm/images/";
	const entityIds = new Set<string>();
	for (const key of listedKeys) {
		if (!key.startsWith(BGM_ENTITY_PREFIX)) continue;
		const rest = key.slice(BGM_ENTITY_PREFIX.length);
		const dot = rest.indexOf(".");
		if (dot === 64 && /^(jpg|webp|png|gif)$/.test(rest.slice(dot + 1))) entityIds.add(rest.slice(0, 64));
	}

	for (const id of probeIds) {
		const idxKey = imageIndexKeyForId(id);
		if (!listedKeys.has(idxKey)) {
			missingIndex += 1;
			if (entityIds.has(id)) entityOnly++;
			continue;
		}
		indexExists += 1;
		if (entityIds.has(id)) entityExists += 1;
		else indexOnlyNoEntity += 1;
	}

	const listedMetaImageIndexKeys = [...listedKeys].filter((k) =>
		k.startsWith("meta/bgm/images/"),
	).length;
	const listedImageEntityKeys = [...listedKeys].filter((k) =>
		k.startsWith(BGM_ENTITY_PREFIX),
	).length;

	const scopeNote = useSample
		? `Counts for index/entity are over sample of ${probeIds.length}/${ids.length} ids; listedKey counts are full prefix list.`
		: "Full population measured against listed keys (no object bodies downloaded).";

	return {
		method: "measured_list_api",
		uniqueRewrittenImageIds: ids.length,
		listedMetaImageIndexKeys,
		listedImageEntityKeys,
		imageIndexExistsCount: indexExists,
		imageEntityExistsCount: entityExists + entityOnly,
		imageEntityOnlyMissingIndexCount: entityOnly,
		imageMissingBothCount: missingIndex - entityOnly,
		imageIndexOnlyMissingEntityCount: indexOnlyNoEntity,
		imageMissingIndexCount: missingIndex,
		scopeNote,
		...(useSample
			? {
					sample: {
						sampleSize: probeIds.length,
						populationSize: ids.length,
						indexHitRate: probeIds.length
							? indexExists / probeIds.length
							: 0,
						entityHitRate: probeIds.length
							? (entityExists + entityOnly) / probeIds.length
							: 0,
						sampleIds: probeIds.slice(0, 10),
					},
				}
			: {}),
	};
}