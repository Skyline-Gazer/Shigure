/** UI locale helpers without site config (safe for client islands). */

export const UI_LANGUAGE_STORAGE_KEY = "shigure.uiLanguage";
export const UI_LANGUAGE_COOKIE_KEY = "shigure.uiLanguage";

export const languages = {
	"zh-cn": "简体中文",
	"zh-tw": "繁體中文",
	en: "English",
	ja: "日本語",
	ko: "한국어",
	es: "Español",
	ru: "Русский",
};

export function languageKey(lang: string): string {
	const tag = lang.toLowerCase().replace("_", "-");
	if (Object.hasOwn(languages, tag)) return tag;
	const primary = tag.split("-")[0];
	return Object.hasOwn(languages, primary) ? primary : "en";
}

export function routeInfo(pathname: string): { prefix: string; path: string } {
	const base = import.meta.env.BASE_URL.replace(/\/$/, "");
	const local =
		base && pathname.startsWith(base + "/")
			? pathname.slice(base.length)
			: pathname;
	const first = local.split("/")[1];
	if (first && Object.hasOwn(languages, first)) {
		const rest = local.slice(first.length + 1) || "/";
		const path = rest.startsWith("/") ? rest : `/${rest}`;
		return { prefix: first, path };
	}
	return { prefix: "", path: local };
}

export function uiPrefixFromCookie(cookieHeader: string | undefined): string {
	if (!cookieHeader) return "";
	const parts = cookieHeader.split(";");
	for (const part of parts) {
		const [name, ...rest] = part.trim().split("=");
		if (name !== UI_LANGUAGE_COOKIE_KEY) continue;
		const raw = decodeURIComponent(rest.join("=")).trim();
		if (raw && Object.hasOwn(languages, raw)) return raw;
	}
	return "";
}

export function uiLanguageForContentPage(): string {
	if (typeof document === "undefined") return "";
	const { prefix } = routeInfo(location.pathname);
	if (prefix) return prefix;
	return uiPrefixFromCookie(document.cookie);
}
