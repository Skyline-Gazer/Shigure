import type { AgwBindings } from "@anime/types";

export const BGM_PUBLIC_LAYER_DEFAULT_ROOT = "public/bgm";

/** Isolated public layer prefix for Integration Preview (never write production manifest). */
export const BGM_PUBLIC_INTEGRATION_PREVIEW_ROOT =
	"public/bgm-integration-preview";

export function resolveBgmPublicLayerRoot(
	env?: Pick<AgwBindings, "BGM_PUBLIC_LAYER_ROOT">,
): string {
	const raw = env?.BGM_PUBLIC_LAYER_ROOT?.trim();
	return raw || BGM_PUBLIC_LAYER_DEFAULT_ROOT;
}

export function publicPrefixFor(
	userId: string,
	layerRoot: string = BGM_PUBLIC_LAYER_DEFAULT_ROOT,
): string {
	const base = layerRoot.replace(/\/$/, "");
	return `${base}/${encodeURIComponent(userId)}/`;
}