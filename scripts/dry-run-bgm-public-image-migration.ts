/**
 * Dry-run stats for production Bangumi public layer image URL migration.
 * Read-only against anime-cache (wrangler r2 object get/head).
 */
import { collectUrls, rewriteLazyCdnUrls } from "../modules/anime/server/images";
import { isAllowedImageUrl } from "../modules/anime/server/image-core";
import {
	buildFirstPageVisible,
	buildPublicCategory,
	manifestKey,
	type BgmPublicManifest,
} from "../modules/anime/server/publish/bgm-public";
import { BGM_PUBLIC_LAYER_DEFAULT_ROOT } from "../modules/anime/server/publish/bgm-public-layer";
import {
	bgmActivePointerKey,
	readActiveSnapshot,
} from "../modules/anime/server/r2-store";
import type { UserSubjectCollection } from "../src/types/bangumi";
import animeGatewayManifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};
import { WranglerR2Bucket } from "./lib/wrangler-r2-bucket";

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("Bangumi not in manifest");
		process.exit(1);
	}

	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
	const w = bucket as unknown as WranglerR2Bucket;

	try {
		const prevObj = await bucket.get(
			manifestKey(cfg.userId, BGM_PUBLIC_LAYER_DEFAULT_ROOT),
		);
		const prevManifest = prevObj
			? ((await prevObj.json()) as BgmPublicManifest)
			: null;

		let upstreamUrls = 0;
		let wouldRewrite = 0;
		let newChunks = 0;
		let newFirstPages = 0;
		let newIndexes = 0;
		let unchangedManifest = true;

		const nextCategories: BgmPublicManifest["categories"] = {
			...(prevManifest?.categories ?? {}),
		};

		for (const subjectType of cfg.subjectTypes) {
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				bgmActivePointerKey(cfg.userId, subjectType),
			);
			if (!snap?.data?.length) continue;

			for (const url of collectUrls(snap.data)) {
				if (isAllowedImageUrl(url)) upstreamUrls += 1;
			}

			const rewritten = await rewriteLazyCdnUrls(snap.data, "bgm");
			for (const item of snap.data) {
				const before = JSON.stringify(item.subject?.images ?? {});
				const after = JSON.stringify(
					rewritten.find((r) => r.subject_id === item.subject_id)?.subject
						?.images ?? {},
				);
				if (before !== after) wouldRewrite += 1;
			}

			const { chunks, indexHash } = await buildPublicCategory(rewritten, subjectType);
			const fp = await buildFirstPageVisible(rewritten, subjectType);
			newChunks += chunks.size;
			newIndexes += 1;
			if (fp) newFirstPages += 1;

			const catKey =
				subjectType === 1
					? "book"
					: subjectType === 2
						? "anime"
						: subjectType === 3
							? "music"
							: subjectType === 4
								? "game"
								: subjectType === 6
									? "real"
									: null;
			if (!catKey) continue;
			const prevRef = prevManifest?.categories[catKey];
			if (prevRef?.indexHash !== indexHash) unchangedManifest = false;
			if (fp && prevRef?.firstPageHash !== fp.hash) unchangedManifest = false;
			nextCategories[catKey] = {
				subjectType,
				indexHash,
				total: rewritten.length,
				visible: rewritten.filter((i) => i.subject?.nsfw === false).length,
				stats: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
				firstPageHash: fp?.hash,
			};
		}

		let reusedImageObjects = 0;
		for (const subjectType of cfg.subjectTypes) {
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				bgmActivePointerKey(cfg.userId, subjectType),
			);
			if (!snap?.data) continue;
			const rewritten = await rewriteLazyCdnUrls(snap.data, "bgm");
			for (const url of collectUrls(rewritten)) {
				if (!url.startsWith("/agw/cdn/bgm/")) continue;
				const id = url.replace("/agw/cdn/bgm/", "");
				const idxKey = `meta/bgm/images/${id}.json`;
				if (await bucket.head(idxKey)) reusedImageObjects += 1;
			}
		}

		const republishWritesIfUnchanged = unchangedManifest ? 0 : 1;

		console.log(
			JSON.stringify(
				{
					userId: cfg.userId,
					productionLayer: BGM_PUBLIC_LAYER_DEFAULT_ROOT,
					upstreamImageUrlFieldsSeen: upstreamUrls,
					collectionItemsWithImageFieldChanges: wouldRewrite,
					estimatedNewChunkObjects: newChunks,
					estimatedNewIndexObjects: newIndexes,
					estimatedNewFirstPageObjects: newFirstPages,
					estimatedManifestWritesIfPublished: republishWritesIfUnchanged
						? 0
						: 1,
					imageIndexOrObjectHeadHitsAmongRewrittenUrls: reusedImageObjects,
					notes: [
						"Chunk/index/firstpage counts are upper bounds per category (content-addressed dedupe on head).",
						"Image objects are not re-downloaded when meta/bgm/images or images/bgm/* already exist.",
						"Run scripts/bootstrap-bgm-public-layer.ts only after Owner approval (production write).",
					],
				},
				null,
				2,
			),
		);
	} finally {
		w.dispose();
	}
}

// export collectUrls - it's private in images.ts - need to use rewrite or export

main().catch((e) => {
	console.error(e);
	process.exit(1);
});