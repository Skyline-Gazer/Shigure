import { defineCollection } from "astro:content";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CollectionConfig } from "astro/content/config";
import { glob } from "astro/loaders";
import type { ZodType } from "astro/zod";
import { EXPORT_PREVIEW_POSTS_DIR } from "./constants/export-preview-posts";

/** Glob loader `base` when site content lives under `exampleSite/content/`. */
function resolveContentGlobBase(...segments: string[]): string {
	const rel = join("content", ...segments).replaceAll("\\", "/");
	const atRoot = `./${rel}`;
	if (existsSync(join(process.cwd(), rel))) {
		return atRoot;
	}
	const exampleRel = join("exampleSite", rel).replaceAll("\\", "/");
	if (existsSync(join(process.cwd(), exampleRel))) {
		return `./${exampleRel}`;
	}
	return atRoot;
}

import {
	type PostFrontmatter,
	type ProjectFrontmatter,
	postFrontmatterSchema,
	projectFrontmatterSchema,
	type SpecFrontmatter,
	specFrontmatterSchema,
} from "./content-schemas";

type ContentCollection<T> = CollectionConfig<
	ZodType<T>,
	ReturnType<typeof glob>
>;

const includeJointPreview =
	process.env.JOINT_LOADER_INCLUDE_JOINT_PREVIEW === "1";
const exportPreviewOnly = process.env.EXPORT_POSTS_ONLY_PREVIEW === "1";

const postsCollection: ContentCollection<PostFrontmatter> = defineCollection({
	loader: glob({
		pattern: exportPreviewOnly
			? ["**/*.{md,mdx}"]
			: [
					"**/*.{md,mdx}",
					"!**/_samples/wp05-fixtures/**",
					...(includeJointPreview ? [] : ["!**/_joint-preview/**"]),
				],
		base: exportPreviewOnly
			? `./${EXPORT_PREVIEW_POSTS_DIR}`
			: resolveContentGlobBase("posts"),
	}),
	schema: postFrontmatterSchema,
});

const specCollection: ContentCollection<SpecFrontmatter> = defineCollection({
	loader: glob({
		pattern: "**/*.{md,mdx}",
		base: resolveContentGlobBase("spec"),
	}),
	schema: specFrontmatterSchema,
});

const projectsCollection: ContentCollection<ProjectFrontmatter> =
	defineCollection({
		loader: glob({
			pattern: "**/*.{md,mdx}",
			base: resolveContentGlobBase("projects"),
		}),
		schema: projectFrontmatterSchema,
	});

export const collections: {
	posts: typeof postsCollection;
	spec: typeof specCollection;
	projects: typeof projectsCollection;
} = {
	posts: postsCollection,
	spec: specCollection,
	projects: projectsCollection,
};
