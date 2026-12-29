import type { WorkerEnv } from "./bindings";
import {
	isIntegrationPreview,
	setIntegrationPreviewActive,
} from "@anime/server/preview-guard";

const NOINDEX = "noindex, nofollow";

export function activatePreviewRuntime(env: WorkerEnv): void {
	setIntegrationPreviewActive(isIntegrationPreview(env));
}

export function withPreviewHeaders(
	response: Response,
	env: WorkerEnv,
): Response {
	if (!isIntegrationPreview(env)) {
		return response;
	}
	const headers = new Headers(response.headers);
	headers.set("X-Robots-Tag", NOINDEX);
	headers.set("X-Firefly-Integration-Preview", "1");
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}