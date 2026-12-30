import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
	planOptionalRootPages,
	restoreOptionalRootPages,
	stageOptionalRootPages,
} from "./stage-optional-pages";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

afterEach(async () => {
	await restoreOptionalRootPages();
});

describe("stage-optional-pages", () => {
	it("plans MAL root page omitted with default Shigure config", async () => {
		const plan = await planOptionalRootPages();
		const malEntries = plan.filter((p) =>
			p.relativePath.includes("myanimelist"),
		);
		expect(malEntries.length).toBeGreaterThan(0);
		expect(malEntries.every((p) => !p.enabled)).toBe(true);
	});

	it("stages and restores disabled root pages without losing sources", async () => {
		const plan = await stageOptionalRootPages();
		const disabled = plan.filter((p) => !p.enabled);
		for (const entry of disabled) {
			const live = path.join(ROOT, entry.relativePath);
			await expect(fs.access(live)).rejects.toThrow();
			await expect(fs.access(entry.stagedPath)).resolves.toBeUndefined();
		}
		await restoreOptionalRootPages();
		for (const entry of disabled) {
			const live = path.join(ROOT, entry.relativePath);
			await expect(fs.access(live)).resolves.toBeUndefined();
		}
	});
});
