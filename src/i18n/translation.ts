import { siteConfig } from "../config";
import type I18nKey from "./i18nKey";
import { zh_CN } from "./languages/zh_CN";
import {
	defaultTranslation,
	getTranslation,
	type Translation,
} from "./translation-maps";
import { uiLanguage } from "./ui";

export type { Translation };
export { getTranslation };

export function i18n(key: I18nKey): string {
	const lang = uiLanguage() || siteConfig.lang || "en";
	const currentLang = getTranslation(lang);
	const value = currentLang[key];

	// 如果当前语言没有翻译（或为空），则使用中文作为备选
	if (!value && lang.toLowerCase() !== "zh_cn") {
		const chineseValue = zh_CN[key];
		if (chineseValue) {
			return chineseValue;
		}
	}

	return value || defaultTranslation[key];
}
