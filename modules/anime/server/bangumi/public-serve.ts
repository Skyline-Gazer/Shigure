import type { AgwBindings } from "@anime/types";
import { jsonError } from "../response";
import {
	chunkObjectKey,
	indexObjectKey,
	manifestKey,
	type BgmPublicChunk,
	type BgmPublicIndex,
	type BgmPublicManifest,
} from "../publish/bgm-public";
import { r2GetJson } from "../r2-store";
import { loadAgwManifest } from "../manifest";

const MANIFEST_MAX_AGE = 3600;
const IMMUTABLE_MAX_AGE = 31_536_000;

const HASH_RE = /^[a-f0-9]{64}$/;

function etagFor(body: string): string {
	return `"${body.length.toString(16)}-${body.slice(0, 8)}${body.slice(-8)}"`;
}

function maybeNotModified(
	request: Request,
	etag: string,
): Response | null {
	const inm = request.headers.get("If-None-Match");
	if (inm && inm === etag) {
		return new Response(null, {
			status: 304,
			headers: { ETag: etag },
		});
	}
	return null;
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
	const data = await r2GetJson<BgmPublicManifest>(bucket, manifestKey(userId));
	if (!data) return jsonError(404, "Manifest not found.");
	const raw = JSON.stringify(data);
	const etag = etagFor(raw);
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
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
	const key = indexObjectKey(userId, hash);
	const data = await r2GetJson<BgmPublicIndex>(bucket, key);
	if (!data) return jsonError(404, "Index not found.");
	const body = JSON.stringify(data);
	const etag = etagFor(body);
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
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
	const key = chunkObjectKey(userId, hash);
	const data = await r2GetJson<BgmPublicChunk>(bucket, key);
	if (!data) return jsonError(404, "Chunk not found.");
	const body = JSON.stringify(data);
	const etag = etagFor(body);
	const notModified = maybeNotModified(request, etag);
	if (notModified) return notModified;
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
	kind: "manifest" | "index" | "chunk",
	hash?: string,
): Promise<Response> {
	const resp =
		kind === "manifest"
			? await serveBgmPublicManifest(request, env)
			: kind === "index"
				? await serveBgmPublicIndex(request, env, hash!)
				: await serveBgmPublicChunk(request, env, hash!);
	if (request.method === "HEAD" && resp.status !== 304) {
		return new Response(null, {
			status: resp.status,
			headers: resp.headers,
		});
	}
	return resp;
}