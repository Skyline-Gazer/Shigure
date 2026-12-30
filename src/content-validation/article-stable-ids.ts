import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import type { PostFrontmatter } from "@/content-schemas";
import { getPostPermalinkSlug } from "@/utils/content-permalink";
import { getTranslationGroupKey } from "@/utils/post-translation-identity";
import type { ParsedContentEntry } from "./types";

const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function loadStableIdGroups(rootDir: string): Record<string, string> {
	const file = path.join(rootDir, "data/article-stable-ids.yaml");
	try {
		const parsed = parse(fs.readFileSync(file, "utf8")) as {
			groups?: Record<string, string>;
		};
		return parsed.groups ?? {};
	} catch {
		return {};
	}
}

export function collectRequiredStableGroups(
	entries: Array<ParsedContentEntry & { data: PostFrontmatter }>,
): string[] {
	const keys = new Set<string>();
	for (const entry of entries) {
		if (entry.collection !== "posts") continue;
		if (entry.data.draft === true) continue;
		const key = getTranslationGroupKey(
			entry.id,
			entry.data.translationKey as string | undefined,
		);
		keys.add(key);
	}
	return [...keys].sort();
}

export function validateArticleStableIdRegistry(
	rootDir: string,
	entries: Array<ParsedContentEntry & { data: PostFrontmatter }>,
): Array<{ code: string; message: string }> {
	const issues: Array<{ code: string; message: string }> = [];
	const groups = loadStableIdGroups(rootDir);
	const required = collectRequiredStableGroups(entries);

	for (const key of required) {
		const id = groups[key];
		if (!id) {
			issues.push({
				code: "missing_stable_id",
				message: `Missing stable article id for group "${key}". Register via pnpm new-post, scripts/register-article-stable-id.ts, or Pages CMS workflow.`,
			});
			continue;
		}
		if (!UUID_RE.test(id)) {
			issues.push({
				code: "invalid_stable_id",
				message: `Stable id for group "${key}" is not a UUID: ${id}`,
			});
		}
	}

	for (const [key, id] of Object.entries(groups)) {
		if (!UUID_RE.test(id)) {
			issues.push({
				code: "invalid_stable_id",
				message: `Stable id registry contains invalid UUID for "${key}"`,
			});
		}
	}

	return issues;
}

/** Build RSS legacy permalink path (no host), stable across domain changes. */
export function legacyPostPathForEntry(
	relativePostPath: string,
	slug: string | undefined,
): string {
	const rel = relativePostPath.replace(/^content\/posts\//, "");
	const permalink = getPostPermalinkSlug(rel, slug);
	const normalized = permalink
		.trim()
		.replace(/^\/+|\/+$/g, "")
		.split("/")
		.filter(Boolean)
		.map((segment) => encodeURIComponent(segment))
		.join("/");
	return `/posts/${normalized}/`;
}
