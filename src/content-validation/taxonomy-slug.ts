import { slug as githubSlug } from "github-slugger";

export function taxonomyTermSlug(displayName: string): string {
	return githubSlug(displayName.trim());
}

export type TaxonomySlugConflict = {
	kind: "tag" | "category";
	slug: string;
	names: string[];
	filePaths: string[];
};

/**
 * Different display names that collapse to the same URL slug (basic pre–WP02 check).
 */
export function findTaxonomySlugConflicts(
	tagsByFile: { name: string; filePath: string }[],
	categoriesByFile: { name: string; filePath: string }[],
): TaxonomySlugConflict[] {
	const conflicts: TaxonomySlugConflict[] = [];
	conflicts.push(...collectConflicts("tag", tagsByFile));
	conflicts.push(...collectConflicts("category", categoriesByFile));
	return conflicts;
}

function collectConflicts(
	kind: "tag" | "category",
	items: { name: string; filePath: string }[],
): TaxonomySlugConflict[] {
	const bySlug = new Map<string, Map<string, Set<string>>>();
	for (const { name, filePath } of items) {
		const trimmed = name.trim();
		if (!trimmed) continue;
		const slug = taxonomyTermSlug(trimmed);
		if (!slug) continue;
		if (!bySlug.has(slug)) bySlug.set(slug, new Map());
		const names = bySlug.get(slug);
		if (!names?.has(trimmed)) names?.set(trimmed, new Set());
		names?.get(trimmed)?.add(filePath);
	}
	const out: TaxonomySlugConflict[] = [];
	for (const [slug, nameMap] of bySlug) {
		const distinctNames = [...nameMap.keys()];
		if (distinctNames.length <= 1) continue;
		const filePaths = new Set<string>();
		for (const paths of nameMap.values()) {
			for (const p of paths) filePaths.add(p);
		}
		out.push({
			kind,
			slug,
			names: distinctNames.sort((a, b) => a.localeCompare(b)),
			filePaths: [...filePaths].sort(),
		});
	}
	return out;
}

export function normalizeTags(tags: string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const raw of tags) {
		const trimmed = raw.trim();
		if (!trimmed) continue;
		const key = trimmed.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(trimmed);
	}
	return out;
}
