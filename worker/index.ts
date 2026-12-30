/// <reference path="../src/env.d.ts" />
import type { WorkerEnv } from "./bindings";
import { handleWorkerFetch } from "./router";

export default {
	fetch(
		request: Request,
		env: WorkerEnv,
		ctx: ExecutionContext,
	): Promise<Response> {
		return handleWorkerFetch(request, env, ctx);
	},
};