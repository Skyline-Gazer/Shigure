import { languages } from "./ui-locale-core";

const NATIVE_NAMES = new Map(
	Object.entries(languages).map(([key, value]) => [key.toLowerCase(), value]),
);

function normalizeLocale(locale: string): string {
	return locale.trim().replaceAll("_", "-").toLowerCase();
}

/**
 * Native display name for a UI or content locale (for example `zh_CN` → `简体中文`).
 * Returns the original trimmed value when no name can be resolved.
 */
export function nativeLanguageName(locale: string): string {
	const raw = locale.trim();
	if (!raw) return "";
	const normalized = normalizeLocale(raw);
	const exact = NATIVE_NAMES.get(normalized);
	if (exact) return exact;

	const primary = normalized.split("-")[0];
	if (primary === "zh") {
		const traditional =
			normalized.includes("tw") ||
			normalized.includes("hk") ||
			normalized.includes("mo") ||
			normalized.includes("hant");
		return traditional ? "繁體中文" : "简体中文";
	}
	const base = NATIVE_NAMES.get(primary);
	if (base) return base;

	try {
		const display = new Intl.DisplayNames([normalized], { type: "language" });
		const name = display.of(normalized);
		if (name && name.toLowerCase() !== normalized) return name;
	} catch {
		// Intl may not know this locale tag.
	}
	return raw;
}
