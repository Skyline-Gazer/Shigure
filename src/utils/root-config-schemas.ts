import { z } from "astro/zod";

export type SiteYaml = {
	title?: string;
	subtitle?: string;
	description?: string;
	keywords?: string[];
	lang?: "en" | "zh_CN" | "zh_TW" | "ja" | "ru" | "ko" | "es";
	siteStartDate?: string;
	timezone?: string;
	navbar?: { title?: string };
	pages?: {
		friends?: boolean;
		projects?: boolean;
		bangumi?: boolean;
		mal?: boolean;
		sponsor?: boolean;
	};
};

/** CMS-editable site identity (config/site.yaml). */
export const siteYamlSchema: z.ZodType<SiteYaml> = z
	.object({
		title: z.string().optional(),
		subtitle: z.string().optional(),
		description: z.string().optional(),
		keywords: z.array(z.string()).optional(),
		lang: z
			.enum(["en", "zh_CN", "zh_TW", "ja", "ru", "ko", "es"])
			.optional(),
		siteStartDate: z.string().optional(),
		timezone: z.string().optional(),
		navbar: z
			.object({
				title: z.string().optional(),
			})
			.optional(),
		pages: z
			.object({
				friends: z.boolean().optional(),
				projects: z.boolean().optional(),
				bangumi: z.boolean().optional(),
				mal: z.boolean().optional(),
				sponsor: z.boolean().optional(),
			})
			.optional(),
	})
	.strict();

const profileLinkSchema = z.object({
	name: z.string(),
	icon: z.string(),
	url: z.string(),
	showName: z.boolean().optional(),
});

export type ProfileYaml = {
	avatar?: string;
	name: string;
	bio?: string;
	links?: {
		name: string;
		icon: string;
		url: string;
		showName?: boolean;
	}[];
};

/** Sidebar profile (config/profile.yaml). */
export const profileYamlSchema: z.ZodType<ProfileYaml> = z
	.object({
		avatar: z.string().optional(),
		name: z.string(),
		bio: z.string().optional(),
		links: z.array(profileLinkSchema).optional(),
	})
	.strict();

const friendLinkSchema = z.object({
	title: z.string(),
	imgurl: z.string(),
	desc: z.string(),
	siteurl: z.string(),
	tags: z.array(z.string()).optional(),
	weight: z.number(),
	enabled: z.boolean(),
});

const friendsPageSchema = z.object({
	title: z.string().optional(),
	description: z.string().optional(),
	showCustomContent: z.boolean().optional(),
	showComment: z.boolean().optional(),
	randomizeSort: z.boolean().optional(),
});

export type FriendsYaml = {
	page?: {
		title?: string;
		description?: string;
		showCustomContent?: boolean;
		showComment?: boolean;
		randomizeSort?: boolean;
	};
	links?: {
		title: string;
		imgurl: string;
		desc: string;
		siteurl: string;
		tags?: string[];
		weight: number;
		enabled: boolean;
	}[];
};

/** Friends page + links (data/friends.yaml). */
export const friendsYamlSchema: z.ZodType<FriendsYaml> = z
	.object({
		page: friendsPageSchema.optional(),
		links: z.array(friendLinkSchema).optional(),
	})
	.strict();

const sponsorMethodSchema = z.object({
	name: z.string(),
	icon: z.string().optional(),
	qrCode: z.string().optional(),
	link: z.string().optional(),
	description: z.string().optional(),
	enabled: z.boolean(),
});

const sponsorItemSchema = z.object({
	name: z.string(),
	avatar: z.string().optional(),
	amount: z.string().optional(),
	date: z.string().optional(),
});

export type SponsorYaml = {
	title?: string;
	description?: string;
	usage?: string;
	showSponsorsList?: boolean;
	showComment?: boolean;
	showButtonInPost?: boolean;
	methods?: {
		name: string;
		icon?: string;
		qrCode?: string;
		link?: string;
		description?: string;
		enabled: boolean;
	}[];
	sponsors?: {
		name: string;
		avatar?: string;
		amount?: string;
		date?: string;
	}[];
};

/** Sponsor page (data/sponsor.yaml). */
export const sponsorYamlSchema: z.ZodType<SponsorYaml> = z
	.object({
		title: z.string().optional(),
		description: z.string().optional(),
		usage: z.string().optional(),
		showSponsorsList: z.boolean().optional(),
		showComment: z.boolean().optional(),
		showButtonInPost: z.boolean().optional(),
		methods: z.array(sponsorMethodSchema).optional(),
		sponsors: z.array(sponsorItemSchema).optional(),
	})
	.strict();