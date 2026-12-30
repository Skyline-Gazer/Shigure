/**
 * One-off: publish public/bgm/{userId}/ from existing R2 snapshots (no upstream sync).
 * Requires `wrangler` auth and anime-cache bucket access.
 */
import { publishBgmPublicCategory } from "../modules/anime/server/publish/bgm-public";
import {
	bgmNsfwSubjectCacheKey,
	mergeBgmNsfwFromCache,
} from "../modules/anime/server/bangumi/nsfw";
import {
	bgmActivePointerKey,
	readActiveSnapshot,
} from "../modules/anime/server/r2-store";
import type { UserSubjectCollection } from "../src/types/bangumi";
import animeGatewayManifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};
import { WranglerR2Bucket } from "./lib/wrangler-r2-bucket";

async function prefetchNsfwEntries(
	bucket: WranglerR2Bucket,
	items: UserSubjectCollection[],
): Promise<void> {
	const ids = [...new Set(items.map((i) => i.subject_id))];
	const concurrency = 20;
	let cursor = 0;
	let done = 0;
	await Promise.all(
		Array.from({ length: concurrency }, async () => {
			while (cursor < ids.length) {
				const id = ids[cursor++]!;
				await bucket.get(bgmNsfwSubjectCacheKey(id));
				done += 1;
				if (done % 50 === 0) {
					console.log(`[bootstrap] nsfw prefetch ${done}/${ids.length}`);
				}
			}
		}),
	);
}

async function main(): Promise<void> {
	const cfg = animeGatewayManifest.bangumi;
	if (!cfg) {
		console.error("[bootstrap] Bangumi not configured in manifest.");
		process.exit(1);
	}
	const wranglerBucket = new WranglerR2Bucket();
	const bucket = wranglerBucket as unknown as R2Bucket;
	let totalChunks = 0;
	let totalIndexes = 0;
	let manifestWrites = 0;

	try {
		for (const subjectType of cfg.subjectTypes) {
			const pointerKey = bgmActivePointerKey(cfg.userId, subjectType);
			const snap = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				pointerKey,
			);
			if (!snap?.data?.length) {
				console.log(
					`[bootstrap] skip subject_${subjectType} (no complete snapshot)`,
				);
				continue;
			}
			console.log(
				`[bootstrap] prefetch NSFW for subject_${subjectType} (${snap.data.length} items)…`,
			);
			await prefetchNsfwEntries(wranglerBucket, snap.data);
			await mergeBgmNsfwFromCache(bucket, snap.data);
			const falseCount = snap.data.filter(
				(x) => x.subject?.nsfw === false,
			).length;
			console.log(`[bootstrap] nsfw false count after merge: ${falseCount}`);
			const result = await publishBgmPublicCategory(
				bucket,
				cfg.userId,
				subjectType,
				snap.data,
			);
			totalChunks += result.wroteChunks;
			totalIndexes += result.wroteIndexes;
			if (result.wroteManifest) manifestWrites += 1;
			console.log(
				`[bootstrap] subject_${subjectType} wroteChunks=${result.wroteChunks} reusedChunks=${result.reusedChunks} wroteIndex=${result.wroteIndexes} wroteManifest=${result.wroteManifest}`,
			);
		}
		console.log(
			`[bootstrap] done chunks=${totalChunks} indexes=${totalIndexes} manifestWrites=${manifestWrites}`,
		);
	} finally {
		wranglerBucket.dispose();
	}
}

void main().catch((err) => {
	console.error(err);
	process.exit(1);
});
