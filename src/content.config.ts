import { defineCollection } from "astro:content";
import type { CollectionConfig } from "astro/content/config";
import { glob } from "astro/loaders";
import type { ZodType } from "astro/zod";
import { EXPORT_PREVIEW_POSTS_DIR } from "./constants/export-preview-posts";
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
			: "./content/posts",
	}),
	schema: postFrontmatterSchema,
});

const specCollection: ContentCollection<SpecFrontmatter> = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./content/spec" }),
	schema: specFrontmatterSchema,
});

const projectsCollection: ContentCollection<ProjectFrontmatter> =
	defineCollection({
		loader: glob({ pattern: "**/*.{md,mdx}", base: "./content/projects" }),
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
