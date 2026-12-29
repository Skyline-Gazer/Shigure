import type { APIRoute, GetStaticPaths } from "astro";
import { enumerateLocalizedMarkdownPaths } from "@/utils/post-markdown-static-paths";
import { siteConfig } from "@/config";
import { renderPostMarkdownBody } from "@/utils/post-markdown-export";

export const prerender = true;

export const getStaticPaths = (async () => {
	const items = await enumerateLocalizedMarkdownPaths();
	return items.map(({ params, props }) => ({
		params: { locale: params.locale!, slug: params.slug },
		props,
	}));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, site }) => {
	const { post } = props;
	const base = site ?? new URL(siteConfig.site_url);
	const { markdown } = await renderPostMarkdownBody(post, base);
	return new Response(markdown, {
		headers: { "Content-Type": "text/markdown; charset=utf-8" },
	});
};