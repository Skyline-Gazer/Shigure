import manifestJson from "@constants/anime-gateway-manifest.json" with {
	type: "json",
};
import type { AgwManifest } from "@anime/types";

export function loadAgwManifest(): AgwManifest {
	return manifestJson as AgwManifest;
}