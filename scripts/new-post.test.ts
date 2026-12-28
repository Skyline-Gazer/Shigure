import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const FIXTURE_REL = "content/posts/_samples/wp05-fixtures";

function runNewPost(args: string[]) {
	return spawnSync("node", ["scripts/new-post.js", ...args], {
		cwd: REPO_ROOT,
		encoding: "utf8",
	});
}

async function removeIfExists(rel: string) {
	try {
		await fs.rm(path.join(REPO_ROOT, rel), { force: true });
	} catch {
		// ignore
	}
}

describe("new-post.js", () => {
	const created: string[] = [];

	afterEach(async () => {
		while (created.length > 0) {
			const rel = created.pop();
			if (rel) await removeIfExists(rel);
		}
	});

	it("refuses path traversal", () => {
		const result = runNewPost(["../escape.md"]);
		expect(result.status).not.toBe(0);
		expect(`${result.stderr}${result.stdout}`).toMatch(/path traversal/i);
	});

	it("does not overwrite an existing file", async () => {
		const rel = `${FIXTURE_REL}/exists.md`;
		const full = path.join(REPO_ROOT, rel);
		await fs.mkdir(path.dirname(full), { recursive: true });
		await fs.writeFile(full, "keep\n", "utf8");
		created.push(rel);
		const result = runNewPost([rel.replace(/^content\/posts\//, "")]);
		expect(result.status).not.toBe(0);
		const body = await fs.readFile(full, "utf8");
		expect(body).toBe("keep\n");
	});

	it("YAML-encodes titles with special characters", async () => {
		const name = `${FIXTURE_REL}/post-colon-title.md`;
		created.push(name);
		const arg = name.replace(/^content\/posts\//, "");
		const result = runNewPost([arg]);
		expect(result.status).toBe(0);
		const body = await fs.readFile(path.join(REPO_ROOT, name), "utf8");
		expect(body).toMatch(/^title: /m);
		expect(body).not.toMatch(/^title: post:/m);
	});
});
