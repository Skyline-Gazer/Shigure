import type { AgwBindings, AgwExecutionContext, AgwManifest } from "@anime/types";
import {
	bgmActivePointerKey,
	malActivePointerKey,
	META_PREFIX,
	publishSnapshot,
	readActiveSnapshot,
	readSyncCursor,
	r2GetJson,
	r2PutJson,
	writeSyncCursor,
} from "../r2-store";
import {
	BGM_COLLECTIONS_PAGE_LIMIT,
	bgmCollectionsRequestCount,
	fetchBangumiCollectionsPageWithTotal,
	resetBgmCollectionsRequestCount,
	shouldEndCollectionsPagination,
} from "../bangumi/upstream";
import { fetchMalListPage } from "../mal/upstream";
import {
	ensureImageIndexStubsForJson,
	mergeBgmImageSourcesMap,
	rewriteLazyCdnUrls,
	storeImageFromUpstream,
} from "../images";
import type { UserSubjectCollection } from "@/types/bangumi";
import type { MalListItem } from "@/types/mal";
import {
	bgmNsfwCacheHitCount,
	bgmSubjectDetailRequestCount,
	collectSubjectIdsWithUnknownNsfw,
	collectUniqueBangumiSubjectIds,
	mergeBgmNsfwFromCache,
	refreshBgmNsfwBudgeted,
	refreshBgmNsfwPortableComplete,
	resetBgmPortableFetchStats,
} from "../bangumi/nsfw";
import type { SyncCursor } from "@anime/types";
import { runBgmPublicGc } from "../publish/bgm-public-gc";
import { publishBgmPublicCategory } from "../publish/bgm-public";
import { assertAgwWritesAllowed } from "../preview-guard";
import {
	renewSyncLock,
	releaseSyncLock,
	tryAcquireSyncLock,
} from "./lock";

/** Conservative subrequest budget per cron / sync invocation (free tier). */
export const DEFAULT_SYNC_BUDGET = 18;
/** Portable writer (GHA) — no Workers CPU/subrequest cap. */
export const PORTABLE_SYNC_BUDGET = 500_000;
const PORTABLE_MAX_ITERATIONS = 50_000;

export function isAgwRuntimeEnabled(
	manifest: AgwManifest,
	env: AgwBindings,
): boolean {
	if (!manifest.gatewayEnabled) return false;
	if (!env.ANIME_CACHE) return false;
	return Boolean(manifest.bangumi || manifest.mal);
}

export async function runAgwSync(
	env: AgwBindings,
	manifest: AgwManifest,
	ctx?: AgwExecutionContext,
): Promise<{ ok: boolean; message: string }> {
	assertAgwWritesAllowed(env);
	if (!isAgwRuntimeEnabled(manifest, env)) {
		return { ok: false, message: "Anime gateway disabled or not configured." };
	}
	const bucket = env.ANIME_CACHE!;

	const work = (async () => {
		const acquired = await tryAcquireSyncLock(bucket, "cron");
		if (!acquired) {
			return { ok: true, message: "Sync skipped (lock held)." };
		}
		try {
			await runSyncInner(bucket, env, manifest, DEFAULT_SYNC_BUDGET);
			return { ok: true, message: "Sync completed." };
		} finally {
			await releaseSyncLock(bucket);
		}
	})();

	if (ctx) {
		ctx.waitUntil(work);
		return { ok: true, message: "Sync scheduled." };
	}
	return work;
}

