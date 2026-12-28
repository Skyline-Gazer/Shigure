export type ContentCollectionName = "posts" | "projects" | "spec";

export type ParsedContentEntry = {
	collection: ContentCollectionName;
	/** Path relative to repo root (POSIX). */
	filePath: string;
	/** Astro-style entry id (path under collection base). */
	id: string;
	rawFrontmatter: Record<string, unknown>;
	body: string;
};

export type ValidationIssue = {
	level: "error" | "warn";
	code: string;
	message: string;
	filePath?: string;
	field?: string;
};

export type ValidationResult = {
	errors: ValidationIssue[];
	warnings: ValidationIssue[];
};
