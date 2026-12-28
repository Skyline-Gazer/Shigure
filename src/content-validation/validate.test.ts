import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateContent } from "./validate";

const tempDirs: string[] = [];

async function makeTempContentRoot(
	files: Record<string, string>,
): Promise<string> {
	const dir = await fs.mkdtemp(path.join(os.tmpdir(), "firefly-content-val-"));
	tempDirs.push(dir);
	for (const [rel, body] of Object.entries(files)) {
		const full = path.join(dir, rel);
		await fs.mkdir(path.dirname(full), { recursive: true });
		await fs.writeFile(full, body, "utf8");
	}
	return dir;
}

afterEach(async () => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) await fs.rm(dir, { recursive: true, force: true });
	}
});

const baseDirs = {
	"content/posts/.gitkeep": "",
	"content/projects/.gitkeep": "",
	"content/spec/.gitkeep": "",
};

describe("validateContent", () => {
	it("accepts spec page title and description frontmatter", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/spec/friends.mdx": `---
title: Friends
description: Friend links page
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors).toHaveLength(0);
		const unknown = result.warnings.filter((w) => w.code === "unknown_fm_key");
		expect(unknown).toHaveLength(0);
	});

	it("passes for a minimal valid post", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/hello.md": `---
title: Hello
published: 2026-01-01
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors).toHaveLength(0);
	});

	it("errors on same-locale permalink conflict", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/a.md": `---
title: A
published: 2026-01-01
slug: dup-slug
draft: true
---
`,
			"content/posts/b.md": `---
title: B
published: 2026-01-02
slug: dup-slug
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors.some((e) => e.code === "permalink_conflict")).toBe(
			true,
		);
	});

	it("errors on duplicate translation in the same locale", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/hello.md": `---
title: Hello
published: 2026-01-01
translationKey: story-alpha
draft: true
---
`,
			"content/posts/hello.en.md": `---
title: Hello EN
published: 2026-01-01
translationKey: story-alpha
lang: en
draft: true
---
`,
			"content/posts/hello-alt.en.md": `---
title: Hello EN duplicate
published: 2026-01-02
translationKey: story-alpha
lang: en
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors.some((e) => e.code === "duplicate_translation")).toBe(
			true,
		);
	});

	it("errors on taxonomy tag slug collision", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/a.md": `---
title: A
published: 2026-01-01
tags: [Hello World]
draft: true
---
`,
			"content/posts/b.md": `---
title: B
published: 2026-01-02
tags: [hello-world]
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors.some((e) => e.code === "taxonomy_slug_conflict")).toBe(
			true,
		);
	});

	it("errors on invalid published date", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/bad-date.md": `---
title: Bad
published: not-a-date
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors.some((e) => e.code === "invalid_date")).toBe(true);
	});

	it("warns on unknown frontmatter keys", async () => {
		const root = await makeTempContentRoot({
			...baseDirs,
			"content/posts/typo.md": `---
title: Typo
published: 2026-01-01
titel: oops
draft: true
---
`,
		});
		const result = await validateContent(root);
		expect(
			result.warnings.some(
				(w) => w.code === "unknown_frontmatter" && w.field === "titel",
			),
		).toBe(true);
	});

	it("errors when a required content directory is missing", async () => {
		const root = await makeTempContentRoot({
			"content/posts/hello.md": `---
title: Hello
published: 2026-01-01
---
`,
		});
		const result = await validateContent(root);
		expect(result.errors.some((e) => e.code === "missing_content_dir")).toBe(
			true,
		);
	});
});