async function drainPortableProvider(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	lockOwner: string,
	provider: "bgm" | "mal",
): Promise<void> {
	const drainStarted = Date.now();
	if (provider === "bgm") {
		resetBgmCollectionsRequestCount();
		resetBgmPortableFetchStats();
	}
	for (let i = 0; i < PORTABLE_MAX_ITERATIONS; i++) {
		await renewSyncLock(bucket, lockOwner);
		const cursor = await readSyncCursor(bucket);
		if (cursor && cursor.provider !== provider) {
			return;
		}
		await runSyncInnerForProvider(
			bucket,
			env,
			manifest,
			provider,
			PORTABLE_SYNC_BUDGET,
		);
		const after = await readSyncCursor(bucket);
		if (!after || after.provider !== provider) {
			if (provider === "bgm") {
				console.log(
					JSON.stringify({
						event: "agw_portable_bgm_drain",
						elapsedMs: Date.now() - drainStarted,
						collectionsRequests: bgmCollectionsRequestCount,
						subjectDetailRequests: bgmSubjectDetailRequestCount,
						nsfwCacheHits: bgmNsfwCacheHitCount,
					}),
				);
			}
			return;
		}
		if (i % 20 === 19) {
			console.log(`[agw-portable] ${provider} cursor offset=${after.offset}`);
		}
	}
	throw new Error(
		`Portable sync for ${provider} did not finish within iteration limit.`,
	);
}

/** Run sync to completion (portable writer / GHA). Providers are isolated — one failure does not roll back the other. */
export async function runAgwPortableSyncComplete(
	env: AgwBindings,
	manifest: AgwManifest,
	lockOwner = "gha-portable",
): Promise<{ ok: boolean; message: string }> {
	assertAgwWritesAllowed(env);
	if (!isAgwRuntimeEnabled(manifest, env)) {
		return { ok: false, message: "Anime gateway disabled or not configured." };
	}
	const bucket = env.ANIME_CACHE!;
	const acquired = await tryAcquireSyncLock(bucket, lockOwner);
	if (!acquired) {
		return { ok: false, message: "Sync skipped (lock held by another writer)." };
	}
	const errors: string[] = [];
	let bangumiOk = !manifest.bangumi;
	let malOk = !manifest.mal;
	try {
		if (env.AGW_RESET_SYNC === "1" && manifest.bangumi) {
			await resetBangumiPortableFetchState(bucket, manifest.bangumi);
		}
		if (manifest.bangumi) {
			try {
				await drainPortableProvider(bucket, env, manifest, lockOwner, "bgm");
				const cfg = manifest.bangumi;
				if (!cfg || !(await allBangumiSubjectSnapshotsComplete(bucket, cfg))) {
					throw new Error(
						"Bangumi sync finished without complete snapshots for all subject types.",
					);
				}
				const snapshotItems =
					await loadBangumiActiveSnapshotItems(bucket, cfg);
				const subjectIds = collectUniqueBangumiSubjectIds(snapshotItems);
				const upstream =
					env.AGW_UPSTREAM_BGM?.replace(/\/$/, "") || "https://api.bgm.tv";
				const nsfwRefresh = await refreshBgmNsfwPortableComplete(
					bucket,
					upstream,
					subjectIds,
					env.BANGUMI_ACCESS_TOKEN,
				);
				console.log(
					JSON.stringify({
						event: "agw_portable_bgm_nsfw_refresh",
						subjectDetailRequests: nsfwRefresh.detailRequests,
						remainingUnknown: nsfwRefresh.remainingUnknown,
						stoppedBy429: nsfwRefresh.stoppedBy429,
					}),
				);
				await refreshBgmPublicFromActiveSnapshots(bucket, manifest, env);
				bangumiOk = true;
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				errors.push(`bangumi: ${msg}`);
				console.error(JSON.stringify({ status: "failed", provider: "bgm", msg }));
			}
		}
		if (manifest.mal) {
			try {
				await drainPortableProvider(bucket, env, manifest, lockOwner, "mal");
				malOk = true;
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				errors.push(`mal: ${msg}`);
				console.error(JSON.stringify({ status: "failed", provider: "mal", msg }));
			}
		}
	} finally {
		await releaseSyncLock(bucket);
	}
	if (bangumiOk && malOk) {
		return { ok: true, message: "Sync completed." };
	}
	const failedEnabled =
		(Boolean(manifest.bangumi) && !bangumiOk) ||
		(Boolean(manifest.mal) && !malOk);
	if (failedEnabled) {
		return {
			ok: false,
			message: errors.join("; ") || "Sync failed for enabled provider.",
		};
	}
	return {
		ok: false,
		message: errors.join("; ") || "Sync failed.",
	};
}

