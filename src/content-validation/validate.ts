import path from "node:path";
import { siteConfig } from "@/config";
import { EXPORT_PREVIEW_POSTS_DIR } from "@/constants/export-preview-posts";
import {
	KNOWN_POST_FM_KEYS,
	KNOWN_PROJECT_FM_KEYS,
	KNOWN_SPEC_FM_KEYS,
	type PostFrontmatter,
	type ProjectFrontmatter,
	postFrontmatterSchema,
	projectFrontmatterSchema,
	specFrontmatterSchema,
} from "@/content-schemas";
import { validateArticleStableIdRegistry } from "./article-stable-ids";
import {
	coerceFrontmatterDates,
	findUnknownFrontmatterKeys,
	suggestKnownKey,
	validateFrontmatter,
} from "./frontmatter";
import { scanBrokenInternalLinks } from "./internal-links";
import { findMissingContentDirs, loadContentEntries } from "./load-entries";
import {
	buildPostSlugIndex,
	buildProjectSlugIndex,
	findDuplicateTranslationsInGroup,
	findProjectPermalinkConflicts,
	findSameLocalePermalinkConflicts,
} from "./permalink";
import { findTaxonomySlugConflicts, normalizeTags } from "./taxonomy-slug";
import type {
	ParsedContentEntry,
	ValidationIssue,
	ValidationResult,
} from "./types";

