/**
 * Production Bangumi public layer migration dry-run (read-only).
 * JSON/content writes: measured via shared publish planner + R2 list API.
 * Images: measured via prefix list (no per-object Wrangler GET).
 */
import { collectUniqueBgmImageIds } from "../modules/anime/server/bgm-image-ids";
import { mergeBgmNsfwFromCache } from "../modules/anime/server/bangumi/nsfw";
import {
	imageIdFromUrl,
	isAllowedImageUrl,
} from "../modules/anime/server/image-core";
import {
	addImageSources,
	readImageSources,
	collectUrls,
	imageIndexKey,
	imageObjectKey,
} from "../modules/anime/server/images";
import {
	computeBgmPublicCategory,
	type BgmPublicManifest,
	manifestKey,
} from "../modules/anime/server/publish/bgm-public";
import { BGM_PUBLIC_LAYER_DEFAULT_ROOT } from "../modules/anime/server/publish/bgm-public-layer";
import {
	countNewContentObjects,
	measureImageIdsAgainstListedKeys,
	simulateBgmPublicLayerPublish,
} from "../modules/anime/server/publish/bgm-public-plan";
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
	DEFAULT_CF_ACCOUNT_ID,
	listR2KeySetForPrefixes,
	resolveCloudflareApiToken,
} from "./lib/cloudflare-r2-list-keys";
import { WRANGLER_R2_BUCKET, WranglerR2Bucket } from "./lib/wrangler-r2-bucket";

