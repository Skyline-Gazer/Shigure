import type { TaxonomyKind } from "@/types/taxonomy";

export type ParsedTaxonomyTermRoute = {
	kind: TaxonomyKind;
	slug: string;
	page: number;
};

/** Locale-neutral taxonomy term detail path (`/categories/slug/` or `/tags/slug/2/`). */
export function parseTaxonomyTermRoute(
	path: string,
): ParsedTaxonomyTermRoute | null {
	const local = path.endsWith("/") ? path : `${path}/`;
	const match = local.match(/^\/(categories|tags)\/([^/]+)(?:\/(\d+))?\/?$/);
	if (!match) return null;
	const kind: TaxonomyKind = match[1] === "categories" ? "category" : "tag";
	const slug = decodeURIComponent(match[2]);
	const page = match[3] ? Number.parseInt(match[3], 10) : 1;
	if (!Number.isFinite(page) || page < 1) return null;
	return { kind, slug, page };
}

export function taxonomyTermOverviewPath(kind: TaxonomyKind): string {
	return kind === "category" ? "/categories/" : "/tags/";
}
