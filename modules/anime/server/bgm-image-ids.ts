import { imageIdFromUrl } from "./image-core";

const CDN_BGM_RE = /^\/agw\/cdn\/bgm\/([a-f0-9]{64})$/;

function collectImageStrings(
	value: unknown,
	out: Set<string> = new Set(),
): Set<string> {
	if (typeof value === "string") {
		if (value.startsWith("https://") || CDN_BGM_RE.test(value)) {
			out.add(value);
		}
		return out;
	}
	if (Array.isArray(value)) {
		for (const v of value) collectImageStrings(v, out);
		return out;
	}
	if (value && typeof value === "object") {
		for (const v of Object.values(value)) collectImageStrings(v, out);
	}
	return out;
}

/** Collect unique BGM CDN image ids from upstream https URLs and /agw/cdn/bgm/{id} fields. */
export async function collectUniqueBgmImageIds(
	value: unknown,
): Promise<Set<string>> {
	const strings = collectImageStrings(value);
	const ids = new Set<string>();
	const upstream: string[] = [];
	for (const url of strings) {
		const m = CDN_BGM_RE.exec(url);
		if (m) {
			ids.add(m[1]!);
			continue;
		}
		if (url.startsWith("https://")) upstream.push(url);
	}
	for (const url of upstream) {
		ids.add(await imageIdFromUrl(url));
	}
	return ids;
}

export function parseBgmCdnImageId(url: string): string | null {
	const m = CDN_BGM_RE.exec(url);
	return m ? m[1] : null;
}