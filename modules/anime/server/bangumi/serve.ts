import type { UserSubjectCollection } from "@/types/bangumi";
import type { AgwBindings } from "@anime/types";
import { bgmActivePointerKey, readActiveSnapshot } from "../r2-store";
import type { BangumiCollectionsRoute } from "../router";
import { jsonError, jsonOk } from "../response";
import { rewriteLazyCdnUrls } from "../images";
import {
	fetchBangumiCollectionsPageWithTotal,
} from "./upstream";
import { mergeBgmNsfwFromCache } from "./nsfw";
import { cachedJsonResponse } from "../cache-layer";

const SNAPSHOT_L1_TTL = 300;

const snapshotInflight = new Map<
	string,
	Promise<UserSubjectCollection[] | null>
>();

function collectionUsesGatewayCdn(items: UserSubjectCollection[]): boolean {
	const sample = items[0]?.subject?.images?.small;
	return typeof sample === "string" && sample.startsWith("/agw/cdn/");
}

async function readSnapshotItems(
	bucket: R2Bucket,
	username: string,
	subjectType: number,
): Promise<UserSubjectCollection[] | null> {
	const inflightKey = `${username}:${subjectType}`;
	const existing = snapshotInflight.get(inflightKey);
	if (existing) return existing;

	const work = readSnapshotItemsOnce(bucket, username, subjectType).finally(
		() => {
			snapshotInflight.delete(inflightKey);
		},
	);
	snapshotInflight.set(inflightKey, work);
	return work;
}

async function readSnapshotItemsOnce(
	bucket: R2Bucket,
	username: string,
	subjectType: number,
): Promise<UserSubjectCollection[] | null> {
	const cache = caches.default;
	const cacheKey = `https://agw-snapshot.internal/bgm/${encodeURIComponent(username)}/${subjectType}`;
	const cached = await cache.match(cacheKey);
	if (cached) {
		try {
			return (await cached.json()) as UserSubjectCollection[];
		} catch {
			/* fall through */
		}
	}

	const pointerKey = bgmActivePointerKey(username, subjectType);
	const snapshot = await readActiveSnapshot<UserSubjectCollection[]>(
		bucket,
		pointerKey,
	);
	if (!snapshot) return null;

	const body = JSON.stringify(snapshot.data);
	await cache.put(
		cacheKey,
		new Response(body, {
			headers: {
				"Content-Type": "application/json",
				"Cache-Control": `max-age=${SNAPSHOT_L1_TTL}`,
			},
		}),
	);
	return snapshot.data;
}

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
	bucket: R2Bucket,
	snapshot: UserSubjectCollection[],
	route: BangumiCollectionsRoute,
): Promise<Response> {
	const items = filterByRouteType(snapshot, route.type);
	const total = items.length;
	const page = items.slice(route.offset, route.offset + route.limit);
	await mergeBgmNsfwFromCache(bucket, page);
	const out = collectionUsesGatewayCdn(page)
		? page
		: await rewriteLazyCdnUrls(page, "bgm");
	return jsonOk({
		data: out,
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
	const bucket = env.ANIME_CACHE;
	if (bucket) {
		await mergeBgmNsfwFromCache(bucket, items);
	}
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
	const cacheKey = `bgm:nsfw1:${route.username}:${subjectType}:${route.limit}:${route.offset}:${route.type ?? "all"}`;

	return cachedJsonResponse(request, cacheKey, async () => {
		try {
			const bucket = env.ANIME_CACHE;
			if (!bucket) {
				return jsonError(
					503,
					"Anime cache binding not configured.",
				);
			}

			const snapshotItems = await readSnapshotItems(
				bucket,
				route.username,
				subjectType,
			);

			if (snapshotItems) {
				return pageFromSnapshot(bucket, snapshotItems, route);
			}

			return pageFromUpstream(env, route, subjectType);
		} catch (err) {
			console.error("[agw/bgm] collections error", err);
			return jsonError(502, "Bangumi collections unavailable.");
		}
	});
}