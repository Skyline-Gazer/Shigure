import { siteConfig } from "@/config";
import { languageKey } from "@/i18n/ui";
import { standardUiLanguageKey } from "@/i18n/ui-language";
import { effectiveUiLocale } from "@/utils/post-translation-identity";
import { url } from "@/utils/url-utils";

/** Public `.md` mirror path for a permalink slug and optional UI locale. */
export function postMarkdownUrlPath(
	permalinkSlug: string,
	uiLocale?: string,
): string {
	const standard = standardUiLanguageKey();
	const locale = uiLocale
		? effectiveUiLocale(uiLocale, siteConfig.lang)
		: standard;
	const slugPath = permalinkSlug
		.trim()
		.replace(/^\/+|\/+$/g, "")
		.split("/")
		.filter(Boolean)
		.map((segment) => encodeURIComponent(segment))
		.join("/");
	const mdSegment = slugPath ? `${slugPath}.md` : ".md";
	if (locale === standard) {
		return url(`/posts/${mdSegment}`);
	}
	const prefix = languageKey(locale);
	return url(`/${prefix}/posts/${mdSegment}`);
}

export function isPostMarkdownMirrorPath(pathname: string): boolean {
	const local = pathname.replace(/\/$/, "");
	return /\/posts\/[^/]+(?:\/[^/]+)*\.md$/.test(local);
}
