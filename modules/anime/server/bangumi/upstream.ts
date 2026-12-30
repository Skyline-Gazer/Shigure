import type { UserSubjectCollection } from "@/types/bangumi";
import {
	BangumiHttpError,
	bangumiFetchJson,
	type BangumiFetchDeps,
} from "./http";

const DEFAULT_BGM = "https://api.bgm.tv";

/** Bangumi returns 400 when limit > 30 on /v0/users/.../collections */
export const BGM_COLLECTIONS_PAGE_LIMIT = 30;

export let bgmCollectionsRequestCount = 0;

export function resetBgmCollectionsRequestCount(): void {
	bgmCollectionsRequestCount = 0;
}

export type BangumiCollectionsPage = {
	data: UserSubjectCollection[];
	total: number;
};

export type CollectionsPageContext = {
	/** Total from upstream on a prior page in this pagination run. */
	knownTotal?: number;
	/** Items already collected for this subject type (excluding current batch). */
	collectedCount: number;
};

const BANGUMI_OFFSET_CAP_RE =
	/offset\s+should\s+be\s+less\s+than\s+or\s+equal\s+to\s+(\d+)/i;

/** Live Bangumi 400 example (2026): description names the max offset/total. */
export function parseBangumiCollectionsOffsetCap(body: string): number | null {
	const tryParse = (text: string): number | null => {
		const m = text.match(BANGUMI_OFFSET_CAP_RE);
		if (!m?.[1]) return null;
		const n = Number(m[1]);
		return Number.isFinite(n) ? n : null;
	};
	let cap = tryParse(body);
	if (cap !== null) return cap;
	try {
		const payload = JSON.parse(body) as { description?: string };
		if (typeof payload.description === "string") {
			cap = tryParse(payload.description);
			if (cap !== null) return cap;
		}
	} catch {
		/* plain text body */
	}
	return null;
}

/** Legacy / alternate wording without a parsed cap digit. */
export function isOffsetExceedsTotal400Body(body: string): boolean {
	if (parseBangumiCollectionsOffsetCap(body) !== null) return true;
	const lower = body.toLowerCase();
	if (!lower.includes("offset")) return false;
	return (
		lower.includes("total") ||
		lower.includes("exceed") ||
		lower.includes("out of range") ||
		lower.includes("greater than")
	);
}

export function shouldEndCollectionsPagination(args: {
	batch: UserSubjectCollection[];
	limit: number;
	offset: number;
	total: number;
	knownTotal?: number;
	collectedCount: number;
}): boolean {
	const { batch, limit, offset, total, knownTotal, collectedCount } = args;
	if (batch.length > 0 && batch.length < limit) return true;
	if (batch.length === 0) {
		const effectiveTotal = knownTotal ?? total;
		if (offset === 0 && effectiveTotal === 0 && collectedCount === 0) {
			return true;
		}
		if (effectiveTotal > 0 && offset >= effectiveTotal) return true;
		if (
			collectedCount > 0 &&
			effectiveTotal > 0 &&
			collectedCount >= effectiveTotal
		) {
			return true;
		}
	}
	return false;
}

export type CollectionsOffsetPastEnd = {
	cap: number;
};

export function collectionsOffsetPastEndFromError(
	err: unknown,
	offset: number,
	ctx: CollectionsPageContext,
): CollectionsOffsetPastEnd | null {
	if (offset <= 0 || !(err instanceof BangumiHttpError) || err.status !== 400) {
		return null;
	}
	const parsedCap = parseBangumiCollectionsOffsetCap(err.bodySnippet);
	if (parsedCap !== null) {
		if (ctx.collectedCount >= parsedCap) {
			return { cap: parsedCap };
		}
		return null;
	}
	if (
		isOffsetExceedsTotal400Body(err.bodySnippet) &&
		ctx.knownTotal !== undefined &&
		ctx.collectedCount >= ctx.knownTotal
	) {
		return { cap: ctx.knownTotal };
	}
	return null;
}

export async function fetchBangumiCollectionsPageWithTotal(
	upstreamBase: string,
	username: string,
	subjectType: number,
	limit: number,
	offset: number,
	token?: string,
	ctx?: CollectionsPageContext,
	deps?: BangumiFetchDeps,
): Promise<BangumiCollectionsPage> {
	const base = upstreamBase.replace(/\/$/, "") || DEFAULT_BGM;
	const url = `${base}/v0/users/${encodeURIComponent(username)}/collections?subject_type=${subjectType}&limit=${limit}&offset=${offset}`;
	bgmCollectionsRequestCount += 1;
	try {
		const payload = await bangumiFetchJson<{
			data?: UserSubjectCollection[];
			total?: number;
		}>(
			url,
			{ token },
			{
				provider: "bgm",
				phase: "collections",
				offset,
			},
			deps,
		);
		const data = payload.data ?? [];
		const total =
			typeof payload.total === "number"
				? payload.total
				: offset + data.length;
		return { data, total };
	} catch (err) {
		const eof = ctx && collectionsOffsetPastEndFromError(err, offset, ctx);
		if (eof) {
			return { data: [], total: eof.cap };
		}
		throw err;
	}
}

export async function fetchBangumiCollectionsPage(
	upstreamBase: string,
	username: string,
	subjectType: number,
	limit: number,
	offset: number,
	token?: string,
	ctx?: CollectionsPageContext,
	deps?: BangumiFetchDeps,
): Promise<UserSubjectCollection[]> {
	const page = await fetchBangumiCollectionsPageWithTotal(
		upstreamBase,
		username,
		subjectType,
		limit,
		offset,
		token,
		ctx,
		deps,
	);
	return page.data;
}

/** Full pagination until upstream returns a short page. */
export async function fetchBangumiCollectionsAll(
	upstreamBase: string,
	username: string,
	subjectType: number,
	token?: string,
	deps?: BangumiFetchDeps,
): Promise<UserSubjectCollection[]> {
	const limit = BGM_COLLECTIONS_PAGE_LIMIT;
	let offset = 0;
	let knownTotal: number | undefined;
	const all: UserSubjectCollection[] = [];
	for (;;) {
		const page = await fetchBangumiCollectionsPageWithTotal(
			upstreamBase,
			username,
			subjectType,
			limit,
			offset,
			token,
			{ collectedCount: all.length, knownTotal },
			deps,
		);
		if (page.total > 0) knownTotal = page.total;
		const batch = page.data;
		if (
			shouldEndCollectionsPagination({
				batch,
				limit,
				offset,
				total: page.total,
				knownTotal,
				collectedCount: all.length,
			})
		) {
			if (batch.length > 0) all.push(...batch);
			break;
		}
		if (batch.length === 0) break;
		all.push(...batch);
		offset += limit;
		if (batch.length < limit) break;
		await sleep(50);
	}
	return all;
}

function sleep(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, ms));
}