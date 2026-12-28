import { handleAgwRequest } from "@anime/server/handler";
import { handleGhcRequest } from "@ghc/server/handler";
import type { WorkerEnv } from "./bindings";

export async function handleWorkerFetch(
	request: Request,
	env: WorkerEnv,
	ctx: ExecutionContext,
): Promise<Response> {
	const url = new URL(request.url);
	if (url.pathname.startsWith("/ghc/")) {
		return handleGhcRequest(request, env, ctx);
	}
	if (url.pathname.startsWith("/agw/")) {
		return handleAgwRequest(request, env, ctx);
	}
	return env.ASSETS.fetch(request);
}