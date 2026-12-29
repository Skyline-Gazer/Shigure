import fs from "node:fs/promises";
import path from "node:path";
import { glob } from "glob";
import matter from "gray-matter";
import type { ContentCollectionName, ParsedContentEntry } from "./types";

const COLLECTION_DIRS: Record<ContentCollectionName, string> = {
	posts: "content/posts",
	projects: "content/projects",
	spec: "content/spec",
};

export const REQUIRED_CONTENT_DIRS: readonly string[] =
	Object.values(COLLECTION_DIRS);

export async function loadContentEntries(
	rootDir: string,
): Promise<{ entries: ParsedContentEntry[]; parseFailures: string[] }> {
	const entries: ParsedContentEntry[] = [];
	const parseFailures: string[] = [];

	for (const [collection, relDir] of Object.entries(COLLECTION_DIRS) as [
		ContentCollectionName,
		string,
	][]) {
		const exportPreviewOnly = process.env.EXPORT_POSTS_ONLY_PREVIEW === "1";
		const pattern =
			collection === "posts" && exportPreviewOnly
				? `${relDir}/_export-preview/**/*.{md,mdx}`
				: `${relDir}/**/*.{md,mdx}`;
		const ignore = ["**/_samples/wp05-fixtures/**"];
		if (process.env.JOINT_LOADER_INCLUDE_JOINT_PREVIEW !== "1") {
			ignore.push("**/_joint-preview/**");
		}
		if (process.env.EXPORT_LOADER_INCLUDE_EXPORT_PREVIEW !== "1") {
			ignore.push("**/_export-preview/**");
		}
		const files = await glob(pattern, {
			cwd: rootDir,
			posix: true,
			nodir: true,
			ignore,
		});

		for (const relFile of files) {
			const filePath = path.join(rootDir, relFile);
			let raw: string;
			try {
				raw = await fs.readFile(filePath, "utf8");
			} catch {
				parseFailures.push(relFile);
				continue;
			}
			try {
				const { data, content } = matter(raw);
				if (data === null || typeof data !== "object" || Array.isArray(data)) {
					parseFailures.push(relFile);
					continue;
				}
				const id = relFile.slice(`${relDir}/`.length);
				entries.push({
					collection,
					filePath: relFile,
					id,
					rawFrontmatter: data as Record<string, unknown>,
					body: content,
				});
			} catch {
				parseFailures.push(relFile);
			}
		}
	}

	return { entries, parseFailures };
}

export async function findMissingContentDirs(
	rootDir: string,
): Promise<string[]> {
	const missing: string[] = [];
	for (const rel of REQUIRED_CONTENT_DIRS) {
		const full = path.join(rootDir, rel);
		try {
			const stat = await fs.stat(full);
			if (!stat.isDirectory()) missing.push(rel);
		} catch {
			missing.push(rel);
		}
	}
	return missing;
}
