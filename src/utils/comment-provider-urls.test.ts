import { describe, expect, it } from "vitest";
import type { CommentConfig } from "@/types/commentConfig";
import { commentProviderExternalUrls } from "./comment-provider-urls";

const base: CommentConfig = {
	type: "none",
	twikoo: { envId: "https://twikoo.example.com" },
	waline: {
		serverURL: "https://waline.example.com",
		emoji: ["https://unpkg.com/@waline/emojis@1.4.0/weibo"],
	},
	giscus: {
		repo: "o/r",
		repoId: "R_",
		category: "General",
		categoryId: "DIC_",
		mapping: "title",
		strict: "0",
		reactionsEnabled: "1",
		emitMetadata: "1",
		inputPosition: "top",
		lang: "zh-CN",
		loading: "lazy",
	},
	disqus: { shortname: "demo" },
	artalk: { server: "https://artalk.example.com", locale: "zh-CN" },
};

describe("comment-provider-urls", () => {
	it("returns zero URLs when comment is off", () => {
		expect(commentProviderExternalUrls({ ...base, type: "none" })).toEqual([]);
	});

	it("Twikoo — jsUrl and optional remote css", () => {
		expect(
			commentProviderExternalUrls({
				...base,
				type: "twikoo",
				twikoo: {
					envId: "x",
					jsUrl: "https://cdn.example/twikoo.min.js",
					cssUrl: "https://cdn.example/twikoo.css",
				},
			}),
		).toEqual([
			"https://cdn.example/twikoo.min.js",
			"https://cdn.example/twikoo.css",
		]);
	});

	it("Waline — client bundle and emoji CDNs", () => {
		const urls = commentProviderExternalUrls({ ...base, type: "waline" });
		expect(urls).toContain(
			"https://unpkg.com/@waline/client@v3/dist/waline.js",
		);
		expect(urls).toContain("https://unpkg.com/@waline/emojis@1.4.0/weibo");
	});

	it("Giscus — esm.sh module", () => {
		expect(commentProviderExternalUrls({ ...base, type: "giscus" })).toEqual([
			"https://esm.sh/giscus",
		]);
	});

	it("Disqus — shortname embed host", () => {
		expect(commentProviderExternalUrls({ ...base, type: "disqus" })).toEqual([
			"https://demo.disqus.com/embed.js",
		]);
	});

	it("Artalk — css and mjs", () => {
		expect(commentProviderExternalUrls({ ...base, type: "artalk" })).toEqual([
			"https://unpkg.com/artalk/dist/Artalk.css",
			"https://unpkg.com/artalk/dist/Artalk.mjs",
		]);
	});
});
