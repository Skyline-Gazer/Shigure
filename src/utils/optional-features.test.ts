import { describe, expect, it } from "vitest";
import {
	isAdvertisementFeatureActive,
	isAnalyticsFeatureActive,
	isCommentFeatureActive,
	rootOptionalPagesToOmit,
} from "./optional-features";

describe("optional-features", () => {
	it("reflects production Shigure toggles for zero-burden pages", () => {
		const omitted = rootOptionalPagesToOmit();
		expect(omitted).toContain("src/pages/myanimelist.astro");
		expect(omitted).not.toContain("src/pages/bangumi.astro");
	});

	it("reports disabled comment and analytics as inactive with default config", () => {
		expect(isCommentFeatureActive()).toBe(false);
		expect(isAnalyticsFeatureActive()).toBe(false);
	});

	it("reports sidebar ads inactive when widgets are disabled", () => {
		expect(isAdvertisementFeatureActive()).toBe(false);
	});
});