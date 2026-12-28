import { languageKey } from "@/i18n/ui";

/** Trim and drop empty taxonomy labels from frontmatter. */
export function normalizeTaxonomyString(raw: string | null | undefined): string {
	if (raw == null) return "";
	return String(raw).trim();
}

export function normalizeTaxonomyStringList(
	raw: string[] | null | undefined,
): string[] {
	if (!raw?.length) return [];
	const seen = new Set<string>();
	const out: string[] = [];
	for (const item of raw) {
		const value = normalizeTaxonomyString(item);
		if (!value) continue;
		const key = value.toLocaleLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(value);
	}
	return out;
}

export function taxonomyLookupKey(
	raw: string,
	contentLocale: string,
): string {
	const locale = languageKey(contentLocale.replace("_", "-"));
	const normalized = normalizeTaxonomyString(raw).toLocaleLowerCase();
	return `${locale}\0${normalized}`;
}

export function taxonomyLookupKeyLocaleAgnostic(raw: string): string {
	return `\0${normalizeTaxonomyString(raw).toLocaleLowerCase()}`;
}