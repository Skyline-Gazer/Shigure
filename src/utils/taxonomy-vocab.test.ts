import { describe, expect, it } from "vitest";
import { loadTaxonomyVocab } from "@/utils/taxonomy-vocab";

describe("loadTaxonomyVocab", () => {
	it("loads committed category and tag vocabulary files", () => {
		const vocab = loadTaxonomyVocab();
		expect(vocab.category.some((t) => t.id === "network")).toBe(true);
		expect(vocab.tag.some((t) => t.id === "sample-taxonomy")).toBe(true);
	});
});
