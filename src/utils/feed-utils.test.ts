import { describe, expect, it, vi } from "vitest";

vi.mock("astro:container", () => ({
	loadRenderers: vi.fn(async () => []),
}));
vi.mock("@astrojs/mdx/container-renderer", () => ({
	getContainerRenderer: vi.fn(),
}));
vi.mock("@astrojs/svelte/container-renderer", () => ({
	getContainerRenderer: vi.fn(),
}));
vi.mock("astro:content", () => ({
	render: vi.fn(async () => ({ Content: () => null })),
}));
vi.mock("astro/container", () => ({
	experimental_AstroContainer: {
		create: vi.fn(async () => ({
			renderToString: vi.fn(async () => "<p>body</p>"),
		})),
	},
}));

describe("renderFeedEntries permalink links", () => {
	it("uses public permalink slug instead of content id", async () => {
		const { renderFeedEntries } = await import("./feed-utils");
		const entries = await renderFeedEntries(
			[
				{
					id: "nested/my-post.en.md",
					data: {
						title: "T",
						slug: "custom-slug",
						published: new Date(),
						description: "",
					},
				} as never,
			],
			{ includeContent: false },
		);
		expect(entries[0]?.link).toContain("/posts/custom-slug/");
		expect(entries[0]?.link).not.toContain("my-post.en");
	});
});