async function runSyncInnerForProvider(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	provider: "bgm" | "mal",
	initialBudget: number,
): Promise<void> {
	const manifestSlice: AgwManifest = {
		...manifest,
		bangumi: provider === "bgm" ? manifest.bangumi : undefined,
		mal: provider === "mal" ? manifest.mal : undefined,
	};
	await runSyncInner(bucket, env, manifestSlice, initialBudget);
}

export async function runSyncInner(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	initialBudget: number = DEFAULT_SYNC_BUDGET,
	initialCursor?: SyncCursor,
): Promise<void> {
	let cursor = initialCursor ?? (await readSyncCursor(bucket)) ?? undefined;
	let budget =
		cursor?.budgetRemaining && cursor.budgetRemaining > 0
			? cursor.budgetRemaining
			: initialBudget;

	const portableWriter = initialBudget >= PORTABLE_SYNC_BUDGET;

	try {
		if (manifest.bangumi && budget > 0) {
			budget = await drainBangumiStubBackfill(bucket, env, manifest, budget);
		}
		if (manifest.bangumi && budget > 0 && !portableWriter) {
			budget = await drainBangumiNsfwRefresh(bucket, env, manifest, budget);
		}
		if (manifest.bangumi && (!cursor || cursor.provider === "bgm")) {
			const result = await syncBangumiIncremental(
				bucket,
				env,
				manifest,
				budget,
				cursor?.provider === "bgm" ? cursor : undefined,
			);
			budget = result.budget;
			cursor = result.cursor;
		}
		if (
			budget > 0 &&
			manifest.mal &&
			(!cursor || cursor.provider === "mal")
		) {
			const result = await syncMalIncremental(
				bucket,
				env,
				manifest,
				budget,
				cursor?.provider === "mal" ? cursor : undefined,
			);
			budget = result.budget;
			cursor = result.cursor;
		}
		if (manifest.bangumi && !cursor && !portableWriter) {
			const bgmCfg = manifest.bangumi;
			if (await allBangumiSubjectSnapshotsComplete(bucket, bgmCfg)) {
				await refreshBgmPublicFromActiveSnapshots(bucket, manifest, env);
			}
		}
		if (budget > 0 && !cursor) {
			await writeSyncCursor(bucket, null);
		} else if (cursor) {
			await writeSyncCursor(bucket, { ...cursor, budgetRemaining: budget });
		}
	} catch (err) {
		const onDisk = await readSyncCursor(bucket);
		if (onDisk) {
			await writeSyncCursor(bucket, { ...onDisk, budgetRemaining: budget });
		} else if (cursor) {
			await writeSyncCursor(bucket, { ...cursor, budgetRemaining: budget });
		}
		throw err;
	}
}

async function isBangumiSubjectTypeFetchComplete(
	bucket: R2Bucket,
	userId: string,
	subjectType: number,
): Promise<boolean> {
	const partialKey = partialKeyBgm(userId, subjectType);
	const partial = await r2GetJson<UserSubjectCollection[]>(bucket, partialKey);
	if (partial && partial.length > 0) return false;
	const active = await readActiveSnapshot<UserSubjectCollection[]>(
		bucket,
		bgmActivePointerKey(userId, subjectType),
	);
	if (!active?.data) return false;
	const itemCount = active.pointer.itemCount ?? active.data.length;
	return active.data.length >= itemCount;
}

async function allBangumiSubjectSnapshotsComplete(
	bucket: R2Bucket,
	cfg: NonNullable<AgwManifest["bangumi"]>,
): Promise<boolean> {
	for (const subjectType of cfg.subjectTypes) {
		const pointerKey = bgmActivePointerKey(cfg.userId, subjectType);
		const snap = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			pointerKey,
		);
		if (!snap?.data) return false;
		const partial = await r2GetJson<UserSubjectCollection[]>(
			bucket,
			partialKeyBgm(cfg.userId, subjectType),
		);
		if (partial && partial.length > 0) return false;
	}
	return true;
}

