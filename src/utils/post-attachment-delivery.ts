import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { CollectionEntry } from "astro:content";
import type { PostAttachment } from "@/content-schemas";
import { getPostPermalinkSlug } from "@/utils/content-permalink";
import { loadRootYaml } from "@/utils/root-yaml";
import { z } from "astro/zod";

export type AttachmentDigestStore = {
	files: Record<string, { sha256: string; size: number }>;
};

const digestSchema: z.ZodType<AttachmentDigestStore> = z.object({
	files: z
		.record(
			z.string(),
			z.object({
				sha256: z.string(),
				size: z.number().int().nonnegative(),
			}),
		)
		.default({}),
});

export function loadAttachmentDigests(): AttachmentDigestStore {
	return (
		loadRootYaml("data/post-attachment-digests.yaml", digestSchema) ?? {
			files: {},
		}
	);
}

export function attachmentDigestKey(
	post: CollectionEntry<"posts">,
	attachment: PostAttachment,
): string {
	const slug = getPostPermalinkSlug(post.id, post.data.slug);
	return `${slug}::${attachment.name}::${attachment.path}`;
}

export function attachmentPublicPath(
	post: CollectionEntry<"posts">,
	attachment: PostAttachment,
): string {
	const slug = getPostPermalinkSlug(post.id, post.data.slug)
		.split("/")
		.map(encodeURIComponent)
		.join("/");
	const name = encodeURIComponent(attachment.name);
	return `/posts/${slug}/files/${name}`;
}

export function resolveAttachmentAbsolutePath(
	post: CollectionEntry<"posts">,
	attachment: PostAttachment,
	contentRoot: string,
): string | null {
	const normalizedId = post.id.replace(/\\/g, "/");
	const postAbsPath = path.join(contentRoot, normalizedId);
	const bundleDir = /\.(md|mdx)$/i.test(normalizedId)
		? path.dirname(postAbsPath)
		: postAbsPath;
	const rel = attachment.path.replace(/^\.\//, "");
	const abs = path.resolve(bundleDir, rel);
	if (!abs.startsWith(bundleDir + path.sep) && abs !== bundleDir) {
		return null;
	}
	if (!fs.existsSync(abs)) return null;
	let resolved: string;
	try {
		resolved = fs.realpathSync.native(abs);
		const bundleReal = fs.realpathSync.native(bundleDir);
		if (
			!resolved.startsWith(bundleReal + path.sep) &&
			resolved !== bundleReal
		) {
			return null;
		}
	} catch {
		return null;
	}
	if (!fs.statSync(resolved).isFile()) return null;
	return resolved;
}

export function sha256File(absPath: string): { sha256: string; size: number } {
	const buf = fs.readFileSync(absPath);
	const sha256 = createHash("sha256").update(buf).digest("hex");
	return { sha256, size: buf.length };
}

function guessMime(name: string): string {
	if (name.endsWith(".txt")) return "text/plain";
	if (name.endsWith(".pdf")) return "application/pdf";
	if (name.endsWith(".zip")) return "application/zip";
	return "application/octet-stream";
}

export function attachmentFileMetadata(
	post: CollectionEntry<"posts">,
	attachment: PostAttachment,
	contentRoot: string,
): { sha256: string; size: number } | null {
	const abs = resolveAttachmentAbsolutePath(post, attachment, contentRoot);
	if (!abs) return null;
	return sha256File(abs);
}

export function listPostAttachments(
	post: CollectionEntry<"posts">,
	siteOrigin: string,
	options?: { contentRoot?: string },
): Array<{
	name: string;
	href: string;
	sha256?: string;
	size?: number;
	mime?: string;
}> {
	const items = post.data.attachments ?? [];
	if (!items.length) return [];
	const digests = loadAttachmentDigests().files;
	const contentRoot = options?.contentRoot;
	return items.map((item) => {
		const key = attachmentDigestKey(post, item);
		const yamlMeta = digests[key];
		const computed =
			!yamlMeta && contentRoot
				? attachmentFileMetadata(post, item, contentRoot)
				: null;
		const meta = yamlMeta ?? computed ?? undefined;
		const href = new URL(
			attachmentPublicPath(post, item),
			siteOrigin,
		).href;
		return {
			name: item.name,
			href,
			sha256: meta?.sha256,
			size: meta?.size,
			mime: guessMime(item.name),
		};
	});
}
