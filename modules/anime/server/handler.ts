import { evaluateSameOriginAccess, withSameOriginHeaders } from "./access";
import { authorizeRoute } from "./authorize";
import { handleBgmPublicHead } from "./bangumi/public-serve";
import { handleBangumiCollections } from "./bangumi/serve";
import { serveCdnImage } from "./images";
import { loadAgwManifest } from "./manifest";
import { handleMalList } from "./mal/serve";
import { headFromResponse, jsonError } from "./response";
import { parseAgwRequest } from "./router";
import { isIntegrationPreview } from "./preview-guard";
import { isAgwRuntimeEnabled, runAgwSync } from "./sync/run";
import { verifyAgwSyncRequest } from "./sync-auth";
import type { AgwBindings, AgwExecutionContext } from "@anime/types";

export async function handleAgwRequest(
	request: Request,
	env: AgwBindings,
	ctx: AgwExecutionContext,
): Promise<Response> {
	const access = evaluateSameOriginAccess(request);
	if (!access.allowed) {
		return withSameOriginHeaders(
			jsonError(403, "Cross-origin access is not allowed."),
		);
	}

	if (request.method !== "GET" && request.method !== "HEAD") {
		return withSameOriginHeaders(jsonError(405, "Method not allowed."));
	}

	const url = new URL(request.url);
	const manifest = loadAgwManifest();
	const parsed = parseAgwRequest(url);
	if (
		parsed.ok &&
		!manifest.gatewayEnabled &&
		parsed.route.provider !== "internal"
	) {
		return withSameOriginHeaders(jsonError(503, "Anime gateway is disabled."));
	}
	if (!parsed.ok) {
		return withSameOriginHeaders(jsonError(parsed.status, parsed.message));
	}

	const auth = authorizeRoute(manifest, parsed.route);
	if (!auth.ok) {
		return withSameOriginHeaders(jsonError(auth.status, auth.message));
	}

	let response: Response;
	if (parsed.route.provider === "internal") {
		if (isIntegrationPreview(env)) {
			response = jsonError(403, "Sync is disabled on integration preview.");
		} else if (!verifyAgwSyncRequest(request, env)) {
			response = jsonError(403, "Forbidden.");
		} else if (!isAgwRuntimeEnabled(manifest, env)) {
			response = jsonError(503, "Anime gateway disabled.");
		} else {
			const result = await runAgwSync(env, manifest, ctx);
			response = new Response(JSON.stringify(result), {
				status: result.ok ? 200 : 503,
				headers: { "Content-Type": "application/json" },
			});
		}
	} else if (parsed.route.provider === "cdn") {
		response = await serveCdnImage(
			request,
			env.ANIME_CACHE,
			parsed.route.providerKey,
			parsed.route.imageId,
		);
	} else if (parsed.route.provider === "bgm") {
		if (parsed.route.kind === "public-manifest") {
			response = await handleBgmPublicHead(request, env, "manifest");
		} else if (parsed.route.kind === "public-index") {
			response = await handleBgmPublicHead(
				request,
				env,
				"index",
				parsed.route.hash,
			);
		} else if (parsed.route.kind === "public-chunk") {
			response = await handleBgmPublicHead(
				request,
				env,
				"chunk",
				parsed.route.hash,
			);
		} else if (parsed.route.kind === "public-firstpage") {
			response = await handleBgmPublicHead(
				request,
				env,
				"firstpage",
				parsed.route.hash,
			);
		} else {
			response = await handleBangumiCollections(request, env, parsed.route);
		}
	} else {
		response = await handleMalList(request, env, parsed.route, url.origin);
	}

	const final =
		request.method === "HEAD" ? headFromResponse(response) : response;
	return withSameOriginHeaders(final);
}

export async function handleAgwScheduled(
	env: AgwBindings,
	ctx: AgwExecutionContext,
): Promise<void> {
	if (isIntegrationPreview(env)) {
		return;
	}
	const manifest = loadAgwManifest();
	if (!isAgwRuntimeEnabled(manifest, env)) {
		return;
	}
	await runAgwSync(env, manifest);
}