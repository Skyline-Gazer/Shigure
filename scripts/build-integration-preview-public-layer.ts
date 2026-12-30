/**
 * Publish rewritten Bangumi public layer under public/bgm-integration-preview/
 * from existing production snapshots (read-only on meta/bgm + public/bgm production manifest).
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
import { createWriteGuardedBucket } from "./lib/r2-write-guard";
import { WranglerR2Bucket } from "./lib/wrangler-r2-bucket";

async function publishOnce(
	bucket: R2Bucket,
	userId: string,
	subjectTypes: number[],
): Promise<{
	chunkPuts: number;
	indexPuts: number;
	firstPagePuts: number;
	manifestPuts: number;
}> {
	let chunkPuts = 0;
	let indexPuts = 0;
	let firstPagePuts = 0;
	let manifestPuts = 0;

	for (const subjectType of subjectTypes) {
		const pointerKey = bgmActivePointerKey(userId, subjectType);
		const snap = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			pointerKey,
		);
		if (!snap?.data?.length) continue;
		await mergeBgmNsfwFromCache(bucket, snap.data);
		const result = await publishBgmPublicCategory(
			bucket,
			userId,
			subjectType,
			snap.data,
			{ layerRoot: BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT },
		);
		chunkPuts += result.wroteChunks;
		indexPuts += result.wroteIndexes;
		firstPagePuts += result.wroteFirstPages;
		if (result.wroteManifest) manifestPuts += 1;
		console.log(
			`[preview-public] subject_${subjectType} wroteChunks=${result.wroteChunks} reusedChunks=${result.reusedChunks} wroteIndex=${result.wroteIndexes} wroteFirstPages=${result.wroteFirstPages} manifest=${result.wroteManifest}`,
		);
	}
	return { chunkPuts, indexPuts, firstPagePuts, manifestPuts };
}

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("[preview-public] Bangumi not configured.");
		process.exit(1);
	}

	const inner = new WranglerR2Bucket();
	const bucket = createWriteGuardedBucket(inner as unknown as R2Bucket, [
		`${BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT}/`,
	]);

	try {
		console.log(
			`[preview-public] layer=${BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT} user=${cfg.userId}`,
		);
		const pass1 = await publishOnce(bucket, cfg.userId, cfg.subjectTypes);
		inner.resetPutLog();
		const pass2 = await publishOnce(bucket, cfg.userId, cfg.subjectTypes);
		const secondPassPuts = inner.putLog.length;

		console.log(
			JSON.stringify(
				{
					pass1,
					pass2,
					secondPassWranglerPutCount: secondPassPuts,
					secondPassPutKeys: inner.putLog,
				},
				null,
				2,
			),
		);

		if (secondPassPuts !== 0) {
			console.error(
				`[preview-public] FAIL: expected 0 R2 puts on unchanged second publish, got ${secondPassPuts}`,
			);
			process.exit(1);
		}
		console.log("[preview-public] done (second pass 0 puts)");
	} finally {
		inner.dispose();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
