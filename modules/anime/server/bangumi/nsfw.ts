import type { UserSubjectCollection } from "@/types/bangumi";
import { META_PREFIX, r2GetJson, r2PutJson } from "../r2-store";
import { BangumiHttpError, bangumiFetchJson } from "./http";

export const BGM_NSFW_TTL_MS: number = 30 * 24 * 60 * 60 * 1000;

export const NSFW_SYNC_BUDGET_SLICE: number = 5;
export const PORTABLE_NSFW_REFRESH_CONCURRENCY = 2;
export const PORTABLE_NSFW_INTER_REQUEST_DELAY_MS = 100;

export type BgmNsfwCacheStatus = "true" | "false" | "unknown";

export type BgmNsfwCacheEntry = {
	status: BgmNsfwCacheStatus;
	updatedAt: string;
	httpStatus?: number;
};

/** Subject detail upstream calls (reset per portable bgm drain). */
export let bgmSubjectDetailRequestCount = 0;

export function resetBgmPortableFetchStats(): void {
	bgmSubjectDetailRequestCount = 0;
	bgmNsfwCacheHitCount = 0;
}

export function bgmNsfwSubjectCacheKey(subjectId: number): string {
	return `${META_PREFIX}bgm/nsfw/subjects/${subjectId}.json`;
}

export function nsfwCacheEntryToBoolean(
	entry: BgmNsfwCacheEntry | null | undefined,
): boolean | null {
	if (!entry) return null;
	if (entry.status === "true") return true;
	if (entry.status === "false") return false;
	return null;
}

export function booleanToNsfwCacheStatus(
	value: boolean | null | undefined,
): BgmNsfwCacheStatus {
	if (value === true) return "true";
	if (value === false) return "false";
	return "unknown";
}

export function isBgmNsfwCacheValid(entry: BgmNsfwCacheEntry | null): boolean {
	if (!entry) return false;
	if (entry.status !== "true" && entry.status !== "false") return false;
	const updated = Date.parse(entry.updatedAt);
	if (Number.isNaN(updated)) return false;
	return Date.now() - updated < BGM_NSFW_TTL_MS;
}

export async function readBgmNsfwCache(
	bucket: R2Bucket | undefined,
	subjectId: number,
): Promise<BgmNsfwCacheEntry | null> {
	return r2GetJson<BgmNsfwCacheEntry>(
		bucket,
		bgmNsfwSubjectCacheKey(subjectId),
	);
}

export async function writeBgmNsfwCache(
	bucket: R2Bucket,
	subjectId: number,
	entry: BgmNsfwCacheEntry,
): Promise<void> {
	await r2PutJson(bucket, bgmNsfwSubjectCacheKey(subjectId), entry);
}

export async function fetchBangumiSubjectNsfw(
	upstreamBase: string,
	subjectId: number,
	token?: string,
): Promise<{ status: BgmNsfwCacheStatus; httpStatus: number }> {
	const base = upstreamBase.replace(/\/$/, "") || "https://api.bgm.tv";
	const url = `${base}/v0/subjects/${subjectId}`;
	bgmSubjectDetailRequestCount += 1;
	try {
		const payload = await bangumiFetchJson<{ nsfw?: boolean }>(
			url,
			{ token },
			{
				provider: "bgm",
				phase: "subject_detail",
				subjectId,
			},
		);
		return {
			status: booleanToNsfwCacheStatus(payload.nsfw),
			httpStatus: 200,
		};
	} catch (err) {
		if (err instanceof BangumiHttpError) {
			if (err.status === 429) {
				return { status: "unknown", httpStatus: 429 };
			}
			if (err.status > 0) {
				return { status: "unknown", httpStatus: err.status };
			}
		}
		throw err;
	}
}

export function applyNsfwCacheToSubject(
	item: UserSubjectCollection,
	entry: BgmNsfwCacheEntry | null,
): void {
	if (!item.subject) return;
	const current = item.subject.nsfw;
	if (current === true || current === false) return;
	const fromCache = nsfwCacheEntryToBoolean(entry);
	if (fromCache === true || fromCache === false) {
		item.subject.nsfw = fromCache;
	} else if (entry) {
		item.subject.nsfw = null;
	}
}

const NSFW_CACHE_READ_CONCURRENCY = 8;

export let bgmNsfwCacheHitCount = 0;

