import { handleAgwRequest } from "@anime/server/handler";
import { handleGhcRequest } from "@ghc/server/handler";
import type { WorkerEnv } from "./bindings";
import { activatePreviewRuntime, withPreviewHeaders } from "./preview-response";

export async function handleWorkerFetch(
	request: Request,
	env: WorkerEnv,
	ctx: ExecutionContext,
): Promise<Response> {
	activatePreviewRuntime(env);
	const url = new URL(request.url);
	let response: Response;
	if (url.pathname.startsWith("/ghc/")) {
		response = await handleGhcRequest(request, env, ctx);
	} else if (url.pathname.startsWith("/agw/")) {
		response = await handleAgwRequest(request, env, ctx);
	} else {
		response = await env.ASSETS.fetch(request);
	}
	return withPreviewHeaders(response, env);
}