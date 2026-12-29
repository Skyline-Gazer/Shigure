import type { GetStaticPaths } from "astro";
import fs from "node:fs";
import path from "node:path";
import {
	resolveAttachmentAbsolutePath,
} from "@/utils/post-attachment-delivery";
import { getPublishedPostEntriesForRouting, postPermalinkSlug } from "@/utils/content-utils";
export const prerender = true;

export const getStaticPaths = (async () => {
	const posts = await getPublishedPostEntriesForRouting();
	const contentRoot = path.join(process.cwd(), "content");
	const paths: Array<{
		params: { slug: string; name: string };
		props: { absPath: string; fileName: string };
	}> = [];
	for (const post of posts) {
		if (post.data.draft) continue;
		const attachments = post.data.attachments ?? [];
		if (!attachments.length) continue;
		const permalink = postPermalinkSlug(post);
		for (const att of attachments) {
			const abs = resolveAttachmentAbsolutePath(post, att, contentRoot);
			if (!abs) continue;
			paths.push({
				params: {
					slug: permalink,
					name: att.name,
				},
				props: { absPath: abs, fileName: path.basename(abs) },
			});
		}
	}
	return paths;
}) satisfies GetStaticPaths;

export const GET = async ({
	props,
}: {
	props: { absPath: string; fileName: string };
}) => {
	const buf = fs.readFileSync(props.absPath);
	return new Response(buf, {
		headers: {
			"Content-Type": "application/octet-stream",
			"Content-Disposition": `attachment; filename="${props.fileName}"`,
			"Cache-Control": "public, max-age=31536000, immutable",
		},
	});
};