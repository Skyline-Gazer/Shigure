import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let cachedRoot: string | undefined;

/**
 * Repository root (directory containing package.json), resolved once at build time.
 */
export function resolveRepoRoot(): string {
	if (cachedRoot !== undefined) {
		return cachedRoot;
	}
	let dir = dirname(fileURLToPath(import.meta.url));
	for (let i = 0; i < 8; i++) {
		if (existsSync(join(dir, "package.json"))) {
			cachedRoot = dir;
			return dir;
		}
		dir = dirname(dir);
	}
	throw new Error("Could not resolve repository root from import.meta.url");
}
