import { describe, expect, it } from "vitest";
import { commentConfig } from "@/config/commentConfig";
import { commentProviderExternalUrls } from "./comment-provider-urls";
import {
	isAdvertisementFeatureActive,
	isAnalyticsFeatureActive,
	isCommentFeatureActive,
	rootOptionalPagesToOmit,
} from "./optional-features";

describe("optional-features", () => {
	it("reflects exampleSite page toggles for zero-burden pages", () => {
		const omitted = rootOptionalPagesToOmit();
		expect(omitted).toContain("src/pages/myanimelist.astro");
		expect(omitted).not.toContain("src/pages/bangumi.astro");
		expect(omitted).not.toContain("src/pages/friends.astro");
		expect(omitted).not.toContain("src/pages/sponsor.astro");
	});

	it("reports disabled comment and analytics as inactive with default config", () => {
		expect(isCommentFeatureActive()).toBe(false);
		expect(commentProviderExternalUrls(commentConfig)).toEqual([]);
		expect(isAnalyticsFeatureActive()).toBe(false);
	});

	it("reports sidebar ads inactive when widgets are disabled", () => {
		expect(isAdvertisementFeatureActive()).toBe(false);
	});
});
