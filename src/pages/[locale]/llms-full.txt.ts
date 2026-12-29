import type { APIRoute, GetStaticPaths } from "astro";
import { listUiLocalesForLlms } from "@/utils/llms-export";
import { createLlmsFullHandler } from "@/utils/llms-routes";
import { standardUiLanguageKey } from "@/i18n/ui-language";

export const prerender = true;

export const getStaticPaths = (() => {
	const standard = standardUiLanguageKey();
	return listUiLocalesForLlms()
		.filter((locale) => locale !== standard)
		.map((locale) => ({ params: { locale } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async (context) => {
	const locale = context.params.locale;
	return createLlmsFullHandler(locale).GET(context);
};