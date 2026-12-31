import { existsSync } from "node:fs";
import { join } from "node:path";
import { resolveRepoRoot } from "./repo-root";

/** Directory holding site `config/`, `content/`, and `data/` (prepared tree or exampleSite). */
export function resolveSiteOverlayRoot(): string {
	const root = resolveRepoRoot();
	if (existsSync(join(root, "content/posts"))) {
		return root;
	}
	const example = join(root, "exampleSite");
	if (existsSync(join(example, "config/site.yaml"))) {
		return example;
	}
	return root;
}
