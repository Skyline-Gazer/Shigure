import { rewriteToGatewayCdnUrls } from "@anime/server/image-core";
import { siteConfig } from "@/config";
import type { MalListItem } from "@/types/mal";
import {
	isAnimeGatewayEnabled,
	resolveMalApiBase,
} from "@/utils/anime-gateway-url";

import { fetchMalList, type MalListKind } from "@/utils/mal-utils";
import { filterNsfw, isMalNsfw } from "@/utils/nsfw-utils";

// No public snapshot or upstream request when MAL is disabled.
export function getStaticPaths(): { params: { source: string } }[] {
	return siteConfig.pages.mal ? [{ params: { source: "mal" } }] : [];
}

export async function GET(): Promise<Response> {
	const malConfig = {
		username: siteConfig.mal?.username || "",
		clientId: siteConfig.mal?.clientId?.trim() || "",
		apiUrl: resolveMalApiBase(),
		// 数据获取设置
		pagination: {
			limit: 100, // 每页获取数量
			delay: 100, // 请求间隔毫秒数，避免频率限制
			maxTotal: 1000, // 最大获取总数，防止无限循环（0=无限制）
		},
		// NSFW 处理："off" | "blur" | "hide"
		nsfw: siteConfig.mal?.nsfw ?? "off",
	};
	//////////////////////////////////////////////////

	// 检查是否已配置用户名和 Client ID
	const isConfigured =
		malConfig.username.trim() !== "" && malConfig.clientId.trim() !== "";

	// 开发模式下只获取一页数据，加快调试速度
	const isDev = import.meta.env.DEV;
	const maxPages = isDev ? 1 : 0; // 0 表示不限制

	/** 获取指定类型的全部列表数据 */
	async function fetchAll(kind: MalListKind): Promise<MalListItem[]> {
		const { limit, delay, maxTotal } = malConfig.pagination;
		let offset = 0;
		const allItems: MalListItem[] = [];

		while (true) {
			// 开发模式限制：只获取一页
			if (isDev && maxPages > 0 && allItems.length >= limit * maxPages) {
				console.log(`[MAL] Dev mode: fetched ${maxPages} page(s), stopping`);
				break;
			}

			// 检查是否超过最大获取限制
			if (maxTotal > 0 && allItems.length >= maxTotal) {
				console.log(`[MAL] Reached max fetch limit ${maxTotal}, stopping`);
				break;
			}

			const data = await fetchMalList({
				apiUrl: malConfig.apiUrl,
				username: malConfig.username,
				clientId: malConfig.clientId,
				kind,
				limit,
				offset,
			});
			const batch = data.data || [];
			allItems.push(...batch);

			// 没有下一页或本次获取为空时终止
			if (!data.paging?.next || batch.length === 0) break;
			offset += limit;

			// 添加延迟避免请求过于频繁
			await new Promise((resolve) => setTimeout(resolve, delay));
		}

		if (isAnimeGatewayEnabled()) {
			return await rewriteToGatewayCdnUrls(allItems, "mal");
		}
		return allItems;
	}

	let animeItems: MalListItem[] = [];
	let mangaItems: MalListItem[] = [];
	let animeFailed = false;
	let mangaFailed = false;

	if (isConfigured) {
		console.log(
			`[MAL] ${isDev ? "🔧 Dev mode" : "🌐 Prod mode"} - fetching list for user ${malConfig.username}...`,
		);
		try {
			animeItems = await fetchAll("anime");
			console.log(`[MAL] Anime list: ${animeItems.length} items`);
		} catch (error) {
			console.error("[MAL] Failed to fetch anime list:", error);
			animeFailed = true;
		}
		try {
			mangaItems = await fetchAll("manga");
			console.log(`[MAL] Manga list: ${mangaItems.length} items`);
		} catch (error) {
			console.error("[MAL] Failed to fetch manga list:", error);
			mangaFailed = true;
		}
	}

	// 两个列表都获取失败才视为整体失败
	const fetchFailed = animeFailed && mangaFailed;

	// NSFW 拦截：hide 模式下过滤掉 NSFW 条目，保持分类计数一致
	animeItems = filterNsfw(animeItems, malConfig.nsfw, isMalNsfw);
	mangaItems = filterNsfw(mangaItems, malConfig.nsfw, isMalNsfw);

	return Response.json({
		configured: isConfigured,
		fetchFailed,
		anime: animeItems,
		manga: mangaItems,
	});
}