export async function mergeBgmNsfwFromCache(
	bucket: R2Bucket,
	items: UserSubjectCollection[],
): Promise<void> {
	const pending = items.filter((item) => {
		if (!item.subject) return false;
		const known = item.subject.nsfw;
		return known !== true && known !== false;
	});
	let cursor = 0;
	async function readOne(): Promise<void> {
		while (cursor < pending.length) {
			const item = pending[cursor++];
			const entry = await readBgmNsfwCache(bucket, item.subject_id);
			if (isBgmNsfwCacheValid(entry)) bgmNsfwCacheHitCount += 1;
			applyNsfwCacheToSubject(item, entry);
		}
	}
	const workers = Math.min(
		NSFW_CACHE_READ_CONCURRENCY,
		Math.max(1, pending.length),
	);
	await Promise.all(Array.from({ length: workers }, () => readOne()));
}

export function collectSubjectIdsWithUnknownNsfw(
	items: UserSubjectCollection[],
): number[] {
	const seen = new Set<number>();
	const ids: number[] = [];
	for (const item of items) {
		const nsfw = item.subject?.nsfw;
		if (nsfw === true || nsfw === false) continue;
		const id = item.subject_id;
		if (seen.has(id)) continue;
		seen.add(id);
		ids.push(id);
	}
	return ids;
}

export async function refreshBgmNsfwBudgeted(
	bucket: R2Bucket,
	upstream: string,
	subjectIds: number[],
	budget: number,
	token?: string,
): Promise<number> {
	const cap = Math.min(budget, NSFW_SYNC_BUDGET_SLICE);
	let remaining = cap;
	for (const id of subjectIds) {
		if (remaining <= 0) break;
		const existing = await readBgmNsfwCache(bucket, id);
		if (isBgmNsfwCacheValid(existing)) continue;

		const result = await fetchBangumiSubjectNsfw(upstream, id, token);
		remaining -= 1;
		if (result.httpStatus === 429) {
			break;
		}
		await writeBgmNsfwCache(bucket, id, {
			status: result.status,
			updatedAt: new Date().toISOString(),
			httpStatus: result.httpStatus,
		});
	}
	return budget - (cap - remaining);
}

export function collectUniqueBangumiSubjectIds(
	items: UserSubjectCollection[],
): number[] {
	const seen = new Set<number>();
	const ids: number[] = [];
	for (const item of items) {
		if (seen.has(item.subject_id)) continue;
		seen.add(item.subject_id);
		ids.push(item.subject_id);
	}
	return ids;
}

export type BgmNsfwPortableRefreshResult = {
	detailRequests: number;
	remainingUnknown: number;
	stoppedBy429: boolean;
};

/** Portable writer: refresh NSFW cache for all snapshot subjects (not cron budget slice). */
export async function refreshBgmNsfwPortableComplete(
	bucket: R2Bucket,
	upstream: string,
	subjectIds: number[],
	token?: string,
	options?: { maxRequests?: number; delayMs?: number },
): Promise<BgmNsfwPortableRefreshResult> {
	const detailStart = bgmSubjectDetailRequestCount;
	const maxRequests = options?.maxRequests ?? Number.MAX_SAFE_INTEGER;
	const delayMs = options?.delayMs ?? PORTABLE_NSFW_INTER_REQUEST_DELAY_MS;

	const pending: number[] = [];
	for (const id of subjectIds) {
		const existing = await readBgmNsfwCache(bucket, id);
		if (!isBgmNsfwCacheValid(existing)) pending.push(id);
	}

	let stoppedBy429 = false;
	let requestsDone = 0;
	let cursor = 0;

	async function worker(): Promise<void> {
		while (!stoppedBy429) {
			const i = cursor++;
			if (i >= pending.length || requestsDone >= maxRequests) break;
			const id = pending[i]!;
			const existing = await readBgmNsfwCache(bucket, id);
			if (isBgmNsfwCacheValid(existing)) continue;

			const result = await fetchBangumiSubjectNsfw(upstream, id, token);
			requestsDone += 1;
			if (result.httpStatus === 429) {
				stoppedBy429 = true;
				break;
			}
			await writeBgmNsfwCache(bucket, id, {
				status: result.status,
				updatedAt: new Date().toISOString(),
				httpStatus: result.httpStatus,
			});
			if (delayMs > 0) {
				await new Promise((r) => setTimeout(r, delayMs));
			}
		}
	}

	const workers = Math.min(
		PORTABLE_NSFW_REFRESH_CONCURRENCY,
		Math.max(1, pending.length),
	);
	await Promise.all(Array.from({ length: workers }, () => worker()));

	let remainingUnknown = 0;
	for (const id of subjectIds) {
		const entry = await readBgmNsfwCache(bucket, id);
		if (!isBgmNsfwCacheValid(entry)) remainingUnknown += 1;
	}

	return {
		detailRequests: bgmSubjectDetailRequestCount - detailStart,
		remainingUnknown,
		stoppedBy429,
	};
}