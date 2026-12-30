import type { APIRoute, GetStaticPaths } from "astro";
import { siteConfig } from "@/config";
import { renderPostMarkdownBody } from "@/utils/post-markdown-export";
import { enumerateDefaultLocaleMarkdownPaths } from "@/utils/post-markdown-static-paths";

export const prerender = true;

export const getStaticPaths: GetStaticPaths = async () => {
	const items = await enumerateDefaultLocaleMarkdownPaths();
	return items.map(({ params, props }) => ({
		params,
		props,
	}));
};

export const GET: APIRoute = async ({ props, site }) => {
	const { post } = props;
	const base = site ?? new URL(siteConfig.site_url);
	const { markdown } = await renderPostMarkdownBody(post, base);
	return new Response(markdown, {
		headers: { "Content-Type": "text/markdown; charset=utf-8" },
	});
};
