import {
	BGM_IMAGE_PREFIX,
	MAL_IMAGE_PREFIX,
	bgmImageSourcesKey,
	r2GetJson,
	r2PutJson,
} from "./r2-store";
import {
	cdnImageUrl,
	extFromContentType,
	imageIdFromUrl,
	isAllowedImageMime,
	isAllowedImageUrl,
	MAX_IMAGE_BYTES,
	rewriteImageUrlsInJson,
	type ImageProvider,
} from "./image-core";
import { BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT } from "./publish/bgm-public-layer";
import { cachedImageResponse } from "./cache-layer";
import { integrationPreviewWritesBlocked } from "./preview-guard";
import { bangumiFetchRaw } from "./bangumi/http";

export type ImageIndexEntry = {
	sourceUrl: string;
	objectKey: string;
	contentType: string;
	etag?: string;
	bytes?: number;
};

export {
	cdnImageUrl,
	imageIdFromUrl,
	isAllowedImageUrl,
	rewriteImageUrlsInJson,
	rewriteToGatewayCdnUrls,
} from "./image-core";

export function imageObjectKey(
	provider: ImageProvider,
	imageId: string,
	ext: string,
): string {
	const prefix = provider === "bgm" ? BGM_IMAGE_PREFIX : MAL_IMAGE_PREFIX;
	return `${prefix}${imageId}.${ext}`;
}

export function imageIndexKey(provider: ImageProvider, imageId: string): string {
	return `meta/${provider}/images/${imageId}.json`;
}

/** Rewrite JSON image fields to same-origin CDN paths (no upstream prefetch). */
export async function rewriteLazyCdnUrls<T>(
	value: T,
	provider: ImageProvider,
): Promise<T> {
	const ids = new Map<string, string>();
	const urls = [...collectUrls(value)].filter((url) => isAllowedImageUrl(url));
	const HASH_CONCURRENCY = 8;
	let hashCursor = 0;
	async function hashOne(): Promise<void> {
		while (hashCursor < urls.length) {
			const url = urls[hashCursor++];
			ids.set(url, await imageIdFromUrl(url));
		}
	}
	const hashWorkers = Math.min(HASH_CONCURRENCY, Math.max(1, urls.length));
	await Promise.all(Array.from({ length: hashWorkers }, () => hashOne()));
	return rewriteImageUrlsInJson(value, (url) => {
		const id = ids.get(url);
		return id ? cdnImageUrl(provider, id) : null;
	}) as T;
}

export function collectUrls(value: unknown, out: Set<string> = new Set()): Set<string> {
	if (typeof value === "string") {
		if (value.startsWith("https://")) out.add(value);
		return out;
	}
	if (Array.isArray(value)) {
		for (const v of value) collectUrls(v, out);
		return out;
	}
	if (value && typeof value === "object") {
		for (const v of Object.values(value)) collectUrls(v, out);
	}
	return out;
}

export async function fetchImageWithRedirects(
	sourceUrl: string,
	maxRedirects = 3,
): Promise<Response> {
	let current = sourceUrl;
	for (let i = 0; i <= maxRedirects; i++) {
		if (!isAllowedImageUrl(current)) {
			throw new Error("Image URL not allowlisted");
		}
		const resp = await bangumiFetchRaw(
			current,
			{
				redirect: "manual",
				headers: { Accept: "image/*" },
			},
			{ provider: "bgm", phase: "image_download" },
		);
		if (resp.status >= 300 && resp.status < 400) {
			const location = resp.headers.get("Location");
			if (!location) throw new Error("Redirect without Location");
			current = new URL(location, current).href;
			continue;
		}
		return resp;
	}
	throw new Error("Too many redirects");
}

/** Index-only row so `/agw/cdn` can lazy-fetch from `sourceUrl` on first hit. */
export async function ensureImageIndexStub(
	bucket: R2Bucket,
	provider: ImageProvider,
	sourceUrl: string,
): Promise<void> {
	if (!isAllowedImageUrl(sourceUrl)) return;
	const imageId = await imageIdFromUrl(sourceUrl);
	const indexKey = imageIndexKey(provider, imageId);
	const existing = await r2GetJson<ImageIndexEntry>(bucket, indexKey);
	if (existing?.sourceUrl) return;
	await r2PutJson(bucket, indexKey, {
		sourceUrl,
		objectKey: "",
		contentType: "image/jpeg",
	});
}

