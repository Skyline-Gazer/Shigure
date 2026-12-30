import { siteConfig } from "@/config/browser";
import { resolveTaxonomyTermLanguageNavigation } from "@/utils/taxonomy-i18n-seo";
import { parseTaxonomyTermRoute } from "@/utils/taxonomy-route";
import { getTaxonomyTermPath } from "@/utils/taxonomy-url";
import { uiPath } from "./ui-client";
import { clearUiLanguageCookie, writeUiLanguageCookie } from "./ui-cookies";
import {
	languageKey,
	routeInfo,
	UI_LANGUAGE_STORAGE_KEY,
} from "./ui-locale-core";

export function writeStoredUiLanguage(key: string): void {
	try {
		localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, key);
	} catch {
		/* navigation must not depend on storage */
	}
	const standard = standardUiLanguageKey();
	if (key === standard) {
		clearUiLanguageCookie();
	} else {
		writeUiLanguageCookie(key);
	}
}

export function standardUiLanguageKey(): string {
	return languageKey(siteConfig.lang);
}

/** Client-side UI locale: URL prefix wins, then stored preference on non-prefixed pages. */
export type UiLanguageNavigation =
	| { kind: "assign"; href: string }
	| { kind: "reload" };

export function resolveUiLanguageNavigation(
	targetKey: string,
	location: Pick<Location, "pathname" | "search" | "hash">,
	baseUrl: string,
): UiLanguageNavigation {
	writeStoredUiLanguage(targetKey);
	const standard = standardUiLanguageKey();
	const { path } = routeInfo(location.pathname);
	const base = baseUrl.replace(/\/$/, "");

	const taxonomyRoute =
		typeof document !== "undefined" ? parseTaxonomyTermRoute(path) : null;
	if (taxonomyRoute) {
		const container = document.getElementById("swup-container");
		const raw = container?.dataset.taxonomyLocaleMaxPages;
		let localeMaxPages: Record<string, number> | null = null;
		if (raw) {
			try {
				localeMaxPages = JSON.parse(raw) as Record<string, number>;
			} catch {
				localeMaxPages = null;
			}
		}
		if (localeMaxPages) {
			const taxonomyNav = resolveTaxonomyTermLanguageNavigation(
				targetKey,
				location.pathname,
				localeMaxPages,
				baseUrl,
				location.search,
				location.hash,
			);
			if (taxonomyNav) return taxonomyNav;
		}
		// Swup without embedded max-page map: keep term slug, reset to page 1 (avoid stale page numbers).
		const prefix = targetKey === standard ? "" : `/${targetKey}`;
		const termPath = getTaxonomyTermPath(
			taxonomyRoute.kind,
			taxonomyRoute.slug,
			1,
		);
		return {
			kind: "assign",
			href: `${base}${prefix}${termPath}${location.search}${location.hash}`,
		};
	}

	if (uiPath(path)) {
		const prefix = targetKey === standard ? "" : `/${targetKey}`;
		return {
			kind: "assign",
			href: `${base}${prefix}${path}${location.search}${location.hash}`,
		};
	}

	return { kind: "reload" };
}
