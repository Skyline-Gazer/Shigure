import { siteConfig } from "@/config/browser";
import Key from "@/i18n/i18nKey";
import { getTranslation } from "@/i18n/translation-maps";
import { uiLanguage, uiPath } from "@/i18n/ui-client";
import { routeInfo } from "@/i18n/ui-locale-core";

const allowedKeys = new Set<string>(Object.values(Key));

function toBcp47(lang: string): string {
	try {
		return new Intl.Locale(lang.trim().replaceAll("_", "-")).baseName;
	} catch {
		return "en";
	}
}

/**
 * Refresh UI text nodes and root HTML lang on static HTML after UI language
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
	for (const el of document.querySelectorAll("[data-i18n-key]")) {
		const key = el.getAttribute("data-i18n-key");
		if (!key || !allowedKeys.has(key)) continue;
		const value = dict[key as keyof typeof dict];
		if (value) el.textContent = value;
	}
}
