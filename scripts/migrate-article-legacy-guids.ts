/**
 * One-time / operator tool: snapshot permalink paths for RSS & comment legacy threads.
 * Does NOT assign stable UUIDs.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { glob } from "glob";
import { parse, stringify } from "yaml";
import { legacyPostPathForEntry } from "../src/content-validation/article-stable-ids.ts";
import { getTranslationGroupKey } from "../src/utils/post-translation-identity.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

async function main() {
	const write = process.argv.includes("--write");
	const files = await glob("content/posts/**/*.{md,mdx}", {
		cwd: ROOT,
		ignore: ["**/_joint-preview/**", "**/_export-preview/**", "**/_samples/**"],
	});
	const legacy: Record<string, string> = {};
	const commentPaths: Record<string, string> = {};

	for (const rel of files) {
		if (rel.includes("/.")) continue;
		const text = await fs.readFile(path.join(ROOT, rel), "utf8");
		const { data } = matter(text);
		if (data.draft === true) continue;
		const id = rel.replace(/^content\/posts\//, "");
		const key = getTranslationGroupKey(id, data.translationKey);
		if (!legacy[key]) {
			const p = legacyPostPathForEntry(rel, data.slug);
			legacy[key] = p;
			commentPaths[key] = p.replace(/\/$/, "");
		}
	}

	if (write) {
		await fs.mkdir(path.join(ROOT, "data"), { recursive: true });
		await fs.writeFile(
			path.join(ROOT, "data/rss-guid-legacy.yaml"),
			stringify({ groups: sortKeys(legacy) }),
			"utf8",
		);
		await fs.writeFile(
			path.join(ROOT, "data/comment-thread-legacy.yaml"),
			stringify({ groups: sortKeys(commentPaths) }),
			"utf8",
		);
		console.log(`Wrote ${Object.keys(legacy).length} legacy paths`);
	} else {
		console.log(JSON.stringify({ legacy, commentPaths }, null, 2));
	}
}

function sortKeys(map: Record<string, string>): Record<string, string> {
	return Object.fromEntries(
		Object.entries(map).sort(([a], [b]) => a.localeCompare(b)),
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});