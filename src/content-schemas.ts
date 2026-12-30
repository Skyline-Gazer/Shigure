import { type ZodType, z } from "astro/zod";

export type PostAttachment = {
	name: string;
	path: string;
	sharedAcrossLocales?: boolean;
};

export type PostFrontmatter = {
	title: string;
	published: Date;
	updated?: Date;
	draft: boolean;
	description: string;
	image: string;
	tags: string[];
	category: string | null;
	lang: string;
	translationKey?: string;
	pinned: boolean;
	author: string;
	sourceLink: string;
	licenseName: string;
	licenseUrl: string;
	comment: boolean;
	series: string;
	seriesOrder?: number;
	slug?: string;
	aliases?: string[];
	rssGuid?: string;
	attachments?: PostAttachment[];
	outdatedAfter?: number | false;
	prevTitle: string;
	prevSlug: string;
	nextTitle: string;
	nextSlug: string;
};

export type ProjectFrontmatter = {
	title: string;
	published: Date;
	draft: boolean;
	order?: number;
	description: string;
	image: string;
	tags: string[];
	link: {
		label: string;
		icon: string;
		value: string;
	}[];
	status: string;
	lang: string;
	slug?: string;
	aliases?: string[];
};

export type SpecFrontmatter = {
	title?: string;
	description?: string;
};

export const postFrontmatterSchema: ZodType<PostFrontmatter> = z.object({
	title: z.string(),
	published: z.date(),
	updated: z.date().optional(),
	draft: z.boolean().optional().default(false),
	description: z.string().optional().default(""),
	image: z.string().optional().default(""),
	tags: z.array(z.string()).optional().default([]),
	category: z.string().optional().nullable().default(""),
	lang: z.string().optional().default(""),
	translationKey: z.string().trim().optional(),
	pinned: z.boolean().optional().default(false),
	author: z.string().optional().default(""),
	sourceLink: z.string().optional().default(""),
	licenseName: z.string().optional().default(""),
	licenseUrl: z.string().optional().default(""),
	comment: z.boolean().optional().default(true),
	password: z.never().optional(),
	passwordHint: z.never().optional(),
	series: z.string().optional().default(""),
	seriesOrder: z.number().optional(),
	slug: z.string().trim().optional(),
	aliases: z.array(z.string()).optional().default([]),
	rssGuid: z.string().trim().optional(),
	attachments: z
		.array(
			z.object({
				name: z.string().min(1),
				path: z.string().min(1),
				sharedAcrossLocales: z.boolean().optional(),
			}),
		)
		.optional()
		.default([]),
	outdatedAfter: z
		.union([z.number().int().positive(), z.literal(false)])
		.optional(),
	prevTitle: z.string().default(""),
	prevSlug: z.string().default(""),
	nextTitle: z.string().default(""),
	nextSlug: z.string().default(""),
});

export const specFrontmatterSchema: ZodType<SpecFrontmatter> = z.object({
	title: z.string().optional(),
	description: z.string().optional(),
});

export const projectFrontmatterSchema: ZodType<ProjectFrontmatter> = z.object({
	title: z.string(),
	published: z.date(),
	draft: z.boolean().optional().default(false),
	order: z.number().optional(),
	description: z.string().optional().default(""),
	image: z.string().optional().default(""),
	tags: z.array(z.string()).optional().default([]),
	link: z
		.array(
			z.object({
				label: z.string(),
				icon: z.string().optional().default(""),
				value: z.string(),
			}),
		)
		.optional()
		.default([]),
	status: z.string().optional().default(""),
	lang: z.string().optional().default(""),
	slug: z.string().trim().optional(),
	aliases: z.array(z.string()).optional().default([]),
});

const POST_FM_KEY_LIST = [
	"title",
	"published",
	"updated",
	"draft",
	"description",
	"image",
	"tags",
	"category",
	"lang",
	"translationKey",
	"pinned",
	"author",
	"sourceLink",
	"licenseName",
	"licenseUrl",
	"comment",
	"password",
	"passwordHint",
	"series",
	"seriesOrder",
	"slug",
	"aliases",
	"rssGuid",
	"attachments",
	"outdatedAfter",
	"prevTitle",
	"prevSlug",
	"nextTitle",
	"nextSlug",
] as const;

const PROJECT_FM_KEY_LIST = [
	"title",
	"published",
	"draft",
	"order",
	"description",
	"image",
	"tags",
	"link",
	"status",
	"lang",
	"slug",
	"aliases",
] as const;

export const KNOWN_POST_FM_KEYS: ReadonlySet<string> = new Set(
	POST_FM_KEY_LIST,
);
export const KNOWN_PROJECT_FM_KEYS: ReadonlySet<string> = new Set(
	PROJECT_FM_KEY_LIST,
);
const SPEC_FM_KEY_LIST = ["title", "description"] as const;

export const KNOWN_SPEC_FM_KEYS: ReadonlySet<string> = new Set(
	SPEC_FM_KEY_LIST,
);
