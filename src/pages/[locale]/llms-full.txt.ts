import type { APIRoute, GetStaticPaths } from "astro";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import { listUiLocalesForLlms } from "@/utils/llms-export";
import { createLlmsFullHandler } from "@/utils/llms-routes";

export const prerender = true;

export const getStaticPaths: GetStaticPaths = () => {
	const standard = standardUiLanguageKey();
	return listUiLocalesForLlms()
		.filter((locale) => locale !== standard)
		.map((locale) => ({ params: { locale } }));
};

export const GET: APIRoute = async (context) => {
	const locale = context.params.locale;
	return createLlmsFullHandler(locale).GET(context);
};
