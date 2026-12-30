import {
	archivePageHref,
	homePageHref,
	isPublishedArchivePathname,
	isUpdatedArchivePathname,
	isUpdatedSortPathname,
	normalizePostListSortMode,
	POST_LIST_SORT_STORAGE_KEY,
} from "@/utils/post-list-sort-client";

function localePrefixFromPath(path: string): string {
	const match = path.match(/^\/([a-z]{2}(?:[-_][a-z]{2})?)(?:\/|$)/i);
	return match?.[1]?.replace(/_/g, "-").toLowerCase() ?? "";
}

function homePageFromPath(path: string): number {
	const match = path.match(/\/(\d+)\/?$/);
	return match ? Number(match[1]) : 1;
}

/** Redirect when localStorage sort mode disagrees with the current list URL. */
export function syncPostListSortFromStorage(): void {
	if (typeof window === "undefined") return;
	const path = window.location.pathname;
	const localeHome =
		/^\/[a-z]{2}(?:[-_][a-z]{2})?(\/\d+)?\/?$/i.test(path) ||
		/^\/[a-z]{2}(?:[-_][a-z]{2})?\/updated(\/\d+)?\/?$/i.test(path);
	const onPublishedHome =
		path === "/" || /^\/\d+\/?$/.test(path) || localeHome;
	const onUpdatedHome = isUpdatedSortPathname(path);
	const onArchive = isPublishedArchivePathname(path);
	const onUpdatedArchive = isUpdatedArchivePathname(path);

	if (!onPublishedHome && !onUpdatedHome && !onArchive && !onUpdatedArchive) {
		return;
	}

	const stored = normalizePostListSortMode(
		localStorage.getItem(POST_LIST_SORT_STORAGE_KEY),
	);
	const prefix = localePrefixFromPath(path);

	if (onArchive || onUpdatedArchive) {
		if (stored === "updated" && onArchive) {
			window.location.replace(archivePageHref("updated", prefix || undefined));
			return;
		}
		if (stored === "published" && onUpdatedArchive) {
			window.location.replace(
				archivePageHref("published", prefix || undefined),
			);
		}
		return;
	}

	if (stored === "updated" && onPublishedHome) {
		const page = homePageFromPath(path);
		window.location.replace(homePageHref("updated", page, prefix || undefined));
		return;
	}

	if (stored === "published" && onUpdatedHome) {
		const without = path.replace(/\/updated(\/|$)/, "/");
		const normalized = without.replace(/\/{2,}/g, "/") || "/";
		window.location.replace(
			homePageHref(
				"published",
				homePageFromPath(normalized),
				prefix || undefined,
			),
		);
	}
}
