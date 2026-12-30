const DEFAULT_BROWSER_TTL = 300;
const DEFAULT_EDGE_TTL = 3600;

const IMAGE_BROWSER_TTL = 300;
const IMAGE_EDGE_TTL = 3600;

export type CachedResponseOptions = {
	/** When true, do not replace Cache-Control / Content-Type from the loader. */
	preserveLoaderHeaders?: boolean;
	/** Override Cache-Control on the stored cache entry only (not when preserveLoaderHeaders). */
	storeCacheControl?: string;
};

function cacheRequestForKey(cacheKey: string): { cache: Cache; request: Request } {
	const cache = caches.default;
	const cacheUrl = `https://agw-cache.internal/${encodeURIComponent(cacheKey)}`;
	return { cache, request: new Request(cacheUrl, { method: "GET" }) };
}

function withCacheL1(
	headers: Headers,
	l1: "HIT" | "MISS",
): Headers {
	const out = new Headers(headers);
	out.set("X-Cache-L1", l1);
	return out;
}

/**
 * L1 cache wrapper. Uses independent Response bodies for cache.put vs client
 * (Cache API consumes the body on put; reusing the same Response causes 1101).
 */
export async function cachedResponse(
	_request: Request,
	cacheKey: string,
	loader: () => Promise<Response>,
	options: CachedResponseOptions = {},
): Promise<Response> {
	const { cache, request: cacheRequest } = cacheRequestForKey(cacheKey);

	const hit = await cache.match(cacheRequest);
	if (hit) {
		const headers = withCacheL1(new Headers(hit.headers), "HIT");
		return new Response(hit.body, { status: hit.status, headers });
	}

	const response = await loader();
	if (response.status !== 200) {
		return response;
	}

	const bodyBytes = await response.arrayBuffer();

	const storeHeaders = new Headers(response.headers);
	if (!options.preserveLoaderHeaders) {
		storeHeaders.set(
			"Cache-Control",
			options.storeCacheControl ??
				`public, max-age=${DEFAULT_BROWSER_TTL}, s-maxage=${DEFAULT_EDGE_TTL}`,
		);
	}
	storeHeaders.set("X-Cache-L1", "MISS");

	const clientHeaders = withCacheL1(new Headers(response.headers), "MISS");
	if (!options.preserveLoaderHeaders) {
		clientHeaders.set(
			"Cache-Control",
			options.storeCacheControl ??
				`public, max-age=${DEFAULT_BROWSER_TTL}, s-maxage=${DEFAULT_EDGE_TTL}`,
		);
	}

	try {
		await cache.put(
			cacheRequest,
			new Response(bodyBytes, { status: 200, headers: storeHeaders }),
		);
	} catch (err) {
		console.error("[agw/cache] cache.put failed", err);
	}

	return new Response(bodyBytes, { status: 200, headers: clientHeaders });
}

/** @deprecated name retained for JSON-shaped gateway responses */
export async function cachedJsonResponse(
	request: Request,
	cacheKey: string,
	loader: () => Promise<Response>,
): Promise<Response> {
	return cachedResponse(request, cacheKey, loader);
}

export async function cachedImageResponse(
	request: Request,
	cacheKey: string,
	loader: () => Promise<Response>,
	cacheNamespace = "",
): Promise<Response> {
	const namespacedKey = cacheNamespace
		? `${cacheNamespace}:${cacheKey}`
		: cacheKey;
	return cachedResponse(request, namespacedKey, loader, {
		preserveLoaderHeaders: true,
		storeCacheControl: `public, max-age=${IMAGE_BROWSER_TTL}, s-maxage=${IMAGE_EDGE_TTL}`,
	});
}