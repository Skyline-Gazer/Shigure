import type { TaxonomyKind } from "@/types/taxonomy";

export function getTaxonomyTermPath(
	kind: TaxonomyKind,
	slug: string,
	page = 1,
): string {
	const segment = kind === "category" ? "categories" : "tags";
	if (page <= 1) {
		return `/${segment}/${encodeURIComponent(slug)}/`;
	}
	return `/${segment}/${encodeURIComponent(slug)}/${page}/`;
}