export async function validateContent(
	rootDir: string = process.cwd(),
): Promise<ValidationResult> {
	const errors: ValidationIssue[] = [];
	const warnings: ValidationIssue[] = [];

	const missingDirs = await findMissingContentDirs(rootDir);
	for (const dir of missingDirs) {
		errors.push({
			level: "error",
			code: "missing_content_dir",
			message: `Required content directory is missing: ${dir}`,
		});
	}
	if (missingDirs.length > 0) {
		return { errors, warnings };
	}

	const { entries, parseFailures } = await loadContentEntries(rootDir);
	for (const filePath of parseFailures) {
		errors.push({
			level: "error",
			code: "frontmatter_parse",
			message: "Could not parse Markdown frontmatter",
			filePath,
		});
	}

	const posts: (ParsedContentEntry & { data: PostFrontmatter })[] = [];
	const projects: (ParsedContentEntry & { data: ProjectFrontmatter })[] = [];

	for (const entry of entries) {
		const knownKeys =
			entry.collection === "posts"
				? KNOWN_POST_FM_KEYS
				: entry.collection === "projects"
					? KNOWN_PROJECT_FM_KEYS
					: KNOWN_SPEC_FM_KEYS;

		for (const key of findUnknownFrontmatterKeys(
			entry.rawFrontmatter,
			knownKeys,
		)) {
			const suggestion = suggestKnownKey(key, knownKeys);
			warnings.push({
				level: "warn",
				code: "unknown_frontmatter",
				message: suggestion
					? `Unknown frontmatter key "${key}" (did you mean "${suggestion}"?)`
					: `Unknown frontmatter key "${key}"`,
				filePath: entry.filePath,
				field: key,
			});
		}

		const { data: coerced, invalidDateFields } = coerceFrontmatterDates(
			entry.rawFrontmatter,
		);
		for (const field of invalidDateFields) {
			errors.push({
				level: "error",
				code: "invalid_date",
				message: `Invalid date in frontmatter field "${field}"`,
				filePath: entry.filePath,
				field,
			});
		}

		if (entry.collection === "posts") {
			const parsed = validateFrontmatter(postFrontmatterSchema, coerced);
			if (!parsed.ok) {
				errors.push({
					level: "error",
					code: "schema",
					message: parsed.zodMessage,
					filePath: entry.filePath,
				});
				continue;
			}
			posts.push({ ...entry, data: parsed.data });
			continue;
		}

		if (entry.collection === "projects") {
			const parsed = validateFrontmatter(projectFrontmatterSchema, coerced);
			if (!parsed.ok) {
				errors.push({
					level: "error",
					code: "schema",
					message: parsed.zodMessage,
					filePath: entry.filePath,
				});
				continue;
			}
			projects.push({ ...entry, data: parsed.data });
			continue;
		}

		const parsed = validateFrontmatter(specFrontmatterSchema, coerced);
		if (!parsed.ok) {
			errors.push({
				level: "error",
				code: "schema",
				message: parsed.zodMessage,
				filePath: entry.filePath,
			});
		}
	}

	const postLikes = posts.map((entry) => {
		const { data } = entry;
		return {
			id: entry.id,
			filePath: entry.filePath,
			lang: data.lang,
			translationKey: data.translationKey,
			slug: data.slug,
			aliases: data.aliases,
			tags: normalizeTags(data.tags),
			category: typeof data.category === "string" ? data.category.trim() : "",
		};
	});

	for (const conflict of findSameLocalePermalinkConflicts(
		postLikes,
		siteConfig.lang,
	)) {
		const files = [...new Set(conflict.entries.map((e) => e.filePath))].join(
			", ",
		);
		errors.push({
			level: "error",
			code: "permalink_conflict",
			message: `Same-locale URL conflict for locale "${conflict.locale}" and route slug "${conflict.routeSlug}": ${files}`,
		});
	}

	for (const dup of findDuplicateTranslationsInGroup(
		postLikes,
		siteConfig.lang,
	)) {
		const files = dup.entries.map((e) => e.filePath).join(", ");
		errors.push({
			level: "error",
			code: "duplicate_translation",
			message: `Duplicate translation for group "${dup.translationGroup}" in locale "${dup.locale}": ${files}`,
		});
	}

	const projectLikes = projects.map((entry) => ({
		id: entry.id,
		filePath: entry.filePath,
		slug: entry.data.slug,
		aliases: entry.data.aliases,
	}));

	for (const conflict of findProjectPermalinkConflicts(projectLikes)) {
		const files = [...new Set(conflict.entries.map((e) => e.filePath))].join(
			", ",
		);
		errors.push({
			level: "error",
			code: "project_permalink_conflict",
			message: `Project URL conflict for route slug "${conflict.routeSlug}": ${files}`,
		});
	}

	const tagsByFile: { name: string; filePath: string }[] = [];
	const categoriesByFile: { name: string; filePath: string }[] = [];
	for (const post of postLikes) {
		for (const tag of post.tags) {
			tagsByFile.push({ name: tag, filePath: post.filePath });
		}
		if (post.category) {
			categoriesByFile.push({ name: post.category, filePath: post.filePath });
		}
	}

	for (const conflict of findTaxonomySlugConflicts(
		tagsByFile,
		categoriesByFile,
	)) {
		errors.push({
			level: "error",
			code: "taxonomy_slug_conflict",
			message: `${conflict.kind} slug "${conflict.slug}" is shared by different names: ${conflict.names.join(" | ")} (e.g. ${conflict.filePaths[0]})`,
		});
	}

	const postSlugs = buildPostSlugIndex(postLikes);
	const projectSlugs = buildProjectSlugIndex(projectLikes);
	const contentPostsRoot =
		process.env.EXPORT_POSTS_ONLY_PREVIEW === "1"
			? path.join(rootDir, EXPORT_PREVIEW_POSTS_DIR)
			: path.join(rootDir, "content/posts");

	if (process.env.EXPORT_LOADER_INCLUDE_EXPORT_PREVIEW !== "1") {
		for (const issue of validateArticleStableIdRegistry(rootDir, posts)) {
			errors.push({
				level: "error",
				code: issue.code,
				message: issue.message,
			});
		}
	}

	for (const entry of entries) {
		if (entry.collection !== "posts" && entry.collection !== "projects") {
			continue;
		}
		const rootDirForLinks =
			entry.collection === "posts"
				? contentPostsRoot
				: path.join(rootDir, "content/projects");
		for (const broken of scanBrokenInternalLinks({
			filePath: path.join(rootDir, entry.filePath),
			body: entry.body,
			contentRootDir: rootDirForLinks,
			postSlugs,
			projectSlugs,
		})) {
			warnings.push({
				level: "warn",
				code: "broken_internal_link",
				message: `Broken internal link "${broken.href}" (line ${broken.line})`,
				filePath: entry.filePath,
			});
		}
	}

	return { errors, warnings };
}

export function formatValidationReport(result: ValidationResult): string {
	const lines: string[] = [];
	if (result.errors.length > 0) {
		lines.push(`Content validation failed (${result.errors.length} error(s)):`);
		for (const issue of result.errors) {
			const loc = issue.filePath ? `${issue.filePath}: ` : "";
			lines.push(`  [error] ${loc}${issue.message}`);
		}
	}
	if (result.warnings.length > 0) {
		if (lines.length > 0) lines.push("");
		lines.push(`Content validation warnings (${result.warnings.length}):`);
		for (const issue of result.warnings) {
			const loc = issue.filePath ? `${issue.filePath}: ` : "";
			lines.push(`  [warn] ${loc}${issue.message}`);
		}
	}
	return lines.join("\n");
}
