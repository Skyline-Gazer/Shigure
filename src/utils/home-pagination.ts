import type { GetStaticPaths, Page } from "astro";
import { siteConfig } from "@/config";
import {
	type GetSortedPostsOptions,
	getSortedPosts,
} from "@/utils/content-utils";

export type HomePageRouteProps = {
	page: Page;
	paginationBase: string;
};

export function createHomePaginatedPaths(uiLocale?: string): GetStaticPaths {
	return async ({ paginate }) => {
		const options: GetSortedPostsOptions = {};
		if (uiLocale) options.uiLocale = uiLocale;
		const posts = await getSortedPosts(options);
		const pageSize = siteConfig.pagination.postsPerPage;
		const localePrefix = uiLocale ? `/${uiLocale}` : "";
		const paginationBase = `${localePrefix}/`.replace(/\/{2,}/g, "/");
		return paginate(posts, {
			pageSize,
			...(uiLocale ? { params: { locale: uiLocale } } : {}),
			props: {
				paginationBase,
			},
		});
	};
}
