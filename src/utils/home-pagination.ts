import type { GetStaticPaths, Page } from "astro";
import { siteConfig } from "@/config";
import {
	type GetSortedPostsOptions,
	getSortedPosts,
} from "@/utils/content-utils";
import type { PostListSortMode } from "@/utils/post-list-sort";
import { postListSortPathPrefix } from "@/utils/post-list-sort-client";

export type HomePageRouteProps = {
	page: Page;
	listSort: PostListSortMode;
	paginationBase: string;
	localePrefix: string;
};

export function createHomePaginatedPaths(
	listSort: PostListSortMode,
	uiLocale?: string,
): GetStaticPaths {
	return async ({ paginate }) => {
		const options: GetSortedPostsOptions = { listSort };
		if (uiLocale) options.uiLocale = uiLocale;
		const posts = await getSortedPosts(options);
		const pageSize = siteConfig.pagination.postsPerPage;
		const localePrefix = uiLocale ? `/${uiLocale}` : "";
		const sortPrefix = postListSortPathPrefix(listSort);
		const paginationBase = `${localePrefix}${sortPrefix}/`.replace(
			/\/{2,}/g,
			"/",
		);
		return paginate(posts, {
			pageSize,
			...(uiLocale ? { params: { locale: uiLocale } } : {}),
			props: {
				listSort,
				paginationBase: paginationBase === "/" ? "/" : paginationBase,
				localePrefix: uiLocale ?? "",
			},
		});
	};
}
