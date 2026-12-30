/**
 * @deprecated Build must not mutate identity YAML. Use validate-content + register-article-stable-id.
 * This script only validates registry completeness and exits non-zero when groups are missing.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/content-validation/validate.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const result = await validateContent(ROOT);
const missing = result.errors.filter((e) => e.code === "missing_stable_id");
if (missing.length > 0) {
	for (const issue of missing) console.error(issue.message);
	console.error(
		"\nRegister ids with scripts/register-article-stable-id.ts or pnpm new-post.",
	);
	process.exit(1);
}
console.log("Article stable id registry OK");
