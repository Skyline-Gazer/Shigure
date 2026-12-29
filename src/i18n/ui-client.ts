import {
	isUiRouteSegmentEnabled,
	stripRoutePathSuffix,
	uiSegmentFromPath,
} from "@/utils/ui-route-pages-client";

import {
	languageKey,
	routeInfo,
	uiPrefixFromCookie,
} from "./ui-locale-core";

export function uiPath(path: string): boolean {
	const local = stripRoutePathSuffix(path);
	if (/^\/(?:([2-9]|[1-9]\d+)\/)?$/.test(local)) return true;
	if (/^\/\{page\}\/$/.test(local)) return true;
	const segment = uiSegmentFromPath(local);
	if (!segment) return false;
	return isUiRouteSegmentEnabled(
		segment as (typeof import("@/utils/ui-route-pages-core").UI_ROUTE_SEGMENTS)[number],
	);
}

function resolveUiLanguage(pathname: string): string {
	const { prefix, path } = routeInfo(pathname);
	if (prefix) return prefix;
	if (uiPath(path)) return "";
	return uiPrefixFromCookie(
		typeof document !== "undefined" ? document.cookie : undefined,
	);
}

/** Browser-safe UI locale (no Node config imports). */
export function uiLanguage(): string {
	if (typeof document === "undefined") return "";
	return resolveUiLanguage(location.pathname);
}

export { routeInfo, languageKey } from "./ui-locale-core";