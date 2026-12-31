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

	it("resolves identical category and tag names independently in both orders", () => {
		const orders = [
			[
				row({
					id: "both.md",
					data: { category: "文章示例", tags: ["文章示例"], lang: "" },
				}),
			],
			[
				row({
					id: "tag-first.md",
					data: { category: "", tags: ["文章示例"], lang: "" },
				}),
				row({
					id: "category-later.md",
					data: { category: "文章示例", tags: [], lang: "" },
				}),
			],
		];
		for (const posts of orders) {
			const registry = buildTaxonomyRegistry(posts, {
				category: [],
				tag: [],
			});
			const category = registry.resolveString(
				"category",
				"文章示例",
				"zh-cn",
			);
			const tag = registry.resolveString("tag", "文章示例", "zh-cn");
			expect(category.kind).toBe("category");
			expect(tag.kind).toBe("tag");
			expect(category.id).not.toBe(tag.id);
			expect(category.slug).toBe("文章示例");
			expect(tag.slug).toBe("文章示例");
			expect(registry.listTerms("category")).toContain(category);
			expect(registry.listTerms("tag")).toContain(tag);
		}

		const direct = buildTaxonomyRegistry([], { category: [], tag: [] });
		const tagFirst = direct.resolveString("tag", "文章示例", "zh-cn");
		const categorySecond = direct.resolveString(
			"category",
			"文章示例",
			"zh-cn",
		);
		expect(tagFirst.kind).toBe("tag");
		expect(categorySecond.kind).toBe("category");
	});

	it("normalizes CJK labels with spaces per kind without URL drift", () => {
		const registry = buildTaxonomyRegistry([], { category: [], tag: [] });
		const category = registry.resolveString(
			"category",
			"  文章 示例  ",
			"zh-cn",
		);
		const tag = registry.resolveString("tag", "文章 示例", "zh-cn");
		expect(category.kind).toBe("category");
		expect(tag.kind).toBe("tag");
		expect(category.slug).toBe("文章-示例");
		expect(tag.slug).toBe("文章-示例");
		expect(
			registry.resolveString("category", "文章 示例", "zh-cn").id,
		).toBe(category.id);
	});

	it("resolves English, Japanese, and aliases per kind", () => {
		const registry = buildTaxonomyRegistry(
			[
				row({
					id: "alias.md",
					data: { category: "网路", tags: ["网路"], lang: "" },
				}),
			],
			{
				category: [
					{
						id: "network-cat",
						slug: "network",
						names: { "zh-cn": "网络", en: "Networking" },
						strings: { ja: "ネットワーク" },
						aliases: ["网路"],
					},
				],
				tag: [
					{
						id: "network-tag",
						slug: "network-tag",
						names: { "zh-cn": "网络", en: "Networking" },
						strings: { ja: "ネットワーク" },
						aliases: ["网路"],
					},
				],
			},
		);
		expect(registry.resolveString("category", "网络", "zh-cn").id).toBe(
			"network-cat",
		);
		expect(registry.resolveString("tag", "网络", "zh-cn").id).toBe(
			"network-tag",
		);
		expect(registry.resolveString("category", "Networking", "en").id).toBe(
			"network-cat",
		);
		expect(registry.resolveString("tag", "Networking", "en").id).toBe(
			"network-tag",
		);
		expect(registry.resolveString("category", "ネットワーク", "ja").id).toBe(
			"network-cat",
		);
		expect(registry.resolveString("tag", "ネットワーク", "ja").id).toBe(
			"network-tag",
		);
		expect(registry.resolveString("category", "网路", "en").id).toBe(
			"network-cat",
		);
		expect(registry.resolveString("tag", "网路", "en").id).toBe("network-tag");

		const auto = buildTaxonomyRegistry([], { category: [], tag: [] });
		for (const [locale, label] of [
			["en", "Sample"],
			["ja", "サンプル"],
		]) {
			const category = auto.resolveString("category", label, locale);
			const tag = auto.resolveString("tag", label, locale);
			expect(category.kind).toBe("category");
			expect(tag.kind).toBe("tag");
			expect(category.id).not.toBe(tag.id);
		}
	});
});
