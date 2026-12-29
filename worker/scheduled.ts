import { handleAgwScheduled } from "@anime/server/handler";
import { isIntegrationPreview } from "@anime/server/preview-guard";
import type { WorkerEnv } from "./bindings";

export async function handleWorkerScheduled(
	_controller: ScheduledController,
	env: WorkerEnv,
	_ctx: ExecutionContext,
): Promise<void> {
	if (isIntegrationPreview(env)) {
		return;
	}
	await handleAgwScheduled(env, _ctx);
}