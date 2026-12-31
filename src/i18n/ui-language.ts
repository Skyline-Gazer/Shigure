import { siteConfig } from "@/config/browser";
import { resolveTaxonomyTermLanguageNavigation } from "@/utils/taxonomy-i18n-seo";
import { parseTaxonomyTermRoute } from "@/utils/taxonomy-route";
import { getTaxonomyTermPath } from "@/utils/taxonomy-url";
import { uiPath } from "./ui-client";
import { clearUiLanguageCookie, writeUiLanguageCookie } from "./ui-cookies";
import {
	languageKey,
	languages,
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

export type UiLanguageLocation = Pick<Location, "pathname" | "search" | "hash">;

export type UiLanguageTargetContext = {
	localeMaxPages?: Record<string, number> | null;
	articleTranslations?: Record<string, string> | null;
	translations?: Record<string, string> | null;
};

export type UiLanguageMenuItem = { locale: string; href: string };

function parseJsonRecord<T>(
	raw: string | null | undefined,
): Record<string, T> | null {
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return null;
		}
		return parsed as Record<string, T>;
	} catch {
		return null;
	}
}

function readTaxonomyLocaleMaxPages(): Record<string, number> | null {
	if (
		typeof document === "undefined" ||
		typeof document.getElementById !== "function"
	) {
		return null;
	}
	const container = document.getElementById("swup-container");
	return parseJsonRecord<number>(container?.dataset.taxonomyLocaleMaxPages);
}

function readArticleTranslations(): Record<string, string> | null {
	if (typeof document === "undefined") return null;
	const container =
		typeof document.getElementById === "function"
			? document.getElementById("swup-container")
			: null;
	const fallbackElement =
		typeof document.querySelector === "function"
			? document.querySelector<HTMLElement>("[data-article-translations]")
			: null;
	const stored = parseJsonRecord<string>(
		container?.dataset.articleTranslations ??
			fallbackElement?.dataset.articleTranslations,
	);
	if (stored) return stored;
	if (typeof document.querySelectorAll !== "function") return null;
	const fromMenu: Record<string, string> = {};
	for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
		'language-menu[data-variant="article"] [data-language-option], article-languages a[hreflang]',
	)) {
		const locale = anchor.dataset.locale ?? anchor.getAttribute("hreflang");
		const href = anchor.getAttribute("href");
		if (locale && href) fromMenu[locale] = href;
	}
	return Object.keys(fromMenu).length > 0 ? fromMenu : null;
}

function normalizeLocaleKey(locale: string): string {
	return locale.trim().replaceAll("_", "-").toLowerCase();
}

function articleTranslationHref(
	translations: Record<string, string> | null,
	targetKey: string,
): string | null {
	if (!translations) return null;
	const target = normalizeLocaleKey(targetKey);
	for (const [locale, href] of Object.entries(translations)) {
		if (!href) continue;
		const key = normalizeLocaleKey(locale);
		if (key === target) return href;
		if (
			Object.hasOwn(languages, key) &&
			Object.hasOwn(languages, target) &&
			languageKey(key) === languageKey(target)
		) {
			return href;
		}
	}
	return null;
}

function appendQueryAndHash(
	href: string,
	search: string,
	hash: string,
): string {
	if (!search && !hash) return href;
	const hashIndex = href.indexOf("#");
	const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
	const existingHash = hashIndex >= 0 ? href.slice(hashIndex) : "";
	const queryIndex = withoutHash.indexOf("?");
	const path = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
	const existingSearch = queryIndex >= 0 ? withoutHash.slice(queryIndex) : "";
	return `${path}${existingSearch || search}${existingHash || hash}`;
}

/** Pure target resolver (no storage writes); shared by SSR links and click navigation. */
export function resolveUiLanguageHref(
	targetKey: string,
	location: UiLanguageLocation,
	baseUrl: string,
	context: UiLanguageTargetContext = {},
): UiLanguageNavigation {
	const standard = standardUiLanguageKey();
	const { path } = routeInfo(location.pathname);
	const base = baseUrl.replace(/\/$/, "");
	const search = location.search ?? "";
	const hash = location.hash ?? "";

	const taxonomyRoute = parseTaxonomyTermRoute(path);
	if (taxonomyRoute) {
		const localeMaxPages =
			context.localeMaxPages ?? readTaxonomyLocaleMaxPages();
		if (localeMaxPages) {
			const taxonomyNav = resolveTaxonomyTermLanguageNavigation(
				targetKey,
				location.pathname,
				localeMaxPages,
				baseUrl,
				search,
				hash,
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
			href: `${base}${prefix}${termPath}${search}${hash}`,
		};
	}

	if (uiPath(path)) {
		const prefix = targetKey === standard ? "" : `/${targetKey}`;
		return {
			kind: "assign",
			href: `${base}${prefix}${path}${search}${hash}`,
		};
	}

	const translations =
		context.articleTranslations ??
		context.translations ??
		readArticleTranslations();
	const translationHref = articleTranslationHref(translations, targetKey);
	if (translationHref) {
		return {
			kind: "assign",
			href: appendQueryAndHash(translationHref, search, hash),
		};
	}

	return { kind: "reload" };
}

/** Build valid language-menu links for every locale using the current route context. */
export function buildUiLanguageMenuItems(
	locales: string[],
	location: UiLanguageLocation,
	baseUrl: string,
	context: UiLanguageTargetContext = {},
): UiLanguageMenuItem[] {
	const currentHref = `${location.pathname}${location.search ?? ""}${location.hash ?? ""}`;
	return locales.map((locale) => {
		const target = resolveUiLanguageHref(locale, location, baseUrl, context);
		return {
			locale,
			href: target.kind === "assign" ? target.href : currentHref,
		};
	});
}

export function resolveUiLanguageNavigation(
	targetKey: string,
	location: UiLanguageLocation,
	baseUrl: string,
	context: UiLanguageTargetContext = {},
): UiLanguageNavigation {
	writeStoredUiLanguage(targetKey);
	return resolveUiLanguageHref(targetKey, location, baseUrl, context);
}
