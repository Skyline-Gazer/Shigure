import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const FIXTURE_SITE = path.join(REPO_ROOT, "tests/fixtures/new-post-site");
const POSTS = path.join(FIXTURE_SITE, "content/posts");
const STABLE_IDS_PATH = path.join(
	FIXTURE_SITE,
	"data/article-stable-ids.yaml",
);
/** Committed fixture baseline — restored after each test. */
const STABLE_IDS_BASELINE = `groups:
  _samples/wp05-fixtures/exists: f34110f9-fb95-4f70-b262-85cdc031e2c6
  _samples/wp05-fixtures/post-colon-title: 8e60a514-2c13-41e1-9006-3415ee847f92
  "post: colon title": 545d772f-c6a7-4919-96c2-f1fa2f249ced
`;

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
		await fs.writeFile(STABLE_IDS_PATH, STABLE_IDS_BASELINE, "utf8");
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