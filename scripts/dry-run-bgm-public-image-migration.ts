/**
 * Production Bangumi public layer migration dry-run (read-only R2 via wrangler).
 */
import { mergeBgmNsfwFromCache } from "../modules/anime/server/bangumi/nsfw";
import { collectUniqueBgmImageIds } from "../modules/anime/server/bgm-image-ids";
import { isAllowedImageUrl } from "../modules/anime/server/image-core";
import type { ImageIndexEntry } from "../modules/anime/server/images";
import {
	collectUrls,
	imageIndexKey,
	rewriteLazyCdnUrls,
} from "../modules/anime/server/images";
import {
	buildFirstPageVisible,
	buildPublicCategory,
	chunkObjectKey,
	firstPageObjectKey,
	indexObjectKey,
	manifestKey,
	type BgmPublicManifest,
	BGM_PUBLIC_SCHEMA_VERSION,
	type BgmPublicCategoryRef,
} from "../modules/anime/server/publish/bgm-public";
import { BGM_PUBLIC_LAYER_DEFAULT_ROOT } from "../modules/anime/server/publish/bgm-public-layer";
import {
	sha256Hex,
	stableStringify,
} from "../modules/anime/server/publish/hash";
import {
	bgmActivePointerKey,
	r2GetJson,
	readActiveSnapshot,
} from "../modules/anime/server/r2-store";
import type { UserSubjectCollection } from "../src/types/bangumi";
import animeGatewayManifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};
import {
	wranglerR2ObjectExists,
	WranglerR2Bucket,
} from "./lib/wrangler-r2-bucket";

