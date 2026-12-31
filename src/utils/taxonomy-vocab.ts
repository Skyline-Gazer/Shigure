import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { languageKey } from "@/i18n/ui";
import type { TaxonomyKind, VocabTerm } from "@/types/taxonomy";
import { resolveSiteOverlayRoot } from "@/utils/resolve-site-overlay";
import { normalizeTaxonomyString } from "@/utils/taxonomy-normalize";

export type TaxonomyVocabFile = {
	terms?: VocabTerm[];
};

function vocabPath(kind: TaxonomyKind): string {
	const file = kind === "category" ? "categories.yaml" : "tags.yaml";
	return path.join(resolveSiteOverlayRoot(), "data", "taxonomy", file);
}

function normalizeNamesRecord(
	raw: Record<string, string> | undefined,
): Record<string, string> {
	const out: Record<string, string> = {};
	if (!raw) return out;
	for (const [locale, name] of Object.entries(raw)) {
		const value = normalizeTaxonomyString(name);
		if (!value) continue;
		out[languageKey(locale.replace("_", "-"))] = value;
	}
	return out;
}

export function loadTaxonomyVocab(): Record<TaxonomyKind, VocabTerm[]> {
	const result: Record<TaxonomyKind, VocabTerm[]> = {
		category: [],
		tag: [],
	};
	for (const kind of ["category", "tag"] as const) {
		const file = vocabPath(kind);
		if (!existsSync(file)) continue;
		const text = readFileSync(file, "utf8");
		const parsed = parse(text) as TaxonomyVocabFile | null;
		const terms = parsed?.terms;
		if (!Array.isArray(terms)) continue;
		for (const term of terms) {
			if (!term?.id?.trim()) {
				throw new Error(`Invalid ${kind} vocab entry: missing id in ${file}`);
			}
			result[kind].push({
				id: term.id.trim(),
				slug: term.slug?.trim(),
				names: normalizeNamesRecord(term.names),
				aliases: (term.aliases ?? [])
					.map((a) => normalizeTaxonomyString(a))
					.filter(Boolean),
				strings: normalizeNamesRecord(term.strings),
			});
		}
	}
	return result;
}
