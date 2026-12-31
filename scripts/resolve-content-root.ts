import { existsSync } from "node:fs";
import path from "node:path";

/** Active site content root during scripts (prepared tree, exampleSite, or standalone site). */
export function resolveContentRoot(): string {
	if (process.env.SHIGURE_SITE_ROOT) {
		return path.resolve(process.env.SHIGURE_SITE_ROOT);
	}
	const cwd = process.cwd();
	if (existsSync(path.join(cwd, "content/posts"))) {
		return cwd;
	}
	const example = path.join(cwd, "exampleSite");
	if (existsSync(path.join(example, "content/posts"))) {
		return example;
	}
	return cwd;
}