const categoryKeyBySubjectType: Record<number, string> = {
	1: "book",
	2: "anime",
	3: "music",
	4: "game",
	6: "real",
};

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("Bangumi not in manifest");
		process.exit(1);
	}

	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
	const w = bucket as unknown as WranglerR2Bucket;

	try {
		const prevManifest = await r2GetJson<BgmPublicManifest>(
			bucket,
			manifestKey(cfg.userId, BGM_PUBLIC_LAYER_DEFAULT_ROOT),
		);

		let upstreamUrlFieldCount = 0;
		const uniqueUpstreamIds = new Set<string>();
		const uniqueRewrittenIds = new Set<string>();

		let newChunkPuts = 0;
		let reusedChunks = 0;
		let newIndexPuts = 0;
		let newFirstPagePuts = 0;
		let reusedFirstPages = 0;

		const nextCategories: Record<string, BgmPublicCategoryRef> = {
			...(prevManifest?.categories ?? {}),
		};

		for (const subjectType of cfg.subjectTypes) {
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				bgmActivePointerKey(cfg.userId, subjectType),
			);
			if (!snap?.data?.length) continue;

			await mergeBgmNsfwFromCache(bucket, snap.data);

			for (const url of collectUrls(snap.data)) {
				if (isAllowedImageUrl(url)) upstreamUrlFieldCount += 1;
			}
			for (const id of await collectUniqueBgmImageIds(snap.data)) {
				uniqueUpstreamIds.add(id);
			}

			const publishItems = await rewriteLazyCdnUrls(snap.data, "bgm");
			for (const id of await collectUniqueBgmImageIds(publishItems)) {
				uniqueRewrittenIds.add(id);
			}

			const { index, chunks, indexHash } = await buildPublicCategory(
				publishItems,
				subjectType,
			);
			const visibleItems = publishItems.filter(
				(i) => i.subject?.nsfw === false,
			);
			const firstPage =
				categoryKeyBySubjectType[subjectType] === "anime"
					? await buildFirstPageVisible(publishItems, subjectType)
					: null;

			const catKey = categoryKeyBySubjectType[subjectType];
			if (!catKey) continue;

			for (const [hash] of chunks) {
				const key = chunkObjectKey(
					cfg.userId,
					hash,
					BGM_PUBLIC_LAYER_DEFAULT_ROOT,
				);
				if (await bucket.head(key)) reusedChunks += 1;
				else newChunkPuts += 1;
			}

			const prevRef = prevManifest?.categories[catKey];
			if (!prevRef || prevRef.indexHash !== indexHash) {
				const indexKey = indexObjectKey(
					cfg.userId,
					indexHash,
					BGM_PUBLIC_LAYER_DEFAULT_ROOT,
				);
				if (await bucket.head(indexKey)) {
					/* content-addressed reuse */
				} else {
					newIndexPuts += 1;
				}
			}

			if (firstPage) {
				const fpKey = firstPageObjectKey(
					cfg.userId,
					firstPage.hash,
					BGM_PUBLIC_LAYER_DEFAULT_ROOT,
				);
				if (
					prevRef?.firstPageHash === firstPage.hash ||
					(await bucket.head(fpKey))
				) {
					reusedFirstPages += 1;
				} else {
					newFirstPagePuts += 1;
				}
			}

			nextCategories[catKey] = {
				subjectType,
				indexHash,
				total: publishItems.length,
				visible: visibleItems.length,
				stats: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
				visibleStats: undefined,
				firstPageHash: firstPage?.hash,
			};
		}

		const revisionPayload = {
			schemaVersion: BGM_PUBLIC_SCHEMA_VERSION,
			userId: cfg.userId,
			categories: nextCategories,
		};
		const nextRevision = await sha256Hex(stableStringify(revisionPayload));
		const manifestWrites = prevManifest?.revision === nextRevision ? 0 : 1;

		const imageIds = [...uniqueRewrittenIds];
		const IMAGE_PROBE_CONCURRENCY = 12;
		let imageCursor = 0;
		const probeParts = await Promise.all(
			Array.from({ length: IMAGE_PROBE_CONCURRENCY }, async () => {
				const part = {
					indexExists: 0,
					entityExists: 0,
					indexOnlyNoEntity: 0,
					missingIndex: 0,
				};
				while (imageCursor < imageIds.length) {
					const id = imageIds[imageCursor++]!;
					const idxKey = imageIndexKey("bgm", id);
					const hasIndex = await wranglerR2ObjectExists(idxKey);
					if (!hasIndex) {
						part.missingIndex += 1;
						continue;
					}
					part.indexExists += 1;
					const entry = await r2GetJson<ImageIndexEntry>(bucket, idxKey);
					const objectKey = entry?.objectKey?.trim();
					if (!objectKey) {
						part.indexOnlyNoEntity += 1;
						continue;
					}
					if (await wranglerR2ObjectExists(objectKey)) {
						part.entityExists += 1;
					} else {
						part.indexOnlyNoEntity += 1;
					}
				}
				return part;
			}),
		);
		const indexExists = probeParts.reduce((n, p) => n + p.indexExists, 0);
		const entityExists = probeParts.reduce((n, p) => n + p.entityExists, 0);
		const indexOnlyNoEntity = probeParts.reduce(
			(n, p) => n + p.indexOnlyNoEntity,
			0,
		);
		const missingIndex = probeParts.reduce((n, p) => n + p.missingIndex, 0);

		const estimatedNewJsonObjects =
			newChunkPuts + newIndexPuts + newFirstPagePuts + manifestWrites;
		const estimatedReusedJsonObjects =
			reusedChunks + reusedFirstPages + (manifestWrites === 0 ? 1 : 0);

		console.log(
			JSON.stringify(
				{
					userId: cfg.userId,
					productionLayer: BGM_PUBLIC_LAYER_DEFAULT_ROOT,
					upstreamHttpsImageFieldCount: upstreamUrlFieldCount,
					uniqueUpstreamImageIds: uniqueUpstreamIds.size,
					uniqueRewrittenGatewayImageIds: uniqueRewrittenIds.size,
					imageIndexExistsCount: indexExists,
					imageEntityExistsCount: entityExists,
					imageIndexOnlyMissingEntityCount: indexOnlyNoEntity,
					imageMissingIndexCount: missingIndex,
					estimatedNewChunkPuts: newChunkPuts,
					estimatedReusedChunks: reusedChunks,
					estimatedNewIndexPuts: newIndexPuts,
					estimatedNewFirstPagePuts: newFirstPagePuts,
					estimatedReusedFirstPages: reusedFirstPages,
					estimatedManifestPuts: manifestWrites,
					estimatedNewJsonObjects,
					estimatedReusedJsonObjects,
					nextRevision: nextRevision.slice(0, 16),
					prevRevision: prevManifest?.revision?.slice(0, 16) ?? null,
				},
				null,
				2,
			),
		);
	} finally {
		w.dispose();
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