async function loadBangumiActiveSnapshotItems(
	bucket: R2Bucket,
	cfg: NonNullable<AgwManifest["bangumi"]>,
): Promise<UserSubjectCollection[]> {
	const items: UserSubjectCollection[] = [];
	for (const subjectType of cfg.subjectTypes) {
		const snap = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			bgmActivePointerKey(cfg.userId, subjectType),
		);
		if (snap?.data) items.push(...snap.data);
	}
	return items;
}

async function refreshBgmPublicFromActiveSnapshots(
	bucket: R2Bucket,
	manifest: AgwManifest,
	env: AgwBindings,
): Promise<void> {
	const cfg = manifest.bangumi;
	if (!cfg) return;
	for (const subjectType of cfg.subjectTypes) {
		const snap = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			bgmActivePointerKey(cfg.userId, subjectType),
		);
		if (!snap?.data) continue;
		await mergeBgmNsfwFromCache(bucket, snap.data);
		await publishBgmPublicCategory(
			bucket,
			cfg.userId,
			subjectType,
			snap.data,
		);
	}
	const gc = await runBgmPublicGc(bucket, cfg.userId, env);
	if (gc.reported.length > 0) {
		console.log(
			`[bgm-public-gc] dryRun=${gc.dryRun} scanned=${gc.scanned} candidates=${gc.candidates} eligible=${gc.eligible} deleted=${gc.deleted}`,
		);
	}
}

function partialKeyBgm(userId: string, subjectType: number): string {
	return `bgm/snapshots/${encodeURIComponent(userId)}/subject_${subjectType}/partial.json`;
}

async function resetBangumiPortableFetchState(
	bucket: R2Bucket,
	cfg: NonNullable<AgwManifest["bangumi"]>,
): Promise<void> {
	await writeSyncCursor(bucket, null);
	for (const subjectType of cfg.subjectTypes) {
		await bucket.delete(partialKeyBgm(cfg.userId, subjectType));
		await bucket.delete(bgmStubBackfillKey(cfg.userId, subjectType));
	}
	console.log(
		JSON.stringify({
			status: "reset",
			provider: "bgm",
			userId: cfg.userId,
		}),
	);
}

function bgmStubBackfillKey(userId: string, subjectType: number): string {
	return `${META_PREFIX}bgm/users/${encodeURIComponent(userId)}/subject_${subjectType}/stub_backfill.json`;
}

/** Clear stub progress that does not match a complete snapshot (collection sync owns first fetch). */
async function reconcileBgmStubBackfillKey(
	bucket: R2Bucket,
	userId: string,
	subjectType: number,
	active: { pointer: { itemCount: number }; data: UserSubjectCollection[] } | null,
	state: { offset: number; done?: boolean } | null,
): Promise<void> {
	const key = bgmStubBackfillKey(userId, subjectType);
	if (!active?.data) {
		if (state) await bucket.delete(key);
		return;
	}
	const itemCount = active.pointer.itemCount ?? active.data.length;
	if (state && state.offset > itemCount) {
		await bucket.delete(key);
	}
}

