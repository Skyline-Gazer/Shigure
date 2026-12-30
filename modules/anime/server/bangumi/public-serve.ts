import type { AgwBindings } from "@anime/types";
import { loadAgwManifest } from "../manifest";
import {
	type BgmPublicChunk,
	type BgmPublicFirstPage,
	type BgmPublicIndex,
	type BgmPublicManifest,
	chunkObjectKey,
	firstPageObjectKey,
	indexObjectKey,
	manifestKey,
} from "../publish/bgm-public";
import { resolveBgmPublicLayerRoot } from "../publish/bgm-public-layer";
import { r2GetJson } from "../r2-store";
import { jsonError } from "../response";
import {
	contentHashEtag,
	ifNoneMatchSatisfied,
	manifestEtag,
	notModifiedResponse,
} from "./public-etag";
import { enrichBgmPublicManifestVisibleStats } from "./public-manifest-enrich";

const MANIFEST_MAX_AGE = 3600;
const IMMUTABLE_MAX_AGE = 31_536_000;

const HASH_RE = /^[a-f0-9]{64}$/;

function maybeNotModified(request: Request, etag: string): Response | null {
	if (!ifNoneMatchSatisfied(request.headers.get("If-None-Match"), etag)) {
		return null;
	}
	return notModifiedResponse(etag);
}

export async function serveBgmPublicManifest(
	request: Request,
	env: AgwBindings,
): Promise<Response> {
	const manifest = loadAgwManifest();
	const userId = manifest.bangumi?.userId;
	const bucket = env.ANIME_CACHE;
	if (!userId || !bucket) {
		return jsonError(503, "Bangumi public data unavailable.");
	}
	const layerRoot = resolveBgmPublicLayerRoot(env);
	const data = await r2GetJson<BgmPublicManifest>(
		bucket,
		manifestKey(userId, layerRoot),
	);
	if (!data) return jsonError(404, "Manifest not found.");
	const etag = manifestEtag(data.revision);
	if (!etag) return jsonError(500, "Invalid manifest revision.");
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
	const enriched = await enrichBgmPublicManifestVisibleStats(
		bucket,
		userId,
		data,
		layerRoot,
	);
	const raw = JSON.stringify(enriched);
	return new Response(raw, {
		status: 200,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": `public, max-age=${MANIFEST_MAX_AGE}`,
			ETag: etag,
		},
	});
}

export async function serveBgmPublicIndex(
	request: Request,
	env: AgwBindings,
	hash: string,
): Promise<Response> {
	if (!HASH_RE.test(hash)) return jsonError(400, "Invalid index hash.");
	const manifest = loadAgwManifest();
	const userId = manifest.bangumi?.userId;
	const bucket = env.ANIME_CACHE;
	if (!userId || !bucket) {
		return jsonError(503, "Bangumi public data unavailable.");
	}
	const etag = contentHashEtag(hash);
	if (!etag) return jsonError(400, "Invalid index hash.");
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
	const layerRoot = resolveBgmPublicLayerRoot(env);
	const key = indexObjectKey(userId, hash, layerRoot);
	const data = await r2GetJson<BgmPublicIndex>(bucket, key);
	if (!data) return jsonError(404, "Index not found.");
	const body = JSON.stringify(data);
	return new Response(body, {
		status: 200,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": `public, max-age=${IMMUTABLE_MAX_AGE}, immutable`,
			ETag: etag,
		},
	});
}

export async function serveBgmPublicChunk(
	request: Request,
	env: AgwBindings,
	hash: string,
): Promise<Response> {
	if (!HASH_RE.test(hash)) return jsonError(400, "Invalid chunk hash.");
	const manifest = loadAgwManifest();
	const userId = manifest.bangumi?.userId;
	const bucket = env.ANIME_CACHE;
	if (!userId || !bucket) {
		return jsonError(503, "Bangumi public data unavailable.");
	}
	const etag = contentHashEtag(hash);
	if (!etag) return jsonError(400, "Invalid chunk hash.");
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
	const layerRoot = resolveBgmPublicLayerRoot(env);
	const key = chunkObjectKey(userId, hash, layerRoot);
	const data = await r2GetJson<BgmPublicChunk>(bucket, key);
	if (!data) return jsonError(404, "Chunk not found.");
	const body = JSON.stringify(data);
	return new Response(body, {
		status: 200,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": `public, max-age=${IMMUTABLE_MAX_AGE}, immutable`,
			ETag: etag,
		},
	});
}

export async function serveBgmPublicFirstPage(
	request: Request,
	env: AgwBindings,
	hash: string,
): Promise<Response> {
	if (!HASH_RE.test(hash)) return jsonError(400, "Invalid first-page hash.");
	const manifest = loadAgwManifest();
	const userId = manifest.bangumi?.userId;
	const bucket = env.ANIME_CACHE;
	if (!userId || !bucket) {
		return jsonError(503, "Bangumi public data unavailable.");
	}
	const etag = contentHashEtag(hash);
	if (!etag) return jsonError(400, "Invalid first-page hash.");
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
	const layerRoot = resolveBgmPublicLayerRoot(env);
	const key = firstPageObjectKey(userId, hash, layerRoot);
	const data = await r2GetJson<BgmPublicFirstPage>(bucket, key);
	if (!data) return jsonError(404, "First page not found.");
	const body = JSON.stringify(data);
	return new Response(body, {
		status: 200,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": `public, max-age=${IMMUTABLE_MAX_AGE}, immutable`,
			ETag: etag,
		},
	});
}

export async function handleBgmPublicHead(
	request: Request,
	env: AgwBindings,
	kind: "manifest" | "index" | "chunk" | "firstpage",
	hash?: string,
): Promise<Response> {
	let resp: Response;
	if (kind === "manifest") {
		resp = await serveBgmPublicManifest(request, env);
	} else if (!hash) {
		resp = jsonError(400, "Hash required.");
	} else if (kind === "index") {
		resp = await serveBgmPublicIndex(request, env, hash);
	} else if (kind === "firstpage") {
		resp = await serveBgmPublicFirstPage(request, env, hash);
	} else {
		resp = await serveBgmPublicChunk(request, env, hash);
	}
	if (request.method === "HEAD" && resp.status !== 304) {
		return new Response(null, {
			status: resp.status,
			headers: resp.headers,
		});
	}
	return resp;
}
