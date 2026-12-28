import type { UserSubjectCollection } from "../../types/bangumi";

const DEFAULT_BGM = "https://api.bgm.tv";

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
	const resp = await fetch(url, { headers });
	if (!resp.ok) {
		throw new Error(`Bangumi upstream ${resp.status}`);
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
	const page = await fetchBangumiCollectionsPageWithTotal(
		upstreamBase,
		username,
		subjectType,
		limit,
		offset,
		token,
	);
	return page.data;
}

/** Full pagination until upstream returns a short page. */
export async function fetchBangumiCollectionsAll(
	upstreamBase: string,
	username: string,
	subjectType: number,
	token?: string,
): Promise<UserSubjectCollection[]> {
	const limit = 50;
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