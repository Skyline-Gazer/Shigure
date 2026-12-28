import type { UserSubjectCollection } from "../../types/bangumi";
import type { AgwBindings } from "../types";
import { bgmActivePointerKey, readActiveSnapshot } from "../r2-store";
import type { BangumiCollectionsRoute } from "../router";
import { jsonError, jsonOk } from "../response";
import { rewriteLazyCdnUrls } from "../images";
import {
	fetchBangumiCollectionsPageWithTotal,
} from "./upstream";
import { cachedJsonResponse } from "../cache-layer";

function bangumiUpstreamBase(env: AgwBindings): string {
	return env.AGW_UPSTREAM_BGM?.replace(/\/$/, "") || "https://api.bgm.tv";
}

function filterByRouteType(
	items: UserSubjectCollection[],
	typeFilter: number | undefined,
): UserSubjectCollection[] {
	if (typeFilter === undefined) return items;
	return items.filter((item) => item.type === typeFilter);
}

async function pageFromSnapshot(
	snapshot: UserSubjectCollection[],
	route: BangumiCollectionsRoute,
): Promise<Response> {
	let items = filterByRouteType(snapshot, route.type);
	const total = items.length;
	const page = items.slice(route.offset, route.offset + route.limit);
	const rewritten = await rewriteLazyCdnUrls(page, "bgm");
	return jsonOk({
		data: rewritten,
		total,
		limit: route.limit,
		offset: route.offset,
	});
}

async function pageFromUpstream(
	env: AgwBindings,
	route: BangumiCollectionsRoute,
	subjectType: number,
): Promise<Response> {
	const upstream = bangumiUpstreamBase(env);
	const { data, total } = await fetchBangumiCollectionsPageWithTotal(
		upstream,
		route.username,
		subjectType,
		route.limit,
		route.offset,
		env.BANGUMI_ACCESS_TOKEN,
	);
	let items = filterByRouteType(data, route.type);
	const rewritten = await rewriteLazyCdnUrls(items, "bgm");
	return jsonOk({
		data: rewritten,
		total,
		limit: route.limit,
		offset: route.offset,
	});
}

export async function handleBangumiCollections(
	request: Request,
	env: AgwBindings,
	route: BangumiCollectionsRoute,
): Promise<Response> {
	const subjectType = route.subjectType ?? 2;
	const cacheKey = `bgm:${route.username}:${subjectType}:${route.limit}:${route.offset}:${route.type ?? "all"}`;

	return cachedJsonResponse(request, cacheKey, async () => {
		try {
			const bucket = env.ANIME_CACHE;
			if (!bucket) {
				return jsonError(
					503,
					"Anime cache binding not configured.",
				);
			}

			const pointerKey = bgmActivePointerKey(route.username, subjectType);
			const snapshot = await readActiveSnapshot<UserSubjectCollection[]>(
				bucket,
				pointerKey,
			);

			if (snapshot) {
				return pageFromSnapshot(snapshot.data, route);
			}

			return pageFromUpstream(env, route, subjectType);
		} catch (err) {
			console.error("[agw/bgm] collections error", err);
			return jsonError(502, "Bangumi collections unavailable.");
		}
	});
}