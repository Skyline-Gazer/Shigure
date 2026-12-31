import { siteConfig } from "@/config/browser";
import Key from "@/i18n/i18nKey";
import { getTranslation } from "@/i18n/translation-maps";
import { uiLanguage, uiPath } from "@/i18n/ui-client";
import { languageKey, routeInfo } from "@/i18n/ui-locale-core";

const allowedKeys = new Set<string>(Object.values(Key));

function toBcp47(lang: string): string {
	try {
		return new Intl.Locale(lang.trim().replaceAll("_", "-")).baseName;
	} catch {
		return "en";
	}
}

export function resolveLocalizedUiHref(
	rawPath: string,
	activeLang: string,
	defaultLang: string,
	baseUrl = "/",
): string {
	const trimmed = rawPath.trim();
	if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.startsWith("#")) {
		return rawPath;
	}
	const { path } = routeInfo(trimmed.startsWith("/") ? trimmed : `/${trimmed}`);
	const normalized = path.startsWith("/") ? path : `/${path}`;
	const base = baseUrl.replace(/\/$/, "");
	const activeKey = languageKey(activeLang.replaceAll("_", "-"));
	const defaultKey = languageKey(defaultLang.replaceAll("_", "-"));
	const prefix = activeKey === defaultKey ? "" : `/${activeKey}`;
	return `${base}${prefix}${normalized}`;
}

/**
 * Refresh UI text nodes, accessible labels, tooltips, placeholders, internal
 * UI navigation hrefs, and root HTML lang on static HTML after UI language
 * cookie changes (content URLs only). Root <html lang> reflects UI language so
 * CSS :lang() applies the matching Noto Sans regional font to UI chrome while
 * article elements keep their own content lang attribute.
 */
export function patchClientI18n(): void {
	const { path } = routeInfo(location.pathname);
	if (uiPath(path)) return;
	const lang = uiLanguage() || siteConfig.lang;
	const bcp47 = toBcp47(lang);
	if (document.documentElement.lang !== bcp47) {
		document.documentElement.lang = bcp47;
	}
	const dict = getTranslation(lang);
	const lookup = (key: string | null): string => {
		if (!key || !allowedKeys.has(key)) return "";
		return dict[key as keyof typeof dict] || "";
	};

	for (const el of document.querySelectorAll("[data-i18n-key]")) {
		const value = lookup(el.getAttribute("data-i18n-key"));
		if (value) el.textContent = value;
	}
	for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
		const value = lookup(el.getAttribute("data-i18n-aria-label"));
		if (value) el.setAttribute("aria-label", value);
	}
	for (const el of document.querySelectorAll("[data-i18n-title]")) {
		const value = lookup(el.getAttribute("data-i18n-title"));
		if (value) el.setAttribute("title", value);
	}
	for (const el of document.querySelectorAll("[data-i18n-placeholder]")) {
		const value = lookup(el.getAttribute("data-i18n-placeholder"));
		if (value) el.setAttribute("placeholder", value);
	}
	for (const el of document.querySelectorAll<HTMLAnchorElement>(
		"[data-i18n-nav-href]",
	)) {
		const raw = el.getAttribute("data-i18n-nav-href");
		if (!raw) continue;
		el.setAttribute(
			"href",
			resolveLocalizedUiHref(
				raw,
				lang,
				siteConfig.lang,
				import.meta.env.BASE_URL,
			),
		);
	}
	(
		window as unknown as { __updateNavbarLayout?: () => void }
	).__updateNavbarLayout?.();
}