/** Gradually write image index stubs from upstream (for snapshots already storing CDN paths). */
async function backfillBangumiImageStubsPage(
	bucket: R2Bucket,
	env: AgwBindings,
	userId: string,
	subjectType: number,
	upstream: string,
): Promise<void> {
	const key = bgmStubBackfillKey(userId, subjectType);
	const pointerKey = bgmActivePointerKey(userId, subjectType);
	const active = await readActiveSnapshot<UserSubjectCollection[]>(
		bucket,
		pointerKey,
	);
	if (!active?.data) {
		return;
	}
	const expectedTotal = active.pointer.itemCount ?? active.data.length;

	const state =
		(await r2GetJson<{ offset: number; done?: boolean }>(bucket, key)) ?? {
			offset: 0,
		};
	if (state.done && expectedTotal > 0 && state.offset >= expectedTotal) {
		return;
	}

	let knownTotal = expectedTotal > 0 ? expectedTotal : undefined;
	const page = await fetchBangumiCollectionsPageWithTotal(
		upstream,
		userId,
		subjectType,
		BGM_COLLECTIONS_PAGE_LIMIT,
		state.offset,
		env.BANGUMI_ACCESS_TOKEN,
		{
			collectedCount: 0,
			knownTotal,
		},
	);
	if (page.total > 0) knownTotal = page.total;
	const batch = page.data;

	if (
		shouldEndCollectionsPagination({
			batch,
			limit: BGM_COLLECTIONS_PAGE_LIMIT,
			offset: state.offset,
			total: page.total,
			knownTotal,
			collectedCount: 0,
		})
	) {
		await r2PutJson(bucket, key, {
			offset: state.offset,
			done: true,
		});
		if (batch.length > 0) {
			await ensureImageIndexStubsForJson(bucket, "bgm", batch);
			await mergeBgmImageSourcesMap(bucket, batch);
		}
		return;
	}

	if (batch.length === 0) {
		return;
	}

	await ensureImageIndexStubsForJson(bucket, "bgm", batch);
	await mergeBgmImageSourcesMap(bucket, batch);

	const nextOffset = state.offset + BGM_COLLECTIONS_PAGE_LIMIT;
	const targetTotal = knownTotal ?? expectedTotal;
	const done =
		batch.length < BGM_COLLECTIONS_PAGE_LIMIT ||
		(targetTotal > 0 && nextOffset >= targetTotal);
	await r2PutJson(bucket, key, {
		offset: nextOffset,
		done,
	});
}

export async function drainBangumiStubBackfill(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	budget: number,
): Promise<number> {
	const cfg = manifest.bangumi;
	if (!cfg || budget <= 0) return budget;
	const upstream =
		env.AGW_UPSTREAM_BGM?.replace(/\/$/, "") || "https://api.bgm.tv";

	const syncCursor = await readSyncCursor(bucket);
	if (syncCursor?.phase === "fetch") {
		return budget;
	}

	for (const subjectType of cfg.subjectTypes) {
		const key = bgmStubBackfillKey(cfg.userId, subjectType);
		const pointerKey = bgmActivePointerKey(cfg.userId, subjectType);
		const pointer = await r2GetJson<{ itemCount?: number }>(bucket, pointerKey);
		const active = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			pointerKey,
		);
		const state = await r2GetJson<{ offset: number; done?: boolean }>(
			bucket,
			key,
		);
		await reconcileBgmStubBackfillKey(
			bucket,
			cfg.userId,
			subjectType,
			active,
			state,
		);
		if (!active?.data) {
			continue;
		}
		const expected =
			pointer?.itemCount ?? active.pointer.itemCount ?? active.data.length;
		if (expected > 0 && active.data.length >= expected) {
			if (!state?.done) {
				await r2PutJson(bucket, key, {
					offset: active.data.length,
					done: true,
				});
			}
			continue;
		}
		const stubState = await r2GetJson<{ offset: number; done?: boolean }>(
			bucket,
			key,
		);
		if (stubState?.done && expected > 0 && stubState.offset >= expected) {
			continue;
		}

		const maxPages = subjectType === 2 ? budget : Math.min(1, budget);
		for (let page = 0; page < maxPages && budget > 0; page++) {
			const before = await r2GetJson<{ done?: boolean; offset: number }>(
				bucket,
				key,
			);
			if (
				before?.done &&
				expected > 0 &&
				before.offset >= expected
			) {
				break;
			}
			await backfillBangumiImageStubsPage(
				bucket,
				env,
				cfg.userId,
				subjectType,
				upstream,
			);
			budget -= 1;
		}
		if (budget <= 0) break;
	}
	return budget;
}

async function drainBangumiNsfwRefresh(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	budget: number,
): Promise<number> {
	const cfg = manifest.bangumi;
	if (!cfg || budget <= 0) return budget;
	const upstream =
		env.AGW_UPSTREAM_BGM?.replace(/\/$/, "") || "https://api.bgm.tv";
	const items: UserSubjectCollection[] = [];

	for (const subjectType of cfg.subjectTypes) {
		const snap = await readActiveSnapshot<UserSubjectCollection[]>(
			bucket,
			bgmActivePointerKey(cfg.userId, subjectType),
		);
		if (snap?.data) items.push(...snap.data);
		const partial = await r2GetJson<UserSubjectCollection[]>(
			bucket,
			partialKeyBgm(cfg.userId, subjectType),
		);
		if (partial) items.push(...partial);
	}

	const ids = collectSubjectIdsWithUnknownNsfw(items);
	if (ids.length === 0) return budget;

	return refreshBgmNsfwBudgeted(
		bucket,
		upstream,
		ids,
		budget,
		env.BANGUMI_ACCESS_TOKEN,
	);
}

