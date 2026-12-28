/// <reference path="../src/env.d.ts" />
import type { WorkerEnv } from "./bindings";
import { handleWorkerFetch } from "./router";
import { handleWorkerScheduled } from "./scheduled";

export default {
	fetch(
		request: Request,
		env: WorkerEnv,
		ctx: ExecutionContext,
	): Promise<Response> {
		return handleWorkerFetch(request, env, ctx);
	},
	scheduled(
		controller: ScheduledController,
		env: WorkerEnv,
		ctx: ExecutionContext,
	): Promise<void> {
		return handleWorkerScheduled(controller, env, ctx);
	},
};