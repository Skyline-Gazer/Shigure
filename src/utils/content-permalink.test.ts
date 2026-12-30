import { describe, expect, it } from "vitest";
import {
	getContentPathRouteSlug,
	getPostPermalinkSlug,
	getPostRouteSlugCandidates,
} from "./content-permalink";

describe("getPostPermalinkSlug", () => {
	it("prefers explicit slug", () => {
		expect(getPostPermalinkSlug("nested/foo.md", "bar")).toBe("bar");
	});

	it("uses bundle directory name for index entries", () => {
		expect(getPostPermalinkSlug("_samples/page-bundle-demo/index.md")).toBe(
			"page-bundle-demo",
		);
	});

	it("uses file stem without parent directories", () => {
		expect(getPostPermalinkSlug("guide/topic.en.md")).toBe("topic");
	});

	it("keeps firefly sample on declared slug", () => {
		expect(getPostPermalinkSlug("firefly.md", "firefly")).toBe("firefly");
	});
});

describe("getPostRouteSlugCandidates", () => {
	it("includes legacy content path when it differs from permalink", () => {
		const candidates = getPostRouteSlugCandidates(
			"_samples/page-bundle-demo/index.md",
		);
		expect(candidates).toContain("page-bundle-demo");
		expect(candidates).toContain("_samples/page-bundle-demo");
	});

	it("merges aliases without duplicates", () => {
		expect(
			getPostRouteSlugCandidates("firefly.md", "firefly", [
				"firefly",
				"legacy-firefly",
			]),
		).toEqual(["firefly", "legacy-firefly"]);
	});
});

describe("getContentPathRouteSlug", () => {
	it("strips trailing index segment", () => {
		expect(getContentPathRouteSlug("a/b/index.md")).toBe("a/b");
	});
});
