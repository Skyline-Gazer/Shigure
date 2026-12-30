/**
 * Two-pass check: identity YAML and RSS GUID resolution stay stable across runs.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(p: string) {
	return fs.readFileSync(path.join(ROOT, p), "utf8");
}

function main() {
	const beforeStable = read("data/article-stable-ids.yaml");
	const beforeLegacy = read("data/rss-guid-legacy.yaml");
	const beforeComment = read("data/comment-thread-legacy.yaml");

	execSync("pnpm exec tsx scripts/validate-content.ts", {
		cwd: ROOT,
		stdio: "inherit",
	});
	execSync("pnpm exec tsx scripts/sync-article-stable-ids.ts", {
		cwd: ROOT,
		stdio: "inherit",
	});

	const afterStable = read("data/article-stable-ids.yaml");
	const afterLegacy = read("data/rss-guid-legacy.yaml");
	const afterComment = read("data/comment-thread-legacy.yaml");

	if (beforeStable !== afterStable) {
		throw new Error("article-stable-ids.yaml changed during validate/check");
	}
	if (beforeLegacy !== afterLegacy) {
		throw new Error("rss-guid-legacy.yaml changed during validate/check");
	}
	if (beforeComment !== afterComment) {
		throw new Error("comment-thread-legacy.yaml changed during validate/check");
	}
	console.log("Identity YAML stable across duplicate validate/check passes");
}

main();
