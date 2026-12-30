import { describe, expect, it } from "vitest";
import {
	buildTaxonomyRegistry,
	termDisplayName,
	UNCATEGORIZED_CATEGORY_ID,
} from "@/utils/taxonomy-registry";

type RegistryPostRow = Parameters<typeof buildTaxonomyRegistry>[0][number];

function row(
	overrides: Partial<RegistryPostRow> & Pick<RegistryPostRow, "id">,
): RegistryPostRow {
	return {
		contentLocale: "zh-cn",
		data: {
			category: "",
			tags: [],
			lang: "",
		},
		...overrides,
	};
}

describe("taxonomy registry", () => {
	it("maps cross-locale strings only via explicit vocabulary", () => {
		const registry = buildTaxonomyRegistry(
			[
				row({
					id: "a.md",
					data: { category: "网络", tags: ["分类样例"], lang: "" },
				}),
				row({
					id: "a.en.md",
					contentLocale: "en",
					data: {
						category: "Networking",
						tags: ["Taxonomy Sample"],
						lang: "en",
					},
				}),
				row({
					id: "c.ja.md",
					contentLocale: "ja",
					data: {
						category: "ネットワーク",
						tags: ["タクソノミー"],
						lang: "ja",
					},
				}),
			],
			{
				category: [
					{
						id: "network",
						slug: "network",
						names: { "zh-cn": "网络", en: "Networking" },
						strings: { ja: "ネットワーク" },
					},
				],
				tag: [
					{
						id: "sample-taxonomy",
						slug: "sample-taxonomy",
						names: { "zh-cn": "分类样例", en: "Taxonomy Sample" },
						strings: { ja: "タクソノミー" },
					},
				],
			},
		);

		const zh = registry.resolveString("category", "网络", "zh-cn");
		const en = registry.resolveString("category", "Networking", "en");
		const ja = registry.resolveString("category", "ネットワーク", "ja");
		expect(zh.id).toBe("network");
		expect(en.id).toBe(zh.id);
		expect(ja.id).toBe(zh.id);
		expect(termDisplayName(zh, "en", "zh_CN")).toBe("Networking");
	});

	it("fails the build when vocabulary terms share a slug", () => {
		expect(() =>
			buildTaxonomyRegistry([], {
				category: [
					{ id: "alpha", slug: "mirror", names: { "zh-cn": "镜像甲" } },
					{ id: "beta", slug: "mirror", names: { "zh-cn": "镜像乙" } },
				],
				tag: [],
			}),
		).toThrow(/slug conflict/i);
	});

	it("uses a stable id for uncategorized posts", () => {
		const registry = buildTaxonomyRegistry(
			[row({ id: "empty.md", data: { category: "", tags: [], lang: "" } })],
			{ category: [], tag: [] },
		);
		const term = registry.resolvePostCategory(
			row({ id: "empty.md", data: { category: "", tags: [], lang: "" } }),
		);
		expect(term.id).toBe(UNCATEGORIZED_CATEGORY_ID);
	});

	it("dedupes tags on a post by term identity", () => {
		const registry = buildTaxonomyRegistry(
			[
				row({
					id: "tags.md",
					data: { category: "", tags: ["网络", " 网络 ", "网络"], lang: "" },
				}),
			],
			{ category: [], tag: [] },
		);
		const tags = registry.resolvePostTags(
			row({
				id: "tags.md",
				data: { category: "", tags: ["网络", " 网络 ", "网络"], lang: "" },
			}),
		);
		expect(tags).toHaveLength(1);
	});
});
