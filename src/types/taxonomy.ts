export type TaxonomyKind = "category" | "tag";

export type VocabTerm = {
	id: string;
	slug?: string;
	names?: Record<string, string>;
	/** Locale-neutral alternate labels that resolve to this term. */
	aliases?: string[];
	/** Explicit per-locale frontmatter strings equivalent to this term (cross-language mapping). */
	strings?: Record<string, string>;
};

export type TaxonomyTerm = {
	kind: TaxonomyKind;
	id: string;
	slug: string;
	names: Record<string, string>;
	/** Lowercased lookup keys → term id (built at registry time). */
	lookupKeys: Set<string>;
	registered: boolean;
};

export type ResolvedTaxonomyTerm = Pick<
	TaxonomyTerm,
	"kind" | "id" | "slug" | "names"
>;
