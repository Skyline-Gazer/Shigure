import { siteConfig } from "@/config/browser";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import { routeInfo } from "@/i18n/ui-locale-core";
import type { TaxonomyKind } from "@/types/taxonomy";
import {
	parseTaxonomyTermRoute,
	taxonomyTermOverviewPath,
} from "@/utils/taxonomy-route";
import { getTaxonomyTermPath } from "@/utils/taxonomy-url";

export type HreflangAlternate = { tag: string; href: string };

export function termMaxPageCount(postCount: number, pageSize: number): number {
	if (postCount <= 0) return 0;
	return Math.ceil(postCount / pageSize);
}

/** When the target locale has fewer pages, fall back to its last page (issue #92 joint acceptance). */
export function resolveTermPageWithFallback(
	requestedPage: number,
	maxPage: number,
): number {
	if (maxPage <= 0) return 1;
	return Math.min(Math.max(1, requestedPage), maxPage);
}

export function hreflangTagForLocaleKey(localeKey: string): string {
	if (localeKey === standardUiLanguageKey()) {
		return new Intl.Locale(siteConfig.lang.replace("_", "-")).baseName;
	}
	return new Intl.Locale(localeKey.replace("_", "-")).baseName;
}

export function buildLocalizedPath(path: string, localeKey: string): string {
	const standard = standardUiLanguageKey();
	const base = import.meta.env.BASE_URL.replace(/\/$/, "");
	const prefix = localeKey === standard ? "" : `/${localeKey}`;
	const joined = `${base}${prefix}${path}`.replace(/(?<!:)\/+/g, "/");
	return joined.startsWith("/") ? joined : `/${joined}`;
}

export function absoluteLocalizedUrl(
	path: string,
	localeKey: string,
	siteOrigin: string | URL,
): string {
	return new URL(buildLocalizedPath(path, localeKey), siteOrigin).href;
}

/** hreflang alternates only for locales that actually have this term page (no fictional URLs). */
export function buildTaxonomyTermHreflangAlternates(
	kind: TaxonomyKind,
	termSlug: string,
	currentPage: number,
	localeMaxPages: Record<string, number>,
	siteOrigin: string | URL,
): HreflangAlternate[] {
	const alternates: HreflangAlternate[] = [];
	for (const [localeKey, maxPage] of Object.entries(localeMaxPages)) {
		if (maxPage <= 0) continue;
		const page = resolveTermPageWithFallback(currentPage, maxPage);
		const path = getTaxonomyTermPath(kind, termSlug, page);
		alternates.push({
			tag: hreflangTagForLocaleKey(localeKey),
			href: absoluteLocalizedUrl(path, localeKey, siteOrigin),
		});
	}
	return alternates;
}

export function resolveTaxonomyTermLanguageNavigation(
	targetKey: string,
	pathname: string,
	localeMaxPages: Record<string, number>,
	baseUrl: string,
	search: string,
	hash: string,
): { kind: "assign"; href: string } | null {
	const { path } = routeInfo(pathname);
	const parsed = parseTaxonomyTermRoute(path);
	if (!parsed) return null;

	const standard = standardUiLanguageKey();
	const prefix = targetKey === standard ? "" : `/${targetKey}`;
	const base = baseUrl.replace(/\/$/, "");

	const maxPage = localeMaxPages[targetKey] ?? 0;
	if (maxPage <= 0) {
		const overview = taxonomyTermOverviewPath(parsed.kind);
		return {
			kind: "assign",
			href: `${base}${prefix}${overview}${search}${hash}`,
		};
	}
	const page = resolveTermPageWithFallback(parsed.page, maxPage);
	const termPath = getTaxonomyTermPath(parsed.kind, parsed.slug, page);
	return {
		kind: "assign",
		href: `${base}${prefix}${termPath}${search}${hash}`,
	};
}
