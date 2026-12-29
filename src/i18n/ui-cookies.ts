import { siteConfig } from "@/config/browser";
import {
	languageKey,
	UI_LANGUAGE_COOKIE_KEY,
} from "@/i18n/ui-locale-core";

const UI_LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function writeUiLanguageCookie(key: string): void {
	if (typeof document === "undefined") return;
	const standard = languageKey(siteConfig.lang);
	if (!key || key === standard) {
		clearUiLanguageCookie();
		return;
	}
	const base = import.meta.env.BASE_URL || "/";
	const secure =
		typeof location !== "undefined" && location.protocol === "https:"
			? "; Secure"
			: "";
	document.cookie = `${UI_LANGUAGE_COOKIE_KEY}=${encodeURIComponent(key)}; Path=${base}; Max-Age=${UI_LANGUAGE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

export function clearUiLanguageCookie(): void {
	if (typeof document === "undefined") return;
	const base = import.meta.env.BASE_URL || "/";
	document.cookie = `${UI_LANGUAGE_COOKIE_KEY}=; Path=${base}; Max-Age=0; SameSite=Lax`;
}