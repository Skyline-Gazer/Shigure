import { z } from "astro/zod";
import { loadRootYaml } from "@/utils/root-yaml";

const legacySchema = z.object({
	groups: z.record(z.string(), z.string()).default({}),
});

export function loadCommentThreadLegacy(): Record<string, string> {
	return (
		loadRootYaml("data/comment-thread-legacy.yaml", legacySchema)?.groups ??
		{}
	);
}