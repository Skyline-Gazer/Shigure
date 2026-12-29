import type { CommentConfig } from "@/types/commentConfig";

const TWIKOO_FALLBACK_JS =
	"https://registry.npmmirror.com/twikoo/1.7.13/files/dist/twikoo.min.js";

const WALINE_CLIENT_CSS =
	"https://unpkg.com/@waline/client@v3/dist/waline.css";
const WALINE_CLIENT_JS =
	"https://unpkg.com/@waline/client@v3/dist/waline.js";
const GISCUS_MODULE = "https://esm.sh/giscus";
const ARTALK_CSS = "https://unpkg.com/artalk/dist/Artalk.css";
const ARTALK_MJS = "https://unpkg.com/artalk/dist/Artalk.mjs";

/** Third-party script/stylesheet URLs a comment provider would load when enabled. */
export function commentProviderExternalUrls(
	config: Pick<
		CommentConfig,
		"type" | "twikoo" | "waline" | "giscus" | "disqus" | "artalk"
	>,
): string[] {
	const type = config.type ?? "none";
	if (type === "none") return [];

	switch (type) {
		case "twikoo": {
			const urls = [config.twikoo?.jsUrl?.trim() || TWIKOO_FALLBACK_JS];
			const css = config.twikoo?.cssUrl?.trim();
			if (css?.startsWith("http")) urls.push(css);
			return urls;
		}
		case "waline":
			return [
				WALINE_CLIENT_CSS,
				WALINE_CLIENT_JS,
				...(config.waline?.emoji ?? []),
			];
		case "giscus":
			return [GISCUS_MODULE];
		case "disqus": {
			const shortname = config.disqus?.shortname?.trim();
			return shortname
				? [`https://${shortname}.disqus.com/embed.js`]
				: [];
		}
		case "artalk":
			return [ARTALK_CSS, ARTALK_MJS];
		default:
			return [];
	}
}