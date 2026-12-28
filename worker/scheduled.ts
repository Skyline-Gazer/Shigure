import { handleAgwScheduled } from "@anime/server/handler";
import type { WorkerEnv } from "./bindings";

export async function handleWorkerScheduled(
	_controller: ScheduledController,
	env: WorkerEnv,
	ctx: ExecutionContext,
): Promise<void> {
	await handleAgwScheduled(env, ctx);
}