import { uiLanguage, uiPath } from "@/i18n/ui-client";

function joinUrl(...parts: string[]): string {
	if (
		parts[0]?.startsWith("http://") ||
		parts[0]?.startsWith("https://") ||
		parts[0]?.startsWith("//")
	) {
		return parts.join("").replace(/(?<!:)\/+/g, "/");
	}
	const joined = parts.join("/");
	return joined.replace(/\/+/g, "/");
}

/** Base-path aware URL for client islands (no server/i18n YAML chain). */
export function url(path: string): string {
	if (
		path.startsWith("http://") ||
		path.startsWith("https://") ||
		path.startsWith("//")
	) {
		return path;
	}
	const prefix = uiPath(path) ? uiLanguage() : "";
	return joinUrl("", import.meta.env.BASE_URL, prefix, path);
}

export function getSearchUrl(query: string): string {
	return url(`/search/?q=${encodeURIComponent(query.trim())}`);
}

const CONTENT_DETAIL_PATH_PATTERNS = [
	/\/posts\/.+/,
	/\/post\/.+/,
	/\/projects\/.+/,
];

export function isArticleDetailPage(pathname: string): boolean {
	return CONTENT_DETAIL_PATH_PATTERNS.some((re) => re.test(pathname));
}

export function pathsEqual(path1: string, path2: string): boolean {
	const normalizedPath1 = path1.replace(/^\/|\/$/g, "").toLowerCase();
	const normalizedPath2 = path2.replace(/^\/|\/$/g, "").toLowerCase();
	return normalizedPath1 === normalizedPath2;
}
