/**
 * Optional: regenerate digest overrides in data/post-attachment-digests.yaml.
 * Normal builds compute SHA-256/size at render time; run this only for legacy overrides.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import matter from "gray-matter";
import { stringify } from "yaml";
import {
	attachmentDigestKey,
	resolveAttachmentAbsolutePath,
	sha256File,
} from "../src/utils/post-attachment-delivery.ts";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const POSTS_GLOB = "content/posts/**/*.{md,mdx}";

async function main() {
	const files = await glob(POSTS_GLOB, {
		cwd: ROOT,
		ignore: [
			"**/_joint-preview/**",
			"**/_samples/**",
		],
	});
	const out: Record<string, { sha256: string; size: number }> = {};
	for (const rel of files) {
		if (rel.includes("/.")) continue;
		const text = await fs.readFile(path.join(ROOT, rel), "utf8");
		const { data } = matter(text);
		const attachments = data.attachments;
		if (!Array.isArray(attachments) || !attachments.length) continue;
		const post = {
			id: rel.replace(/\\/g, "/").replace(/^content\/posts\//, ""),
			data: { slug: data.slug, attachments },
		} as Parameters<typeof attachmentDigestKey>[0];
		for (const att of attachments) {
			if (!att?.name || !att?.path) continue;
			const abs = resolveAttachmentAbsolutePath(
				post,
				att,
				path.join(ROOT, "content/posts"),
			);
			if (!abs) {
				console.warn(`Skip missing attachment ${rel} → ${att.path}`);
				continue;
			}
			const key = attachmentDigestKey(post, att);
			out[key] = sha256File(abs);
		}
	}
	await fs.mkdir(path.join(ROOT, "data"), { recursive: true });
	await fs.writeFile(
		path.join(ROOT, "data/post-attachment-digests.yaml"),
		stringify({ files: out }),
		"utf8",
	);
	console.log(`Wrote ${Object.keys(out).length} attachment digests`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});