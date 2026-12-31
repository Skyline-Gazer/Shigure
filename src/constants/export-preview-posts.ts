import path from "node:path";

/** Isolated LLM/Markdown acceptance fixtures (#94); not part of production content. */
export const EXPORT_PREVIEW_POSTS_DIR = "tests/fixtures/export-preview";

/** Directory holding post collection sources (production or export-preview). */
export function resolvePostsContentRoot(cwd: string = process.cwd()): string {
	if (process.env.EXPORT_POSTS_ONLY_PREVIEW === "1") {
		return path.join(cwd, EXPORT_PREVIEW_POSTS_DIR);
	}
	return path.join(cwd, "content/posts");
}