export async function ensureImageIndexStubsForJson(
	bucket: R2Bucket,
	provider: ImageProvider,
	value: unknown,
): Promise<void> {
	for (const url of collectUrls(value)) {
		await ensureImageIndexStub(bucket, provider, url);
	}
}

export const previewImageSourcesKey: string = `${BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT}/image_sources.json`;

export async function readImageSources(bucket: R2Bucket, key: string = bgmImageSourcesKey()): Promise<Record<string, string>> {
	const obj = await bucket.get(key);
	if (!obj) return {};
	const map = JSON.parse(await obj.text());
	if (!map || typeof map !== "object" || Array.isArray(map)) {
		throw new Error("Invalid BGM image sources");
	}
	return map;
}

export async function addImageSources(map: Record<string, string>, value: unknown): Promise<number> {
	let changes = 0;
	for (const url of collectUrls(value)) {
		if (!isAllowedImageUrl(url)) continue;
		const id = await imageIdFromUrl(url);
		if (map[id] === url) continue;
		map[id] = url;
		changes++;
	}
	return changes;
}

export async function mergeBgmImageSourcesMap(
	bucket: R2Bucket,
	value: unknown,
	key: string = bgmImageSourcesKey(),
): Promise<void> {
	const map = await readImageSources(bucket, key);
	if (await addImageSources(map, value)) await r2PutJson(bucket, key, map);
}

async function proxyImageReadonly(
	sourceUrl: string,
	cacheLabel: string,
	contentTypeFallback?: string,
): Promise<Response | null> {
	try {
		const resp = await fetchImageWithRedirects(sourceUrl);
		if (!resp.ok || !resp.body) return null;
		const contentLength = Number(resp.headers.get("Content-Length") || "0");
		if (contentLength > MAX_IMAGE_BYTES) return null;
		const ct =
			resp.headers.get("Content-Type")?.split(";")[0]?.trim() ||
			contentTypeFallback ||
			"image/jpeg";
		if (!isAllowedImageMime(ct)) return null;
		const buffer = await resp.arrayBuffer();
		if (buffer.byteLength > MAX_IMAGE_BYTES) return null;
		const headers = new Headers();
		headers.set("Content-Type", ct);
		headers.set("Cache-Control", "public, max-age=300, no-store");
		headers.set("X-Cache", cacheLabel);
		return new Response(buffer, { status: 200, headers });
	} catch {
		return null;
	}
}

async function resolveBgmSourceUrl(
	bucket: R2Bucket,
	imageId: string,
): Promise<string | null> {
	const keys = integrationPreviewWritesBlocked()
		? [previewImageSourcesKey, bgmImageSourcesKey()]
		: [bgmImageSourcesKey()];
	for (const key of keys) {
		const url = (await readImageSources(bucket, key))[imageId];
		if (url && isAllowedImageUrl(url) && await imageIdFromUrl(url) === imageId) return url;
	}
	return null;
}