function partialKeyMal(username: string, kind: string): string {
	return `mal/snapshots/${encodeURIComponent(username)}/${kind}/partial.json`;
}

async function persistBgmFetchCheckpoint(
	bucket: R2Bucket,
	partialKey: string,
	items: UserSubjectCollection[],
	subjectType: number,
	offset: number,
	budget: number,
): Promise<SyncCursor> {
	await r2PutJson(bucket, partialKey, items);
	const next: SyncCursor = {
		provider: "bgm",
		phase: "fetch",
		subjectType,
		offset,
		partialObjectKey: partialKey,
		budgetRemaining: budget,
	};
	await writeSyncCursor(bucket, next);
	return next;
}

function trimBgmCollectionsToDeclaredTotal(
	items: UserSubjectCollection[],
	declaredTotal: number | undefined,
	meta: { userId: string; subjectType: number },
): UserSubjectCollection[] {
	if (
		declaredTotal === undefined ||
		declaredTotal <= 0 ||
		items.length <= declaredTotal
	) {
		return items;
	}
	console.log(
		JSON.stringify({
			event: "bgm_collections_trim",
			userId: meta.userId,
			subjectType: meta.subjectType,
			collectedCount: items.length,
			declaredTotal,
		}),
	);
	return items.slice(0, declaredTotal);
}

async function finishBangumiSubjectType(
	bucket: R2Bucket,
	cfg: NonNullable<AgwManifest["bangumi"]>,
	subjectType: number,
	partialKey: string,
	items: UserSubjectCollection[],
	budget: number,
	declaredTotal?: number,
): Promise<number> {
	const capped = trimBgmCollectionsToDeclaredTotal(items, declaredTotal, {
		userId: cfg.userId,
		subjectType,
	});
	await ensureImageIndexStubsForJson(bucket, "bgm", capped);
	await mergeBgmImageSourcesMap(bucket, capped);
	await mergeBgmNsfwFromCache(bucket, capped);
	const stored = await rewriteLazyCdnUrls(capped, "bgm");
	const published = await publishSnapshot(
		bucket,
		bgmActivePointerKey(cfg.userId, subjectType),
		partialKey,
		stored,
		stored.length,
	);
	let nextBudget = budget;
	if (published) {
		await bucket.delete(partialKey);
		nextBudget = await syncBangumiImagesBudgeted(
			bucket,
			capped,
			budget,
			cfg.userId,
			subjectType,
		);
	}
	return nextBudget;
}

function bgmCursorForNextSubjectType(
	cfg: NonNullable<AgwManifest["bangumi"]>,
	nextSubjectType: number,
	budget: number,
): SyncCursor {
	return {
		provider: "bgm",
		phase: "fetch",
		subjectType: nextSubjectType,
		offset: 0,
		partialObjectKey: partialKeyBgm(cfg.userId, nextSubjectType),
		budgetRemaining: budget,
	};
}

