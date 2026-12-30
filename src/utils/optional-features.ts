import {
	analyticsConfig,
	commentConfig,
	sidebarLayoutConfig,
	siteConfig,
} from "@/config";
import type { SiteConfig } from "@/types/siteConfig";

/** Comment providers (hold #25): no scripts or third-party loads when type is none. */
export function isCommentFeatureActive(): boolean {
	return (commentConfig?.type ?? "none") !== "none";
}

export function isAnalyticsFeatureActive(): boolean {
	if (!analyticsConfig) return false;
	return Boolean(
		analyticsConfig.googleAnalyticsId?.trim() ||
			analyticsConfig.microsoftClarityId?.trim() ||
			analyticsConfig.umamiAnalytics?.websiteId?.trim() ||
			analyticsConfig.la51Analytics?.Id?.trim(),
	);
}

export function isAdvertisementFeatureActive(): boolean {
	const lists = [
		...sidebarLayoutConfig.leftComponents,
		...sidebarLayoutConfig.rightComponents,
		...sidebarLayoutConfig.mobileBottomComponents,
	];
	return lists.some(
		(c) =>
			c.enable &&
			c.type === "advertisement" &&
			c.specificConfig?.ad !== undefined,
	);
}

export const ROOT_OPTIONAL_PAGE_FILES: {
	relativePath: string;
	pageKey: keyof SiteConfig["pages"];
}[] = [
	{ relativePath: "src/pages/bangumi.astro", pageKey: "bangumi" },
	{
		relativePath: "src/pages/[locale]/bangumi.astro",
		pageKey: "bangumi",
	},
	{ relativePath: "src/pages/myanimelist.astro", pageKey: "mal" },
	{
		relativePath: "src/pages/[locale]/myanimelist.astro",
		pageKey: "mal",
	},
	{ relativePath: "src/pages/sponsor.astro", pageKey: "sponsor" },
	{
		relativePath: "src/pages/[locale]/sponsor.astro",
		pageKey: "sponsor",
	},
	{ relativePath: "src/pages/friends.astro", pageKey: "friends" },
	{
		relativePath: "src/pages/[locale]/friends.astro",
		pageKey: "friends",
	},
];

export function isOptionalSitePageEnabled(
	pageKey: keyof SiteConfig["pages"],
): boolean {
	return siteConfig.pages[pageKey] !== false;
}

export function isMalPageEnabled(): boolean {
	return isOptionalSitePageEnabled("mal");
}

export function isBangumiPageEnabled(): boolean {
	return isOptionalSitePageEnabled("bangumi");
}

export function rootOptionalPagesToOmit(): string[] {
	return ROOT_OPTIONAL_PAGE_FILES.filter(
		(e) => !isOptionalSitePageEnabled(e.pageKey),
	).map((e) => e.relativePath);
}