export async function storeImageFromUpstream(
	bucket: R2Bucket,
	provider: ImageProvider,
	sourceUrl: string,
): Promise<ImageIndexEntry | null> {
	if (!isAllowedImageUrl(sourceUrl)) return null;
	const imageId = await imageIdFromUrl(sourceUrl);
	const indexKey = imageIndexKey(provider, imageId);
	const existing = await r2GetJson<ImageIndexEntry>(bucket, indexKey);
	if (existing?.objectKey && ["jpg", "webp", "png", "gif"].some(ext => existing.objectKey === imageObjectKey(provider, imageId, ext))) {
		const head = await bucket.head(existing.objectKey);
		if (head) return existing;
	}

	try {
		const resp = await fetchImageWithRedirects(sourceUrl);
		if (!resp.ok || !resp.body) return existing ?? null;
		const finalUrl = resp.url;
		if (!isAllowedImageUrl(finalUrl)) return existing ?? null;

		const contentLength = Number(resp.headers.get("Content-Length") || "0");
		if (contentLength > MAX_IMAGE_BYTES) return existing ?? null;

		const contentType =
			resp.headers.get("Content-Type")?.split(";")[0]?.trim() ||
			"image/jpeg";
		if (!isAllowedImageMime(contentType)) return existing ?? null;

		const buffer = await resp.arrayBuffer();
		if (buffer.byteLength > MAX_IMAGE_BYTES) return existing ?? null;

		if (integrationPreviewWritesBlocked()) {
			return existing ?? null;
		}
		const ext = extFromContentType(contentType);
		const objectKey = imageObjectKey(provider, imageId, ext);
		await bucket.put(objectKey, buffer, {
			httpMetadata: { contentType },
		});
		const entry: ImageIndexEntry = {
			sourceUrl,
			objectKey,
			contentType,
			etag: resp.headers.get("etag") || undefined,
			bytes: buffer.byteLength,
		};
		await r2PutJson(bucket, indexKey, entry);
		return entry;
	} catch {
		return existing ?? null;
	}
}

export async function ensureImageCached(
	bucket: R2Bucket,
	provider: ImageProvider,
	sourceUrl: string,
): Promise<string | null> {
	const entry = await storeImageFromUpstream(bucket, provider, sourceUrl);
	if (entry) {
		const id = await imageIdFromUrl(sourceUrl);
		return cdnImageUrl(provider, id);
	}
	if (!isAllowedImageUrl(sourceUrl)) return null;
	return null;
}

export async function serveCdnImage(
	request: Request,
	bucket: R2Bucket | undefined,
	provider: ImageProvider,
	imageId: string,
): Promise<Response> {
	if (!bucket) {
		return new Response("Service unavailable", { status: 503 });
	}
	if (!/^[0-9a-f]{64}$/.test(imageId)) {
		return new Response("Bad request", { status: 400 });
	}

	const cacheNamespace = integrationPreviewWritesBlocked() ? "preview" : "";
	return cachedImageResponse(
		request,
		`${provider}:${imageId}`,
		async () => {
		try {
			let index = await r2GetJson<ImageIndexEntry>(
				bucket,
				imageIndexKey(provider, imageId),
			);
			const readonly = integrationPreviewWritesBlocked();
			const keys = new Set(["jpg", "webp", "png", "gif"].map(ext => imageObjectKey(provider, imageId, ext)));
			const indexed = index?.objectKey && keys.has(index.objectKey) ? index.objectKey : null;
			let obj = indexed ? await bucket.get(indexed) : null;
			let origin = "MISS-R2";
			// A failed index write can leave a perfectly usable image behind.
			if (!obj && provider === "bgm") {
				for (const key of keys) {
					if (key === indexed) continue;
					obj = await bucket.get(key);
					if (obj) break;
				}
			}
			if (!obj?.body) {
				const fromIndex = index?.sourceUrl && isAllowedImageUrl(index.sourceUrl)
					&& await imageIdFromUrl(index.sourceUrl) === imageId;
				const url = fromIndex ? index?.sourceUrl : provider === "bgm"
					? await resolveBgmSourceUrl(bucket, imageId) : null;
				if (!url) return new Response("Not found", { status: 404 });
				if (readonly) {
					return await proxyImageReadonly(url, fromIndex ? "MISS-INDEX-READONLY" : "MISS-MAP-READONLY")
						?? new Response("Image unavailable", { status: 502 });
				}
				index = await storeImageFromUpstream(bucket, provider, url);
				if (index?.objectKey && keys.has(index.objectKey)) obj = await bucket.get(index.objectKey);
				origin = "MISS-UPSTREAM";
			}

			if (!obj?.body) {
				return new Response("Image unavailable", { status: 502 });
			}

			const headers = new Headers();
			headers.set(
				"Content-Type",
				obj.httpMetadata?.contentType || index?.contentType || "image/jpeg",
			);
			headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
			headers.set("X-Cache", origin);
			return new Response(obj.body, { status: 200, headers });
		} catch (err) {
			console.error("[agw/cdn] serve error", err);
			return new Response("Image unavailable", { status: 502 });
		}
	},
		cacheNamespace,
	);
}