export async function syncBangumiIncremental(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	budget: number,
	cursor?: SyncCursor,
): Promise<{ budget: number; cursor?: SyncCursor }> {
	const cfg = manifest.bangumi!;
	const upstream =
		env.AGW_UPSTREAM_BGM?.replace(/\/$/, "") || "https://api.bgm.tv";
	const types = cfg.subjectTypes;
	let typeIdx = 0;
	if (cursor?.subjectType !== undefined) {
		typeIdx = Math.max(0, types.indexOf(cursor.subjectType));
	}

	for (let i = typeIdx; i < types.length && budget > 0; i++) {
		const subjectType = types[i]!;
		const partialKey = partialKeyBgm(cfg.userId, subjectType);
		if (await isBangumiSubjectTypeFetchComplete(bucket, cfg.userId, subjectType)) {
			const nextType = types[i + 1];
			if (nextType !== undefined) {
				cursor = bgmCursorForNextSubjectType(cfg, nextType, budget);
				await writeSyncCursor(bucket, cursor);
				continue;
			}
			cursor = undefined;
			await writeSyncCursor(bucket, null);
			continue;
		}
		const resumeThisType =
			cursor?.provider === "bgm" && cursor.subjectType === subjectType;
		let offset = resumeThisType ? (cursor?.offset ?? 0) : 0;
		let items =
			(await r2GetJson<UserSubjectCollection[]>(bucket, partialKey)) ?? [];
		let knownTotal: number | undefined;

		while (budget > 0) {
			let batch: UserSubjectCollection[];
			let pageTotal: number;
			try {
				const page = await fetchBangumiCollectionsPageWithTotal(
					upstream,
					cfg.userId,
					subjectType,
					BGM_COLLECTIONS_PAGE_LIMIT,
					offset,
					env.BANGUMI_ACCESS_TOKEN,
					{
						collectedCount: items.length,
						knownTotal,
					},
				);
				batch = page.data;
				pageTotal = page.total;
				if (page.total > 0) knownTotal = page.total;
			} catch (err) {
				cursor = await persistBgmFetchCheckpoint(
					bucket,
					partialKey,
					items,
					subjectType,
					offset,
					budget,
				);
				throw err;
			}
			budget -= 1;
			const collectedBefore = items.length;

			if (
				shouldEndCollectionsPagination({
					batch,
					limit: BGM_COLLECTIONS_PAGE_LIMIT,
					offset,
					total: pageTotal,
					knownTotal,
					collectedCount: collectedBefore,
				})
			) {
				if (batch.length > 0) items = items.concat(batch);
				if (items.length === 0) {
					await publishSnapshot(
						bucket,
						bgmActivePointerKey(cfg.userId, subjectType),
						partialKey,
						[],
						0,
					);
					await bucket.delete(partialKey);
				} else {
					budget = await finishBangumiSubjectType(
						bucket,
						cfg,
						subjectType,
						partialKey,
						items,
						budget,
						knownTotal ?? pageTotal,
					);
				}
				const nextType = types[i + 1];
				if (nextType !== undefined && budget > 0) {
					cursor = bgmCursorForNextSubjectType(cfg, nextType, budget);
					await writeSyncCursor(bucket, cursor);
				} else if (nextType === undefined) {
					cursor = undefined;
					await writeSyncCursor(bucket, null);
				}
				break;
			}

			if (batch.length === 0) {
				cursor = await persistBgmFetchCheckpoint(
					bucket,
					partialKey,
					items,
					subjectType,
					offset,
					budget,
				);
				const declared = knownTotal ?? pageTotal;
				if (
					offset > 0 &&
					declared > 0 &&
					collectedBefore < declared
				) {
					throw new Error(
						`Bangumi collections empty page at offset ${offset} for subject_type ${subjectType}`,
					);
				}
				if (offset === 0 && declared === 0 && collectedBefore === 0) {
					await publishSnapshot(
						bucket,
						bgmActivePointerKey(cfg.userId, subjectType),
						partialKey,
						[],
						0,
					);
					await bucket.delete(partialKey);
					const nextType = types[i + 1];
					if (nextType !== undefined && budget > 0) {
						cursor = bgmCursorForNextSubjectType(cfg, nextType, budget);
						await writeSyncCursor(bucket, cursor);
					} else if (nextType === undefined) {
						cursor = undefined;
						await writeSyncCursor(bucket, null);
					}
					break;
				}
				throw new Error(
					`Bangumi collections empty page at offset ${offset} for subject_type ${subjectType}`,
				);
			}

			items = items.concat(batch);
			offset += BGM_COLLECTIONS_PAGE_LIMIT;

			if (batch.length < BGM_COLLECTIONS_PAGE_LIMIT) {
				budget = await finishBangumiSubjectType(
					bucket,
					cfg,
					subjectType,
					partialKey,
					items,
					budget,
					knownTotal ?? pageTotal,
				);
				const nextType = types[i + 1];
				if (nextType !== undefined && budget > 0) {
					cursor = bgmCursorForNextSubjectType(cfg, nextType, budget);
					await writeSyncCursor(bucket, cursor);
				} else if (nextType === undefined) {
					cursor = undefined;
					await writeSyncCursor(bucket, null);
				}
				break;
			}

			cursor = await persistBgmFetchCheckpoint(
				bucket,
				partialKey,
				items,
				subjectType,
				offset,
				budget,
			);
			if (budget <= 0) return { budget, cursor };
		}
		if (budget <= 0) return { budget, cursor };
	}
	return { budget, cursor: undefined };
}

