import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CollectionEntry } from "astro:content";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Same shape as `resolvePostsContentRoot()` — posts collection base, not repo `content/`. */
const FIXTURE_CONTENT_ROOT = path.join(
	import.meta.dirname,
	"__fixtures__/wp05-attachments/posts",
);

let digestStore: Record<string, { sha256: string; size: number }> = {};

vi.mock("@/utils/root-yaml", () => ({
	loadRootYaml: (file: string) => {
		if (file.includes("post-attachment-digests")) {
			return { files: digestStore };
		}
		return null;
	},
}));

import {
	attachmentDigestKey,
	attachmentPublicPath,
	listPostAttachments,
	resolveAttachmentAbsolutePath,
	sha256File,
} from "./post-attachment-delivery";

function post(
	id: string,
	overrides: Partial<CollectionEntry<"posts">["data"]> = {},
): CollectionEntry<"posts"> {
	return {
		id,
		collection: "posts",
		data: {
			slug: undefined,
			attachments: [],
			...overrides,
		},
	} as CollectionEntry<"posts">;
}

describe("post-attachment-delivery", () => {
	it("rejects path traversal outside bundle", () => {
		const abs = resolveAttachmentAbsolutePath(
			post("safe-bundle/index.md"),
			{ name: "x", path: "../../../outside-secret.txt" },
			FIXTURE_CONTENT_ROOT,
		);
		expect(abs).toBeNull();
	});

	it("resolves declared file inside bundle and reads digest metadata", () => {
		const abs = resolveAttachmentAbsolutePath(
			post("safe-bundle/index.md"),
			{ name: "ok.txt", path: "./ok.txt" },
			FIXTURE_CONTENT_ROOT,
		);
		expect(abs).not.toBeNull();
		const buf = fs.readFileSync(abs!);
		expect(buf.toString()).toBe("ok-bytes");
		const digest = sha256File(abs!);
		expect(digest.size).toBe(buf.length);
		expect(digest.sha256).toMatch(/^[a-f0-9]{64}$/);

		const entry = post("safe-bundle/index.md", {
			attachments: [{ name: "ok.txt", path: "./ok.txt" }],
		});
		const slug = "safe-bundle";
		digestStore = {};

		const listed = listPostAttachments(
			entry,
			"https://example.com",
			{ contentRoot: FIXTURE_CONTENT_ROOT },
		);
		expect(listed).toHaveLength(1);
		expect(listed[0]?.name).toBe("ok.txt");
		expect(listed[0]?.mime).toBe("text/plain");
		expect(listed[0]?.size).toBe(digest.size);
		expect(listed[0]?.sha256).toBe(digest.sha256);
		expect(listed[0]?.href).toBe(
			`https://example.com/posts/${slug}/files/ok.txt`,
		);

		digestStore = {
			[`${slug}::ok.txt::./ok.txt`]: {
				sha256: digest.sha256,
				size: digest.size,
			},
		};
		const fromYaml = listPostAttachments(entry, "https://example.com");
		expect(fromYaml[0]?.sha256).toBe(digest.sha256);
	});

	it("returns null for undeclared missing files (not published as download route)", () => {
		const abs = resolveAttachmentAbsolutePath(
			post("safe-bundle/index.md"),
			{ name: "ghost.bin", path: "./missing.bin" },
			FIXTURE_CONTENT_ROOT,
		);
		expect(abs).toBeNull();
	});

	it("isolates multilingual bundles by post id directory", () => {
		const zh = resolveAttachmentAbsolutePath(
			post("bundle-zh/index.md"),
			{ name: "zh-only.txt", path: "./files/zh-only.txt" },
			FIXTURE_CONTENT_ROOT,
		);
		const enMissingOnZh = resolveAttachmentAbsolutePath(
			post("bundle-zh/index.md"),
			{ name: "en-only.txt", path: "./files/en-only.txt" },
			FIXTURE_CONTENT_ROOT,
		);
		const en = resolveAttachmentAbsolutePath(
			post("bundle-en/index.en.md"),
			{ name: "en-only.txt", path: "./files/en-only.txt" },
			FIXTURE_CONTENT_ROOT,
		);
		expect(fs.readFileSync(zh!, "utf8")).toBe("zh attachment bytes");
		expect(enMissingOnZh).toBeNull();
		expect(fs.readFileSync(en!, "utf8")).toBe("en attachment bytes");
	});

	it("builds stable digest keys and encoded public paths", () => {
		const entry = post("bundle-zh/index.md", { slug: "custom-slug" });
		const att = { name: "a b.txt", path: "./files/zh-only.txt" };
		expect(attachmentDigestKey(entry, att)).toBe(
			"custom-slug::a b.txt::./files/zh-only.txt",
		);
		expect(attachmentPublicPath(entry, att)).toBe(
			"/posts/custom-slug/files/a%20b.txt",
		);
	});

	describe("symlinks with realpath", () => {
		let tmpDir: string;

		beforeEach(() => {
			tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ff-attach-"));
		});

		afterEach(() => {
			fs.rmSync(tmpDir, { recursive: true, force: true });
		});

		it("rejects symlink escape outside bundle", () => {
			const outside = path.join(tmpDir, "outside.txt");
			fs.writeFileSync(outside, "escaped");
			const bundle = path.join(tmpDir, "posts", "bundle");
			fs.mkdirSync(bundle, { recursive: true });
			fs.writeFileSync(path.join(bundle, "index.md"), "---\n---\n");
			fs.symlinkSync(outside, path.join(bundle, "link.txt"));
			const abs = resolveAttachmentAbsolutePath(
				post("bundle/index.md"),
				{ name: "link.txt", path: "./link.txt" },
				path.join(tmpDir, "posts"),
			);
			expect(abs).toBeNull();
		});

		it("allows symlink that stays inside bundle", () => {
			const bundle = path.join(tmpDir, "posts", "bundle");
			fs.mkdirSync(bundle, { recursive: true });
			fs.writeFileSync(path.join(bundle, "index.md"), "---\n---\n");
			fs.writeFileSync(path.join(bundle, "real.txt"), "inner");
			fs.symlinkSync("real.txt", path.join(bundle, "alias.txt"));
			const abs = resolveAttachmentAbsolutePath(
				post("bundle/index.md"),
				{ name: "alias.txt", path: "./alias.txt" },
				path.join(tmpDir, "posts"),
			);
			expect(abs).not.toBeNull();
			expect(fs.readFileSync(abs!, "utf8")).toBe("inner");
		});
	});
});