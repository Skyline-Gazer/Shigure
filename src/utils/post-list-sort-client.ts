import type { PostListSortMode } from "@/utils/post-list-sort";
import { url } from "@/utils/url-client";

export const POST_LIST_SORT_STORAGE_KEY = "postListSort";

export function normalizePostListSortMode(
	raw: string | null | undefined,
): PostListSortMode {
	return raw === "updated" ? "updated" : "published";
}

/** Path prefix for paginated home routes (no trailing slash on empty). */
export function postListSortPathPrefix(mode: PostListSortMode): string {
	return mode === "updated" ? "/updated" : "";
}

export function homePageHref(
	mode: PostListSortMode,
	page = 1,
	localePrefix?: string,
): string {
	const locale = localePrefix ? `/${localePrefix.replace(/^\//, "")}` : "";
	const sort = postListSortPathPrefix(mode);
	if (page <= 1) {
		const path = `${locale}${sort}/`.replace(/\/{2,}/g, "/");
		return url(path === "//" ? "/" : path);
	}
	const path = `${locale}${sort}/${page}/`.replace(/\/{2,}/g, "/");
	return url(path);
}

export function isUpdatedSortPathname(pathname: string): boolean {
	const normalized = pathname.replace(/\/$/, "") || "/";
	return (
		normalized === "/updated" ||
		/^\/updated\/\d+$/.test(normalized) ||
		/^\/[a-z]{2}(-[a-z]{2})?\/updated(\/\d+)?$/i.test(normalized)
	);
}

export function archivePageHref(
	mode: PostListSortMode,
	localePrefix?: string,
): string {
	const locale = localePrefix ? `/${localePrefix.replace(/^\//, "")}` : "";
	const suffix = mode === "updated" ? "/updated" : "";
	const path = `${locale}/archive${suffix}/`.replace(/\/{2,}/g, "/");
	return url(path.startsWith("//") ? path.slice(1) : path);
}

export function isUpdatedArchivePathname(pathname: string): boolean {
	const normalized = pathname.replace(/\/$/, "") || "/";
	return (
		normalized === "/archive/updated" ||
		/^\/[a-z]{2}(?:-[a-z]{2})?\/archive\/updated$/i.test(normalized)
	);
}

export function isPublishedArchivePathname(pathname: string): boolean {
	const normalized = pathname.replace(/\/$/, "") || "/";
	return (
		normalized === "/archive" ||
		/^\/[a-z]{2}(?:-[a-z]{2})?\/archive$/i.test(normalized)
	);
}
