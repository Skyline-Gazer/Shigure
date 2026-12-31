import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const FIXTURE_SITE = path.join(REPO_ROOT, "tests/fixtures/new-post-site");
const POSTS = path.join(FIXTURE_SITE, "content/posts");

function runNewPost(args: string[]) {
	return spawnSync("node", ["scripts/new-post.js", ...args], {
		cwd: REPO_ROOT,
		encoding: "utf8",
		env: {
			...process.env,
			SHIGURE_SITE_ROOT: FIXTURE_SITE,
		},
	});
}

async function removeIfExists(abs: string) {
	try {
		await fs.rm(abs, { force: true });
	} catch {
		// ignore
	}
}

describe("new-post.js", () => {
	const created: string[] = [];

	afterEach(async () => {
		while (created.length > 0) {
			const abs = created.pop();
			if (abs) await removeIfExists(abs);
		}
	});

	it("refuses path traversal", () => {
		const result = runNewPost(["../escape.md"]);
		expect(result.status).not.toBe(0);
		expect(`${result.stderr}${result.stdout}`).toMatch(/path traversal/i);
	});

	it("does not overwrite an existing file", async () => {
		const relDir = path.join(POSTS, "_samples/wp05-fixtures");
		const full = path.join(relDir, "exists.md");
		await fs.mkdir(relDir, { recursive: true });
		await fs.writeFile(full, "keep\n", "utf8");
		created.push(full);
		const result = runNewPost(["_samples/wp05-fixtures/exists.md"]);
		expect(result.status).not.toBe(0);
		const body = await fs.readFile(full, "utf8");
		expect(body).toBe("keep\n");
	});

	it("YAML-encodes titles with special characters", async () => {
		const full = path.join(POSTS, "post: colon title.md");
		await removeIfExists(full);
		created.push(full);
		const result = runNewPost(["post: colon title"]);
		expect(result.status).toBe(0);
		const body = await fs.readFile(full, "utf8");
		expect(body).toMatch(/^title: /m);
		expect(body).not.toMatch(/^title: post:/m);
	});

	it("writes published as an unquoted YAML date", async () => {
		const full = path.join(POSTS, "accept-probe.md");
		await removeIfExists(full);
		created.push(full);
		const result = runNewPost(["accept-probe"]);
		expect(result.status).toBe(0);
		const body = await fs.readFile(full, "utf8");
		expect(body).toMatch(/^published: \d{4}-\d{2}-\d{2}\s*$/m);
		expect(body).not.toMatch(/^published: ['"]/m);
	});
});