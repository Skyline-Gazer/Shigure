import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { renderFeedEntries } from "@utils/feed-utils";
import { hastToLlmsMarkdown } from "@utils/llms-full-markdown";
import { getPostUrlBySlug, url } from "@utils/url-utils";
import type { APIRoute } from "astro";
import { fromHtml } from "hast-util-from-html";
import { siteConfig } from "@/config";
import { postPermalinkSlug } from "@/utils/content-utils";
import {
	getPostsForLlmsExport,
	llmsFullPath,
	llmsIndexPath,
} from "@/utils/llms-export";

const KEY_PAGES = [
	{ labelKey: I18nKey.home, path: "/" },
	{ labelKey: I18nKey.archive, path: "/archive/" },
	{ labelKey: I18nKey.about, path: "/about/" },
] as const;

export function createLlmsTxtHandler(uiLocale?: string): { GET: APIRoute } {
	const GET: APIRoute = async ({ site }) => {
		const base = site ?? new URL(siteConfig.site_url);
		const abs = (path: string) => new URL(url(path), base).href;
		const posts = await getPostsForLlmsExport(uiLocale);
		const lines: string[] = [
			`# ${siteConfig.title}`,
			`> ${siteConfig.description || siteConfig.subtitle || ""}`,
			"",
			"## Full Text",
			...(posts.length
				? [
						`- [All posts](${abs(llmsFullPath(uiLocale))}): Full text of published articles.`,
					]
				: []),
			"",
			"## Key Pages",
		];
		for (const pageEntry of KEY_PAGES) {
			const label = i18n(pageEntry.labelKey);
			lines.push(`- [${label}](${abs(pageEntry.path)})`);
		}
		lines.push("", "## Posts");
		for (const post of posts) {
			const link = abs(getPostUrlBySlug(postPermalinkSlug(post)));
			const desc = post.data.description || "";
			lines.push(
				desc
					? `- [${post.data.title}](${link}): ${desc}`
					: `- [${post.data.title}](${link})`,
			);
		}
		const body = `${lines.join("\n")}\n`;
		return new Response(`﻿${body}`, {
			headers: { "Content-Type": "text/plain; charset=utf-8" },
		});
	};
	return { GET };
}

export function createLlmsFullHandler(uiLocale?: string): { GET: APIRoute } {
	const GET: APIRoute = async ({ site }) => {
		const base = site ?? new URL(siteConfig.site_url);
		const posts = await getPostsForLlmsExport(uiLocale);
		if (posts.length === 0) {
			return new Response("Not found", { status: 404 });
		}
		const entries = await renderFeedEntries(posts, { includeContent: true });
		const sections = [
			"# " + siteConfig.title,
			"> " +
				(siteConfig.description || siteConfig.subtitle || siteConfig.title),
			"[Index](" + new URL(url(llmsIndexPath(uiLocale)), base).href + ")",
		];
		for (const entry of entries) {
			let source: URL;
			try {
				source = new URL(entry.link, base);
			} catch {
				sections.push("## " + entry.title, entry.description);
				continue;
			}
			const root = fromHtml(entry.content, { fragment: true });
			const body = root.children
				.map((node) => hastToLlmsMarkdown(node, source))
				.join("")
				.trim();
			sections.push(
				"## [" + entry.title + "](" + source.href + ")",
				"Published: " +
					entry.published.toISOString() +
					" · Updated: " +
					entry.updated.toISOString(),
				body || entry.description,
			);
		}
		const body = sections.join("\n\n") + "\n";
		return new Response(`\ufeff${body}`, {
			headers: { "Content-Type": "text/plain; charset=utf-8" },
		});
	};
	return { GET };
}