async function syncBangumiImagesBudgeted(
	bucket: R2Bucket,
	items: UserSubjectCollection[],
	budget: number,
	userId: string,
	subjectType: number,
	startAt = 0,
): Promise<number> {
	for (let i = startAt; i < items.length && budget > 0; i++) {
		const imgs = items[i]?.subject?.images;
		if (!imgs) continue;
		for (const url of [imgs.medium, imgs.common, imgs.small]) {
			if (!url || budget <= 0) break;
			await storeImageFromUpstream(bucket, "bgm", url);
			budget -= 1;
		}
	}
	void userId;
	void subjectType;
	return budget;
}

async function syncMalIncremental(
	bucket: R2Bucket,
	env: AgwBindings,
	manifest: AgwManifest,
	budget: number,
	cursor?: import("@anime/types").SyncCursor,
): Promise<{ budget: number; cursor?: import("@anime/types").SyncCursor }> {
	const cfg = manifest.mal!;
	const clientId = env.MAL_CLIENT_ID?.trim();
	if (!clientId) return { budget, cursor: undefined };

	const upstream =
		env.AGW_UPSTREAM_MAL?.replace(/\/$/, "") || "https://api.myanimelist.net/v2";
	const kinds = cfg.kinds;
	let kindIdx = 0;
	if (cursor?.kind) {
		kindIdx = Math.max(0, kinds.indexOf(cursor.kind));
	}

	for (let i = kindIdx; i < kinds.length && budget > 0; i++) {
		const kind = kinds[i]!;
		const partialKey = partialKeyMal(cfg.username, kind);
		let offset = cursor?.offset ?? 0;
		let items = (await r2GetJson<MalListItem[]>(bucket, partialKey)) ?? [];

		while (budget > 0) {
			const { items: batch } = await fetchMalListPage(
				upstream,
				cfg.username,
				kind,
				clientId,
				100,
				offset,
			);
			budget -= 1;
			if (batch.length === 0 && items.length === 0) break;

			items = items.concat(batch);
			offset += 100;

			if (batch.length < 100) {
				const published = await publishSnapshot(
					bucket,
					malActivePointerKey(cfg.username, kind),
					partialKey,
					items,
					items.length,
				);
				if (published) {
					await bucket.delete(partialKey);
					budget = await syncMalImagesBudgeted(bucket, items, budget);
				}
				cursor = undefined;
				break;
			}

			await r2PutJson(bucket, partialKey, items);
			cursor = {
				provider: "mal",
				phase: "fetch",
				kind,
				offset,
				partialObjectKey: partialKey,
				budgetRemaining: budget,
			};
			if (budget <= 0) return { budget, cursor };
		}
		if (cursor) return { budget, cursor };
	}
	return { budget, cursor: undefined };
}

async function syncMalImagesBudgeted(
	bucket: R2Bucket,
	items: MalListItem[],
	budget: number,
): Promise<number> {
	for (const item of items) {
		if (budget <= 0) break;
		const pics = item.node?.main_picture;
		if (!pics) continue;
		for (const url of [pics.medium, pics.large]) {
			if (!url || budget <= 0) break;
			await storeImageFromUpstream(bucket, "mal", url);
			budget -= 1;
		}
	}
	return budget;
}