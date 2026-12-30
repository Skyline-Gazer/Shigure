import type I18nKey from "./i18nKey";
import { zh_CN } from "./languages/zh_CN";
import { defaultTranslation, getTranslation } from "./translation-maps";
import { uiLanguageForContentPage } from "./ui-locale-core";

function resolveClientLang(): string {
	const ui = uiLanguageForContentPage();
	if (ui) return ui;
	if (typeof document !== "undefined") {
		const html = document.documentElement.lang?.trim();
		if (html) return html.toLowerCase().replace("-", "_");
	}
	return "en";
}

/** Browser-safe i18n for Svelte islands (no Node / YAML config on import). */
export function i18nClient(key: I18nKey): string {
	const lang = resolveClientLang();
	const currentLang = getTranslation(lang);
	const value = currentLang[key];

	if (!value && lang.toLowerCase() !== "zh_cn") {
		const chineseValue = zh_CN[key];
		if (chineseValue) return chineseValue;
	}

	return value || defaultTranslation[key];
}
