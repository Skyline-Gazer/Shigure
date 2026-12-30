import type { UserSubjectCollection } from "@/types/bangumi";

const DEFAULT_BGM = "https://api.bgm.tv";

/** Bangumi returns 400 when limit > 30 on /v0/users/.../collections */
export const BGM_COLLECTIONS_PAGE_LIMIT = 30;

function isCollectionsOffsetValidationError(err: unknown): boolean {
	const msg = err instanceof Error ? err.message : String(err);
	return (
		msg.includes("Bangumi upstream 400") &&
		(msg.includes("offset") || msg.includes("Offset"))
	);
}

export type BangumiCollectionsPage = {
	data: UserSubjectCollection[];
	total: number;
};

export async function fetchBangumiCollectionsPageWithTotal(
	upstreamBase: string,
	username: string,
	subjectType: number,
	limit: number,
	offset: number,
	token?: string,
): Promise<BangumiCollectionsPage> {
	const base = upstreamBase.replace(/\/$/, "") || DEFAULT_BGM;
	const url = `${base}/v0/users/${encodeURIComponent(username)}/collections?subject_type=${subjectType}&limit=${limit}&offset=${offset}`;
	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": "Shigure-AnimeGateway/1.0",
	};
	if (token) headers.Authorization = `Bearer ${token}`;
	const maxAttempts = 4;
	let resp: Response | undefined;
	let detail = "";
	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		resp = await fetch(url, { headers });
		if (resp.ok) break;
		detail = (await resp.text()).slice(0, 200);
		if (resp.status < 500 || resp.status > 599 || attempt === maxAttempts - 1) {
			break;
		}
		await sleep(1500 * (attempt + 1));
	}
	if (!resp?.ok) {
		throw new Error(
			`Bangumi upstream ${resp?.status ?? 0}${detail ? `: ${detail}` : ""}`,
		);
	}
	const payload = (await resp.json()) as {
		data?: UserSubjectCollection[];
		total?: number;
	};
	const data = payload.data ?? [];
	const total =
		typeof payload.total === "number"
			? payload.total
			: offset + data.length;
	return { data, total };
}

export async function fetchBangumiCollectionsPage(
	upstreamBase: string,
	username: string,
	subjectType: number,
	limit: number,
	offset: number,
	token?: string,
): Promise<UserSubjectCollection[]> {
	try {
		const page = await fetchBangumiCollectionsPageWithTotal(
			upstreamBase,
			username,
			subjectType,
			limit,
			offset,
			token,
		);
		return page.data;
	} catch (err) {
		// Upstream 400 when offset exceeds total (shrunk collection or stale cursor).
		if (offset > 0 && isCollectionsOffsetValidationError(err)) {
			return [];
		}
		throw err;
	}
}

/** Full pagination until upstream returns a short page. */
export async function fetchBangumiCollectionsAll(
	upstreamBase: string,
	username: string,
	subjectType: number,
	token?: string,
): Promise<UserSubjectCollection[]> {
	const limit = BGM_COLLECTIONS_PAGE_LIMIT;
	let offset = 0;
	const all: UserSubjectCollection[] = [];
	for (;;) {
		const batch = await fetchBangumiCollectionsPage(
			upstreamBase,
			username,
			subjectType,
			limit,
			offset,
			token,
		);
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