import type { CollectionEntry } from "astro:content";
import type { Page } from "astro";
import type { TaxonomyKind } from "@/types/taxonomy";

export type TaxonomyTermPageProps = {
	page: Page<CollectionEntry<"posts">>;
	kind: TaxonomyKind;
	termTitle: string;
	termSlug: string;
	termId: string;
	uiLocale?: string;
};
