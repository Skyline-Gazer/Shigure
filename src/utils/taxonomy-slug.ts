import GithubSlugger from "github-slugger";

const slugger = new GithubSlugger();

export function slugifyTaxonomyLabel(label: string): string {
	const trimmed = label.trim();
	if (!trimmed) return "";
	slugger.reset();
	const slug = slugger.slug(trimmed);
	return slug || trimmed.toLocaleLowerCase().replace(/\s+/g, "-");
}

export function assertValidTermSlug(slug: string, context: string): void {
	if (!slug || /[/?#]/.test(slug)) {
		throw new Error(
			`Invalid taxonomy slug "${slug}" for ${context}. Slugs must be non-empty path segments.`,
		);
	}
}
