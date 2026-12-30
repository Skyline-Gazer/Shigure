import type { CollectionEntry } from "astro:content";
import { renderFeedEntries } from "@utils/feed-utils";
import { hastToLlmsMarkdown } from "@utils/llms-full-markdown";
import { fromHtml } from "hast-util-from-html";

export async function renderPostMarkdownBody(
	post: CollectionEntry<"posts">,
	base: URL,
): Promise<{ title: string; markdown: string }> {
	const [entry] = await renderFeedEntries([post], { includeContent: true });
	const source = new URL(entry.link, base);
	const root = fromHtml(entry.content, { fragment: true });
	const body = root.children
		.map((node) => hastToLlmsMarkdown(node, source))
		.join("")
		.trim();
	const header = [
		`# ${entry.title}`,
		"",
		`- Published: ${entry.published.toISOString()}`,
		`- Updated: ${entry.updated.toISOString()}`,
		post.data.author ? `- Author: ${post.data.author}` : null,
		"",
	]
		.filter(Boolean)
		.join("\n");
	return { title: entry.title, markdown: `${header}\n${body}\n` };
}
