import fs from "node:fs";
import path from "node:path";

const MD_LINK_RE = /!?\[[^\]]*]\(([^)]+)\)/g;
const HTML_HREF_RE = /<a\s+[^>]*href\s*=\s*["']([^"']+)["']/gi;

const SKIP_PREFIXES = [
	"http://",
	"https://",
	"//",
	"mailto:",
	"tel:",
	"#",
	"data:",
	"javascript:",
];

export type BrokenInternalLink = {
	filePath: string;
	href: string;
	line: number;
};

export function scanBrokenInternalLinks(options: {
	filePath: string;
	body: string;
	contentRootDir: string;
	postSlugs: ReadonlySet<string>;
	projectSlugs: ReadonlySet<string>;
}): BrokenInternalLink[] {
	const broken: BrokenInternalLink[] = [];
	const lines = options.body.split("\n");
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		for (const href of extractHrefs(line)) {
			if (SKIP_PREFIXES.some((p) => href.startsWith(p))) continue;
			if (
				!(
					href.startsWith("/") ||
					href.startsWith("./") ||
					href.startsWith("../")
				)
			) {
				continue;
			}
			if (!isResolvableInternalLink(href, options)) {
				broken.push({
					filePath: options.filePath,
					href,
					line: i + 1,
				});
			}
		}
	}
	return broken;
}

function extractHrefs(line: string): string[] {
	const hrefs: string[] = [];
	for (const re of [MD_LINK_RE, HTML_HREF_RE]) {
		re.lastIndex = 0;
		let match: RegExpExecArray | null = re.exec(line);
		while (match) {
			const raw = match[1]?.trim();
			if (raw) {
				const href = raw.split(/\s+/)[0] ?? raw;
				hrefs.push(href);
			}
			match = re.exec(line);
		}
	}
	return hrefs;
}

function isResolvableInternalLink(
	href: string,
	options: {
		filePath: string;
		contentRootDir: string;
		postSlugs: ReadonlySet<string>;
		projectSlugs: ReadonlySet<string>;
	},
): boolean {
	const pathOnly = href.split("#")[0]?.split("?")[0] ?? href;
	if (!pathOnly || pathOnly === "/") return true;

	if (pathOnly.startsWith("/posts/")) {
		const slug = decodeSlugPath(pathOnly.replace(/^\/posts\//, ""));
		return slug ? options.postSlugs.has(slug) : false;
	}
	if (pathOnly.startsWith("/projects/")) {
		const slug = decodeSlugPath(pathOnly.replace(/^\/projects\//, ""));
		return slug ? options.projectSlugs.has(slug) : false;
	}
	const allowedRoots = [
		"/",
		"/archive/",
		"/search/",
		"/about/",
		"/friends/",
		"/projects/",
		"/posts/",
		"/tags/",
	];
	if (allowedRoots.some((p) => pathOnly === p || pathOnly.startsWith(p))) {
		return true;
	}
	if (pathOnly.startsWith("/")) {
		return false;
	}

	const fromDir = path.dirname(options.filePath);
	const resolved = path.normalize(path.join(fromDir, pathOnly));
	const root = path.normalize(options.contentRootDir);
	if (!resolved.startsWith(root)) return false;
	if (fs.existsSync(resolved)) return true;
	for (const ext of [".md", ".mdx"]) {
		if (fs.existsSync(resolved + ext)) return true;
	}
	return false;
}

function decodeSlugPath(raw: string): string {
	const trimmed = raw.replace(/^\/+|\/+$/g, "");
	if (!trimmed) return "";
	return trimmed
		.split("/")
		.map((segment) => {
			try {
				return decodeURIComponent(segment);
			} catch {
				return segment;
			}
		})
		.join("/");
}
