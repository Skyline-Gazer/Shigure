export {
	enabledUiRouteSegments,
	isUiRouteSegmentEnabled,
	UI_ROUTE_SEGMENTS,
} from "@/utils/ui-route-pages";

export const UI_LANGUAGE_STORAGE_KEY = "shigure.uiLanguage";
export {
	UI_LANGUAGE_COOKIE_KEY,
	languages,
	languageKey,
	routeInfo,
	uiPrefixFromCookie,
} from "./ui-locale-core";


import {
	isUiRouteSegmentEnabled,
	stripRoutePathSuffix,
	type UI_ROUTE_SEGMENTS,
	uiSegmentFromPath,
} from "@/utils/ui-route-pages";

export function uiPath(path: string): boolean {
	const local = stripRoutePathSuffix(path);
	if (/^\/(?:([2-9]|[1-9]\d+)\/)?$/.test(local)) return true;
	if (/^\/\{page\}\/$/.test(local)) return true;
	const segment = uiSegmentFromPath(local);
	if (!segment) return false;
	return isUiRouteSegmentEnabled(segment as (typeof UI_ROUTE_SEGMENTS)[number]);
}

import {
	languageKey,
	languages,
	routeInfo,
	uiPrefixFromCookie,
} from "./ui-locale-core";

export function otherLanguages(lang: string): string[] {
	return Object.keys(languages).filter((key) => key !== languageKey(lang));
}

type UiLocaleContext = { urlPrefix: string; language: string };

function readUiLocaleContext(): UiLocaleContext {
	const store = (
		globalThis as typeof globalThis & {
			shigureLocale?: { getStore(): UiLocaleContext | undefined };
		}
	).shigureLocale?.getStore();
	if (store) return store;
	return { urlPrefix: "", language: "" };
}

/** Locale prefix present in the URL only (hreflang, Swup prefix checks). */
export function uiPrefix(): string {
	if (typeof document !== "undefined") {
		return routeInfo(location.pathname).prefix;
	}
	return readUiLocaleContext().urlPrefix;
}

function resolveUiLanguage(pathname: string, cookieHeader?: string): string {
	const { prefix, path } = routeInfo(pathname);
	if (prefix) return prefix;
	// Default-language UI routes (no prefix): always site default, not cookie.
	if (uiPath(path)) return "";
	// Content routes: apply stored UI preference when valid.
	return uiPrefixFromCookie(
		cookieHeader ??
			(typeof document !== "undefined" ? document.cookie : undefined),
	);
}

/** Locale used for UI strings; see `resolveUiLanguage` for priority rules. */
export function uiLanguage(): string {
	if (typeof document !== "undefined") {
		return resolveUiLanguage(location.pathname);
	}
	const ctx = readUiLocaleContext();
	return ctx.language;
}

/** SSR middleware + tests: URL prefix on UI routes, else cookie on content routes only. */
export function resolveRequestUiLanguage(
	pathname: string,
	cookieHeader?: string,
): string {
	const { prefix: urlPrefix, path } = routeInfo(pathname);
	if (urlPrefix) return urlPrefix;
	return uiPath(path) ? "" : uiPrefixFromCookie(cookieHeader);
}
