import { MAL_ANIME_FIELDS, MAL_MANGA_FIELDS } from "@anime/server/mal/fields";
import type { MalListItem, MalListResponse } from "@/types/mal";
import {
	fetchJsonWithGatewayBootstrap,
	malListUrls,
} from "@/utils/anime-gateway-fetch";
import { isAnimeGatewayEnabled } from "@/utils/anime-gateway-url";
import { fetchWithOneRetry } from "@/utils/network-fetch";
import { isMalPageEnabled } from "@/utils/optional-features";

export { MAL_ANIME_FIELDS, MAL_MANGA_FIELDS };

export type MalListKind = "anime" | "manga";

export type MalCategory = {
	id: MalListKind;
	name: string;
	count: number;
	items: MalListItem[];
};

export type MalFetchOptions = {
	apiUrl: string;
	username: string;
	clientId: string;
	kind?: MalListKind;
	limit: number;
	offset: number;
};

export async function fetchMalList(
	options: MalFetchOptions,
): Promise<MalListResponse> {
	if (!isMalPageEnabled()) {
		throw new Error("MAL_PAGE_DISABLED");
	}
	const kind = options.kind === "manga" ? "manga" : "anime";
	const endpoint = kind === "manga" ? "mangalist" : "animelist";
	const fields = kind === "manga" ? MAL_MANGA_FIELDS : MAL_ANIME_FIELDS;
	const params = new URLSearchParams({
		fields,
		limit: String(options.limit),
		offset: String(options.offset),
	});
	const useGateway = isAnimeGatewayEnabled();
	const headers: Record<string, string> = { Accept: "application/json" };
	if (!useGateway && options.clientId.trim()) {
		headers["X-MAL-CLIENT-ID"] = options.clientId.trim();
	}

	if (useGateway) {
		const { gateway, upstream } = malListUrls(
			options.username,
			endpoint,
			params.toString(),
		);
		const upstreamHeaders: Record<string, string> = {
			Accept: "application/json",
		};
		if (options.clientId.trim()) {
			upstreamHeaders["X-MAL-CLIENT-ID"] = options.clientId.trim();
		}
		const { data } = await fetchJsonWithGatewayBootstrap<MalListResponse>(
			gateway,
			upstream,
			{ headers },
			{ headers: upstreamHeaders },
		);
		return data;
	}

	const response = await fetchWithOneRetry(
		`${options.apiUrl}/users/${encodeURIComponent(options.username)}/${endpoint}?${params.toString()}`,
		{ headers },
	);

	if (!response.ok) {
		throw new Error(`[MAL] 无法获取数据 (状态码: ${response.status})`);
	}

	const data = (await response.json()) as MalListResponse;
	return data;
}
