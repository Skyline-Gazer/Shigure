import { describe, expect, it } from "vitest";
import {
	parseTaxonomyTermRoute,
	taxonomyTermOverviewPath,
} from "./taxonomy-route";

describe("parseTaxonomyTermRoute", () => {
	it("parses category and tag term paths with pagination", () => {
		expect(parseTaxonomyTermRoute("/categories/network/")).toEqual({
			kind: "category",
			slug: "network",
			page: 1,
		});
		expect(parseTaxonomyTermRoute("/tags/demo/3/")).toEqual({
			kind: "tag",
			slug: "demo",
			page: 3,
		});
		expect(parseTaxonomyTermRoute("/archive/")).toBeNull();
	});

	it("returns taxonomy overview paths", () => {
		expect(taxonomyTermOverviewPath("category")).toBe("/categories/");
		expect(taxonomyTermOverviewPath("tag")).toBe("/tags/");
	});
});
