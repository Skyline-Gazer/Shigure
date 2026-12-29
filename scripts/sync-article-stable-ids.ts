/**
 * Snapshot legacy RSS GUIDs (permalink URLs) and ensure stable UUIDs per translation group.
 * Does not modify post source files.
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { glob } from "glob";
import { parse, stringify } from "yaml";
import { siteConfig } from "../src/config/siteConfig.ts";
import { getPostPermalinkSlug } from "../src/utils/content-permalink.ts";
import { getTranslationGroupKey } from "../src/utils/post-translation-identity.ts";
function postPermalinkPath(permalinkSlug: string): string {
	const normalized = permalinkSlug
		.trim()
		.replace(/^\/+|\/+$/g, "")
		.split("/")
		.filter(Boolean)
		.map((segment) => encodeURIComponent(segment))
		.join("/");
	return `/posts/${normalized ? `${normalized}/` : ""}`;
}

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const POSTS_GLOB = "content/posts/**/*.{md,mdx}";

type PostRow = { id: string; translationKey?: string; draft?: boolean; slug?: string };

async function loadPosts(): Promise<PostRow[]> {
	const files = await glob(POSTS_GLOB, {
		cwd: ROOT,
		ignore: ["**/_joint-preview/**", "**/_samples/**"],
	});
	const rows: PostRow[] = [];
	for (const rel of files) {
		if (rel.includes("/.")) continue;
		const text = await fs.readFile(path.join(ROOT, rel), "utf8");
		const { data } = matter(text);
		rows.push({
			id: rel.replace(/\\/g, "/"),
			translationKey: data.translationKey,
			draft: data.draft === true,
			slug: data.slug,
		});
	}
	return rows;
}

async function main() {
	const posts = await loadPosts();
	const legacy: Record<string, string> = {};
	const stable: Record<string, string> = {};

	let existingStable: Record<string, string> = {};
	const stablePath = path.join(ROOT, "data/article-stable-ids.yaml");
	try {
		const text = await fs.readFile(stablePath, "utf8");
		const parsed = parse(text) as { groups?: Record<string, string> };
		existingStable = parsed.groups ?? {};
	} catch {
		/* new */
	}

	const base = siteConfig.site_url;

	for (const post of posts) {
		if (post.draft) continue;
		const key = getTranslationGroupKey(post.id, post.translationKey);
		if (!legacy[key]) {
			const slug = getPostPermalinkSlug(post.id, post.slug);
			legacy[key] = new URL(postPermalinkPath(slug), base).href;
		}
		if (!existingStable[key]) {
			stable[key] = randomUUID();
		}
	}

	const mergedStable = { ...existingStable, ...stable };
	await fs.mkdir(path.join(ROOT, "data"), { recursive: true });
	await fs.writeFile(
		stablePath,
		stringify({ groups: sortKeys(mergedStable) }),
		"utf8",
	);
	await fs.writeFile(
		path.join(ROOT, "data/rss-guid-legacy.yaml"),
		stringify({ groups: sortKeys(legacy) }),
		"utf8",
	);
	console.log(
		`Wrote ${Object.keys(mergedStable).length} stable ids, ${Object.keys(legacy).length} legacy guids`,
	);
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