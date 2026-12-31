import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { z } from "astro/zod";
import { parse } from "yaml";
import { resolveSiteOverlayRoot } from "./resolve-site-overlay";

/**
 * Load a YAML file relative to the repository root and validate with Zod.
 * Returns undefined when the file is missing (callers keep TypeScript defaults).
 */
export function loadRootYaml<T>(
	relativePath: string,
	schema: z.ZodType<T>,
): T | undefined {
	const fullPath = join(resolveSiteOverlayRoot(), relativePath);
	if (!existsSync(fullPath)) {
		return undefined;
	}
	const text = readFileSync(fullPath, "utf8");
	const parsed: unknown = parse(text);
	return schema.parse(parsed);
}
