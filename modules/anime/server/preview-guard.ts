import type { AgwBindings } from "@anime/types";

const PREVIEW_ERR = "INTEGRATION_PREVIEW: writes are disabled on this deployment";

export function isIntegrationPreview(
	env: Pick<AgwBindings, "INTEGRATION_PREVIEW">,
): boolean {
	return env.INTEGRATION_PREVIEW === "1";
}

/** Request-scoped flag set by the Worker entry so r2-store can enforce without threading env everywhere. */
let integrationPreviewActive = false;

export function setIntegrationPreviewActive(active: boolean): void {
	integrationPreviewActive = active;
}

export function integrationPreviewWritesBlocked(): boolean {
	return integrationPreviewActive;
}

export function assertAgwWritesAllowed(env?: AgwBindings): void {
	if (integrationPreviewActive || (env && isIntegrationPreview(env))) {
		throw new Error(PREVIEW_ERR);
	}
}