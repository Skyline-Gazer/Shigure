import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	renameSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { syncPreparedSite } from "./standalone-site.mjs";

function writeSiteSkeleton(site: string) {
	mkdirSync(join(site, "config"), { recursive: true });
	mkdirSync(join(site, "content/posts"), { recursive: true });
	mkdirSync(join(site, "content/spec"), { recursive: true });
	mkdirSync(join(site, "data"), { recursive: true });
	mkdirSync(join(site, "public"), { recursive: true });
	writeFileSync(join(site, "config/site.yaml"), "title: test\n");
	writeFileSync(join(site, "config/profile.yaml"), "name: test\n");
	writeFileSync(join(site, "content/spec/about.md"), "# About\n");
	writeFileSync(
		join(site, "content/posts/one.md"),
		"---\ntitle: One\npublished: 2025-01-01\n---\nBody\n",
	);
}

describe("syncPreparedSite incremental overlay", () => {
	const dirs: string[] = [];

	afterEach(() => {
		for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
		dirs.length = 0;
	});

	it("updates only the changed overlay path and preserves other mtimes", () => {
		const site = mkdtempSync(join(tmpdir(), "ff-site-"));
		dirs.push(site);
		writeSiteSkeleton(site);

		syncPreparedSite(site);
		const prepared = join(site, ".shigure");
		const other = join(prepared, "content/posts/one.md");
		const before = lstatSync(other).mtimeMs;

		const post = join(site, "content/posts/two.md");
		writeFileSync(post, "---\ntitle: Two\npublished: 2025-01-02\n---\nTwo\n");
		syncPreparedSite(site, { overlayPaths: ["content/posts/two.md"] });

		expect(existsSync(join(prepared, "content/posts/two.md"))).toBe(true);
		expect(lstatSync(other).mtimeMs).toBe(before);

		const touched = Date.now() + 60_000;
		utimesSync(post, new Date(touched), new Date(touched));
		syncPreparedSite(site, { overlayPaths: ["content/posts/two.md"] });
		expect(lstatSync(other).mtimeMs).toBe(before);

		rmSync(post);
		syncPreparedSite(site, { overlayPaths: ["content/posts/two.md"] });
		expect(existsSync(join(prepared, "content/posts/two.md"))).toBe(false);
	});

	it("syncs rename, directory overlay, and page-bundle attachments", () => {
		const site = mkdtempSync(join(tmpdir(), "ff-site-"));
		dirs.push(site);
		writeSiteSkeleton(site);

		syncPreparedSite(site);
		const prepared = join(site, ".shigure");

		const oldPost = join(site, "content/posts/one.md");
		const newPost = join(site, "content/posts/renamed.md");
		const before = lstatSync(join(prepared, "content/posts/one.md")).mtimeMs;
		const siblingBefore = lstatSync(
			join(prepared, "content/spec/about.md"),
		).mtimeMs;

		renameSync(oldPost, newPost);
		syncPreparedSite(site, {
			overlayPaths: ["content/posts/one.md", "content/posts/renamed.md"],
		});
		expect(existsSync(join(prepared, "content/posts/one.md"))).toBe(false);
		expect(existsSync(join(prepared, "content/posts/renamed.md"))).toBe(true);
		expect(lstatSync(join(prepared, "content/spec/about.md")).mtimeMs).toBe(
			siblingBefore,
		);

		const assetsDir = join(site, "content/posts/post-assets");
		mkdirSync(assetsDir, { recursive: true });
		writeFileSync(join(assetsDir, "cover.png"), "png");
		writeFileSync(
			join(site, "content/posts/bundled.md"),
			"---\ntitle: Bundled\npublished: 2025-01-03\n---\nSee cover\n",
		);
		syncPreparedSite(site, {
			overlayPaths: ["content/posts/post-assets", "content/posts/bundled.md"],
		});
		expect(
			existsSync(join(prepared, "content/posts/post-assets/cover.png")),
		).toBe(true);
		expect(existsSync(join(prepared, "content/posts/bundled.md"))).toBe(true);
		expect(
			lstatSync(join(prepared, "content/posts/renamed.md")).mtimeMs,
		).toBeGreaterThanOrEqual(before);

		rmSync(assetsDir, { recursive: true, force: true });
		syncPreparedSite(site, { overlayPaths: ["content/posts/post-assets"] });
		expect(existsSync(join(prepared, "content/posts/post-assets"))).toBe(false);
	});
});