const IMAGE_SAMPLE_SIZE = Number(process.env.AGW_DRY_RUN_IMAGE_SAMPLE ?? "0");

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("Bangumi not in manifest");
		process.exit(1);
	}

	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
	const w = bucket as unknown as WranglerR2Bucket;
	const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? DEFAULT_CF_ACCOUNT_ID;
	const authToken = resolveCloudflareApiToken();

	try {
		const layerRoot = BGM_PUBLIC_LAYER_DEFAULT_ROOT;
		const publicPrefix = `${layerRoot}/${encodeURIComponent(cfg.userId)}/`;

		const prevManifest = await r2GetJson<BgmPublicManifest>(
			bucket,
			manifestKey(cfg.userId, layerRoot),
		);

		const listedKeys = await listR2KeySetForPrefixes(
			[publicPrefix, "meta/bgm/images/", "bgm/images/"],
			{
				accountId,
				bucket: WRANGLER_R2_BUCKET,
				authToken,
			},
		);

		const itemCache = new Map<number, UserSubjectCollection[]>();

		const loadItems = async (
			subjectType: number,
		): Promise<UserSubjectCollection[] | null> => {
			if (itemCache.has(subjectType)) {
				return itemCache.get(subjectType) ?? null;
			}
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				bgmActivePointerKey(cfg.userId, subjectType),
			);
			if (!snap?.data?.length) return null;
			const data = structuredClone(snap.data);
			await mergeBgmNsfwFromCache(bucket, data);
			itemCache.set(subjectType, data);
			return data;
		};

		const pass1 = await simulateBgmPublicLayerPublish(
			cfg.userId,
			cfg.subjectTypes,
			loadItems,
			layerRoot,
			prevManifest,
			listedKeys,
		);

		const pass2 = await simulateBgmPublicLayerPublish(
			cfg.userId,
			cfg.subjectTypes,
			loadItems,
			layerRoot,
			{
				...(prevManifest ?? {
					schemaVersion: 1,
					userId: cfg.userId,
					updatedAt: "",
					categories: {},
					revision: "",
				}),
				categories: pass1.categories,
				revision: pass1.manifest.revision,
			},
			new Set([
				...listedKeys,
				...pass1.content.newChunkKeys,
				...(pass1.content.newIndexKey ? [pass1.content.newIndexKey] : []),
				...(pass1.content.newFirstPageKey
					? [pass1.content.newFirstPageKey]
					: []),
				...(pass1.manifest.wouldWriteManifest
					? [pass1.manifest.manifestKey]
					: []),
				...(pass1.manifest.wouldWriteManifestPrev
					? [pass1.manifest.manifestPrevKey]
					: []),
			]),
		);

		const sources = await readImageSources(bucket);
		let mapPuts = 0;
		let changedIds = 0;
		let upstreamHttpsImageFieldCount = 0;
		const uniqueUpstreamIds = new Set<string>();
		const uniqueRewrittenIds = new Set<string>();

		for (const subjectType of cfg.subjectTypes) {
			const items = await loadItems(subjectType);
			if (!items) continue;
			const changed = await addImageSources(sources, items);
			if (changed) mapPuts++;
			changedIds += changed;
			for (const url of collectUrls(items)) {
				if (isAllowedImageUrl(url)) upstreamHttpsImageFieldCount += 1;
			}
			for (const id of await collectUniqueBgmImageIds(items)) {
				uniqueUpstreamIds.add(id);
			}
			const computed = await computeBgmPublicCategory(items, subjectType);
			if (computed) {
				for (const id of await collectUniqueBgmImageIds(
					computed.publishItems,
				)) {
					uniqueRewrittenIds.add(id);
				}
			}
		}

		let missingBothWithSource = 0;
		let unresolved = 0;
		for (const id of uniqueRewrittenIds) {
			if (listedKeys.has(imageIndexKey("bgm", id))) continue;
			if (
				["jpg", "webp", "png", "gif"].some((ext) =>
					listedKeys.has(imageObjectKey("bgm", id, ext)),
				)
			)
				continue;
			const url = sources[id];
			if (url && isAllowedImageUrl(url) && (await imageIdFromUrl(url)) === id)
				missingBothWithSource++;
			else unresolved++;
		}
		const imageMeasurement = measureImageIdsAgainstListedKeys(
			uniqueRewrittenIds,
			listedKeys,
			IMAGE_SAMPLE_SIZE > 0 ? { sampleSize: IMAGE_SAMPLE_SIZE } : undefined,
		);

		const pass1NewContent = countNewContentObjects(pass1.content);
		const pass2NewContent = countNewContentObjects(pass2.content);

		console.log(
			JSON.stringify(
				{
					userId: cfg.userId,
					productionLayer: layerRoot,
					listApi: {
						accountId,
						bucket: WRANGLER_R2_BUCKET,
						prefixes: [publicPrefix, "meta/bgm/images/", "bgm/images/"],
						totalKeysListed: listedKeys.size,
					},
					upstreamHttpsImageFieldCount,
					uniqueUpstreamImageIds: uniqueUpstreamIds.size,
					uniqueRewrittenGatewayImageIds: uniqueRewrittenIds.size,
					images: imageMeasurement,
					simulationPass1: {
						measured: {
							newContentObjectCount: pass1NewContent,
							newChunkKeys: pass1.content.newChunkKeys.length,
							reusedChunkKeys: pass1.content.reusedChunkKeys.length,
							newIndexKey: pass1.content.newIndexKey,
							reusedIndex: pass1.content.reusedIndex,
							newFirstPageKey: pass1.content.newFirstPageKey,
							reusedFirstPage: pass1.content.reusedFirstPage,
							wouldWriteManifest: pass1.manifest.wouldWriteManifest,
							wouldWriteManifestPrev: pass1.manifest.wouldWriteManifestPrev,
							manifestKey: pass1.manifest.manifestKey,
							manifestPrevKey: pass1.manifest.manifestPrevKey,
						},
						revision: pass1.manifest.revision,
						prevRevision: pass1.manifest.prevRevision,
						manifestUnchanged: pass1.manifest.unchanged,
					},
					simulationPass2: {
						measured: {
							newContentObjectCount: pass2NewContent,
							newChunkKeys: pass2.content.newChunkKeys.length,
							wouldWriteManifest: pass2.manifest.wouldWriteManifest,
							wouldWriteManifestPrev: pass2.manifest.wouldWriteManifestPrev,
						},
						manifestUnchanged: pass2.manifest.unchanged,
					},
					estimatedProductionMetaWrites: {
						imageSourcesJson: mapPuts,
						changedIds,
						missingBothWithSource,
						unresolved,
					},
					perCategoryPass1: pass1.perCategory.map((row) => ({
						subjectType: row.subjectType,
						catKey: row.catKey,
						newChunks: row.writes.newChunkKeys.length,
						reusedChunks: row.writes.reusedChunkKeys.length,
						newIndexKey: row.writes.newIndexKey,
						reusedIndex: row.writes.reusedIndex,
						newFirstPageKey: row.writes.newFirstPageKey,
						reusedFirstPage: row.writes.reusedFirstPage,
					})),
				},
				null,
				2,
			),
		);

		if (unresolved)
			throw new Error(`No image source or object for ${unresolved} IDs`);
		if (pass2NewContent !== 0 || pass2.manifest.wouldWriteManifest) {
			console.error(
				`[dry-run] FAIL: pass2 expected 0 new content objects and no manifest write; got content=${pass2NewContent} manifest=${pass2.manifest.wouldWriteManifest}`,
			);
			process.exit(1);
		}
	} finally {
		w.dispose();
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
