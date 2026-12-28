import type { UserSubjectCollection } from "../../types/bangumi";
import { META_PREFIX, r2GetJson, r2PutJson } from "../r2-store";

export const BGM_NSFW_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const NSFW_SYNC_BUDGET_SLICE = 5;

export type BgmNsfwCacheStatus = "true" | "false" | "unknown";

export type BgmNsfwCacheEntry = {
	status: BgmNsfwCacheStatus;
	updatedAt: string;
	httpStatus?: number;
};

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
	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": "Shigure-AnimeGateway/1.0",
	};
	if (token) headers.Authorization = `Bearer ${token}`;

	const resp = await fetch(url, { headers });
	if (resp.status === 429) {
		return { status: "unknown", httpStatus: 429 };
	}
	if (!resp.ok) {
		return { status: "unknown", httpStatus: resp.status };
	}
	const payload = (await resp.json()) as { nsfw?: boolean };
	return {
		status: booleanToNsfwCacheStatus(payload.nsfw),
		httpStatus: resp.status,
	};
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

export async function mergeBgmNsfwFromCache(
	bucket: R2Bucket,
	items: UserSubjectCollection[],
): Promise<void> {
	for (const item of items) {
		if (!item.subject) continue;
		const known = item.subject.nsfw;
		if (known === true || known === false) continue;
		const entry = await readBgmNsfwCache(bucket, item.subject_id);
		applyNsfwCacheToSubject(item, entry);
	}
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