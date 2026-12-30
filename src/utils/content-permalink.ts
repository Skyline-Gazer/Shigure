import { parseFilenameLocale } from "@/utils/post-translation-identity";
import { removeFileExtension } from "@/utils/url-utils";

function stripLocaleFromStem(stem: string): string {
	return parseFilenameLocale(`${stem}.md`).baseId;
}

function isIndexEntry(pathWithoutExt: string): boolean {
	return (
		pathWithoutExt === "index" ||
		pathWithoutExt.endsWith("/index") ||
		/\/index\.[^/]+$/i.test(pathWithoutExt)
	);
}

function bundleDirectoryStem(pathWithoutExt: string): string {
	const withoutIndex = pathWithoutExt.replace(/\/?index$/i, "");
	const segments = withoutIndex.split("/").filter(Boolean);
	return segments.length > 0 ? (segments.at(-1) ?? withoutIndex) : withoutIndex;
}

/** Stable public slug for a post (no parent directories, locale stripped). */
export function getPostPermalinkSlug(
	id: string,
	explicitSlug?: string,
): string {
	const trimmed = explicitSlug?.trim();
	if (trimmed) return trimmed;

	const pathWithoutExt = removeFileExtension(id);
	if (isIndexEntry(pathWithoutExt)) {
		return stripLocaleFromStem(bundleDirectoryStem(pathWithoutExt));
	}

	const stem = pathWithoutExt.split("/").pop() ?? pathWithoutExt;
	return stripLocaleFromStem(stem);
}

/** Stable public slug for a project entry. */
export function getProjectPermalinkSlug(
	id: string,
	explicitSlug?: string,
): string {
	return getPostPermalinkSlug(id, explicitSlug);
}

/** File-path-shaped slug historically used in routes (extension stripped, trailing /index removed). */
export function getContentPathRouteSlug(id: string): string {
	let pathWithoutExt = removeFileExtension(id);
	if (pathWithoutExt.endsWith("/index")) {
		pathWithoutExt = pathWithoutExt.slice(0, -"/index".length);
	}
	return pathWithoutExt;
}

function normalizeRouteAlias(raw: string): string {
	return raw.trim().replace(/^\/+|\/+$/g, "");
}

/** Distinct `[...slug]` params for an entry: canonical permalink, aliases, and legacy path when different. */
export function getPostRouteSlugCandidates(
	id: string,
	explicitSlug?: string,
	aliases?: string[],
): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	const add = (value: string) => {
		const normalized = normalizeRouteAlias(value);
		if (!normalized || seen.has(normalized)) return;
		seen.add(normalized);
		out.push(normalized);
	};

	const permalink = getPostPermalinkSlug(id, explicitSlug);
	add(permalink);
	for (const alias of aliases ?? []) {
		add(alias);
	}

	const legacy = getContentPathRouteSlug(id);
	if (legacy !== permalink) {
		add(legacy);
	}

	return out;
}

export function getProjectRouteSlugCandidates(
	id: string,
	explicitSlug?: string,
	aliases?: string[],
): string[] {
	return getPostRouteSlugCandidates(id, explicitSlug, aliases);
}
