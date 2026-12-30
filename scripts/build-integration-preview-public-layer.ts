/**
 * Publish rewritten Bangumi public layer under public/bgm-integration-preview/
 * from existing production snapshots (read-only on meta/bgm + public/bgm production manifest).
 *
 * Does NOT modify public/bgm/{userId}/, active pointers, or GC state.
 * Reuses global images/bgm/* and meta/bgm/images/* (no full image re-download).
 */
import { publishBgmPublicCategory } from "../modules/anime/server/publish/bgm-public";
import { BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT } from "../modules/anime/server/publish/bgm-public-layer";
import { mergeBgmNsfwFromCache } from "../modules/anime/server/bangumi/nsfw";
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
		console.error("[preview-public] Bangumi not configured.");
		process.exit(1);
	}

	const bucket = new WranglerR2Bucket() as unknown as R2Bucket;
	const wrangler = bucket as unknown as WranglerR2Bucket;

	try {
		console.log(
			`[preview-public] layer=${BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT} user=${cfg.userId}`,
		);
		for (const subjectType of cfg.subjectTypes) {
			const pointerKey = bgmActivePointerKey(cfg.userId, subjectType);
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				pointerKey,
			);
			if (!snap?.data?.length) {
				console.log(`[preview-public] skip subject_${subjectType} (no snapshot)`);
				continue;
			}
			await mergeBgmNsfwFromCache(bucket, snap.data);
			const result = await publishBgmPublicCategory(
				bucket,
				cfg.userId,
				subjectType,
				snap.data,
				{ layerRoot: BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT },
			);
			console.log(
				`[preview-public] subject_${subjectType} wroteChunks=${result.wroteChunks} reusedChunks=${result.reusedChunks} wroteIndex=${result.wroteIndexes} wroteFirstPages=${result.wroteFirstPages} manifest=${result.wroteManifest}`,
			);
		}
		console.log("[preview-public] done");
	} finally {
		wrangler.dispose();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});