import { describe, expect, it } from "vitest";
import { getPostPermalinkSlug } from "./content-permalink";
import {
	buildPostCardLanguageIndex,
	type PostCardLanguageEntry,
	resolvePostCardLanguage,
} from "./post-card-language";
import { getPostUrlBySlug } from "./url-utils";

const defaultLang = "zh_CN" as const;

function mock(
	id: string,
	options: {
		lang?: string;
		translationKey?: string;
		draft?: boolean;
		slug?: string;
	} = {},
): PostCardLanguageEntry {
	return {
		id,
		data: {
			lang: options.lang,
			translationKey: options.translationKey,
			draft: options.draft,
			slug: options.slug,
		},
	};
}

function currentHrefFor(post: PostCardLanguageEntry): string {
	return getPostUrlBySlug(getPostPermalinkSlug(post.id, post.data.slug));
}

function resolve(
	current: PostCardLanguageEntry,
	posts: PostCardLanguageEntry[],
	uiLocale: string,
) {
	return resolvePostCardLanguage({
		current,
		index: buildPostCardLanguageIndex(posts, defaultLang),
		uiLocale,
		defaultLang,
		currentHref: currentHrefFor(current),
	});
}

describe("resolvePostCardLanguage", () => {
	it("hides a single article matching the UI locale", () => {
		const post = mock("hello.md");
		expect(resolve(post, [post], "zh-cn")).toEqual({ kind: "hidden" });
		expect(resolve(post, [post], "")).toEqual({ kind: "hidden" });
	});

	it("shows a plain native name for a single foreign article", () => {
		const post = mock("hello.md");
		expect(resolve(post, [post], "en")).toEqual({
			kind: "plain",
			locale: "zh-CN",
		});

		const enPost = mock("solo.en.md");
		expect(resolve(enPost, [enPost], "zh-cn")).toEqual({
			kind: "plain",
			locale: "en",
		});
		expect(resolve(enPost, [enPost], "")).toEqual({
			kind: "plain",
			locale: "en",
		});
	});

	it("shows a menu for multiple published translations", () => {
		const posts = [
			mock("hello.md", { slug: "hello-zh" }),
			mock("hello.en.md", { slug: "hello-en" }),
			mock("hello.ja.md", { slug: "hello-ja" }),
		];
		const result = resolve(posts[1], posts, "en");
		expect(result.kind).toBe("menu");
		if (result.kind !== "menu") return;
		expect(result.current).toBe("en");
		expect(result.items).toHaveLength(3);
		expect(result.items).toEqual(
			expect.arrayContaining([
				{ locale: "en", href: "/posts/hello-en/" },
				{ locale: "ja", href: "/posts/hello-ja/" },
			]),
		);
		const zhItem = result.items.find((item) => item.locale.startsWith("zh"));
		expect(zhItem?.href).toBe("/posts/hello-zh/");
		expect(result.items.some((item) => item.locale === result.current)).toBe(
			true,
		);
	});

	it("still shows a menu when the current locale matches the UI locale", () => {
		const posts = [
			mock("hello.md", { slug: "hello-zh" }),
			mock("hello.en.md", { slug: "hello-en" }),
		];
		const result = resolve(posts[0], posts, "zh-cn");
		expect(result.kind).toBe("menu");
		if (result.kind !== "menu") return;
		expect(result.items).toHaveLength(2);
		expect(result.current).toBe(
			result.items.find((item) => item.locale.startsWith("zh"))?.locale,
		);
	});

	it("excludes draft translations from the menu and single-article state", () => {
		const published = [
			mock("hello.md", { slug: "hello-zh" }),
			mock("hello.en.md", { slug: "hello-en" }),
		];
		const withDraft = [
			...published,
			mock("hello.ja.md", { draft: true, slug: "hello-ja" }),
		];

		const menu = resolve(published[0], withDraft, "zh-cn");
		expect(menu.kind).toBe("menu");
		if (menu.kind !== "menu") return;
		expect(menu.items.map((item) => item.locale)).toEqual([
			expect.stringMatching(/^zh/),
			"en",
		]);

		const onlyPublished = [
			mock("solo.md"),
			mock("solo.en.md", { draft: true }),
		];
		expect(resolve(onlyPublished[0], onlyPublished, "zh-cn")).toEqual({
			kind: "hidden",
		});
		expect(resolve(onlyPublished[0], onlyPublished, "en")).toEqual({
			kind: "plain",
			locale: "zh-CN",
		});
	});

	it("does not offer translations with missing permalink slugs", () => {
		const posts = [
			mock("", { translationKey: "unreachable" }),
			mock("unreachable.en.md", { translationKey: "unreachable" }),
		];
		expect(resolve(posts[1], posts, "en")).toEqual({ kind: "hidden" });
	});

	it("does not offer duplicate translation URLs", () => {
		const posts = [mock("hello.md"), mock("hello.en.md")];
		expect(resolve(posts[0], posts, "zh-cn")).toEqual({ kind: "hidden" });
		expect(resolve(posts[0], posts, "en")).toEqual({
			kind: "plain",
			locale: "zh-CN",
		});
	});

	it("groups explicit translationKey entries and ignores unrelated posts", () => {
		const posts = [
			mock("alpha.md", { translationKey: "shared-key", slug: "shared-zh" }),
			mock("beta.en.md", { translationKey: "shared-key", slug: "shared-en" }),
			mock("other.ja.md"),
		];
		const result = resolve(posts[1], posts, "en");
		expect(result.kind).toBe("menu");
		if (result.kind !== "menu") return;
		expect(result.items).toHaveLength(2);
		expect(result.items.map((item) => item.locale)).toEqual([
			expect.stringMatching(/^zh/),
			"en",
		]);
		expect(result.items.find((item) => item.locale === "en")?.href).toBe(
			"/posts/shared-en/",
		);
	});

	it("matches the current entry id and uses PostCard url plus explicit slugs", () => {
		const posts = [
			mock("hello.md", { slug: "custom-zh" }),
			mock("hello.en.md", { slug: "custom-en" }),
		];
		const current = posts[1];
		const currentHref = currentHrefFor(current);
		expect(currentHref).toBe("/posts/custom-en/");
		const result = resolvePostCardLanguage({
			current,
			index: buildPostCardLanguageIndex(posts, defaultLang),
			uiLocale: "en",
			defaultLang,
			currentHref,
		});
		expect(result.kind).toBe("menu");
		if (result.kind !== "menu") return;
		expect(result.current).toBe("en");
		expect(result.items.find((item) => item.locale === "en")).toEqual({
			locale: "en",
			href: currentHref,
		});
		const zhItem = result.items.find((item) => item.locale.startsWith("zh"));
		expect(zhItem?.href).toBe("/posts/custom-zh/");
	});
});
