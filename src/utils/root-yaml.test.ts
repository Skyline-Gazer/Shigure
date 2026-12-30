import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveRepoRoot } from "./repo-root";
import { siteYamlSchema } from "./root-config-schemas";
import { loadRootYaml } from "./root-yaml";

describe("loadRootYaml", () => {
	const fixtureDir = join(resolveRepoRoot(), "config");

	it("parses committed config/site.yaml", () => {
		const data = loadRootYaml("config/site.yaml", siteYamlSchema);
		expect(data?.title).toBe("Shigure");
		expect(data?.pages?.bangumi).toBe(true);
	});

	it("returns undefined for a missing file", () => {
		expect(
			loadRootYaml("config/__missing-site.yaml", siteYamlSchema),
		).toBeUndefined();
	});

	it("rejects unknown keys", () => {
		const badPath = join(fixtureDir, "__zod-test-bad.yaml");
		writeFileSync(badPath, "title: ok\nextra: no\n", "utf8");
		try {
			expect(() =>
				loadRootYaml("config/__zod-test-bad.yaml", siteYamlSchema),
			).toThrow();
		} finally {
			rmSync(badPath);
		}
	});
});
